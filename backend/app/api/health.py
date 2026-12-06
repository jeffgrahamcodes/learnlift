from fastapi import APIRouter

router = APIRouter()


@router.get("/health")
async def health() -> dict[str, str]:
    """Wakes the server (spec E1). No rate limit and no call to OpenAI."""
    return {"status": "ok"}
