"use client";
import { PageHeader } from "./ui";

const ROWS = [
  ["GET /api/systems?query=", "/systems", "Bus networks and which have live buses, arrivals, planner", "Static registry"],
  ["GET /api/stops?q=", "/stops?system=mtc&q=", "Stop search by name", "Static GTFS"],
  ["GET /api/routes?route=", "/route?system=mtc&route=", "Route directions, stops, trips/day, first and last bus", "Static GTFS (+ buses now where live)"],
  ["GET /api/departures?stop=", "/departures?system=mtc&stop=", "Timetable from now + live predicted arrivals when available", "Scheduled + real-time"],
  ["GET /api/plan?from=&to=", "/plan?system=mtc&from=&to=", "Journey options (RAPTOR over the weekday timetable)", "Scheduled"],
  ["GET /api/buses[?route=]", "maps.reclaim.city/mapsv2/rt/vehicle_positions.json", "Real GPS of every tracked bus (GTFS-Realtime, JSON mapping)", "Real-time"],
];

export default function ApiDocs() {
  return (
    <div>
      <PageHeader title="API Documentation" subtitle="How this app talks to the Reclaim Public Transit API. The full write-up, with observed responses, is in API_DOCUMENTATION.md in the project root." />
      <div className="space-y-6">
        <div className="card p-4 sm:p-6">
          <h2 className="mb-3 text-lg font-bold">Provider</h2>
          <ul className="space-y-1 text-sm">
            <li>Provider: <strong>reclaim.city</strong> (Reclaim Chennai), free and open, no API key, CORS open.</li>
            <li>Docs: <a className="text-accent underline" href="https://api.reclaim.city/transit/v1/" target="_blank" rel="noreferrer">api.reclaim.city/transit/v1</a> · <a className="text-accent underline" href="https://api.reclaim.city/transit/v1/openapi.json" target="_blank" rel="noreferrer">OpenAPI</a></li>
            <li>Rate limit: 120 requests/minute/IP (HTTP 429 beyond that); answers are cached upstream for 15 s.</li>
            <li>Network id: <code>mtc</code> (transit API) · <code>mapsv2</code> (GTFS-Realtime folder) · static GTFS: <a className="text-accent underline" href="https://maps.reclaim.city/gtfs/mtc.zip">mtc.zip</a></li>
          </ul>
        </div>
        <div className="card overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-navy-50 text-xs uppercase tracking-wide text-navy-500"><tr>{["This app's endpoint", "Calls upstream", "Returns", "Data type"].map((h) => <th key={h} className="px-3 py-2">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-navy-100">{ROWS.map((r) => <tr key={r[0]} className="align-top">{r.map((c, i) => <td key={i} className={`px-3 py-2 ${i < 2 ? "font-mono text-xs" : ""}`}>{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
        <div className="card p-4 text-sm sm:p-6">
          <h2 className="mb-2 text-lg font-bold">How errors appear</h2>
          <p>Every proxy endpoint returns <code>{"{ ok, data | error, meta }"}</code>. Network failures, timeouts, HTTP errors, rate limiting, non-JSON bodies, invalid JSON and empty results are each reported with a specific code and shown on screen. The “API connected” indicator only turns green after a real, valid response, and keeps the time of the last successful refresh.</p>
        </div>
      </div>
    </div>
  );
}
