"""Insert ~60 days of fake builds so dashboards look rich.
Run: docker compose exec api python -m scripts.seed
"""
import random
from datetime import datetime, timedelta, timezone
from app.db import Base, engine, SessionLocal
from app.models import Build, Finding
from app.policy import evaluate

random.seed(7)
REPOS = ["acme/shop", "acme/payments", "acme/auth-service", "acme/web"]
AUTHORS = ["aryan", "meera", "dev", "kiran", "sara"]
FINDING_POOL = [
    ("gitleaks", "secret", "critical", "AWS access key in config.py", "config.py:12"),
    ("gitleaks", "secret", "high", "Generic API token in .env.example", ".env.example:3"),
    ("trivy", "dependency", "critical", "CVE-2024-3094 in xz-utils", "Dockerfile"),
    ("trivy", "dependency", "high", "CVE-2023-44487 in nghttp2", "requirements.txt"),
    ("trivy", "dependency", "medium", "CVE-2023-5678 in openssl", "Dockerfile"),
    ("semgrep", "code", "high", "SQL injection via string formatting", "db/queries.py:44"),
    ("semgrep", "code", "medium", "Use of eval()", "utils/parse.py:9"),
    ("semgrep", "code", "low", "Missing secure flag on cookie", "app/session.py:21"),
]


def main():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    now = datetime.now(timezone.utc)
    for i in range(120):
        started = now - timedelta(days=random.random() * 60, hours=random.random() * 6)
        n_find = random.choices([0, 1, 2, 3], weights=[45, 30, 17, 8])[0]
        b = Build(
            repo=random.choice(REPOS),
            commit_sha="%07x" % random.getrandbits(28),
            branch=random.choice(["main", "main", "feature/ui", "fix/bug"]),
            author=random.choice(AUTHORS),
            files_changed=random.randint(1, 40),
            lines_changed=random.randint(5, 900),
            status=random.choices(["success", "failed"], weights=[85, 15])[0],
            started_at=started,
        )
        b.finished_at = started + timedelta(minutes=random.uniform(2, 18))
        b.findings = [
            Finding(tool=t, category=c, severity=s, title=ti, location=l)
            for t, c, s, ti, l in random.sample(FINDING_POOL, n_find)
        ]
        v = evaluate(b.findings)
        b.verdict, b.risk_score = v.result, v.risk_score
        b.deployed = v.result == "pass" and b.status == "success" and b.branch == "main"
        db.add(b)
    db.commit()
    print("Seeded 120 builds.")


if __name__ == "__main__":
    main()
