"use client";
import { useEffect, useRef, useState } from "react";
import { apiGet, type ClientEnvelope } from "@/lib/client";
import { findArray, toStop, type StopItem, type Json } from "@/lib/extract";
import { Empty, ErrorBox, Spinner } from "./ui";
import { RawJson } from "./DataView";

/** Labelled stop-name search against /api/stops. Calls onSelect when the user picks a real result. */
export default function StopPicker({ label, placeholder, selected, onSelect, initialQuery = "" }: {
  label: string; placeholder?: string; selected: StopItem | null; onSelect: (s: StopItem | null) => void; initialQuery?: string;
}) {
  const [q, setQ] = useState(initialQuery);
  const [env, setEnv] = useState<ClientEnvelope<Json> | null>(null);
  const [loading, setLoading] = useState(false);
  const seq = useRef(0);

  async function run(term: string) {
    const t = term.trim();
    if (t.length < 2) { setEnv(null); return; }
    const mine = ++seq.current;
    setLoading(true);
    const r = await apiGet<Json>("/api/stops", { q: t, limit: "15" });
    if (mine !== seq.current) return; // a newer search superseded this one
    setEnv(r); setLoading(false);
  }
  useEffect(() => { if (selected) return; const id = setTimeout(() => run(q), 350); return () => clearTimeout(id); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [q, selected]);

  const stops = env?.ok ? (findArray(env.data, ["stops", "results", "matches", "items"]) ?? []).map(toStop).filter((s): s is StopItem => !!s) : [];
  const inputId = `stop-${label.replace(/\W/g, "")}`;

  return (
    <div>
      <label htmlFor={inputId} className="label">{label}</label>
      {selected ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-accent bg-accent-light px-3 py-2 text-sm">
          <div className="min-w-0">
            <p className="truncate font-semibold text-navy-900">{selected.name}</p>
            <p className="text-xs text-navy-700">{selected.id ? `Stop ID: ${selected.id}` : "No stop ID returned: the name will be used"}</p>
          </div>
          <button className="btn-ghost shrink-0 !py-1" onClick={() => { onSelect(null); }}>Change</button>
        </div>
      ) : (
        <>
          <input id={inputId} className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder ?? "Type a stop name, e.g. Broadway"} autoComplete="off" />
          <div className="mt-2">
            {loading && <Spinner label="Searching stops…" />}
            {!loading && env && !env.ok && <ErrorBox error={env.error} onRetry={() => run(q)} />}
            {!loading && env?.ok && stops.length === 0 && (
              <>
                <Empty title={`No stops matched “${q.trim()}”`} hint="The API returned no stops for this search. Try a shorter or different spelling." />
                {!env.meta.empty && <div className="mt-2"><RawJson data={env.data} /></div>}
              </>
            )}
            {!loading && stops.length > 0 && (
              <ul className="max-h-72 divide-y divide-navy-100 overflow-auto rounded-lg border border-navy-100 bg-white text-sm">
                {stops.map((s, i) => (
                  <li key={`${s.id ?? s.name}-${i}`}>
                    <button className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-navy-50" onClick={() => onSelect(s)}>
                      <span className="min-w-0 truncate font-medium">{s.name}</span>
                      <span className="shrink-0 rounded bg-navy-50 px-2 py-0.5 font-mono text-xs text-navy-700">{s.id ?? "no id"}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
