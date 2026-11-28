from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload
from ..db import get_db
from ..models import Build, Finding
from ..schemas import BuildOut
from ..serialize import build_out

router = APIRouter(prefix="/api", tags=["builds"])


@router.get("/builds", response_model=list[BuildOut])
def list_builds(limit: int = 50, db: Session = Depends(get_db)):
    q = (
        select(Build)
        .options(selectinload(Build.findings).selectinload(Finding.waiver))
        .order_by(Build.started_at.desc())
        .limit(limit)
    )
    return [build_out(b) for b in db.scalars(q).all()]


@router.get("/builds/{build_id}", response_model=BuildOut)
def get_build(build_id: int, db: Session = Depends(get_db)):
    build = db.get(
        Build, build_id,
        options=[selectinload(Build.findings).selectinload(Finding.waiver)],
    )
    if not build:
        raise HTTPException(404, "Build not found")
    return build_out(build)
