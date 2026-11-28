"""Demo-only helper so the dashboard can send sample builds with one click."""
import secrets
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..db import get_db
from ..schemas import BuildIn, BuildOut, FindingIn
from .ingest import create_build

router = APIRouter(prefix="/api/demo", tags=["demo"])

SAMPLES = {
    "clean": [],
    "leak": [FindingIn(tool="gitleaks", category="secret", severity="critical",
                       title="AWS access key in config.py", location="config.py:12")],
    "vuln": [FindingIn(tool="trivy", category="dependency", severity="critical",
                       title="CVE-2024-3094 in xz-utils", location="Dockerfile"),
             FindingIn(tool="semgrep", category="code", severity="medium",
                       title="Use of eval()", location="utils/parse.py:9")],
}


@router.post("/build", response_model=BuildOut)
def demo_build(kind: str = "clean", author: str = "aryan", db: Session = Depends(get_db)):
    if kind not in SAMPLES:
        raise HTTPException(400, "kind must be clean, leak or vuln")
    payload = BuildIn(
        repo="demo/shop", commit_sha=secrets.token_hex(4), author=author,
        files_changed=3, lines_changed=120, findings=SAMPLES[kind],
    )
    return create_build(payload, db)
