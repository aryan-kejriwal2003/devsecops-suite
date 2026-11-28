# DevSecOps Suite

Project A: DevSecOps Security Gate (ingest scan results, policy verdict, waivers).
Project B: Pipeline analytics (DORA metrics now, ML failure prediction next).

## Run it (no Docker needed)
Requires Python 3.11+ and Node 20+. Open this folder in VS Code and use two terminals.

Terminal 1 (backend):
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python -m scripts.seed             # creates suite.db with 120 fake builds
uvicorn app.main:app --reload
```
API docs: http://localhost:8000/docs  (reset data: stop server, delete backend/suite.db)

Terminal 2 (frontend):
```bash
cd frontend
npm install
npm run dev
```
Dashboard: http://localhost:5173

Optional: `docker compose up --build` runs the API with Postgres instead of SQLite.

## Try the gate
```bash
curl -X POST http://localhost:8000/api/ingest/build \
  -H "Content-Type: application/json" -H "x-api-key: dev-key-change-me" \
  -d '{"repo":"acme/shop","commit_sha":"a1b2c3d","author":"aryan",
       "findings":[{"tool":"gitleaks","category":"secret","severity":"critical",
                    "title":"AWS key in config.py","location":"config.py:12"}]}'
```
Expect `"verdict": "block"`.

## Layout
- backend/app: FastAPI (models, policy engine, routes: ingest, builds, metrics)
- backend/scripts: seed.py (fake data), send_results.py (Gitleaks/Trivy to gate)
- frontend/src: React + Vite + Tailwind v4 dashboard
- .github/workflows/security.yml: example workflow to copy into a protected repo

## What the UI does
- **Dashboard:** DORA cards, chart, "Try the gate" buttons (send a clean, leaked-key or vulnerable build), recent builds
- **Build detail** (/builds/:id): verdict banner, why it was blocked, findings, per-finding waiver status and a "Request waiver" dialog
- **Waivers** (/waivers): pending list with Approve/Reject (optimistic updates) and a history tab
- **Acting as** dropdown simulates different users; approving your own waiver is refused (separation of duties)
- **Live updates** via Server-Sent Events: the header shows "Live" and pages refresh when data changes

## Upgrading from an older copy
If you already ran an older version, just restart the backend. It adds the new `approved_by` column automatically. Or delete backend/suite.db and run the seed again.

## Next steps
1. Risky-build ML model (scikit-learn GradientBoosting on files/lines changed, hour, author failure rate)
2. Flaky-test detection, tests, login with roles, Cmd+K palette

## Easy demo (for presentations)
With the backend running, open a second terminal in backend/ and run: python demo.py
Press Enter between steps.

## What's new: build detail, waiver screens, live updates
- Click any build on the dashboard to open its detail page: verdict banner, why it was blocked, findings, and waiver status.
- "Request waiver" opens a dialog (reason + days valid). Approve or reject from the build page or the Waivers page.
- Use the "Acting as" dropdown (top right) to switch user. Approving your own waiver is refused.
- Dashboard has "Send clean / leaked-key / vulnerable build" buttons, so no script is needed for a demo.
- New builds and waiver changes appear instantly (Server-Sent Events at /api/stream).
- If you upgrade from an older copy: delete backend/suite.db once, then run `python -m scripts.seed` (the waivers table gained an approved_by column).
## CI integration example
`examples/security-gate.yml` shows how another repository can run Gitleaks and
Trivy and send the results to this gate. It needs `GATE_URL` and `GATE_API_KEY`
secrets and a reachable gate instance, so it is not enabled in this repo.