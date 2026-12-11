import { NextRequest } from "next/server";
import { badRequest, callTransit, cleanText, cleanTime, reply } from "@/lib/reclaim-api";

export const dynamic = "force-dynamic";

/** GET /api/plan?from=S00157&to=S00026[&time=HH:MM]  ->  upstream /plan?system=mtc&from=&to= */
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const from = cleanText(p.get("from"), 100);
  const to = cleanText(p.get("to"), 100);
  if (!from || !to) return badRequest("Both `from` and `to` are required (stop id, name or lat,lon).");
  if (from.toLowerCase() === to.toLowerCase()) return badRequest("`from` and `to` must be different places.");
  const timeRaw = p.get("time");
  const time = timeRaw === null ? undefined : cleanTime(timeRaw);
  if (timeRaw !== null && time === null) return badRequest("`time` must look like 14:30 or 2 pm (IST).");
  return reply(await callTransit("plan", { from, to, time: time ?? undefined }));
}
