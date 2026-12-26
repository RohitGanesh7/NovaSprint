def identify_automation_candidates(test_cases: dict, rules: dict) -> list:
    candidates = []
    for case in test_cases.get("cases", []):
        if rules.get("high_priority") and case.get("priority") == "High":
            candidates.append(case)
        if rules.get("repeatable") and "repeatable" in case.get("tags", []):
            candidates.append(case)
    return candidates
