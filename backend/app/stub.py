"""Stand-in AI for tests and local UI work (AI_STUB=true).

Writing that contains a marker gets that result:
[stub:flagged], [stub:self_harm], [stub:concern], [stub:not_writing], [stub:write_for_me]
and [stub:fail] (coach_unavailable). Anything else gets valid feedback that quotes the
writing's first four words and, when a previous fix is sent, says it's partly fixed.
"""

from app.coach import GRADE_NAMES, CoachResult, CoachUnavailable
from app.moderation import Verdict
from app.schemas import CoachReply, Strength

MODEL_KINDS = ("concern", "not_writing", "write_for_me")


async def moderate(texts: list[str]) -> Verdict:
    joined = "\n".join(texts)
    if "[stub:self_harm]" in joined:
        return "self_harm"
    if "[stub:flagged]" in joined:
        return "flagged"
    return "ok"


async def coach(text: str, grade: int, previous_fix: str | None) -> CoachResult:
    if "[stub:fail]" in text:
        raise CoachUnavailable()
    for kind in MODEL_KINDS:
        if f"[stub:{kind}]" in text:
            reply = CoachReply(
                kind=kind,
                whats_working=[],
                one_thing_to_fix="Not feedback.",
                next_step="Not feedback.",
                previous_fix="none",
            )
            return CoachResult(reply=reply, attempts=1)

    quote = " ".join(text.split()[:4])
    fix = "Your paragraph needs one more detail that shows the reader what you mean."
    if previous_fix is not None:
        fix = "You partly took care of the last fix. " + fix
    reply = CoachReply(
        kind="feedback",
        whats_working=[
            Strength(
                quote=quote,
                why="This opening tells the reader right away what your paragraph is about.",
            )
        ],
        one_thing_to_fix=fix,
        next_step=(
            "Add one sentence with a detail the reader can picture, the way a strong "
            f"{GRADE_NAMES[grade]} grade paragraph does."
        ),
        previous_fix="none" if previous_fix is None else "partly",
    )
    return CoachResult(reply=reply, attempts=1)
