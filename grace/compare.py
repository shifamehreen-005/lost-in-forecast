"""The judge: compares what Grace understood with the right answer. Plain code, no AI."""

from typing import get_args

from grace import GraceAnswer

# What the advisor is told for each verdict.
MESSAGES = {
    "match": "Grace understood. She expects the right season, and knows it is not certain.",
    "wrong_direction": "Grace expects the wrong kind of season.",
    "too_certain": "Grace expects the right season, but thinks it is certain.",
    "unsure": "Grace is not sure what to expect.",
    "wrong_fact": "Grace expects the right season, but the advisor told her something the report does not say.",
}


def _check_allowed(field: str, value: str) -> None:
    allowed = get_args(GraceAnswer.model_fields[field].annotation)
    if value not in allowed:
        raise ValueError(f"{field} must be one of {allowed}, not {value!r}")


def compare(expects: str, how_sure: str, key: dict) -> str:
    """Return one verdict. The order matters: the first problem found is the one reported."""
    _check_allowed("expects", expects)
    _check_allowed("how_sure", how_sure)

    if key["expects"] == "unsure":  # the report leans no way, so "I can't tell" is the right answer
        if "unsure" in (expects, how_sure):
            return "match"
        if expects not in key.get("also", []):  # its words may still name two, such as "usual, or less"
            return "wrong_direction"
        return "too_certain" if how_sure == "certain" else "match"
    if expects == "unsure":
        return "unsure"
    if expects != key["expects"] and expects not in key.get("also", []):  # some reports say "usual, or more"
        return "wrong_direction"
    if how_sure == key["how_sure"]:
        return "match"
    # Right direction, wrong certainty. Our forecasts are chances, so the key is "likely".
    return "too_certain" if how_sure == "certain" else "unsure"
