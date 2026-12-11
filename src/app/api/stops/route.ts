import { NextRequest } from "next/server";
import { badRequest, callTransit, cleanText, reply } from "@/lib/reclaim-api";

export const dynamic = "force-dynamic";

/** GET /api/stops?q=central[&limit=15]  ->  upstream /stops?system=mtc&q= */
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const q = cleanText(p.get("q"), 80);
  if (!q) return badRequest("`q` is required (1-80 characters).");
  const limitRaw = p.get("limit");
  let limit: string | undefined;
  if (limitRaw !== null) {
    const n = Number(limitRaw);
    if (!Number.isInteger(n) || n < 1 || n > 25) return badRequest("`limit` must be an integer from 1 to 25.");
    limit = String(n);
  }
  return reply(await callTransit("stops", { q, limit }));
}
