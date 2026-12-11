#!/usr/bin/env node
/**
 * Captures REAL responses from the Reclaim API into docs/samples/.
 * A file is written only when the call returns HTTP 200 + a JSON content-type + parseable JSON.
 * Usage:  npm run capture            (needs internet access to api.reclaim.city)
 */
import { mkdir, writeFile } from "node:fs/promises";

const API = process.env.RECLAIM_API_BASE ?? "https://api.reclaim.city/transit/v1";
const MAPS = process.env.RECLAIM_MAPS_BASE ?? "https://maps.reclaim.city";
const SYS = process.env.RECLAIM_SYSTEM_ID ?? "mtc";
const RT = process.env.RECLAIM_RT_NETWORK ?? "mapsv2";
const UA = { "User-Agent": "TransitChennai/1.0 sample-capture", Accept: "application/json" };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url) {
  try {
    const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20000) });
    const ct = res.headers.get("content-type") ?? "";
    const text = await res.text();
    let json = null, validJson = false;
    try { json = JSON.parse(text); validJson = true; } catch { /* leave null */ }
    return { status: res.status, ct, json, validJson, bytes: text.length };
  } catch (e) { return { status: 0, ct: "", json: null, validJson: false, bytes: 0, err: String(e.cause?.message ?? e.message) }; }
}

const q = (o) => new URLSearchParams(o).toString();
const jobs = [
  ["systems", `${API}/systems?${q({ query: "chennai" })}`],
  ["stops", `${API}/stops?${q({ system: SYS, q: "central" })}`],
  ["route", `${API}/route?${q({ system: SYS, route: "21G" })}`],
  ["departures", `${API}/departures?${q({ system: SYS, stop: "S00157" })}`],
  ["plan", `${API}/plan?${q({ system: SYS, from: "S00157", to: "S00026" })}`],
  ["vehicle_positions", `${MAPS}/${RT}/rt/vehicle_positions.json`],
  ["trip_updates", `${MAPS}/${RT}/rt/trip_updates.json`],
  ["rt_status", `${MAPS}/${RT}/rt/status.json`],
];

await mkdir("docs/samples", { recursive: true });
const rows = [];
for (const [name, url] of jobs) {
  const r = await get(url);
  const ok = r.status === 200 && /json/i.test(r.ct) && r.validJson;
  if (ok) {
    let out = r.json;
    // keep the big feeds small: first 5 entities only, noted in the file
    if (Array.isArray(out?.entity) && out.entity.length > 5) out = { ...out, _note: `truncated by capture script: first 5 of ${out.entity.length} entities`, entity: out.entity.slice(0, 5) };
    await writeFile(`docs/samples/${name}.sample.json`, JSON.stringify({ _captured: new Date().toISOString(), _url: url, _httpStatus: r.status, _contentType: r.ct, response: out }, null, 2));
  }
  rows.push({ endpoint: name, http: r.status || "network error", contentType: r.ct || "-", validJson: r.validJson, bytes: r.bytes, saved: ok ? `docs/samples/${name}.sample.json` : "NOT saved", note: r.err ?? "" });
  await sleep(600); // stay well under 120 req/min
}
console.table(rows);
console.log("\nOnly rows with saved paths are real, validated samples. Paste their shapes into API_DOCUMENTATION.md section 6.");
