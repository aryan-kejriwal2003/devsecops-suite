import { useEffect, useState } from "react";
import { NavLink, Route, Routes } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Moon, Sun } from "lucide-react";
import { fetchWaivers } from "./api";
import { useLive } from "./hooks";
import { USERS, useUser } from "./ui";
import Dashboard from "./pages/Dashboard";
import BuildDetail from "./pages/BuildDetail";
import Waivers from "./pages/Waivers";

export default function App() {
  const [dark, setDark] = useState(true);
  const live = useLive();
  const { user, setUser } = useUser();
  const pending = useQuery({ queryKey: ["waivers", "pending"], queryFn: () => fetchWaivers("pending") });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  const link = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg px-3 py-1.5 text-sm font-medium ${
      isActive ? "bg-indigo-500/15 text-indigo-500" : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
    }`;

  return (
    <div className="mx-auto max-w-5xl p-6 sm:p-8">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <div className="text-xl font-semibold">Security Gate</div>
          <nav className="flex gap-1">
            <NavLink to="/" end className={link}>Dashboard</NavLink>
            <NavLink to="/waivers" className={link}>
              Waivers
              {!!pending.data?.length && (
                <span className="ml-1.5 rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] text-white">
                  {pending.data.length}
                </span>
              )}
            </NavLink>
          </nav>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className={`inline-flex items-center gap-1.5 text-xs ${live ? "text-emerald-500" : "text-zinc-500"}`}>
            <span className={`h-2 w-2 rounded-full ${live ? "animate-pulse bg-emerald-500" : "bg-zinc-400"}`} />
            {live ? "Live" : "Offline"}
          </span>
          <label className="flex items-center gap-2 text-zinc-500">
            Acting as
            <select
              value={user}
              onChange={(e) => setUser(e.target.value)}
              className="rounded-lg border border-zinc-200 bg-white px-2 py-1 text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            >
              {USERS.map((u) => <option key={u}>{u}</option>)}
            </select>
          </label>
          <button
            onClick={() => setDark((x) => !x)}
            className="rounded-lg border border-zinc-200 p-2 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
            aria-label="Toggle theme"
          >
            {dark ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>
      </header>

      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/builds/:id" element={<BuildDetail />} />
        <Route path="/waivers" element={<Waivers />} />
      </Routes>
    </div>
  );
}
