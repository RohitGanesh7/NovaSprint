import threading
import uuid

from fastapi import FastAPI, HTTPException, UploadFile
from fastapi.responses import JSONResponse

from automation_selector import identify_automation_candidates
from chunker import chunk_text
from pdf_parser import extract_text_from_pdf
from requirement_extractor import extract_requirements
from sprint_planner import create_sprint_plan
from test_generator import generate_test_cases, generate_test_strategy

app = FastAPI()

# In-memory job store: job_id -> {status, step, result, error}
_jobs: dict = {}


def _run_pipeline(job_id: str, file_bytes: bytes):
    def update(step: str):
        _jobs[job_id]["step"] = step
        print(f"[{job_id[:8]}] {step}")

    try:
        _jobs[job_id]["status"] = "running"

        update("Parsing PDF...")
        import io
        raw_text = extract_text_from_pdf(io.BytesIO(file_bytes))

        update("Chunking text...")
        chunks = chunk_text(raw_text)
        update(f"Chunking text... {len(chunks)} chunk(s) created")

        update("Extracting requirements...")
        requirements = extract_requirements(chunks)
        raw_reqs = requirements.get("raw", str(requirements)) if isinstance(requirements, dict) else str(requirements)

        update("Generating sprint plan...")
        sprint_plan = create_sprint_plan(raw_reqs)

        update("Generating test cases...")
        test_cases = generate_test_cases(raw_reqs, update_cb=update)
        tc_dict = {}
        try:
            import json
            tc_dict = json.loads(test_cases) if isinstance(test_cases, str) else test_cases
            tc_count = len(tc_dict.get("cases", []))
            update(f"Generating test cases... {tc_count} test cases generated")
        except Exception:
            pass

        update("Generating test strategy...")
        strategy = generate_test_strategy(raw_reqs)

        update("Identifying automation candidates...")
        automation_candidates = identify_automation_candidates(
            tc_dict if isinstance(tc_dict, dict) else {},
            {"high_priority": True, "repeatable": True},
        )

        _jobs[job_id]["status"] = "done"
        _jobs[job_id]["step"] = "Done"
        _jobs[job_id]["result"] = {
            "requirements": requirements,
            "sprint_plan": sprint_plan,
            "test_cases": test_cases,
            "strategy": strategy,
            "automation_candidates": automation_candidates,
        }

    except Exception as exc:
        _jobs[job_id]["status"] = "error"
        _jobs[job_id]["error"] = str(exc)
        print(f"[{job_id[:8]}] ERROR: {exc}")


@app.post("/process-pdf/", status_code=202)
def process_pdf(file: UploadFile):
    """Accept a PDF, start the pipeline in the background, return a job ID immediately."""
    file_bytes = file.file.read()
    job_id = str(uuid.uuid4())
    _jobs[job_id] = {"status": "pending", "step": "Queued", "result": None, "error": None}
    thread = threading.Thread(target=_run_pipeline, args=(job_id, file_bytes), daemon=True)
    thread.start()
    return {"job_id": job_id}


@app.get("/job/{job_id}")
def get_job(job_id: str):
    """Poll this endpoint to check job status and retrieve the result when done."""
    if job_id not in _jobs:
        raise HTTPException(status_code=404, detail="Job not found")
    job = _jobs[job_id]
    # Don't return the full result on every poll — only when done
    if job["status"] == "done":
        return {"status": "done", "step": job["step"], "result": job["result"]}
    if job["status"] == "error":
        return {"status": "error", "step": job["step"], "error": job["error"]}
    return {"status": job["status"], "step": job["step"]}
