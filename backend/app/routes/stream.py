import asyncio
from fastapi import APIRouter, Request
from fastapi.responses import StreamingResponse
from .. import events

router = APIRouter(prefix="/api", tags=["stream"])


@router.get("/stream")
async def stream(request: Request):
    """Server-Sent Events: sends a message whenever builds or waivers change."""

    async def gen():
        last = events.version
        yield "data: connected\n\n"
        ticks = 0
        while True:
            if await request.is_disconnected():
                break
            if events.version != last:
                last = events.version
                yield f"data: {last}\n\n"
            elif ticks % 30 == 0:
                yield ": ping\n\n"  # keep the connection alive
            ticks += 1
            await asyncio.sleep(0.5)

    return StreamingResponse(
        gen(), media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
