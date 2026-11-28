import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fetchBuilds, fetchDora, sendSample, type SampleKind } from "../api";
import { SevBadge, Skeleton, VerdictBadge, btn, card, useToast, useUser } from "../ui";

function Stat({ label, value, loading }: { label: string; value: string | number; loading: boolean }) {
  return (
    <div className={card}>
      <div className="text-xs font-medium text-zinc-500">{label}</div>
      <div className="mt-1 text-2xl font-bold">{loading ? <Skeleton className="h-8 w-20" /> : value}</div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useUser();
  const toast = useToast();
  const qc = useQueryClient();
  const builds = useQuery({ queryKey: ["builds"], queryFn: fetchBuilds });
  const dora = useQuery({ queryKey: ["dora"], queryFn: fetchDora });
  const d = dora.data;

  const send = useMutation({
    mutationFn: (k: SampleKind) => sendSample(k, user),
    onSuccess: (b) => {
      toast(b.verdict === "block" ? "Build blocked by the gate" : "Build passed the gate", b.verdict === "block" ? "err" : "ok");
      qc.invalidateQueries();
    },
    onError: (e: Error) => toast(e.message, "err"),
  });

  return (
    <div>
      <section className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Deploys / day" value={d?.deployment_frequency_per_day ?? 0} loading={dora.isLoading} />
        <Stat label="Avg lead time" value={`${d?.lead_time_minutes ?? 0} min`} loading={dora.isLoading} />
        <Stat label="Change failure rate" value={`${d?.change_failure_rate_pct ?? 0}%`} loading={dora.isLoading} />
        <Stat label="MTTR" value={`${d?.mttr_hours ?? 0} h`} loading={dora.isLoading} />
      </section>

      <section className={`${card} mb-6`}>
        <div className="mb-3 text-sm font-medium">Builds vs blocked (last 30 days)</div>
        {dora.isLoading ? (
          <Skeleton className="h-52 w-full" />
        ) : (
          <div className="h-52">
            <ResponsiveContainer>
              <AreaChart data={d?.series ?? []}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} tickFormatter={(v: string) => v.slice(5)} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={28} />
                <Tooltip />
                <Area type="monotone" dataKey="builds" stroke="#6366f1" fill="#6366f1" fillOpacity={0.2} />
                <Area type="monotone" dataKey="blocked" stroke="#ef4444" fill="#ef4444" fillOpacity={0.25} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section className={`${card} mb-8`}>
        <div className="mb-1 text-sm font-medium">Try the gate</div>
        <div className="mb-3 text-xs text-zinc-500">Sends a sample build as "{user}". Watch it appear below instantly.</div>
        <div className="flex flex-wrap gap-2">
          <button className={btn} disabled={send.isPending} onClick={() => send.mutate("clean")}>Send clean build</button>
          <button className={btn} disabled={send.isPending} onClick={() => send.mutate("leak")}>Send leaked-key build</button>
          <button className={btn} disabled={send.isPending} onClick={() => send.mutate("cve")}>Send vulnerable build</button>
        </div>
      </section>

      <h2 className="mb-3 text-lg font-semibold">Recent builds</h2>
      {builds.error && <p className="text-red-500">Could not reach the API. Is the backend running?</p>}
      {!builds.isLoading && builds.data?.length === 0 && (
        <div className={`${card} text-center text-sm text-zinc-500`}>No builds yet. Use the buttons above.</div>
      )}
      <div className="space-y-3">
        {builds.isLoading
          ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)
          : builds.data?.slice(0, 15).map((b, i) => (
              <motion.div key={b.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * 0.03 }}>
                <Link to={`/builds/${b.id}`} className={`${card} flex items-center justify-between transition hover:border-indigo-400`}>
                  <div>
                    <div className="font-medium">
                      {b.repo}
                      <span className="ml-2 font-mono text-xs text-zinc-500">{b.commit_sha.slice(0, 7)}</span>
                      <span className="ml-2 text-xs text-zinc-500">{b.branch}</span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {b.findings.length === 0 && <span className="text-xs text-zinc-500">No findings</span>}
                      {b.findings.slice(0, 3).map((f) => (
                        <SevBadge key={f.id} s={f.severity}>
                          <span className={f.waived ? "line-through opacity-60" : ""}>{f.severity}: {f.title}</span>
                        </SevBadge>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1 text-right">
                    <VerdictBadge v={b.verdict} />
                    <div className="text-xs text-zinc-500">risk {b.risk_score}</div>
                  </div>
                </Link>
              </motion.div>
            ))}
      </div>
    </div>
  );
}
