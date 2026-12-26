from llm_client import query_llm

def extract_requirements(chunks: list) -> dict:
    combined = "\n\n---\n\n".join(chunks)
    prompt = f"""
You are a business analyst. Extract all epics, features, and user stories from the document below.

Return ONLY a valid JSON object (no markdown fences, no extra text) with this exact structure:
{{
  "epics": [
    {{
      "id": "E1",
      "title": "Epic title",
      "description": "Brief description",
      "features": [
        {{
          "id": "F1.1",
          "title": "Feature title",
          "description": "Brief description",
          "stories": [
            {{
              "id": "S1.1.1",
              "title": "Story title",
              "as_a": "user type",
              "i_want": "goal",
              "so_that": "reason/value",
              "acceptance_criteria": ["criterion 1", "criterion 2"],
              "priority": "High"
            }}
          ]
        }}
      ]
    }}
  ]
}}

Document:
{combined}
"""
    result = query_llm(prompt, max_tokens=4000)
    return {"raw": result}
