from llm_client import query_llm

def create_sprint_plan(requirements_json: str) -> dict:
    prompt = f"""
    Based on these requirements, create a sprint plan with:
    - Sprint number
    - Assigned epics/features/stories
    - Estimated effort
    - Dependencies
    Return JSON.
    Requirements:
    {requirements_json}
    """
    return query_llm(prompt)
