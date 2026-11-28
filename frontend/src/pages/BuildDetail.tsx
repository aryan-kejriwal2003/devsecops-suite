import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ShieldAlert, ShieldCheck } from "lucide-react";
import { fetchBuild, type Finding } from "../api";
import { useWaiverActions } from "../hooks";
import { Modal, SevBadge, Skeleton, btn, btnPrimary, card, daysLeft } from "../ui";

function RequestDialog({ finding, onClose }: { finding: Finding; onClose: () => void }) {
  const { request, user } = useWaiverActions();
  const [reason, setReason] = useState("");
  const [days, setDays] = useState(14);
  const submit = () =>
    request.mutate({ findingId: finding.id, reason: reason.trim(), days }, { onSuccess: onClose });
  return (
    <Modal title="Request a waiver" onClose={onClose}>
      <div className="mb-3 text-sm text-zinc-500">
        <SevBadge s={finding.severity} /> <span className="ml-1">{finding.title}</span>
      </div>
      <label className="mb-1 block text-xs text-zinc-500">Why does this need an exception?</label>
      <textarea
        autoFocus
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        rows={3}
        placeholder="e.g. Test key, already rotated"
        className="mb-3 w-full rounded-lg border border-zinc-200 bg-transparent p-2 text-sm dark:border-zinc-700"
      />
      <label className="mb-1 block text-xs text-zinc-500">Valid for (days)</label>
      <input
        type="number" min={1} max={90} value={days}
        onChange={(e) => setDays(Math.min(90, Math.max(1, +e.target.value || 1)))}
        className="mb-4 w-24 rounded-lg border border-zinc-200 bg-transparent p-2 text-sm dark:border-zinc-700"
      />
      <div className="flex items-center justify-between">
        <span className="text-xs text-zinc-500">Requested by {user}</span>
        <div className="flex gap-2">
          <button className={btn} onClick={onClose}>Cancel</button>
          <button className={btnPrimary} disabled={reason.trim().length < 3 || request.isPending} onClick={submit}>
            Submit request
          </button>
        </div>
      </div>
    </Modal>
  );
}

export default function BuildDetail() {
  const { id } = useParams();
  const buildId = Number(id);
  const { data: b, isLoading, error } = useQuery({ queryKey: ["build", buildId], queryFn: () => fetchBuild(buildId) });
  const { approve, reject } = useWaiverActions();
  const [dialog, setDialog] = useState<Finding | null>(null);

  if (error) return <p className="text-red-500">Build not found. <Link to="/" className="underline">Back</Link></p>;
  if (isLoading || !b) return <div className="space-y-3"><Skeleton className="h-24 w-full" /><Skeleton className="h-48 w-full" /></div>;

  const blocked = b.verdict === "block";
  const Icon = blocked ? ShieldAlert : ShieldCheck;

  return (
    <div>
      <Link to="/" className="mb-4 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100">
        <ArrowLeft size={14} /> Dashboard
      </Link>

      <div className={`mb-6 rounded-xl border p-5 ${blocked ? "border-red-500/40 bg-red-500/10" : "border-emerald-500/40 bg-emerald-500/10"}`}>
        <div className="flex items-center gap-3">
          <Icon size={28} className={blocked ? "text-red-500" : "text-emerald-500"} />
          <div>
            <div className="text-xl font-semibold">{blocked ? "Release blocked" : "Release approved"}</div>
            <div className="text-sm text-zinc-500">
              {b.repo} · <span className="font-mono">{b.commit_sha.slice(0, 7)}</span> · {b.branch} · by {b.author} · risk {b.risk_score}/100
            </div>
          </div>
        </div>
        {b.reasons.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm text-red-500">
            {b.reasons.map((r) => <li key={r}>• {r}</li>)}
          </ul>
        )}
      </div>

      <h2 className="mb-3 text-lg font-semibold">Findings ({b.findings.length})</h2>
      {b.findings.length === 0 && <div className={`${card} text-sm text-zinc-500`}>No findings in this build.</div>}
      <div className="space-y-3">
        {b.findings.map((f) => {
          const w = f.waiver;
          return (
            <div key={f.id} className={`${card} flex flex-wrap items-center justify-between gap-3`}>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <SevBadge s={f.severity} />
                  <span className={`font-medium ${f.waived ? "line-through opacity-60" : ""}`}>{f.title}</span>
                </div>
                <div className="mt-1 font-mono text-xs text-zinc-500">{f.tool} · {f.location}</div>
                {w && <div className="mt-1 text-xs text-zinc-500">Reason: "{w.reason}" · requested by {w.requested_by}</div>}
              </div>
              <div className="flex items-center gap-2">
                {f.waived && w && (
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-500">
                    Waived by {w.approved_by} · {daysLeft(w.expires_at)}d left
                  </span>
                )}
                {w?.status === "pending" && (
                  <>
                    <span className="rounded-full bg-yellow-500/15 px-2.5 py-1 text-xs font-medium text-yellow-600 dark:text-yellow-400">Pending approval</span>
                    <button className={btnPrimary} onClick={() => approve.mutate(w.id)}>Approve</button>
                    <button className={btn} onClick={() => reject.mutate(w.id)}>Reject</button>
                  </>
                )}
                {w?.status === "rejected" && (
                  <>
                    <span className="rounded-full bg-red-500/15 px-2.5 py-1 text-xs font-medium text-red-500">Rejected</span>
                    <button className={btn} onClick={() => setDialog(f)}>Request again</button>
                  </>
                )}
                {!w && <button className={btn} onClick={() => setDialog(f)}>Request waiver</button>}
              </div>
            </div>
          );
        })}
      </div>
      {dialog && <RequestDialog finding={dialog} onClose={() => setDialog(null)} />}
    </div>
  );
}
