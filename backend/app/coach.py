"""The coach: one structured-output call, reply checks and one retry (spec F1 to F7, S5).

Nothing in this module logs or raises with the student's writing, the previous fix or
the model's reply in it. Check failures are named, never quoted.
"""

import re
from dataclasses import dataclass, field
from pathlib import Path

from openai import AsyncOpenAI

from app.schemas import CoachReply

PROMPT = (Path(__file__).parent / "prompts" / "coach.md").read_text(encoding="utf-8")
GRADE_NAMES = {6: "6th", 7: "7th", 8: "8th"}

MAX_PART = 600
# Per OpenAI call, with one SDK retry (spec "Request flow")
CLIENT_TIMEOUT_SECONDS = 20
MAX_QUOTE_WORDS = 20

# Double quotation marks of any style, normalized to a straight one before matching
_DOUBLE_QUOTES = str.maketrans({c: '"' for c in "“”„‟«»″"})
_SINGLE_QUOTES = str.maketrans({c: "'" for c in "‘’‚‛′"})
_WHITESPACE = re.compile(r"\s+")
_TRAILING_PUNCTUATION = ".,;:!?"


@dataclass
class CoachResult:
    reply: CoachReply | None = None
    attempts: int = 0
    input_tokens: int = 0
    output_tokens: int = 0
    failed_checks: list[list[str]] = field(default_factory=list)


class CoachUnavailable(Exception):
    """The reply failed the checks twice. Carries check names and counts only."""

    def __init__(self, result: CoachResult | None = None):
        super().__init__("coach reply failed checks")
        self.result = result or CoachResult()


def instructions(grade: int) -> str:
    return PROMPT.replace("{grade_name}", GRADE_NAMES[grade])


def user_message(text: str, previous_fix: str | None) -> str:
    message = f"<writing>\n{text}\n</writing>"
    if previous_fix is not None:
        message += f"\n\n<previous_fix>\n{previous_fix}\n</previous_fix>"
    return message


def _normalize(text: str) -> str:
    """Ignore case, spacing and the style of quotation marks."""
    text = text.translate(_DOUBLE_QUOTES).translate(_SINGLE_QUOTES)
    return _WHITESPACE.sub(" ", text).strip().casefold()


def quote_in_text(quote: str, text: str) -> bool:
    haystack = _normalize(text)
    needle = _normalize(quote).strip("\"' ")
    if not needle:
        return False
    if needle in haystack:
        return True
    # Models often add end punctuation to a quote taken from mid-sentence
    trimmed = needle.rstrip(_TRAILING_PUNCTUATION).rstrip()
    return bool(trimmed) and trimmed in haystack


def quoted_segments(text: str) -> list[str]:
    """Words the coach put in quotation marks.

    Straight and curly double quotes count. Curly single quotes count only when they
    don't sit between letters, so apostrophes (don't, it's) aren't read as quotes.
    Straight single quotes are always treated as apostrophes (plan risk 5).
    """
    segments = re.findall(r'"([^"]*)"', text.translate(_DOUBLE_QUOTES))

    i = 0
    while i < len(text):
        if text[i] == "‘" and (i == 0 or not text[i - 1].isalpha()):
            end = i + 1
            while end < len(text):
                if text[end] == "’":
                    before = text[end - 1].isalpha()
                    after = end + 1 < len(text) and text[end + 1].isalpha()
                    if not (before and after):
                        break
                end += 1
            if end < len(text):
                segments.append(text[i + 1 : end])
                i = end
        i += 1
    return [s for s in segments if s.strip()]


def check_reply(reply: CoachReply, text: str, previous_fix: str | None) -> list[str]:
    """Names of the checks a feedback reply fails. Empty means it can be used."""
    if reply.kind != "feedback":
        return []
    problems: list[str] = []

    if not 1 <= len(reply.whats_working) <= 2:
        problems.append("strength_count")
    for strength in reply.whats_working:
        words = len(strength.quote.split())
        if not 1 <= words <= MAX_QUOTE_WORDS:
            problems.append("quote_length")
        if not quote_in_text(strength.quote, text):
            problems.append("quote_not_in_text")

    parts = [s.why for s in reply.whats_working] + [reply.one_thing_to_fix, reply.next_step]
    if any(not part.strip() for part in parts):
        problems.append("empty_part")
    if any(len(part) > MAX_PART for part in parts):
        problems.append("part_too_long")

    for part in (reply.one_thing_to_fix, reply.next_step):
        if any(not quote_in_text(q, text) for q in quoted_segments(part)):
            problems.append("quoted_rewrite")
            break

    sent_fix = previous_fix is not None
    if sent_fix == (reply.previous_fix == "none"):
        problems.append("previous_fix_status")

    return sorted(set(problems))


async def get_reply(
    client: AsyncOpenAI, model: str, text: str, grade: int, previous_fix: str | None
) -> CoachResult:
    """Ask the coach, check the reply and ask once more if it fails. Raises
    CoachUnavailable after two failed replies; API errors and timeouts propagate."""
    result = CoachResult()
    for attempt in (1, 2):
        response = await client.responses.parse(
            model=model,
            instructions=instructions(grade),
            input=user_message(text, previous_fix),
            text_format=CoachReply,
            store=False,
        )
        result.attempts = attempt
        if response.usage is not None:
            result.input_tokens += response.usage.input_tokens
            result.output_tokens += response.usage.output_tokens
        reply = response.output_parsed
        problems = ["no_reply"] if reply is None else check_reply(reply, text, previous_fix)
        if not problems:
            result.reply = reply
            return result
        result.failed_checks.append(problems)
    raise CoachUnavailable(result)
