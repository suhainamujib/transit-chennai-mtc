"use client";
import type { ClientError, ClientMeta } from "@/lib/client";
import { fmtTime } from "@/lib/client";

export function Spinner({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 py-6 text-sm text-navy-500" role="status">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-navy-100 border-t-accent" />
      {label}
    </div>
  );
}
export function Empty({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-dashed border-navy-300 bg-navy-50/50 px-4 py-8 text-center">
      <p className="font-semibold text-navy-800">{title}</p>
      {hint && <p className="mt-1 text-sm text-navy-500">{hint}</p>}
    </div>
  );
}
export function ErrorBox({ error, onRetry }: { error: ClientError; onRetry?: () => void }) {
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900" role="alert">
      <p className="font-semibold">This feature is unavailable: {error.code.replace(/_/g, " ").toLowerCase()}</p>
      <p className="mt-1 break-words">{error.message}</p>
      {onRetry && <button className="btn-ghost mt-3" onClick={onRetry}>Try again</button>}
    </div>
  );
}
export function SourceNote({ meta, kind }: { meta: ClientMeta; kind: "scheduled" | "live" | "static" | "gps" }) {
  const map = {
    scheduled: ["Scheduled timetable data", "bg-navy-100 text-navy-800"],
    live: ["Live prediction", "bg-emerald-100 text-emerald-800"],
    static: ["Static GTFS data", "bg-navy-100 text-navy-800"],
    gps: ["Real GPS fix", "bg-emerald-100 text-emerald-800"],
  } as const;
  return (
    <p className="mt-2 text-xs text-navy-500">
      <span className={`badge mr-2 ${map[kind][1]}`}>{map[kind][0]}</span>
      Fetched {fmtTime(meta.fetchedAt)} · upstream HTTP {meta.upstreamStatus} · {meta.durationMs} ms
    </p>
  );
}
export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="mb-6">
      <h1 className="text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">{title}</h1>
      {subtitle && <p className="mt-1 max-w-3xl text-sm text-navy-500">{subtitle}</p>}
    </header>
  );
}
