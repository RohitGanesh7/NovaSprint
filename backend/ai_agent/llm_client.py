import json
import time
from contextvars import ContextVar

import requests
from config import OPTGPT_API_URL, OPTGPT_MODEL_NAME

MAX_RETRIES = 4
RETRY_WAIT  = 5   # seconds between retries
TIMEOUT     = 300  # seconds per attempt


def _extract_text(parsed: dict) -> str:
    for key in ("response", "text", "content", "token"):
        v = parsed.get(key)
        if v:
            return str(v)
    choices = parsed.get("choices")
    if isinstance(choices, list) and choices:
        c0 = choices[0]
        if isinstance(c0, dict):
            if c0.get("text"):
                return str(c0["text"])
            d = c0.get("delta") or c0.get("message") or {}
            if isinstance(d, dict) and d.get("content"):
                return str(d["content"])
    return ""


def _do_request(payload: dict) -> str:
    response = requests.post(
        f"{OPTGPT_API_URL}/generate",
        json=payload,
        stream=True,
        timeout=TIMEOUT,
    )
    response.raise_for_status()

    full_text = ""
    for raw_line in response.iter_lines():
        if not raw_line:
            continue
        line = raw_line.decode("utf-8") if isinstance(raw_line, bytes) else raw_line
        try:
            parsed = json.loads(line)
            full_text += _extract_text(parsed)
        except json.JSONDecodeError:
            continue

    return full_text.strip()


# Set by the web app to ask the model chosen in AI settings instead of the OptGPT server.
chosen_model: ContextVar = ContextVar("chosen_model", default=None)


def query_llm(prompt: str, max_tokens: int = 1500) -> str:
    ask = chosen_model.get()
    if ask:
        return ask(prompt, max_tokens)

    payload = {
        "model": OPTGPT_MODEL_NAME,
        "prompt": prompt,
        "temperature": 0.3,
        "max_tokens": max_tokens,
    }

    last_error = None
    for attempt in range(1, MAX_RETRIES + 1):
        try:
            result = _do_request(payload)
            if result:
                return result
            # Empty response — treat like a soft failure and retry
            raise RuntimeError("No content returned from OptGPT.")
        except (requests.exceptions.Timeout, requests.exceptions.ConnectionError) as e:
            last_error = e
            print(f"[llm_client] attempt {attempt}/{MAX_RETRIES} timed out or lost connection — "
                  f"retrying in {RETRY_WAIT}s...")
            time.sleep(RETRY_WAIT)
        except RuntimeError as e:
            last_error = e
            print(f"[llm_client] attempt {attempt}/{MAX_RETRIES} returned empty response — "
                  f"retrying in {RETRY_WAIT}s...")
            time.sleep(RETRY_WAIT)
        except requests.exceptions.HTTPError as e:
            # 5xx errors are worth retrying; 4xx are not
            if e.response is not None and e.response.status_code < 500:
                raise
            last_error = e
            print(f"[llm_client] attempt {attempt}/{MAX_RETRIES} got HTTP {e.response.status_code} — "
                  f"retrying in {RETRY_WAIT}s...")
            time.sleep(RETRY_WAIT)

    raise RuntimeError(f"OptGPT failed after {MAX_RETRIES} attempts. Last error: {last_error}")
