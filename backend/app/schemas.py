from datetime import datetime
from pydantic import BaseModel, Field


class FindingIn(BaseModel):
    tool: str
    category: str
    severity: str = Field(pattern="^(critical|high|medium|low)$")
    title: str
    location: str = ""


class BuildIn(BaseModel):
    repo: str
    commit_sha: str
    branch: str = "main"
    author: str = "unknown"
    files_changed: int = 0
    lines_changed: int = 0
    status: str = "success"
    findings: list[FindingIn] = []


class WaiverOut(BaseModel):
    id: int
    status: str
    reason: str
    requested_by: str
    approved_by: str | None = None
    expires_at: datetime
    model_config = {"from_attributes": True}


class FindingOut(FindingIn):
    id: int
    waived: bool
    waiver: WaiverOut | None = None
    model_config = {"from_attributes": True}


class BuildOut(BaseModel):
    id: int
    repo: str
    commit_sha: str
    branch: str
    author: str
    status: str
    verdict: str
    risk_score: float
    started_at: datetime
    deployed: bool
    reasons: list[str] = []
    findings: list[FindingOut] = []
    model_config = {"from_attributes": True}


class WaiverIn(BaseModel):
    reason: str = Field(min_length=3)
    requested_by: str
    days_valid: int = Field(default=14, ge=1, le=90)


class WaiverListItem(WaiverOut):
    finding_id: int
    finding_title: str
    severity: str
    build_id: int
    repo: str
