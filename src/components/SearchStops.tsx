"use client";
import { useCallback, useEffect, useState } from "react";
import { apiGet, type ClientEnvelope } from "@/lib/client";
import { isObj, stopQuery, type Json, type StopItem } from "@/lib/extract";
import StopPicker from "./StopPicker";
import DataView, { RawJson } from "./DataView";
import { Empty, ErrorBox, PageHeader, SourceNote, Spinner } from "./ui";

const LIVE_KEY = /live|real.?time|predict|arriv|eta/i;
const SKIP_KEY = /^(timetable|stop|links?|map|maps|url|urls)$/i;

function Departures({ env }: { env: ClientEnvelope<Json> }) {
  if (!env.ok) return <ErrorBox error={env.error} />;
  const d = env.data;
  const tt = isObj(d) && isObj(d.timetable) ? d.timetable : null;
  const routes = tt && Array.isArray(tt.routes) ? tt.routes : null;
  const deps = tt && Array.isArray(tt.departures) ? tt.departures : null;
  // anything the API labels as live / predicted / arrivals is shown separately from the timetable
  const liveKeys = isObj(d) ? Object.keys(d).filter((k) => LIVE_KEY.test(k) && !SKIP_KEY.test(k)) : [];
  const liveVals = liveKeys.map((k) => ({ k, v: (d as Json)[k] })).filter(({ v }) => v != null && !(Array.isArray(v) && !v.length) && !(isObj(v) && !Object.keys(v).length));

  return (
    <div className="space-y-6">
      <section>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <h3 className="text-lg font-semibold">Live predictions</h3>
          <span className="badge bg-emerald-100 text-emerald-800">Real-time</span>
        </div>
        {liveVals.length ? (
          <div className="space-y-4">{liveVals.map(({ k, v }) => <div key={k}><p className="mb-1 text-xs font-semibold uppercase text-navy-500">{k.replace(/_/g, " ")}</p><DataView data={v} /></div>)}</div>
        ) : (
          <Empty title="No live predictions supplied for this stop right now" hint="The API only gives live arrivals near the current time and only where a bus is tracked towards this stop. Nothing is estimated here." />
        )}
      </section>

      <section>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <h3 className="text-lg font-semibold">Scheduled departures</h3>
          <span className="badge bg-navy-100 text-navy-800">Timetable (not live)</span>
        </div>
        {routes && routes.length > 0 && <div className="mb-4"><p className="mb-1 text-xs font-semibold uppercase text-navy-500">Routes serving this stop</p><DataView data={routes} /></div>}
        {deps && deps.length > 0 ? <DataView data={deps} />
          : tt ? <Empty title="No scheduled departures in this window" hint="Timetables are weekday timetables; try again at another time of day." />
          : <Empty title="The response had no timetable section" hint="Showing the raw response below instead of guessing." />}
      </section>
      <RawJson data={d} />
      <SourceNote meta={env.meta} kind="scheduled" />
    </div>
  );
}

export default function SearchStops({ presetStop }: { presetStop?: string }) {
  const [stop, setStop] = useState<StopItem | null>(null);
  const [env, setEnv] = useState<ClientEnvelope<Json> | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async (s: StopItem) => {
    setLoading(true); setEnv(null);
    setEnv(await apiGet<Json>("/api/departures", { stop: stopQuery(s) }));
    setLoading(false);
  }, []);
  useEffect(() => { if (stop) load(stop); else setEnv(null); }, [stop, load]);

  return (
    <div>
      <PageHeader title="Bus Stops" subtitle="Search Chennai MTC stops by name, select one, then see its scheduled departures and any live predictions." />
      <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
        <div className="card h-fit p-4"><StopPicker label="Stop name" selected={stop} onSelect={setStop} initialQuery={presetStop} /></div>
        <div className="card min-h-[12rem] p-4 sm:p-6">
          {!stop && <Empty title="Select a stop" hint="Departures appear here once you pick a stop from the search results." />}
          {stop && <h2 className="mb-4 text-xl font-bold">{stop.name}{stop.id && <span className="ml-2 font-mono text-sm font-normal text-navy-500">{stop.id}</span>}</h2>}
          {loading && <Spinner label="Loading departures…" />}
          {env && <Departures env={env} />}
        </div>
      </div>
    </div>
  );
}
