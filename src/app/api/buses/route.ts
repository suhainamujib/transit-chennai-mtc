import { NextRequest, NextResponse } from "next/server";
import { MAPS_BASE, RT_NETWORK, badRequest, cleanRoute, fetchJson, reply, type Envelope } from "@/lib/reclaim-api";

export const dynamic = "force-dynamic";

/** Shape of the GTFS-Realtime VehiclePositions JSON, as observed on 2026-12-11. All fields except `id` may be absent. */
interface RtEntity {
  id?: string;
  vehicle?: {
    trip?: { tripId?: string; startDate?: string; scheduleRelationship?: string; routeId?: string };
    position?: { latitude?: number; longitude?: number; bearing?: number; speed?: number };
    currentStopSequence?: number;
    currentStatus?: string;
    timestamp?: string | number;
    stopId?: string;
    vehicle?: { id?: string; label?: string; licensePlate?: string; wheelchairAccessible?: string };
  };
}
interface RtFeed { header?: { timestamp?: string | number; feedVersion?: string; incrementality?: string }; entity?: RtEntity[] }

export interface Bus {
  id: string;
  label: string | null;
  routeId: string | null;
  tripId: string | null;
  /** SCHEDULED = matched to a timetable trip, NEW = extra trip, null = position only (no trip) */
  tripType: string | null;
  lat: number;
  lon: number;
  bearing: number | null;
  /** Unix seconds of this bus's own GPS fix */
  fixTime: number | null;
  ageSeconds: number | null;
  status: string | null;
  stopId: string | null;
  wheelchairAccessible: boolean | null;
  /** always "gps": this endpoint only returns real GPS fixes from the GTFS-Realtime feed */
  positionType: "gps";
}
export interface BusesPayload {
  feed: { timestamp: number | null; ageSeconds: number | null; version: string | null; incrementality: string | null };
  totalEntities: number;
  invalidCoordinates: number;
  withTrip: number;
  scheduledTrips: number;
  extraTrips: number;
  positionOnly: number;
  returned: number;
  truncated: boolean;
  buses: Bus[];
}

const num = (v: unknown): number | null => {
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : null;
};

/** GET /api/buses[?route=21G][&limit=3000]  ->  GTFS-RT vehicle_positions.json (real GPS) */
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const routeRaw = p.get("route");
  const route = routeRaw === null ? null : cleanRoute(routeRaw);
  if (routeRaw !== null && !route) return badRequest("`route` contains invalid characters.");
  const limitRaw = p.get("limit");
  let limit = 3000;
  if (limitRaw !== null) {
    const n = Number(limitRaw);
    if (!Number.isInteger(n) || n < 1 || n > 5000) return badRequest("`limit` must be an integer from 1 to 5000.");
    limit = n;
  }

  const url = `${MAPS_BASE}/${RT_NETWORK}/rt/vehicle_positions.json`;
  const up = await fetchJson<RtFeed>(url);
  if (!up.env.ok) return reply(up);

  const feed = up.env.data;
  if (!feed || typeof feed !== "object" || !Array.isArray(feed.entity)) {
    const env: Envelope<never> = {
      ok: false,
      error: { code: "INVALID_FEED", message: "Feed JSON has no `entity` array, so it is not a GTFS-Realtime VehiclePositions feed." },
      meta: up.env.meta,
    };
    return NextResponse.json(env, { status: 502 });
  }

  const now = Math.floor(Date.now() / 1000);
  const feedTs = num(feed.header?.timestamp);
  let invalid = 0, withTrip = 0, scheduled = 0, extra = 0;
  const all: Bus[] = [];
  for (const e of feed.entity) {
    const v = e.vehicle;
    const lat = num(v?.position?.latitude);
    const lon = num(v?.position?.longitude);
    // reject missing, out-of-range and null-island coordinates
    if (lat === null || lon === null || Math.abs(lat) > 90 || Math.abs(lon) > 180 || (lat === 0 && lon === 0)) { invalid++; continue; }
    const trip = v?.trip;
    if (trip?.tripId) { withTrip++; if (trip.scheduleRelationship === "NEW") extra++; else scheduled++; }
    const fix = num(v?.timestamp);
    all.push({
      id: v?.vehicle?.id ?? e.id ?? "unknown",
      label: v?.vehicle?.label ?? null,
      routeId: trip?.routeId ?? null,
      tripId: trip?.tripId ?? null,
      tripType: trip?.tripId ? trip.scheduleRelationship ?? null : null,
      lat, lon,
      bearing: num(v?.position?.bearing),
      fixTime: fix,
      ageSeconds: fix === null ? null : Math.max(0, now - fix),
      status: v?.currentStatus ?? null,
      stopId: v?.stopId ?? null,
      wheelchairAccessible: v?.vehicle?.wheelchairAccessible ? v.vehicle.wheelchairAccessible === "WHEELCHAIR_ACCESSIBLE" : null,
      positionType: "gps",
    });
  }
  const filtered = route ? all.filter((b) => b.routeId?.toLowerCase() === route.toLowerCase()) : all;
  const payload: BusesPayload = {
    feed: {
      timestamp: feedTs,
      ageSeconds: feedTs === null ? null : Math.max(0, now - feedTs),
      version: feed.header?.feedVersion ?? null,
      incrementality: feed.header?.incrementality ?? null,
    },
    totalEntities: feed.entity.length,
    invalidCoordinates: invalid,
    withTrip, scheduledTrips: scheduled, extraTrips: extra,
    positionOnly: all.length - withTrip,
    returned: Math.min(filtered.length, limit),
    truncated: filtered.length > limit,
    buses: filtered.slice(0, limit),
  };
  const env: Envelope<BusesPayload> = { ok: true, data: payload, meta: { ...up.env.meta, empty: filtered.length === 0 } };
  return NextResponse.json(env, { headers: { "Cache-Control": "no-store" } });
}
