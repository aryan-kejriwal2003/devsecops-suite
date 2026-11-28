import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import type { Severity } from "./api";

export const card =
  "rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900";

export const btn =
  "inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-sm font-medium transition hover:bg-zinc-100 active:scale-[0.97] disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800";
export const btnPrimary =
  "inline-flex items-center gap-1.5 rounded-lg bg-indigo-500 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-indigo-600 active:scale-[0.97] disabled:opacity-50";

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-zinc-200 dark:bg-zinc-800 ${className}`} />;
}

const sevColor: Record<Severity, string> = {
  critical: "bg-red-500/15 text-red-500",
  high: "bg-orange-500/15 text-orange-500",
  medium: "bg-yellow-500/15 text-yellow-600 dark:text-yellow-400",
  low: "bg-blue-500/15 text-blue-500",
};

export function SevBadge({ s, children }: { s: Severity; children?: ReactNode }) {
  return <span className={`rounded px-2 py-0.5 text-xs font-medium ${sevColor[s]}`}>{children ?? s}</span>;
}

export function VerdictBadge({ v }: { v: string }) {
  const blocked = v === "block";
  const Icon = blocked ? ShieldAlert : ShieldCheck;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
        blocked ? "bg-red-500/15 text-red-500" : "bg-emerald-500/15 text-emerald-500"
      }`}
    >
      <Icon size={14} /> {blocked ? "Blocked" : "Passed"}
    </span>
  );
}

// ---------------- "Acting as" user ----------------
export const USERS = ["aryan", "meera", "dev", "kiran"];
const UserCtx = createContext<{ user: string; setUser: (u: string) => void }>({ user: USERS[0], setUser: () => {} });
export const useUser = () => useContext(UserCtx);

export function UserProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState(() => {
    try {
      return localStorage.getItem("gate-user") ?? USERS[0];
    } catch {
      return USERS[0];
    }
  });
  const setUser = (u: string) => {
    setUserState(u);
    try {
      localStorage.setItem("gate-user", u);
    } catch {
      /* ignore */
    }
  };
  return <UserCtx.Provider value={{ user, setUser }}>{children}</UserCtx.Provider>;
}

// ---------------- toasts ----------------
type Toast = { id: number; msg: string; kind: "ok" | "err" };
const ToastCtx = createContext<(msg: string, kind?: "ok" | "err") => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((msg: string, kind: "ok" | "err" = "ok") => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, msg, kind }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 3500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 flex-col gap-2">
        {items.map((t) => (
          <div
            key={t.id}
            className={`rounded-lg px-4 py-2 text-sm text-white shadow-lg ${t.kind === "err" ? "bg-red-600" : "bg-zinc-800"}`}
          >
            {t.msg}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

// ---------------- modal ----------------
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className={`${card} w-full max-w-md`} onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 text-base font-semibold">{title}</div>
        {children}
      </div>
    </div>
  );
}

export const daysLeft = (iso: string) => Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000));
