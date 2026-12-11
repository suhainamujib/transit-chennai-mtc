"use client";
import { isObj, isScalar, type Json } from "@/lib/extract";

const URL_RE = /^https?:\/\//i;
const pretty = (k: string) => k.replace(/_/g, " ");

function Scalar({ v }: { v: string | number | boolean | null }) {
  if (v === null) return <span className="text-navy-300">—</span>;
  if (typeof v === "string" && URL_RE.test(v)) return <a href={v} target="_blank" rel="noreferrer" className="break-all text-accent underline">{v.length > 48 ? v.slice(0, 45) + "…" : v}</a>;
  if (typeof v === "boolean") return <span>{v ? "yes" : "no"}</span>;
  return <span>{String(v)}</span>;
}

/** Renders arbitrary JSON as tables / key-value lists. Used wherever the API's schema is not fixed. */
export default function DataView({ data, depth = 0 }: { data: Json; depth?: number }) {
  if (isScalar(data)) return <Scalar v={data} />;
  if (depth > 5) return <code className="text-xs">{JSON.stringify(data).slice(0, 120)}…</code>;

  if (Array.isArray(data)) {
    if (!data.length) return <span className="text-navy-500">empty list</span>;
    if (data.every(isScalar)) return <div className="flex flex-wrap gap-1">{data.map((v, i) => <span key={i} className="badge bg-navy-50 text-navy-800"><Scalar v={v} /></span>)}</div>;
    if (data.every(isObj)) {
      const cols: string[] = [];
      for (const row of data.slice(0, 50)) for (const k of Object.keys(row)) if (!cols.includes(k)) cols.push(k);
      return (
        <div className="overflow-x-auto rounded-lg border border-navy-100">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-navy-50 text-xs uppercase tracking-wide text-navy-500">
              <tr>{cols.map((c) => <th key={c} className="whitespace-nowrap px-3 py-2 font-semibold">{pretty(c)}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-navy-100">
              {data.slice(0, 300).map((row, i) => (
                <tr key={i} className="align-top">
                  {cols.map((c) => (
                    <td key={c} className="px-3 py-2">
                      {isScalar(row[c]) ? <Scalar v={row[c]} /> : row[c] === undefined ? <span className="text-navy-300">—</span> : (
                        <details><summary className="cursor-pointer text-accent">{Array.isArray(row[c]) ? `${row[c].length} items` : "details"}</summary><div className="mt-2 min-w-[14rem]"><DataView data={row[c]} depth={depth + 1} /></div></details>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {data.length > 300 && <p className="border-t border-navy-100 px-3 py-2 text-xs text-navy-500">Showing first 300 of {data.length} rows.</p>}
        </div>
      );
    }
    return <ul className="list-disc pl-5 text-sm">{data.map((v, i) => <li key={i}><DataView data={v} depth={depth + 1} /></li>)}</ul>;
  }

  const entries = Object.entries(data as Record<string, Json>);
  if (!entries.length) return <span className="text-navy-500">empty object</span>;
  return (
    <dl className="divide-y divide-navy-100 rounded-lg border border-navy-100 text-sm">
      {entries.map(([k, v]) => (
        <div key={k} className="grid gap-1 px-3 py-2 sm:grid-cols-[11rem_1fr]">
          <dt className="font-medium capitalize text-navy-500">{pretty(k)}</dt>
          <dd className="min-w-0">{isScalar(v) ? <Scalar v={v} /> : <DataView data={v} depth={depth + 1} />}</dd>
        </div>
      ))}
    </dl>
  );
}

export function RawJson({ data, label = "Raw API response" }: { data: Json; label?: string }) {
  return (
    <details className="rounded-lg border border-navy-100 bg-navy-50/60 text-sm">
      <summary className="cursor-pointer px-3 py-2 font-medium text-navy-700">{label}</summary>
      <pre className="max-h-96 overflow-auto border-t border-navy-100 p-3 text-xs">{JSON.stringify(data, null, 2)}</pre>
    </details>
  );
}
