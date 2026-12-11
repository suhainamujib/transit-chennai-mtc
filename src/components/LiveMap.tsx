"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { apiGet, fmtAge, fmtTime, type ClientEnvelope } from "@/lib/client";
import type { Bus, BusesPayload } from "@/app/api/buses/route";
import { Empty, ErrorBox, PageHeader, Spinner } from "./ui";

const REFRESH_MS = 15_000; // upstream feed updates every 10-15 s
const CHENNAI: L.LatLngExpression = [13.0827, 80.2707];
const FRESH = 120; // seconds: fix younger than this is "fresh"

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

function popup(b: Bus) {
  const rows: [string, string][] = [
    ["Route", b.routeId ?? "not matched to a route"],
    ["Vehicle ID", b.id],
    ["Position", `${b.lat.toFixed(5)}, ${b.lon.toFixed(5)} (GPS)`],
    ["Last GPS fix", b.fixTime ? `${fmtTime(b.fixTime)} (${fmtAge(b.ageSeconds)})` : "unknown"],
    ["Trip", b.tripType === "NEW" ? "extra trip (not in timetable)" : b.tripType === "SCHEDULED" ? "timetabled trip" : "none (position only)"],
    ["Status", b.status ? b.status.replace(/_/g, " ").toLowerCase() : "unknown"],
    ["Next/at stop", b.stopId ?? "unknown"],
  ];
  if (b.bearing !== null) rows.push(["Heading", `${Math.round(b.bearing)}°`]);
  return `<div style="font-size:12px;line-height:1.5"><strong style="font-size:14px">Bus ${esc(b.id)}</strong><table>${rows.map(([k, v]) => `<tr><td style="color:#5B7394;padding-right:8px">${k}</td><td>${esc(v)}</td></tr>`).join("")}</table></div>`;
}

export default function LiveMap({ initialRoute = "" }: { initialRoute?: string }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const fitted = useRef(false);
  const [routeInput, setRouteInput] = useState(initialRoute);
  const [route, setRoute] = useState(initialRoute);
  const [env, setEnv] = useState<ClientEnvelope<BusesPayload> | null>(null);
  const [lastGood, setLastGood] = useState<BusesPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [paused, setPaused] = useState(false);

  const load = useCallback(async () => {
    const r = await apiGet<BusesPayload>("/api/buses", { route: route || undefined });
    setEnv(r); setLoading(false);
    if (r.ok) setLastGood(r.data);
  }, [route]);

  useEffect(() => { setLoading(true); fitted.current = false; load(); }, [load]);
  useEffect(() => { if (paused) return; const t = setInterval(load, REFRESH_MS); return () => clearInterval(t); }, [load, paused]);

  // create the map once
  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { center: CHENNAI, zoom: 11 });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(m);
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    return () => { m.remove(); map.current = null; };
  }, []);

  // redraw markers whenever fresh data arrives (real GPS only)
  useEffect(() => {
    if (!map.current || !layer.current || !lastGood) return;
    layer.current.clearLayers();
    const pts: L.LatLngTuple[] = [];
    for (const b of lastGood.buses) {
      const fresh = b.ageSeconds !== null && b.ageSeconds <= FRESH;
      L.circleMarker([b.lat, b.lon], { radius: 6, weight: 1.5, color: "#fff", fillColor: fresh ? "#1D4ED8" : "#8A9BB5", fillOpacity: 0.95 })
        .bindPopup(popup(b)).bindTooltip(b.routeId ? `${b.routeId} · ${b.id}` : b.id).addTo(layer.current);
      pts.push([b.lat, b.lon]);
    }
    if (!fitted.current && pts.length && route) { map.current.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 15 }); fitted.current = true; }
  }, [lastGood, route]);

  const d = lastGood;
  const stale = env && !env.ok;
  const feedStale = d?.feed.ageSeconds != null && d.feed.ageSeconds > 120;

  return (
    <div>
      <PageHeader title="Live Tracking" subtitle="Real GPS positions of MTC buses from the GTFS-Realtime VehiclePositions feed, refreshed every 15 seconds." />
      <form className="card mb-4 flex flex-col gap-3 p-4 sm:flex-row sm:items-end" onSubmit={(e) => { e.preventDefault(); setRoute(routeInput.trim()); }}>
        <div className="flex-1">
          <label htmlFor="live-route" className="label">Filter by route (optional)</label>
          <input id="live-route" className="input" value={routeInput} onChange={(e) => setRouteInput(e.target.value)} placeholder="e.g. 21G — leave empty for all buses" maxLength={20} />
        </div>
        <button className="btn">Apply</button>
        {route && <button type="button" className="btn-ghost" onClick={() => { setRouteInput(""); setRoute(""); }}>Show all</button>}
        <button type="button" className="btn-ghost" onClick={() => setPaused((p) => !p)}>{paused ? "Resume auto-refresh" : "Pause"}</button>
      </form>

      {stale && env && !env.ok && <div className="mb-4"><ErrorBox error={env.error} onRetry={load} /></div>}
      {stale && d && <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">The map below shows the last successful data (feed time {fmtTime(d.feed.timestamp)}). It is not current.</p>}
      {feedStale && <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">The upstream feed itself is {fmtAge(d!.feed.ageSeconds)} old, so these positions may be out of date.</p>}

      <div className="card relative overflow-hidden">
        <div ref={el} className="h-[55vh] min-h-[22rem] w-full" role="application" aria-label="Map of live MTC buses" />
        {loading && <div className="absolute inset-0 z-[500] flex items-center justify-center bg-white/70"><Spinner label="Loading live buses…" /></div>}
        <div className="absolute bottom-3 left-3 z-[500] rounded-lg bg-white/95 p-2 text-xs shadow">
          <p className="font-semibold">All markers are real GPS fixes</p>
          <p className="mt-1 flex items-center gap-1"><span className="inline-block h-3 w-3 rounded-full bg-accent" /> fix under 2 min old</p>
          <p className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded-full" style={{ background: "#8A9BB5" }} /> older fix</p>
          <p className="mt-1 text-navy-500">No estimated positions are drawn.</p>
        </div>
      </div>

      {d && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Buses on map" value={String(d.returned)} sub={d.truncated ? "list truncated" : route ? `route ${route}` : "whole network"} />
          <Stat label="Feed timestamp" value={fmtTime(d.feed.timestamp)} sub={fmtAge(d.feed.ageSeconds)} />
          <Stat label="On a timetabled trip" value={String(d.scheduledTrips)} sub={`${d.extraTrips} extra trips · ${d.positionOnly} position only`} />
          <Stat label="Rejected (bad coordinates)" value={String(d.invalidCoordinates)} sub="excluded from map" />
        </div>
      )}

      {env?.ok && env.data.buses.length === 0 && (
        <div className="mt-4"><Empty title={route ? `No live buses on route “${route}”` : "No live buses available"} hint={route ? "No bus with a valid GPS position is currently matched to this route." : "The feed contains no buses with valid coordinates right now."} /></div>
      )}

      {d && d.buses.length > 0 && (
        <div className="card mt-4 overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-navy-50 text-xs uppercase tracking-wide text-navy-500"><tr>{["Route", "Vehicle", "Latitude", "Longitude", "Last GPS fix", "Trip"].map((h) => <th key={h} className="whitespace-nowrap px-3 py-2">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-navy-100">
              {d.buses.slice(0, 50).map((b) => (
                <tr key={b.id} className="cursor-pointer hover:bg-navy-50" onClick={() => map.current?.setView([b.lat, b.lon], 15)}>
                  <td className="px-3 py-2 font-semibold">{b.routeId ?? "—"}</td><td className="px-3 py-2 font-mono">{b.id}</td>
                  <td className="px-3 py-2">{b.lat.toFixed(5)}</td><td className="px-3 py-2">{b.lon.toFixed(5)}</td>
                  <td className="px-3 py-2">{fmtTime(b.fixTime)} <span className="text-navy-500">({fmtAge(b.ageSeconds)})</span></td>
                  <td className="px-3 py-2">{b.tripType === "NEW" ? "extra" : b.tripType === "SCHEDULED" ? "timetabled" : "none"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="border-t border-navy-100 px-3 py-2 text-xs text-navy-500">Showing {Math.min(50, d.buses.length)} of {d.buses.length}. Click a row to centre the map on that bus.</p>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return <div className="card p-4"><p className="label !mb-0">{label}</p><p className="mt-1 text-2xl font-bold">{value}</p>{sub && <p className="text-xs text-navy-500">{sub}</p>}</div>;
}
