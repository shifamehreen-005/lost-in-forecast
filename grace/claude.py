"""The one place that talks to Claude. Grace and the coach both use it."""

from pathlib import Path

import anthropic
from pydantic import BaseModel

MODEL = "claude-opus-5-6"
ENV_FILE = Path(__file__).parent / ".env"  # private, kept out of git


class AnswerError(Exception):
    """Claude gave no usable answer."""


def make_client(env_file: Path = ENV_FILE) -> anthropic.Anthropic:
    """Connect to Claude with this project's own key. Never uses the key set on the Mac."""
    lines = env_file.read_text().splitlines() if env_file.exists() else []
    for line in lines:
        name, _, value = line.partition("=")
        value = value.strip(" \t\"'“”‘’")  # people often save keys in quotes
        if name.strip() == "ANTHROPIC_API_KEY" and value:
            return anthropic.Anthropic(api_key=value)
    raise SystemExit(f"No key found. Save ANTHROPIC_API_KEY in {env_file}")


def ask_form[Form: BaseModel](client, system: str, messages: list[dict], form: type[Form], effort: str, max_tokens: int = 4000) -> Form:
    """Ask Claude to fill in a form, and return it only if the answer is complete."""
    try:
        response = client.messages.parse(
            model=MODEL,
            max_tokens=max_tokens,
            system=system,
            messages=messages,
            output_config={"effort": effort},
            output_format=form,
        )
    except ValueError as error:  # the answer did not fit the form
        raise AnswerError(f"answer did not fit the form: {error}") from error

    # Only trust a finished answer, not one that was refused or cut off.
    if response.stop_reason != "end_turn" or response.parsed_output is None:
        raise AnswerError(f"no usable answer: {response.stop_reason}")
    return response.parsed_output
