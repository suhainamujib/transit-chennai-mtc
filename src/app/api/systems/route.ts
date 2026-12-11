import { NextRequest } from "next/server";
import { API_BASE, badRequest, cleanText, fetchJson, reply } from "@/lib/reclaim-api";

export const dynamic = "force-dynamic";

/** GET /api/systems?query=chennai  ->  upstream /systems?query= */
export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("query");
  const query = raw === null ? undefined : cleanText(raw, 60);
  if (raw !== null && query === null) return badRequest("`query` must be 1-60 printable characters.");
  const qs = query ? `?query=${encodeURIComponent(query)}` : "";
  return reply(await fetchJson(`${API_BASE}/systems${qs}`));
}
