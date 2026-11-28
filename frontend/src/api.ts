const BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8000/api";
const KEY = import.meta.env.VITE_API_KEY ?? "dev-key-change-me";

export type Severity = "critical" | "high" | "medium" | "low";

export type Waiver = {
  id: number;
  status: "pending" | "approved" | "rejected";
  reason: string;
  requested_by: string;
  approved_by: string | null;
  expires_at: string;
};

export type Finding = {
  id: number;
  tool: string;
  category: string;
  severity: Severity;
  title: string;
  location: string;
  waived: boolean;
  waiver: Waiver | null;
};

export type Build = {
  id: number;
  repo: string;
  commit_sha: string;
  branch: string;
  author: string;
  status: string;
  verdict: "pass" | "block" | "pending";
  risk_score: number;
  started_at: string;
  deployed: boolean;
  reasons: string[];
  findings: Finding[];
};

export type WaiverItem = Waiver & {
  finding_id: number;
  finding_title: string;
  severity: Severity;
  build_id: number;
  repo: string;
};

export type Dora = {
  window_days: number;
  deployment_frequency_per_day: number;
  lead_time_minutes: number;
  change_failure_rate_pct: number;
  mttr_hours: number;
  series: { day: string; builds: number; blocked: number }[];
};

async function req<T>(method: string, path: string, body?: unknown): Promise<T> {
  const r = await fetch(`${BASE}${path}`, {
    method,
    headers: { "Content-Type": "application/json", "x-api-key": KEY },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!r.ok) {
    let msg = `Request failed (${r.status})`;
    try {
      const j = await r.json();
      if (typeof j.detail === "string") msg = j.detail;
    } catch {
      /* ignore */
    }
    throw new Error(msg);
  }
  return r.json();
}

export const streamUrl = `${BASE}/stream`;
export const fetchBuilds = () => req<Build[]>("GET", "/builds");
export const fetchBuild = (id: number) => req<Build>("GET", `/builds/${id}`);
export const fetchDora = () => req<Dora>("GET", "/metrics/dora");
export const fetchWaivers = (status?: string) =>
  req<WaiverItem[]>("GET", `/waivers${status ? `?status=${status}` : ""}`);

export const requestWaiver = (findingId: number, body: { reason: string; requested_by: string; days_valid: number }) =>
  req<{ id: number; status: string }>("POST", `/findings/${findingId}/waiver`, body);
export const approveWaiver = (id: number, approver: string) =>
  req<{ status: string; build_verdict: string }>("POST", `/waivers/${id}/approve?approver=${encodeURIComponent(approver)}`);
export const rejectWaiver = (id: number, approver: string) =>
  req<{ status: string }>("POST", `/waivers/${id}/reject?approver=${encodeURIComponent(approver)}`);

// ---- sample builds for the dashboard demo buttons ----
export type SampleKind = "clean" | "leak" | "cve";

const SAMPLES: Record<SampleKind, object[]> = {
  clean: [],
  leak: [{ tool: "gitleaks", category: "secret", severity: "critical", title: "AWS access key in config.py", location: "config.py:12" }],
  cve: [
    { tool: "trivy", category: "dependency", severity: "critical", title: "CVE-2024-3094 in xz-utils", location: "Dockerfile" },
    { tool: "semgrep", category: "code", severity: "medium", title: "Use of eval()", location: "utils/parse.py:9" },
  ],
};

export const sendSample = (kind: SampleKind, author: string) =>
  req<Build>("POST", "/ingest/build", {
    repo: "demo/shop",
    commit_sha: Math.random().toString(16).slice(2, 9),
    author,
    findings: SAMPLES[kind],
  });
