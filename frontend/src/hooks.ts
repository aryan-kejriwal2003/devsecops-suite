import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { approveWaiver, rejectWaiver, requestWaiver, streamUrl, type WaiverItem } from "./api";
import { useToast, useUser } from "./ui";

/** Live updates: the server pushes an event whenever builds or waivers change. */
export function useLive() {
  const qc = useQueryClient();
  const [live, setLive] = useState(false);
  useEffect(() => {
    const es = new EventSource(streamUrl);
    es.onopen = () => setLive(true);
    es.onerror = () => setLive(false);
    es.onmessage = () => qc.invalidateQueries();
    return () => es.close();
  }, [qc]);
  return live;
}

export function useWaiverActions() {
  const qc = useQueryClient();
  const toast = useToast();
  const { user } = useUser();
  const refresh = () => qc.invalidateQueries();

  const request = useMutation({
    mutationFn: (v: { findingId: number; reason: string; days: number }) =>
      requestWaiver(v.findingId, { reason: v.reason, requested_by: user, days_valid: v.days }),
    onSuccess: () => toast("Waiver requested. A different person must approve it."),
    onError: (e: Error) => toast(e.message, "err"),
    onSettled: refresh,
  });

  // Optimistic: remove the item from the pending list immediately, roll back on error.
  const optimistic = async (id: number) => {
    await qc.cancelQueries({ queryKey: ["waivers"] });
    const prev = qc.getQueryData<WaiverItem[]>(["waivers", "pending"]);
    qc.setQueryData<WaiverItem[]>(["waivers", "pending"], (old) => old?.filter((w) => w.id !== id));
    return { prev };
  };
  const rollback = (_e: Error, _id: number, ctx?: { prev?: WaiverItem[] }) => {
    if (ctx?.prev) qc.setQueryData(["waivers", "pending"], ctx.prev);
  };

  const approve = useMutation({
    mutationFn: (id: number) => approveWaiver(id, user),
    onMutate: optimistic,
    onSuccess: (r) => toast(`Approved. Build is now ${r.build_verdict === "pass" ? "passed" : "still blocked"}.`),
    onError: (e: Error, id, ctx) => {
      rollback(e, id, ctx);
      toast(e.message, "err");
    },
    onSettled: refresh,
  });

  const reject = useMutation({
    mutationFn: (id: number) => rejectWaiver(id, user),
    onMutate: optimistic,
    onSuccess: () => toast("Waiver rejected."),
    onError: (e: Error, id, ctx) => {
      rollback(e, id, ctx);
      toast(e.message, "err");
    },
    onSettled: refresh,
  });

  return { request, approve, reject, user };
}
