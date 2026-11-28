from dataclasses import dataclass
from datetime import datetime, timezone

SEVERITY_WEIGHT = {"critical": 10, "high": 5, "medium": 2, "low": 0.5}

# Policy as data: easy to edit, later load from YAML/DB per repo
DEFAULT_POLICY = {
    "block_on_secrets": True,
    "max_critical": 0,
    "max_high": 3,
}


@dataclass
class Verdict:
    result: str  # pass | block
    risk_score: float
    reasons: list[str]


def is_waived(f) -> bool:
    """A finding counts as waived only while its approved waiver has not expired."""
    if not f.waived:
        return False
    w = getattr(f, "waiver", None)
    if w is None or w.expires_at is None:
        return True
    exp = w.expires_at
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    return exp > datetime.now(timezone.utc)


def evaluate(findings, policy: dict = DEFAULT_POLICY) -> Verdict:
    """findings: iterable of objects with .severity, .category, .waived"""
    active = [f for f in findings if not is_waived(f)]
    reasons: list[str] = []

    secrets = [f for f in active if f.category == "secret"]
    critical = [f for f in active if f.severity == "critical"]
    high = [f for f in active if f.severity == "high"]

    if policy["block_on_secrets"] and secrets:
        reasons.append(f"{len(secrets)} exposed secret(s) detected")
    if len(critical) > policy["max_critical"]:
        reasons.append(f"{len(critical)} critical finding(s) (allowed: {policy['max_critical']})")
    if len(high) > policy["max_high"]:
        reasons.append(f"{len(high)} high finding(s) (allowed: {policy['max_high']})")

    score = min(100.0, sum(SEVERITY_WEIGHT.get(f.severity, 0) for f in active))
    return Verdict("block" if reasons else "pass", score, reasons)
