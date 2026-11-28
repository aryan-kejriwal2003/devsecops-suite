import os
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy.orm import Session
from .. import events
from ..db import get_db
from ..models import Build, Finding
from ..schemas import BuildIn, BuildOut
from ..policy import evaluate
from ..serialize import build_out

router = APIRouter(prefix="/api/ingest", tags=["ingest"])

API_KEY = os.getenv("API_KEY", "dev-key-change-me")


@router.post("/build", response_model=BuildOut)
def ingest_build(
    payload: BuildIn,
    db: Session = Depends(get_db),
    x_api_key: str = Header(default=""),
):
    if x_api_key != API_KEY:
        raise HTTPException(401, "Invalid API key")

    build = Build(
        **payload.model_dump(exclude={"findings"}),
        finished_at=datetime.now(timezone.utc),
    )
    build.findings = [Finding(**f.model_dump()) for f in payload.findings]

    verdict = evaluate(build.findings)
    build.verdict = verdict.result
    build.risk_score = verdict.risk_score
    build.deployed = verdict.result == "pass" and payload.status == "success" and payload.branch == "main"

    db.add(build)
    db.commit()
    db.refresh(build)
    events.bump()
    return build_out(build)
