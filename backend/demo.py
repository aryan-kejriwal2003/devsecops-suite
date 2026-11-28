"""One-command demo. Start the backend first, then run:  python demo.py
Press Enter between steps so you can point at the dashboard while you talk."""
import json
import sys
import urllib.error
import urllib.request

BASE = "http://localhost:8000"
KEY = "dev-key-change-me"


def call(method, path, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(
        BASE + path, data=data, method=method,
        headers={"Content-Type": "application/json", "x-api-key": KEY},
    )
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, json.load(r)
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"{}")
    except urllib.error.URLError:
        sys.exit("Cannot reach the backend. Start it first: python -m uvicorn app.main:app --reload")


def step(title):
    input(f"\n>>> {title}  (press Enter) ")


print("=== Security Gate demo ===")

step("STEP 1: a developer pushes clean code")
_, b = call("POST", "/api/ingest/build", {"repo": "demo/shop", "commit_sha": "clean001", "author": "aryan", "findings": []})
print("Verdict:", b["verdict"].upper(), "| risk", b["risk_score"], "-> release allowed")

step("STEP 2: a developer accidentally commits a secret key")
_, b = call("POST", "/api/ingest/build", {
    "repo": "demo/shop", "commit_sha": "leak002", "author": "aryan",
    "findings": [{"tool": "gitleaks", "category": "secret", "severity": "critical",
                  "title": "AWS key in config.py", "location": "config.py:12"}]})
fid = b["findings"][0]["id"]
print("Verdict:", b["verdict"].upper(), "| risk", b["risk_score"], "-> release BLOCKED")

step("STEP 3: aryan requests a waiver (an exception) for that finding")
_, w = call("POST", f"/api/findings/{fid}/waiver", {"reason": "Test key, already rotated", "requested_by": "aryan"})
print("Waiver", w["id"], "status:", w["status"])

step("STEP 4: aryan tries to approve his OWN waiver")
code, r = call("POST", f"/api/waivers/{w['id']}/approve?approver=aryan")
print("Result:", code, r.get("detail", r), "-> separation of duties works")

step("STEP 5: meera (a different person) approves it")
code, r = call("POST", f"/api/waivers/{w['id']}/approve?approver=meera")
print("Result:", code, "| build verdict is now:", r.get("build_verdict", "").upper())

print("\nDone. Refresh the dashboard: both builds appear and the numbers have updated.")
