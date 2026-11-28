from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload
from .. import events
from ..db import get_db
from ..models import Finding, Waiver
from ..policy import evaluate
from ..schemas import WaiverIn, WaiverListItem

router = APIRouter(prefix="/api", tags=["waivers"])


def _item(w: Waiver) -> WaiverListItem:
    f = w.finding
    return WaiverListItem(
        id=w.id, status=w.status, reason=w.reason, requested_by=w.requested_by,
        approved_by=w.approved_by, expires_at=w.expires_at, finding_id=f.id,
        finding_title=f.title, severity=f.severity, build_id=f.build_id, repo=f.build.repo,
    )


@router.get("/waivers", response_model=list[WaiverListItem])
def list_waivers(status: str | None = None, db: Session = Depends(get_db)):
    q = (
        select(Waiver)
        .options(selectinload(Waiver.finding).selectinload(Finding.build))
        .order_by(Waiver.id.desc())
    )
    if status:
        q = q.where(Waiver.status == status)
    return [_item(w) for w in db.scalars(q).all()]


@router.post("/findings/{finding_id}/waiver")
def request_waiver(finding_id: int, body: WaiverIn, db: Session = Depends(get_db)):
    finding = db.get(Finding, finding_id)
    if not finding:
        raise HTTPException(404, "Finding not found")
    expires = datetime.now(timezone.utc) + timedelta(days=body.days_valid)
    w = finding.waiver
    if w and w.status != "rejected":
        raise HTTPException(409, "A waiver already exists for this finding")
    if w:  # re-request after a rejection
        w.reason, w.requested_by, w.expires_at = body.reason, body.requested_by, expires
        w.status, w.approved_by = "pending", None
    else:
        w = Waiver(finding_id=finding_id, reason=body.reason,
                   requested_by=body.requested_by, expires_at=expires)
        db.add(w)
    db.commit()
    events.bump()
    return {"id": w.id, "status": w.status}


def _load_pending(waiver_id: int, db: Session) -> Waiver:
    w = db.get(Waiver, waiver_id)
    if not w:
        raise HTTPException(404, "Waiver not found")
    if w.status != "pending":
        raise HTTPException(409, f"Waiver is already {w.status}")
    return w


@router.post("/waivers/{waiver_id}/approve")
def approve_waiver(waiver_id: int, approver: str, db: Session = Depends(get_db)):
    w = _load_pending(waiver_id, db)
    if w.requested_by == approver:  # separation of duties
        raise HTTPException(403, "Requester cannot approve their own waiver")
    w.status, w.approved_by = "approved", approver
    w.finding.waived = True

    build = w.finding.build
    v = evaluate(build.findings)
    build.verdict, build.risk_score = v.result, v.risk_score
    build.deployed = v.result == "pass" and build.status == "success" and build.branch == "main"
    db.commit()
    events.bump()
    return {"status": w.status, "build_verdict": build.verdict}


@router.post("/waivers/{waiver_id}/reject")
def reject_waiver(waiver_id: int, approver: str, db: Session = Depends(get_db)):
    w = _load_pending(waiver_id, db)
    w.status, w.approved_by = "rejected", approver
    db.commit()
    events.bump()
    return {"status": w.status}
