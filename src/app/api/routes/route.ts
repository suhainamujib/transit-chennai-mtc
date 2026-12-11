import { NextRequest } from "next/server";
import { badRequest, callTransit, cleanRoute, cleanText, reply } from "@/lib/reclaim-api";

export const dynamic = "force-dynamic";

/** GET /api/routes?route=21G[&stop=...]  ->  upstream /route?system=mtc&route= */
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const route = cleanRoute(p.get("route"));
  if (!route) return badRequest("`route` is required, e.g. 21G or 570 (letters, digits, - and / only, max 20).");
  const stopRaw = p.get("stop");
  const stop = stopRaw === null ? undefined : cleanText(stopRaw, 100);
  if (stopRaw !== null && stop === null) return badRequest("`stop` must be 1-100 printable characters.");
  return reply(await callTransit("route", { route, stop: stop ?? undefined }));
}
