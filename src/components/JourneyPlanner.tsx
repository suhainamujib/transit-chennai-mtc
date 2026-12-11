"use client";
import { useState } from "react";
import { apiGet, type ClientEnvelope } from "@/lib/client";
import { findArray, firstNumber, isObj, stopQuery, type Json, type StopItem } from "@/lib/extract";
import StopPicker from "./StopPicker";
import DataView, { RawJson } from "./DataView";
import { Empty, ErrorBox, PageHeader, SourceNote, Spinner } from "./ui";

const FIELDS: [string, string[], string][] = [
  ["Duration", ["duration_min", "total_min", "minutes", "duration", "total_minutes"], "min"],
  ["Changes", ["changes", "transfers", "num_changes"], ""],
  ["Walking", ["walk_m", "walking_m", "walk_distance_m", "walk_total_m"], "m"],
  ["Waiting", ["wait_min", "waiting_min", "wait_total_min", "wait"], "min"],
];

function Option({ o, i }: { o: Json; i: number }) {
  // Summary chips are shown only for fields the API actually provided under a recognised name.
  const chips = isObj(o) ? FIELDS.map(([label, keys, unit]) => ({ label, v: firstNumber(o, keys), unit })).filter((c) => c.v !== null) : [];
  return (
    <article className="card p-4">
      <h3 className="mb-2 font-semibold">Option {i + 1}</h3>
      {chips.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {chips.map((c) => <span key={c.label} className="badge bg-accent-light px-3 py-1 text-accent-dark">{c.label}: {c.v}{c.unit && ` ${c.unit}`}</span>)}
        </div>
      )}
      <DataView data={o} />
    </article>
  );
}

export default function JourneyPlanner() {
  const [from, setFrom] = useState<StopItem | null>(null);
  const [to, setTo] = useState<StopItem | null>(null);
  const [time, setTime] = useState("");
  const [env, setEnv] = useState<ClientEnvelope<Json> | null>(null);
  const [loading, setLoading] = useState(false);

  async function plan() {
    if (!from || !to) return;
    setLoading(true); setEnv(null);
    setEnv(await apiGet<Json>("/api/plan", { from: stopQuery(from), to: stopQuery(to), time: time || undefined }));
    setLoading(false);
  }
  const options = env?.ok ? findArray(env.data, ["journeys", "itineraries", "options", "plans", "trips", "results"]) : null;
  const same = from && to && stopQuery(from) === stopQuery(to);

  return (
    <div>
      <PageHeader title="Journey Planner" subtitle="Find bus journeys between two stops using the Reclaim planner (timetable-based). Options, walking, changes and waiting times are shown exactly as the API returns them." />
      <div className="card mb-6 grid gap-4 p-4 sm:p-6 lg:grid-cols-2">
        <StopPicker label="From" selected={from} onSelect={setFrom} placeholder="Starting stop" />
        <StopPicker label="To" selected={to} onSelect={setTo} placeholder="Destination stop" />
        <div>
          <label htmlFor="plan-time" className="label">Depart at (optional, IST)</label>
          <input id="plan-time" className="input" value={time} onChange={(e) => setTime(e.target.value)} placeholder="e.g. 09:30 or 6 pm (default: now)" maxLength={10} />
        </div>
        <div className="flex items-end">
          <button className="btn w-full sm:w-auto" disabled={!from || !to || !!same || loading} onClick={plan}>{loading ? "Planning…" : "Plan journey"}</button>
          {same && <p className="ml-3 text-sm text-red-700">Choose two different stops.</p>}
        </div>
      </div>

      {loading && <Spinner label="Planning journey…" />}
      {env && !env.ok && <ErrorBox error={env.error} onRetry={plan} />}
      {env?.ok && (
        <div className="space-y-4">
          {env.meta.empty || (Array.isArray(options) && options.length === 0)
            ? <Empty title="No journey options found" hint="The planner answered but returned no routes for these stops at this time. Try different stops or a different time." />
            : Array.isArray(options) && options.length > 0
              ? options.map((o, i) => <Option key={i} o={o} i={i} />)
              : <div className="card p-4"><p className="mb-2 text-sm text-navy-500">The response did not contain a recognisable list of options, so it is shown as received:</p><DataView data={env.data} /></div>}
          <RawJson data={env.data} />
          <SourceNote meta={env.meta} kind="scheduled" />
        </div>
      )}
    </div>
  );
}
