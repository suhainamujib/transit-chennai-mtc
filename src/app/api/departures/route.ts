import { NextRequest } from "next/server";
import { badRequest, callTransit, cleanRoute, cleanText, cleanTime, reply } from "@/lib/reclaim-api";

export const dynamic = "force-dynamic";

/** GET /api/departures?stop=S00157[&time=HH:MM][&route=21G]  ->  upstream /departures?system=mtc&stop= */
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const stop = cleanText(p.get("stop"), 100);
  if (!stop) return badRequest("`stop` is required (a stop id or name, max 100 characters).");
  const timeRaw = p.get("time");
  const time = timeRaw === null ? undefined : cleanTime(timeRaw);
  if (timeRaw !== null && time === null) return badRequest("`time` must look like 14:30 or 2 pm (IST).");
  const routeRaw = p.get("route");
  const route = routeRaw === null ? undefined : cleanRoute(routeRaw);
  if (routeRaw !== null && route === null) return badRequest("`route` contains invalid characters.");
  return reply(await callTransit("departures", { stop, time: time ?? undefined, route: route ?? undefined }));
}
