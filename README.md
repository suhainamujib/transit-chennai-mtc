# Transit – Chennai MTC public transport assistant

Next.js 14 (App Router) · TypeScript · Tailwind CSS · Leaflet + OpenStreetMap.
All data comes from the **Reclaim Public Transit API** (`https://api.reclaim.city/transit/v1`, network `mtc`) and the GTFS-Realtime feed at `maps.reclaim.city`. No API key. Nothing is mocked: when a call fails, the feature shows the real error.

## Run it

```bash
npm install
cp .env.local.example .env.local     # defaults already point at the real API
npm run dev                          # http://localhost:3000
```

Then, once, record real response samples for the docs:

```bash
npm run capture                      # writes docs/samples/*.sample.json (only for valid 200 JSON responses)
```

Checks: `npm run lint` (type-check) · `npm run build`.

## Features (priority order)

| Page | Backend | Notes |
|---|---|---|
| Bus Stops | `/api/stops`, `/api/departures` | name search → pick stop → scheduled departures **separated from** live predictions |
| Find Bus | `/api/routes`, `/api/buses` | route number → directions/stops/timetable + live bus count |
| Journey Planner | `/api/plan` | From/To stop pickers; options shown as returned |
| Live Tracking | `/api/buses` | Leaflet map of real GPS fixes, 15 s refresh, route filter, popups with route/vehicle/position/fix age |
| Overview | `/api/systems`, `/api/buses` | connection status, last refresh, live stats computed from the feed |
| API Documentation | – | in-app summary; full text in `API_DOCUMENTATION.md` |

Project layout follows the brief (`src/app/api/*/route.ts`, `src/components/*`, `src/lib/reclaim-api.ts`).
Extras: `StopPicker.tsx`, `DataView.tsx`, `ui.tsx`, `ApiDocs.tsx`, `lib/client.ts`, `lib/extract.ts`.

## Honest status of this build

- ✅ **Verified with real data:** the live vehicle feed structure (inspected 2026-12-11), the provider docs/OpenAPI, and the backend's error handling (validation, network failure, invalid JSON).
- ⚠️ **Not verified against live responses:** `/stops`, `/route`, `/departures`, `/plan`, `/systems`. My build sandbox could not reach `api.reclaim.city`. The UI reads these defensively (tolerant field lookup + generic renderer + raw JSON view) instead of assuming a schema. **First thing to do on your machine:** open Bus Stops, search "central", pick a stop, and check that departures render; then run `npm run capture` and, if useful, tighten `extract.ts` to the real field names.
- Live positions are always real GPS; estimated positions (`now.json`) are intentionally not used.

## Files

- `API_DOCUMENTATION.md` – endpoints, parameters, observed vs. documented structures, error handling, rate limits, GTFS/GTFS-RT details
- `postman_collection.json` + `postman_environment.json` – Systems, Stop Search, Route Details, Departures, Journey Planning, Live Buses (+ local proxy requests)
- `.env.local.example` – `RECLAIM_API_BASE`, `RECLAIM_MAPS_BASE`, `RECLAIM_SYSTEM_ID`, `RECLAIM_RT_NETWORK`
- `scripts/capture-samples.mjs` – saves genuine response samples
- ## Live Demo

[Open Transit – Chennai Public Transport Assistant](https://transit-chennai-mtc.vercel.app)

## GitHub Repository

[View Source Code](https://github.com/suhainamujib/transit-chennai-mtc)
