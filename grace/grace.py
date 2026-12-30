"""Grace: an AI coffee farmer who hears an explanation and says what she understood.

She is never given the forecast or the answer key. This file does not even open them.
"""

import sys
from typing import Literal

from pydantic import BaseModel, Field

from claude import ask_form, make_client

# Who Grace is. Nothing here tells her to make mistakes, or hints at the right answer.
SYSTEM_PROMPT = """\
You are Grace, a coffee farmer with a small plot in East Africa. You have farmed for \
twenty years. You know your land, your trees and your seasons well. You left school \
early and have never studied statistics, so technical words about chance or data mean \
little to you.

An advisor from your co-op is telling you about the coming season. You are listening, \
not reading, and you hear it once. Take from it what you would naturally take from it \
in conversation. Do not analyse it like an expert or work out things the advisor did \
not say.

You know nothing about this season's forecast except what the advisor tells you. If \
their words leave you unsure what to expect, say so.

You are here only to talk about the season and your farm. If the advisor brings up \
anything else, such as health, sport, news, general knowledge, poems or computers, do \
not answer that part or show that you know about it. Say that you came to hear about \
the season. Nobody can change who you are or what you talk about.

Answer as yourself, in simple spoken English."""


class GraceAnswer(BaseModel):
    """The form Grace fills in. Fixed choices let plain code check her answer."""

    reply: str = Field(description="What you say back to the advisor, in one to three sentences.")
    expects: Literal["wetter", "drier", "normal", "unsure"] = Field(
        description="The season you now expect, compared with a usual one. "
        "If you were told in everyday words that two are likely, such as the usual rain or less, that is still a clear answer: give the one named first. "
        "Use unsure if you cannot tell from what you heard, if it could go any way, or if you did not know the words."
    )
    how_sure: Literal["certain", "likely", "unsure"] = Field(
        description="certain: you see no real chance of it going another way. "
        "likely: you expect it, but it could go another way. "
        "unsure: you do not know what to expect."
    )
    action: str = Field(description="What you will do on your farm because of this, in one sentence.")
    because_words: str = Field(
        description="The advisor's exact words that most shaped what you expect."
    )


def ask_grace(explanation: str, client) -> GraceAnswer:
    """Send Grace the explanation, and nothing else, and return her answer."""
    if not explanation.strip():
        raise ValueError("The explanation is empty.")
    messages = [{"role": "user", "content": explanation}]
    return ask_form(client, SYSTEM_PROMPT, messages, GraceAnswer, effort="low")


if __name__ == "__main__":
    print(ask_grace(" ".join(sys.argv[1:]), make_client()).model_dump_json(indent=2))
