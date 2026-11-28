from datetime import datetime, timezone
from sqlalchemy import String, Integer, Float, ForeignKey, Text, Boolean
from sqlalchemy.orm import Mapped, mapped_column, relationship
from .db import Base, UTCDateTime
from .policy import evaluate


def now():
    return datetime.now(timezone.utc)


class Build(Base):
    __tablename__ = "builds"
    id: Mapped[int] = mapped_column(primary_key=True)
    repo: Mapped[str] = mapped_column(String(200), index=True)
    commit_sha: Mapped[str] = mapped_column(String(40), index=True)
    branch: Mapped[str] = mapped_column(String(100), default="main")
    author: Mapped[str] = mapped_column(String(100), default="unknown")
    files_changed: Mapped[int] = mapped_column(Integer, default=0)
    lines_changed: Mapped[int] = mapped_column(Integer, default=0)
    status: Mapped[str] = mapped_column(String(20), default="success")  # success|failed
    verdict: Mapped[str] = mapped_column(String(20), default="pending")  # pass|block|pending
    risk_score: Mapped[float] = mapped_column(Float, default=0.0)
    started_at: Mapped[datetime] = mapped_column(UTCDateTime, default=now)
    finished_at: Mapped[datetime | None] = mapped_column(UTCDateTime, nullable=True)
    deployed: Mapped[bool] = mapped_column(Boolean, default=False)

    findings: Mapped[list["Finding"]] = relationship(
        back_populates="build", cascade="all, delete-orphan"
    )

    @property
    def reasons(self) -> list[str]:
        """Why the policy blocks this build (empty if it passes)."""
        return evaluate(self.findings).reasons


class Finding(Base):
    __tablename__ = "findings"
    id: Mapped[int] = mapped_column(primary_key=True)
    build_id: Mapped[int] = mapped_column(ForeignKey("builds.id"), index=True)
    tool: Mapped[str] = mapped_column(String(20))  # gitleaks|trivy|semgrep
    category: Mapped[str] = mapped_column(String(20))  # secret|dependency|code
    severity: Mapped[str] = mapped_column(String(10))  # critical|high|medium|low
    title: Mapped[str] = mapped_column(String(300))
    location: Mapped[str] = mapped_column(String(300), default="")
    waived: Mapped[bool] = mapped_column(Boolean, default=False)

    build: Mapped[Build] = relationship(back_populates="findings")
    waiver: Mapped["Waiver | None"] = relationship(back_populates="finding", uselist=False)


class Waiver(Base):
    __tablename__ = "waivers"
    id: Mapped[int] = mapped_column(primary_key=True)
    finding_id: Mapped[int] = mapped_column(ForeignKey("findings.id"), unique=True)
    reason: Mapped[str] = mapped_column(Text)
    requested_by: Mapped[str] = mapped_column(String(100))
    expires_at: Mapped[datetime] = mapped_column(UTCDateTime)
    status: Mapped[str] = mapped_column(String(20), default="pending")  # pending|approved|rejected
    approved_by: Mapped[str | None] = mapped_column(String(100), nullable=True)

    finding: Mapped[Finding] = relationship(back_populates="waiver")
