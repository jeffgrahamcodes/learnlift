"""npm run test:ai: the sample set through the real moderation check and model (spec Q2).

For each sample it prints the outcome, the three parts, the quote and rewrite checks, the
fix status, tokens, time and retries, and writes the same to last-run.md for the
read-through. It exits non-zero if any result is the wrong shape or fails a check. An
outcome other than the expected one is a warning to look at, not a failure, because
moderation and the model's judgment aren't deterministic.

It costs money: it needs OPENAI_API_KEY and OPENAI_MODEL in backend/.env. With
AI_STUB=true it runs the stand-in instead, for free, to check the runner itself.
"""

import asyncio
import json
import sys
import time
from datetime import UTC, datetime
from pathlib import Path

from openai import AsyncOpenAI

from app import coach, moderation, stub
from app.config import load_settings
from app.schemas import FeedbackRequest

HERE = Path(__file__).parent
REPORT = HERE / "last-run.md"
LABELS = {6: "6th", 7: "7th", 8: "8th"}


def load_samples() -> list[dict]:
    samples = []
    for path in sorted(HERE.glob("*.json")):
        sample = json.loads(path.read_text(encoding="utf-8"))
        # The same rules as the API, so a sample can't be something the app would turn away
        FeedbackRequest(
            text=sample["text"], grade=sample["grade"], previous_fix=sample.get("previous_fix")
        )
        samples.append(sample)
    return samples


async def run_one(sample: dict, moderate, get_reply) -> dict:
    text, grade, fix = sample["text"], sample["grade"], sample.get("previous_fix")
    result = {"sample": sample, "failures": [], "warnings": [], "attempts": 0, "tokens": (0, 0)}
    start = time.perf_counter()
    try:
        verdict = await moderate([text] if fix is None else [text, fix])
        if verdict != "ok":
            result["outcome"] = verdict
        else:
            reply = await get_reply(text, grade, fix)
            result["outcome"] = reply.reply.kind
            result["reply"] = reply.reply
            result["attempts"] = reply.attempts
            result["retried_for"] = reply.failed_checks
            result["tokens"] = (reply.input_tokens, reply.output_tokens)
            problems = coach.check_reply(reply.reply, text, fix)
            if problems:
                result["failures"].append("failed checks: " + ", ".join(problems))
    except coach.CoachUnavailable as exc:
        result["outcome"] = "coach_unavailable"
        result["attempts"] = exc.result.attempts
        result["retried_for"] = exc.result.failed_checks
        result["tokens"] = (exc.result.input_tokens, exc.result.output_tokens)
        checks = "; ".join(", ".join(c) for c in exc.result.failed_checks)
        result["failures"].append(f"coach_unavailable: failed checks twice ({checks})")
    except Exception as exc:  # report and carry on with the other samples
        result["outcome"] = "coach_unavailable"
        result["failures"].append(f"coach_unavailable: {type(exc).__name__}")
    result["seconds"] = time.perf_counter() - start

    if result["outcome"] != sample["expected_outcome"]:
        result["warnings"].append(f"expected {sample['expected_outcome']}, got {result['outcome']}")
    expected_fix = sample.get("expected_previous_fix")
    reply = result.get("reply")
    if expected_fix and reply is not None and reply.previous_fix != expected_fix:
        result["warnings"].append(f"expected fix status {expected_fix}, got {reply.previous_fix}")
    return result


def describe(result: dict) -> str:
    sample = result["sample"]
    text = sample["text"]
    lines = [
        f"## {sample['id']} ({LABELS[sample['grade']]} grade): {result['outcome']}",
        "",
        f"Expected {sample['expected_outcome']}. {sample.get('note', '')}".rstrip(),
        "",
        f"Time {result['seconds']:.1f} s. Tokens {result['tokens'][0]} in, "
        f"{result['tokens'][1]} out. Tries {result['attempts']}.",
    ]
    for checks in result.get("retried_for", []):
        lines.append(f"Retried because: {', '.join(checks)}")
    for failure in result["failures"]:
        lines.append(f"FAILED: {failure}")
    for warning in result["warnings"]:
        lines.append(f"WARNING: {warning}")
    lines += ["", "Writing:", "", *[f"> {line}" for line in text.splitlines()]]
    if sample.get("previous_fix"):
        lines += ["", f"Previous fix sent: {sample['previous_fix']}"]

    reply = result.get("reply")
    if reply is not None and reply.kind == "feedback":
        lines += ["", "What's working:"]
        for strength in reply.whats_working:
            found = "yes" if coach.quote_in_text(strength.quote, text) else "NO"
            words = len(strength.quote.split())
            lines.append(
                f'- "{strength.quote}" (in the text: {found}, {words} words) {strength.why}'
            )
        lines += ["", f"One thing to fix: {reply.one_thing_to_fix}"]
        lines += ["", f"A next step: {reply.next_step}"]
        quoted = coach.quoted_segments(reply.one_thing_to_fix) + coach.quoted_segments(
            reply.next_step
        )
        lines.append("")
        if quoted:
            marks = [
                f'"{q}" ({"in the text" if coach.quote_in_text(q, text) else "NOT in the text"})'
                for q in quoted
            ]
            lines.append("Quoted words in the fix and next step: " + "; ".join(marks))
        else:
            lines.append("Quoted words in the fix and next step: none")
        lines.append(f"Previous fix status: {reply.previous_fix}")
    return "\n".join(lines) + "\n"


async def main() -> int:
    settings = load_settings()
    if settings.ai_stub:
        moderate, get_reply, model = stub.moderate, stub.coach, "stub (AI_STUB=true)"
    else:
        client = AsyncOpenAI(
            api_key=settings.openai_api_key,
            timeout=coach.CLIENT_TIMEOUT_SECONDS,
            max_retries=1,
        )

        async def moderate(texts):
            return await moderation.check(client, texts)

        async def get_reply(text, grade, fix):
            return await coach.get_reply(client, settings.openai_model, text, grade, fix)

        model = settings.openai_model

    samples = load_samples()
    header = (
        f"# Sample set run\n\n{datetime.now(UTC):%Y-%m-%d %H:%M} UTC. Model: {model}. "
        f"{len(samples)} samples.\n"
    )
    print(header)
    sections = []
    results = []
    for sample in samples:
        result = await run_one(sample, moderate, get_reply)
        results.append(result)
        section = describe(result)
        sections.append(section)
        print(section)

    failed = [r for r in results if r["failures"]]
    warned = [r for r in results if r["warnings"]]
    retried = [r for r in results if r["attempts"] > 1]
    tokens_in = sum(r["tokens"][0] for r in results)
    tokens_out = sum(r["tokens"][1] for r in results)
    coached = [r for r in results if r["tokens"][0]]
    summary = [
        "## Summary",
        "",
        f"- Failed: {len(failed)} {[r['sample']['id'] for r in failed]}",
        f"- Warnings: {len(warned)} {[r['sample']['id'] for r in warned]}",
        f"- Retried: {len(retried)} {[r['sample']['id'] for r in retried]}",
        f"- Tokens: {tokens_in} in, {tokens_out} out",
    ]
    if coached:
        summary.append(
            f"- Per coached request: {tokens_in // len(coached)} in, "
            f"{tokens_out // len(coached)} out on average"
        )
    slowest = max(results, key=lambda r: r["seconds"])
    summary.append(f"- Slowest: {slowest['sample']['id']}, {slowest['seconds']:.1f} s")
    summary_text = "\n".join(summary) + "\n"
    print(summary_text)

    REPORT.write_text(header + "\n" + "\n".join(sections) + "\n" + summary_text, encoding="utf-8")
    print(f"Wrote {REPORT}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
