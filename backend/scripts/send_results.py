"""Convert gitleaks.json + trivy.json into a gate payload and POST it.
Used by .github/workflows/security.yml. Env: GATE_URL, GATE_API_KEY, REPO, SHA, AUTHOR, BRANCH
"""
import json
import os
import urllib.request

SEV = {"CRITICAL": "critical", "HIGH": "high", "MEDIUM": "medium", "LOW": "low"}


def load(path):
    try:
        with open(path) as f:
            return json.load(f) or []
    except (FileNotFoundError, json.JSONDecodeError):
        return []


def main():
    findings = []
    for leak in load("gitleaks.json"):
        findings.append({
            "tool": "gitleaks", "category": "secret", "severity": "critical",
            "title": leak.get("Description", "Secret detected"),
            "location": f"{leak.get('File', '')}:{leak.get('StartLine', '')}",
        })
    trivy = load("trivy.json")
    results = trivy.get("Results", []) if isinstance(trivy, dict) else []
    for res in results:
        for v in res.get("Vulnerabilities") or []:
            sev = SEV.get(v.get("Severity", "").upper())
            if sev in ("critical", "high", "medium"):
                findings.append({
                    "tool": "trivy", "category": "dependency", "severity": sev,
                    "title": f"{v.get('VulnerabilityID')} in {v.get('PkgName')}",
                    "location": res.get("Target", ""),
                })
    payload = {
        "repo": os.environ["REPO"], "commit_sha": os.environ["SHA"][:40],
        "author": os.environ.get("AUTHOR", "unknown"),
        "branch": os.environ.get("BRANCH", "main"), "findings": findings[:200],
    }
    req = urllib.request.Request(
        os.environ["GATE_URL"].rstrip("/") + "/api/ingest/build",
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json", "x-api-key": os.environ["GATE_API_KEY"]},
    )
    out = json.load(urllib.request.urlopen(req))
    print("Verdict:", out["verdict"], "risk:", out["risk_score"])
    if out["verdict"] == "block":
        raise SystemExit(1)  # fail the pipeline


if __name__ == "__main__":
    main()
