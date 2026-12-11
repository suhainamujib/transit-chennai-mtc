"use client";
import { useEffect, useState } from "react";
import { apiGet, fmtAge, type ClientEnvelope } from "@/lib/client";
import { isObj, type Json } from "@/lib/extract";
import type { BusesPayload } from "@/app/api/buses/route";
import DataView, { RawJson } from "./DataView";
import { Empty, ErrorBox, PageHeader, SourceNote, Spinner } from "./ui";

export default function RouteDetails({ presetRoute, onTrack }: { presetRoute?: string; onTrack: (route: string) => void }) {
  const [input, setInput] = useState(presetRoute ?? "");
  const [route, setRoute] = useState<string | null>(null);
  const [env, setEnv] = useState<ClientEnvelope<Json> | null>(null);
  const [buses, setBuses] = useState<ClientEnvelope<BusesPayload> | null>(null);
  const [loading, setLoading] = useState(false);

  async function search(r: string) {
    const id = r.trim();
    if (!id) return;
    setRoute(id); setLoading(true); setEnv(null); setBuses(null);
    const [a, b] = await Promise.all([apiGet<Json>("/api/routes", { route: id }), apiGet<BusesPayload>("/api/buses", { route: id })]);
    setEnv(a); setBuses(b); setLoading(false);
  }
  useEffect(() => { if (presetRoute) { setInput(presetRoute); search(presetRoute); } /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [presetRoute]);

  const directions = env?.ok && isObj(env.data) ? (env.data.directions ?? env.data.dirs ?? null) : null;

  return (
    <div>
      <PageHeader title="Find Bus" subtitle="Look up an MTC route by its number (for example 21G, 570 or M70) to see its directions, stops and timetable summary." />
      <form className="card mb-6 flex flex-col gap-3 p-4 sm:flex-row sm:items-end" onSubmit={(e) => { e.preventDefault(); search(input); }}>
        <div className="flex-1">
          <label htmlFor="route-no" className="label">Route number</label>
          <input id="route-no" className="input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="e.g. 21G" maxLength={20} />
        </div>
        <button className="btn" disabled={!input.trim() || loading}>Search route</button>
      </form>

      {loading && <Spinner label={`Loading route ${route}…`} />}
      {env && !env.ok && <ErrorBox error={env.error} onRetry={() => route && search(route)} />}
      {env?.ok && (
        <div className="space-y-6">
          {env.meta.empty && <Empty title={`No data returned for route “${route}”`} hint="The API answered successfully but with an empty result. Check the route number." />}
          {!env.meta.empty && (
            <div className="card p-4 sm:p-6">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold">Route {route}</h2>
                <span className="badge bg-navy-100 text-navy-800">Static GTFS timetable</span>
              </div>
              {Array.isArray(directions) && directions.length > 0 ? (
                <div className="space-y-6">
                  {directions.map((dir: Json, i: number) => {
                    const { stops, ...summary } = isObj(dir) ? dir : { value: dir } as Json;
                    return (
                      <section key={i}>
                        <h3 className="mb-2 font-semibold">Direction {i + 1}</h3>
                        <DataView data={summary} />
                        {Array.isArray(stops) && <details className="mt-3" open={directions.length === 1}><summary className="cursor-pointer font-medium text-accent">Stops in order ({stops.length})</summary><div className="mt-2"><DataView data={stops} /></div></details>}
                      </section>
                    );
                  })}
                </div>
              ) : <DataView data={env.data} />}
              <div className="mt-4"><RawJson data={env.data} /></div>
              <SourceNote meta={env.meta} kind="static" />
            </div>
          )}

          <div className="card p-4 sm:p-6">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold">Buses on route {route} right now</h2>
              <span className="badge bg-emerald-100 text-emerald-800">Real GPS</span>
            </div>
            {buses && !buses.ok && <ErrorBox error={buses.error} />}
            {buses?.ok && (buses.data.buses.length === 0
              ? <Empty title="No live buses reported on this route" hint="No tracked bus is currently matched to this route in the GTFS-Realtime feed." />
              : (
                <>
                  <p className="text-sm text-navy-700">{buses.data.buses.length} bus{buses.data.buses.length > 1 ? "es" : ""} reporting. Freshest GPS fix: {fmtAge(Math.min(...buses.data.buses.map((b) => b.ageSeconds ?? Infinity)))}.</p>
                  <button className="btn mt-3" onClick={() => onTrack(route!)}>Show on live map</button>
                </>
              ))}
          </div>
        </div>
      )}
      {!env && !loading && <Empty title="Search for a route" hint="Enter a route number above. Results come straight from the Reclaim Transit API." />}
    </div>
  );
}
