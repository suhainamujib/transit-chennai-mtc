"use client";
import { useCallback, useEffect, useState } from "react";
import { apiGet, fmtAge, fmtTime, useApiStatus, type ClientEnvelope } from "@/lib/client";
import { findArray, isObj, type Json } from "@/lib/extract";
import type { BusesPayload } from "@/app/api/buses/route";
import DataView, { RawJson } from "./DataView";
import { ErrorBox, Spinner } from "./ui";

export default function Dashboard({ onSearchRoute, onSearchStop, onGo }: { onSearchRoute: (r: string) => void; onSearchStop: (q: string) => void; onGo: (s: "live" | "planner") => void }) {
  const [sys, setSys] = useState<ClientEnvelope<Json> | null>(null);
  const [buses, setBuses] = useState<ClientEnvelope<BusesPayload> | null>(null);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const status = useApiStatus();

  const refresh = useCallback(async () => {
    setLoading(true);
    const [a, b] = await Promise.all([apiGet<Json>("/api/systems", { query: "chennai" }), apiGet<BusesPayload>("/api/buses", { limit: "1" })]);
    setSys(a); setBuses(b); setLoading(false);
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  // find the MTC entry in whatever list the systems endpoint returned
  const list = sys?.ok ? findArray(sys.data, ["systems", "results", "items"]) : null;
  const mtc = list?.find((s) => isObj(s) && [s.id, s.system, s.system_id, s.slug].some((v) => typeof v === "string" && v.toLowerCase() === "mtc")) ?? null;

  const looksLikeRoute = /^[A-Za-z]{0,3}\d{1,3}[A-Za-z]{0,3}$/.test(q.trim());
  const b = buses?.ok ? buses.data : null;

  return (
    <div className="space-y-8">
      <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-navy-900 to-navy-700 p-6 text-white sm:p-10">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-200">Metropolitan Transport Corporation · Chennai</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Where is your bus?</h1>
        <p className="mt-2 max-w-xl text-sm text-blue-100">Search MTC routes and stops, check departures, plan a journey and watch buses move on the map. All data comes live from the Reclaim Public Transit API.</p>
        <form className="mt-6 flex max-w-2xl flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); if (!q.trim()) return; (looksLikeRoute ? onSearchRoute : onSearchStop)(q.trim()); }}>
          <label htmlFor="dash-q" className="sr-only">Search bus route or stop</label>
          <input id="dash-q" className="flex-1 rounded-lg border-0 px-4 py-3 text-sm text-navy-900 placeholder-navy-500 focus:outline-none focus:ring-2 focus:ring-blue-300" placeholder="Route number (21G) or stop name (Broadway)" value={q} onChange={(e) => setQ(e.target.value)} maxLength={80} />
          <button className="rounded-lg bg-white px-5 py-3 text-sm font-bold text-accent-dark hover:bg-blue-50">{q.trim() ? (looksLikeRoute ? "Find route" : "Find stop") : "Search"}</button>
        </form>
        <p className="mt-2 text-xs text-blue-200">Looks like a route number? We search routes. Otherwise we search stops.</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button className="rounded-lg bg-white/10 px-3 py-2 text-sm font-medium hover:bg-white/20" onClick={() => onGo("planner")}>Plan a journey</button>
          <button className="rounded-lg bg-white/10 px-3 py-2 text-sm font-medium hover:bg-white/20" onClick={() => onGo("live")}>Open live map</button>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold">Network status</h2>
          <button className="btn-ghost" onClick={refresh} disabled={loading}>{loading ? "Checking…" : "Refresh"}</button>
        </div>
        {loading && !sys && <Spinner label="Contacting the Reclaim API…" />}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="card p-4">
            <p className="label">Transit API</p>
            {sys?.ok ? <p className="font-semibold text-emerald-700">● Reachable (HTTP {sys.meta.upstreamStatus}, {sys.meta.durationMs} ms)</p> : sys ? <ErrorBox error={sys.error} onRetry={refresh} /> : null}
            <p className="mt-1 text-xs text-navy-500">Last successful refresh: {status.lastSuccess ? fmtTime(status.lastSuccess) : "none yet"}</p>
          </div>
          <div className="card p-4">
            <p className="label">Live vehicle feed (GTFS-Realtime)</p>
            {b ? <p className="font-semibold text-emerald-700">● Reachable · feed {fmtAge(b.feed.ageSeconds)}</p> : buses && !buses.ok ? <ErrorBox error={buses.error} onRetry={refresh} /> : null}
            {b && <p className="mt-1 text-xs text-navy-500">Feed version {b.feed.version ?? "unknown"}</p>}
          </div>
        </div>
      </section>

      {b && (
        <section>
          <h2 className="mb-3 text-lg font-bold">Live network statistics</h2>
          {b.totalEntities === 0 ? <ErrorBox error={{ code: "EMPTY", message: "The vehicle feed is reachable but currently lists no buses." }} /> : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[["Buses reporting", b.totalEntities - b.invalidCoordinates, "valid GPS position"], ["On timetabled trips", b.scheduledTrips, "matched to the schedule"], ["On extra trips", b.extraTrips, "not in the timetable"], ["Position only", b.positionOnly, "no trip matched"]].map(([l, v, s]) => (
                <div key={l as string} className="card p-4"><p className="label !mb-0">{l}</p><p className="mt-1 text-3xl font-bold text-accent">{(v as number).toLocaleString("en-IN")}</p><p className="text-xs text-navy-500">{s}</p></div>
              ))}
            </div>
          )}
          <p className="mt-2 text-xs text-navy-500">Computed from the real feed at {fmtTime(b.feed.timestamp)}. Feed lists {b.totalEntities.toLocaleString("en-IN")} vehicles; {b.invalidCoordinates} had unusable coordinates.</p>
        </section>
      )}

      {sys?.ok && (
        <section>
          <h2 className="mb-3 text-lg font-bold">MTC system info</h2>
          <div className="card p-4">
            {mtc ? <DataView data={mtc} /> : <p className="mb-3 text-sm text-navy-500">No entry with id “mtc” was found in the systems response, so it is shown as received.</p>}
            <div className="mt-3"><RawJson data={sys.data} label="Full /systems response" /></div>
          </div>
        </section>
      )}
    </div>
  );
}
