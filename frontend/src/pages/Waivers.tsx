import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { fetchWaivers } from "../api";
import { useWaiverActions } from "../hooks";
import { SevBadge, Skeleton, btn, btnPrimary, card, daysLeft } from "../ui";

const statusStyle: Record<string, string> = {
  pending: "bg-yellow-500/15 text-yellow-600 dark:text-yellow-400",
  approved: "bg-emerald-500/15 text-emerald-500",
  rejected: "bg-red-500/15 text-red-500",
};

export default function Waivers() {
  const [tab, setTab] = useState<"pending" | "all">("pending");
  const q = useQuery({
    queryKey: ["waivers", tab],
    queryFn: () => fetchWaivers(tab === "pending" ? "pending" : undefined),
  });
  const { approve, reject, user } = useWaiverActions();

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-lg font-semibold">Waivers</h1>
        <div className="flex gap-1 rounded-lg border border-zinc-200 p-1 text-sm dark:border-zinc-700">
          {(["pending", "all"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-md px-3 py-1 capitalize ${tab === t ? "bg-indigo-500 text-white" : "text-zinc-500"}`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
      <p className="mb-4 text-xs text-zinc-500">
        You are acting as <b>{user}</b>. A waiver can only be approved by someone other than the requester.
      </p>

      {q.isLoading && <Skeleton className="h-24 w-full" />}
      {!q.isLoading && q.data?.length === 0 && (
        <div className={`${card} text-center text-sm text-zinc-500`}>
          {tab === "pending" ? "No pending waivers. Request one from a blocked build's page." : "No waivers yet."}
        </div>
      )}

      <div className="space-y-3">
        <AnimatePresence initial={false}>
          {q.data?.map((w) => (
            <motion.div key={w.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40 }}
              className={`${card} flex flex-wrap items-center justify-between gap-3`}>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <SevBadge s={w.severity} />
                  <span className="font-medium">{w.finding_title}</span>
                </div>
                <div className="mt-1 text-xs text-zinc-500">
                  <Link to={`/builds/${w.build_id}`} className="underline">{w.repo} · build #{w.build_id}</Link>
                  {" · "}requested by {w.requested_by} · {daysLeft(w.expires_at)}d validity
                </div>
                <div className="mt-1 text-sm">"{w.reason}"</div>
              </div>
              <div className="flex items-center gap-2">
                {w.status === "pending" ? (
                  <>
                    <button className={btnPrimary} onClick={() => approve.mutate(w.id)}>Approve</button>
                    <button className={btn} onClick={() => reject.mutate(w.id)}>Reject</button>
                  </>
                ) : (
                  <span className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${statusStyle[w.status]}`}>
                    {w.status}{w.approved_by ? ` by ${w.approved_by}` : ""}
                  </span>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
