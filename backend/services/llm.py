"""Ask the configured model one question and get a JSON object back."""
import json
import re

import anthropic
import httpx

# Models that accept effort and server-side refusal fallbacks.
CURRENT_CLAUDE = ("claude-opus-5", "claude-sonnet-5-5", "claude-sonnet-5-6", "claude-fable-5-1", "claude-fable-5-2")


class AIError(Exception):
    """A message that is safe to show to an administrator."""


def complete_json(config: dict, system: str, user: str, schema: dict) -> dict:
    ask = {"ollama": _ollama, "openai": _openai, "anthropic": _anthropic}.get(config["provider"])
    if not ask:
        raise AIError("AI is turned off")
    try:
        text = ask(config, system, user, schema)
    except httpx.HTTPStatusError as error:
        raise AIError(f"The AI server answered {error.response.status_code}. Check the model name and address.")
    except httpx.HTTPError:
        raise AIError("Could not reach the AI server. Check the address, and that this server can connect to it.")
    except anthropic.AuthenticationError:
        raise AIError("Claude rejected the API key")
    except anthropic.NotFoundError:
        raise AIError("Claude does not know that model name")
    except anthropic.APIStatusError as error:
        raise AIError(f"Claude answered {error.status_code}")
    except anthropic.APIConnectionError:
        raise AIError("Could not reach Claude")
    return parse_json(text)


def complete_text(config: dict, prompt: str, max_tokens: int = 4000) -> str:
    """Plain text in, plain text out: used to read requirement documents."""
    messages = [{"role": "user", "content": prompt}]
    try:
        if config["provider"] == "anthropic":
            client = anthropic.Anthropic(api_key=config["api_key"] or None, timeout=300, max_retries=1)
            request = {"model": config["model"], "max_tokens": max(max_tokens, 16000), "messages": messages}
            if config["model"].startswith(CURRENT_CLAUDE):
                request.update(betas=["server-side-fallback-2026-07-01"], fallbacks="default",
                               output_config={"effort": "medium"})
            response = client.beta.messages.create(**request)
            if response.stop_reason != "end_turn":
                raise AIError(f"Claude gave no usable answer ({response.stop_reason})")
            return "".join(block.text for block in response.content if block.type == "text")
        if config["provider"] == "ollama":
            response = httpx.post(f"{config['base_url'].rstrip('/')}/api/chat", timeout=300, json={
                "model": config["model"], "messages": messages, "stream": False, "think": False,
                "options": {"temperature": 0, "num_ctx": 16384}})
            response.raise_for_status()
            text = response.json()["message"]["content"]
        elif config["provider"] == "openai":
            headers = {"Authorization": f"Bearer {config['api_key']}"} if config["api_key"] else {}
            response = httpx.post(f"{config['base_url'].rstrip('/')}/chat/completions", headers=headers,
                                  timeout=300, json={"model": config["model"], "messages": messages})
            response.raise_for_status()
            text = response.json()["choices"][0]["message"]["content"]
        else:
            raise AIError("AI is turned off")
    except httpx.HTTPStatusError as error:
        raise AIError(f"The AI server answered {error.response.status_code}. Check the key and model name.")
    except httpx.HTTPError:
        raise AIError("Could not reach the AI server")
    except anthropic.AuthenticationError:
        raise AIError("Claude rejected the API key")
    except anthropic.APIError:
        raise AIError("Claude could not answer. Check the key and model name.")
    except (ValueError, KeyError, IndexError, TypeError):
        raise AIError("The AI server's answer could not be read")
    return re.sub(r"<think>.*?</think>", "", text or "", flags=re.S).strip()


def parse_json(text: str) -> dict:
    text = re.sub(r"<think>.*?</think>", "", text or "", flags=re.S)
    start, end = text.find("{"), text.rfind("}")
    try:
        data = json.loads(text[start:end + 1])
    except ValueError:
        data = None
    if not isinstance(data, dict):
        raise AIError("The model did not answer in the expected format")
    return data


def _messages(system, user):
    return [{"role": "system", "content": system}, {"role": "user", "content": user}]


def _ollama(config, system, user, schema):
    response = httpx.post(
        f"{config['base_url'].rstrip('/')}/api/chat",
        json={
            "model": config["model"], "messages": _messages(system, user), "stream": False,
            "format": schema, "think": False,
            "options": {"temperature": 0, "num_ctx": config.get("num_ctx", 8192)},
        },
        timeout=config.get("timeout", 120),
    )
    response.raise_for_status()
    try:
        return response.json()["message"]["content"]
    except (ValueError, KeyError, TypeError):
        raise AIError("That address did not answer like an Ollama server")


def _openai(config, system, user, schema):
    """Any server with an OpenAI-style /chat/completions endpoint. The address includes /v1."""
    headers = {"Authorization": f"Bearer {config['api_key']}"} if config["api_key"] else {}
    response = httpx.post(
        f"{config['base_url'].rstrip('/')}/chat/completions",
        json={"model": config["model"], **({} if config.get("own") else {"temperature": 0}),
              "messages": _messages(f"{system}\nAnswer with JSON matching this schema: {json.dumps(schema)}", user)},
        headers=headers, timeout=config.get("timeout", 120),
    )
    response.raise_for_status()
    try:
        return response.json()["choices"][0]["message"]["content"]
    except (ValueError, KeyError, IndexError, TypeError):
        raise AIError("That address did not answer like an OpenAI-style server")


def _anthropic(config, system, user, schema):
    client = anthropic.Anthropic(api_key=config["api_key"] or None, timeout=config.get("timeout", 60), max_retries=1)
    request = {
        "model": config["model"], "max_tokens": 16000, "system": system,
        "messages": [{"role": "user", "content": user}],
        "output_config": {"format": {"type": "json_schema", "schema": schema}},
    }
    if config["model"].startswith(CURRENT_CLAUDE):
        request["output_config"]["effort"] = "low"
        request.update(betas=["server-side-fallback-2026-07-01"], fallbacks="default")
    response = client.beta.messages.create(**request)
    if response.stop_reason != "end_turn":
        raise AIError(f"Claude gave no usable answer ({response.stop_reason})")
    return next((block.text for block in reversed(response.content) if block.type == "text"), "")
