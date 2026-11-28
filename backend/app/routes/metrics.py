"""Project B: DORA metrics computed from the builds table."""
from datetime import datetime, timedelta, timezone
from statistics import mean
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session
from ..db import get_db
from ..models import Build

router = APIRouter(prefix="/api/metrics", tags=["metrics"])


@router.get("/dora")
def dora(days: int = 30, db: Session = Depends(get_db)):
    since = datetime.now(timezone.utc) - timedelta(days=days)
    builds = db.scalars(
        select(Build).where(Build.started_at >= since).order_by(Build.started_at)
    ).all()

    deploys = [b for b in builds if b.deployed]
    # Deployment frequency: deploys per day
    freq = round(len(deploys) / days, 2)

    # Lead time (proxy): average build duration in minutes
    durations = [
        (b.finished_at - b.started_at).total_seconds() / 60
        for b in builds
        if b.finished_at
    ]
    lead_time = round(mean(durations), 1) if durations else 0.0

    # Change failure rate: share of builds that failed or were blocked
    bad = [b for b in builds if b.status == "failed" or b.verdict == "block"]
    cfr = round(100 * len(bad) / len(builds), 1) if builds else 0.0

    # MTTR: time from a bad build to the next good build on the same repo
    recoveries: list[float] = []
    open_failures: dict[str, datetime] = {}
    for b in builds:
        is_bad = b.status == "failed" or b.verdict == "block"
        if is_bad:
            open_failures.setdefault(b.repo, b.started_at)
        elif b.repo in open_failures:
            recoveries.append((b.started_at - open_failures.pop(b.repo)).total_seconds() / 3600)
    mttr = round(mean(recoveries), 1) if recoveries else 0.0

    # Daily series for charts
    series: dict[str, dict] = {}
    for b in builds:
        day = b.started_at.date().isoformat()
        s = series.setdefault(day, {"day": day, "builds": 0, "blocked": 0})
        s["builds"] += 1
        s["blocked"] += 1 if b.verdict == "block" else 0

    return {
        "window_days": days,
        "deployment_frequency_per_day": freq,
        "lead_time_minutes": lead_time,
        "change_failure_rate_pct": cfr,
        "mttr_hours": mttr,
        "series": list(series.values()),
    }
