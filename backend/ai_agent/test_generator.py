import json
from llm_client import query_llm

def try_parse_json(raw: str):
    import re
    if not isinstance(raw, str):
        return None
    cleaned = re.sub(r"```(?:json)?", "", raw).strip().rstrip("`").strip()
    start = next((i for i, c in enumerate(cleaned) if c in "{["), None)
    if start is None:
        return None
    try:
        return json.loads(cleaned[start:])
    except json.JSONDecodeError:
        pass
    for end in range(len(cleaned), start, -1):
        try:
            return json.loads(cleaned[start:end])
        except json.JSONDecodeError:
            continue
    return None

def generate_test_cases(requirements_json: str, update_cb=None) -> str:
    parsed_reqs = try_parse_json(requirements_json)
    
    # If we couldn't parse it or it lacks epics, fallback to single pass
    if not parsed_reqs or "epics" not in parsed_reqs:
        prompt = f"""
You are a QA engineer. Generate detailed test cases for every user story in the requirements below.

Return ONLY a valid JSON object (no markdown fences, no extra text) with this structure:
{{
  "cases": [
    {{
      "story_id": "S1.1.1",
      "id": "TC-001",
      "title": "Test case title",
      "priority": "High",
      "steps": ["Step 1: ...", "Step 2: ..."],
      "expected_result": "What should happen",
      "tags": ["smoke", "regression"]
    }}
  ]
}}

Requirements:
{requirements_json}
"""
        try:
            res = query_llm(prompt, max_tokens=4000)
            return res
        except Exception as e:
            if update_cb:
                update_cb(f"Error during fallback generation: {e}")
            return json.dumps({"cases": []})

    all_cases = []
    epics = parsed_reqs.get("epics", [])
    
    all_stories = []
    for epic in epics:
        epic_name = epic.get("title", epic.get("name", "Unknown Epic"))
        for feat in epic.get("features", []):
            feat_name = feat.get("title", "Unknown Feature")
            for story in feat.get("stories", []):
                all_stories.append({
                    "epic": epic_name,
                    "feature": feat_name,
                    "story": story
                })
                
    if not all_stories:
        return json.dumps({"cases": []})

    # Set batch size to 4 as requested (OOMs will be handled dynamically by process_batch splitting)
    batch_size = 4
    batches = [all_stories[i:i + batch_size] for i in range(0, len(all_stories), batch_size)]

    def process_batch(sub_batch, progress_prefix="") -> list:
        n = len(sub_batch)
        if n == 0:
            return []

        # Request fewer max_tokens for smaller batches to reduce GPU memory footprint
        max_tokens = min(4000, max(800, n * 1000))
        
        batch_json = json.dumps(sub_batch)
        prompt = f"""
You are a QA engineer. Generate exhaustive test cases for the user stories below. Make sure to cover happy paths, edge cases, and negative scenarios in great detail for EACH story.

Return ONLY a valid JSON object (no markdown fences, no extra text) with this structure:
{{
  "cases": [
    {{
      "story_id": "S1.1.1",
      "id": "TC-001",
      "title": "Test case title",
      "priority": "High",
      "steps": ["Step 1: ...", "Step 2: ..."],
      "expected_result": "What should happen",
      "tags": ["smoke", "regression"]
    }}
  ]
}}

User Stories Context:
{batch_json}
"""
        try:
            res = query_llm(prompt, max_tokens=max_tokens)
            parsed_res = try_parse_json(res)
            if parsed_res and "cases" in parsed_res:
                return parsed_res["cases"]
            else:
                raise ValueError("JSON parsing failed or empty result")
        except Exception as e:
            if update_cb:
                update_cb(f"{progress_prefix} - Batch size {n} failed ({str(e)[:40]}). Splitting...")
            
            # If down to single story, generate a placeholder error case instead of crashing the pipeline
            if n == 1:
                story = sub_batch[0]["story"]
                story_id = story.get("id", "Unknown")
                story_title = story.get("title", "Unknown Story")
                print(f"[test_generator] Failed to generate for story {story_id}: {e}")
                return [{
                    "story_id": story_id,
                    "id": f"TC-{story_id}-ERROR",
                    "title": f"LLM Generation Failed for story: {story_title}",
                    "priority": "High",
                    "steps": [
                        "An error occurred while calling the local LLM server.",
                        f"Details: {str(e)}"
                    ],
                    "expected_result": "Check the local LLM server capacity and VRAM usage.",
                    "tags": ["error", "oom"]
                }]
            
            # Split batch in half
            mid = n // 2
            left = sub_batch[:mid]
            right = sub_batch[mid:]
            
            left_res = process_batch(left, progress_prefix)
            right_res = process_batch(right, progress_prefix)
            return left_res + right_res

    for i, batch in enumerate(batches):
        prefix = f"Generating test cases... (Batch {i+1}/{len(batches)})"
        if update_cb:
            update_cb(prefix)
            
        cases = process_batch(batch, prefix)
        all_cases.extend(cases)
            
    return json.dumps({"cases": all_cases})

def generate_test_strategy(requirements_json: str) -> str:
    prompt = f"""
Create a concise test strategy document covering: objectives, scope, approach, types of testing,
tools, entry/exit criteria, and risks. Write it in clear sections using plain text.

Requirements:
{requirements_json}
"""
    return query_llm(prompt, max_tokens=2000)
