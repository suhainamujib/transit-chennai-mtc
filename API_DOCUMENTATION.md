# API Documentation – Transit (Chennai MTC)

> **Honesty note.** This document separates three kinds of information:
> - ✅ **Observed** – I received this response and read it (2026-12-11).
> - 📘 **Documented** – taken from the provider's official docs/OpenAPI; *not* observed by me.
> - ⏳ **Not yet observed** – I could not call this endpoint from my build environment (its network allowlist blocks `api.reclaim.city`, and my fetch tool refuses hand-built query URLs). Run `npm run capture` on your machine to record real samples, then paste the shapes into section 6. No sample below is invented.

## 1. Provider and official documentation

| | |
|---|---|
| Provider | reclaim.city / Reclaim Chennai (independent public-interest data project) |
| Docs | https://api.reclaim.city/transit/v1/ (index), https://api.reclaim.city/docs/#buses |
| OpenAPI 3.1 | https://api.reclaim.city/transit/v1/openapi.json |
| MCP server | https://api.reclaim.city/transit/mcp (not used by this app) |
| Licence | Data keeps each source's licence – see https://maps.reclaim.city/gtfs/feeds.json |

## 2. Base URLs

| Purpose | URL | Env var |
|---|---|---|
| Transit API | `https://api.reclaim.city/transit/v1` | `RECLAIM_API_BASE` |
| GTFS / GTFS-RT host | `https://maps.reclaim.city` | `RECLAIM_MAPS_BASE` |
| System id | `mtc` | `RECLAIM_SYSTEM_ID` |
| Realtime folder for MTC | `mapsv2` | `RECLAIM_RT_NETWORK` |

Static GTFS: `https://maps.reclaim.city/gtfs/mtc.zip` ("Chennai One" MTC GTFS; ids match the live feeds).

## 3. Authentication and rate limits (📘 documented)

- **No API key, no sign-up.** Read-only. CORS is open (`Access-Control-Allow-Origin: *`).
- **Transit API:** 120 requests / minute / IP, then HTTP `429`. Answers cached 15 s (`systems` 10 min).
- **GTFS-RT files:** static files cached ~10 s; the provider asks you to poll every 15–30 s. This app polls `/api/buses` every 15 s.
- Errors are JSON `{"error": "…"}` with `400` (bad parameter), `429`, or `503` (a source unreachable).
- The provider asks clients to send a descriptive `User-Agent`; the backend sends `TransitChennai/1.0`.

## 4. Endpoints used

All transit-API calls add `system=mtc` automatically.

| App endpoint | Upstream call | Parameters (✓ = required) | Data type |
|---|---|---|---|
| `GET /api/systems` | `GET {API}/systems` | `query` | Static registry |
| `GET /api/stops` | `GET {API}/stops` | `q`✓ (1–80 chars), `limit` 1–25 | **Static GTFS** (stop names/ids) |
| `GET /api/routes` | `GET {API}/route` | `route`✓ (e.g. `21G`), `stop` | **Static GTFS** structure + live buses where available |
| `GET /api/departures` | `GET {API}/departures` | `stop`✓ (id or name), `time` (`HH:MM`/`2 pm`), `route` | **Scheduled** timetable + **real-time** predicted arrivals near now |
| `GET /api/plan` | `GET {API}/plan` | `from`✓, `to`✓, `time` | **Scheduled** (RAPTOR over the weekday timetable) |
| `GET /api/buses` | `GET {MAPS}/mapsv2/rt/vehicle_positions.json` | `route` (filtered by us), `limit` | **Real-time** GTFS-RT VehiclePositions |

Further upstream parameters in the OpenAPI that the app does not expose: `departures` → `window_min`, `to`, `limit`; `plan` → `arrive_by`, `max`; `route` → `limit_stops`; `buses` → `bus`, `lat`, `lon`, `radius_m`, `limit`; `stops` → `lat`, `lon`.

### Which feature uses which kind of data

| Feature | Static GTFS | Scheduled timetable | Real-time |
|---|---|---|---|
| Stop search | ✔ | | |
| Route details | ✔ (stops order, trips/day, first/last bus) | ✔ | buses-on-route count via GPS feed |
| Departures | | ✔ labelled "Scheduled departures" | ✔ labelled "Live predictions" (only if the API returns them) |
| Journey planner | | ✔ (weekday timetable) | – |
| Live tracking | | | ✔ real GPS only |
| Dashboard stats | | | ✔ computed from the live feed |

The UI never mixes the two: scheduled rows carry a grey "Timetable (not live)" badge, live data a green "Real-time"/"Real GPS" badge.

## 5. Response structures

### 5.1 ✅ Observed: GTFS-RT VehiclePositions JSON

`GET https://maps.reclaim.city/mapsv2/rt/vehicle_positions.json` → HTTP 200, `Content-Type: application/json`. Real excerpt saved at `docs/samples/vehicle_positions.sample.json` (3 genuine entities copied verbatim from the live feed on 2026-12-11).

```
{
  "header": { "gtfsRealtimeVersion": "2.0", "incrementality": "FULL_DATASET",
              "timestamp": "1796989536", "feedVersion": "chennai-one-2026-10-17+loopfix-2026-12-06" },
  "entity": [ { "id": "K0110",
      "vehicle": {
        "trip": { "tripId": "3055-O-UP-203584", "startDate": "20261211",
                  "scheduleRelationship": "SCHEDULED", "routeId": "4" },
        "position": { "latitude": 13.11291, "longitude": 80.29224, "bearing": 12.0 },
        "currentStopSequence": 8, "currentStatus": "IN_TRANSIT_TO",
        "timestamp": "1796989407", "stopId": "SMd92e7967",
        "vehicle": { "id": "K0110", "label": "K0110", "licensePlate": "K0110" } } }, … ] }
```

Things observed in the real feed that shaped the code:

1. **Timestamps are strings** of Unix seconds (`"1796989536"`), not numbers → the backend converts with `Number()`.
2. **`trip` is optional.** Many buses have only `position` + `timestamp` + `vehicle` ("position only"). The app labels them "none (position only)".
3. **`scheduleRelationship: "NEW"`** with `tripId` starting `new-…` = extra trips not in the timetable (documented by the provider as experimental in the GTFS-RT spec). Shown as "extra trip".
4. **Fix ages vary a lot.** Each bus has its own `timestamp`; some were ~30 minutes older than the feed header. The map greys any fix older than 2 minutes and shows the age in each popup.
5. `currentStopSequence` is absent on NEW trips; `currentStatus` seen: `IN_TRANSIT_TO`, `STOPPED_AT`. `wheelchairAccessible` appears only on some vehicles.
6. Stop ids come in two shapes (`S00157`, `SMd92e7967`); route ids are bus numbers (`21G`, `570`, `M70`, `A51CT` …).
7. The feed is large (hundreds of KB, ~1,000+ buses) and was "FULL_DATASET".

All coordinates are **real GPS fixes**. The provider also publishes *estimated* positions (`/mapsv2/live/now.json`, "Not GPS") — **this app does not use them**, so every marker on the map is GPS, and the map says so.

### 5.2 📘 Documented (provider docs, not observed by me): departures

From the provider's documentation, for a Bengaluru query (shape only – the MTC values will differ):

```
{"stop": {"name": "Kadubisanahalli", "stop_ids": ["Dq0KLkq8", "taVpv34i"], "walk_from_point_m": 0, ...},
 "timetable": {"routes": [{"route": "KIA-8", "towards": "…", "departures": 6, "every_min": 14}, ...],
  "departures": [{"at": "12:07", "route": "KIA-8", "arrives": "14:18", "ride_min": 131}, ...]}, ...}
```

The app reads `timetable.routes` and `timetable.departures` when present. The provider says live predictions appear "near the current time … where the network has a live feed", but does **not** document the key they are under. The app therefore shows, as "Live predictions", any top-level key whose name matches `live|real-time|predict|arriv|eta`; if none exists it says no live predictions were supplied. The raw JSON is always available in a collapsible block.

### 5.3 ⏳ Not yet observed: `/systems`, `/stops`, `/route`, `/plan`

Provider docs describe them only in prose:
- `systems` – networks with ids, maps, and which have live buses, live arrivals, planner, alerts.
- `stops` – "stop ids, names, positions and map links"; every answer carries map links.
- `route` – "each direction's stops in order with running minutes, trips a day, first and last bus, trips by hour, and the buses on it right now where live".
- `plan` – journeys "with walks, changes, waits and how often each bus runs".

Because the exact JSON keys were not observed, the UI **does not assume them**. It uses tolerant readers (`src/lib/extract.ts`: find the first array of objects, take `name`/`stop_id`/`id`/`stop_ids[0]`) and a generic `DataView` that renders whatever comes back as tables/key-value lists, plus a raw-JSON view. Journey summary chips (duration, changes, walking, waiting) appear **only** if a recognisably named numeric field exists. After you run `npm run capture` you can tighten these components to the real field names.

## 6. Captured real samples

`npm run capture` calls every endpoint, and writes `docs/samples/<name>.sample.json` **only** for HTTP 200 + JSON content-type + parseable JSON. Currently committed: `vehicle_positions.sample.json` (✅ observed). Paste verified shapes of the other four here after capturing.

## 7. How the backend talks to the API

`src/lib/reclaim-api.ts` → `fetchJson(url)` (Node `fetch`, 12 s timeout, `cache: "no-store"`):

1. Builds the URL from environment variables + validated parameters.
2. Classifies the result into one envelope used by every route:
   ```
   { "ok": true,  "data": …, "meta": { source, fetchedAt, upstreamStatus, contentType, durationMs, empty? } }
   { "ok": false, "error": { code, message, upstreamStatus? }, "meta": … }
   ```
3. `/api/buses` additionally validates the GTFS-RT structure, drops entities with missing/out-of-range/(0,0) coordinates (counted as `invalidCoordinates`), computes each fix's age, and classifies buses as scheduled / extra (`NEW`) / position-only.

## 8. Error handling

| Situation | `error.code` | HTTP from proxy | What the user sees |
|---|---|---|---|
| Bad/missing query parameter | `BAD_REQUEST` | 400 | Inline validation message (does not change API status) |
| DNS / connection failure | `NETWORK_ERROR` | 504 | "Feature unavailable" box + red status indicator |
| No answer within 12 s | `TIMEOUT` | 504 | same |
| Upstream 4xx/5xx | `UPSTREAM_HTTP_ERROR` | upstream 4xx or 502 | message includes upstream status and its `error` text |
| Upstream 429 | `RATE_LIMITED` | 429 | rate-limit message |
| Non-JSON content type | `INVALID_CONTENT_TYPE` | 502 | message with the received type |
| Unparseable JSON | `INVALID_JSON` | 502 | message |
| Live feed lacks `entity[]` | `INVALID_FEED` | 502 | message |
| 200 + empty JSON | `ok:true`, `meta.empty:true` | 200 | Dedicated empty state (not an error) |

The sidebar indicator is **grey until a real call succeeds, green only after a valid response, red after a failure**, and always shows the time of the last successful refresh. The map keeps the last good data on failure but labels it as not current.

### Tests run during development

Against a local fixture built from the 3 real entities (plus one deliberately broken test entity) the proxy was verified to: classify scheduled/NEW/position-only buses, reject the (0,0) coordinate, filter by route (including an unknown route → empty result), reject `<script>` and `time=25:99` with 400, report `INVALID_JSON` for a malformed body, and report `NETWORK_ERROR` when the host was unreachable. **The `/stops`, `/route`, `/departures`, `/plan` and `/systems` calls were never answered by the real API in my environment**, so their success paths are untested against live data.

## 9. GTFS and GTFS-Realtime integration

- **Static GTFS** (`mtc.zip`) is the timetable behind the transit API. The app does **not** download or parse the zip: stop/route/timetable questions are answered by the API, which reads it. Ids in the live feed match the static feed (so `routeId` `21G` and `stopId` `S00157` are the same ids the API accepts).
- **GTFS-Realtime VehiclePositions** is consumed directly as JSON (`vehicle_positions.json`, protobuf's JSON mapping) – no protobuf library is needed.
- **TripUpdates** (`trip_updates.json`, predicted arrivals) is *not* read directly by the app; predicted arrivals reach the UI through `/departures`. It is included in the Postman collection and the capture script.
- Provider notes worth knowing: buses silent for >45 min are dropped; buses silent >15 min appear without a trip; MTC's source refreshes a bus roughly every 3 minutes, so individual fixes can be minutes old even when the feed was just generated.
