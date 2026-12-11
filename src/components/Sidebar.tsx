"use client";
import { useApiStatus, fmtTime } from "@/lib/client";

export type Section = "overview" | "route" | "stops" | "planner" | "live" | "docs";
const NAV: { id: Section; label: string; icon: string }[] = [
  { id: "overview", label: "Overview", icon: "M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z" },
  { id: "route", label: "Find Bus", icon: "M5 16V6a3 3 0 013-3h8a3 3 0 013 3v10M5 16h14M5 16v3h3v-3m8 0v3h3v-3M8 11h8" },
  { id: "stops", label: "Bus Stops", icon: "M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11zm0-8.5a2.5 2.5 0 110-5 2.5 2.5 0 010 5z" },
  { id: "planner", label: "Journey Planner", icon: "M6 19a2 2 0 100-4 2 2 0 000 4zm12-10a2 2 0 100-4 2 2 0 000 4zM8 17h6a3 3 0 000-6h-4a3 3 0 010-6h6" },
  { id: "live", label: "Live Tracking", icon: "M12 12m-2 0a2 2 0 104 0 2 2 0 10-4 0M7.8 7.8a6 6 0 000 8.4m8.4-8.4a6 6 0 010 8.4M4.9 4.9a10 10 0 000 14.2m14.2-14.2a10 10 0 010 14.2" },
  { id: "docs", label: "API Documentation", icon: "M8 3h8l4 4v14H4V3h4zm0 8h8M8 15h8M8 7h4" },
];

export function StatusPill() {
  const s = useApiStatus();
  const cfg = {
    unknown: { dot: "bg-navy-300", text: "Not checked yet" },
    online: { dot: "bg-emerald-500", text: "API connected" },
    error: { dot: "bg-red-500", text: "API problem" },
  }[s.state];
  return (
    <div className="rounded-lg border border-navy-100 bg-white p-3 text-xs" aria-live="polite">
      <p className="flex items-center gap-2 font-semibold text-navy-900"><span className={`h-2.5 w-2.5 rounded-full ${cfg.dot}`} />{cfg.text}</p>
      <p className="mt-1 text-navy-500">Last successful refresh: {s.lastSuccess ? fmtTime(s.lastSuccess) : "none yet"}</p>
      {s.state === "error" && s.lastError && <p className="mt-1 line-clamp-3 text-red-700">{s.lastError}</p>}
    </div>
  );
}

export default function Sidebar({ current, onNavigate, open, onClose }: { current: Section; onNavigate: (s: Section) => void; open: boolean; onClose: () => void }) {
  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-navy-950/40 lg:hidden" onClick={onClose} />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-navy-100 bg-white transition-transform lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-center gap-3 px-5 py-5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-lg font-black text-white">T</span>
          <div>
            <p className="text-lg font-extrabold leading-none tracking-tight text-navy-900">Transit</p>
            <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-accent">Chennai · MTC</p>
          </div>
        </div>
        <nav className="flex-1 space-y-1 px-3" aria-label="Main">
          {NAV.map((n) => (
            <button key={n.id} onClick={() => { onNavigate(n.id); onClose(); }}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition ${current === n.id ? "bg-accent-light text-accent-dark" : "text-navy-700 hover:bg-navy-50"}`}
              aria-current={current === n.id ? "page" : undefined}>
              <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={n.icon} /></svg>
              {n.label}
            </button>
          ))}
        </nav>
        <div className="p-3"><StatusPill /></div>
      </aside>
    </>
  );
}
