from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

from app.policy import evaluate, is_waived


def make(severity="low", category="vuln", waived=False, waiver=None):
    return SimpleNamespace(
        severity=severity, category=category, waived=waived, waiver=waiver
    )


def future(days=1):
    return datetime.now(timezone.utc) + timedelta(days=days)


def past(days=1):
    return datetime.now(timezone.utc) - timedelta(days=days)


def test_no_findings_passes():
    v = evaluate([])
    assert v.result == "pass"
    assert v.risk_score == 0
    assert v.reasons == []


def test_exposed_secret_blocks_build():
    v = evaluate([make(severity="high", category="secret")])
    assert v.result == "block"
    assert any("secret" in r for r in v.reasons)


def test_single_critical_blocks_build():
    v = evaluate([make(severity="critical")])
    assert v.result == "block"
    assert any("critical" in r for r in v.reasons)


def test_three_high_findings_still_pass():
    v = evaluate([make(severity="high") for _ in range(3)])
    assert v.result == "pass"


def test_four_high_findings_block():
    v = evaluate([make(severity="high") for _ in range(4)])
    assert v.result == "block"
    assert any("high" in r for r in v.reasons)


def test_active_waiver_allows_secret():
    waiver = SimpleNamespace(expires_at=future())
    f = make(severity="high", category="secret", waived=True, waiver=waiver)
    assert evaluate([f]).result == "pass"


def test_expired_waiver_blocks_again():
    waiver = SimpleNamespace(expires_at=past())
    f = make(severity="high", category="secret", waived=True, waiver=waiver)
    assert evaluate([f]).result == "block"


def test_waiver_without_expiry_never_expires():
    waiver = SimpleNamespace(expires_at=None)
    f = make(severity="critical", waived=True, waiver=waiver)
    assert is_waived(f) is True


def test_naive_datetime_expiry_is_handled():
    naive_future = datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(days=1)
    f = make(waived=True, waiver=SimpleNamespace(expires_at=naive_future))
    assert is_waived(f) is True


def test_risk_score_adds_severity_weights():
    findings = [
        make(severity="critical"),
        make(severity="high"),
        make(severity="medium"),
        make(severity="low"),
    ]
    assert evaluate(findings).risk_score == 17.5


def test_risk_score_is_capped_at_100():
    findings = [make(severity="critical") for _ in range(11)]
    assert evaluate(findings).risk_score == 100.0


def test_custom_policy_can_allow_secrets():
    policy = {"block_on_secrets": False, "max_critical": 0, "max_high": 3}
    v = evaluate([make(severity="high", category="secret")], policy)
    assert v.result == "pass"