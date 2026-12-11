import { NextResponse } from "next/server";

/** All upstream locations come from environment variables (see .env.local.example). */
export const API_BASE = (process.env.RECLAIM_API_BASE ?? "https://api.reclaim.city/transit/v1").replace(/\/$/, "");
export const MAPS_BASE = (process.env.RECLAIM_MAPS_BASE ?? "https://maps.reclaim.city").replace(/\/$/, "");
export const SYSTEM_ID = process.env.RECLAIM_SYSTEM_ID ?? "mtc";
export const RT_NETWORK = process.env.RECLAIM_RT_NETWORK ?? "mapsv2";

const TIMEOUT_MS = 12_000;

export interface Meta {
  source: string;
  fetchedAt: string;
  upstreamStatus: number | null;
  contentType: string | null;
  durationMs: number;
  /** true when upstream answered 200 with valid JSON that contains nothing */
  empty?: boolean;
}
export type ErrorCode =
  | "BAD_REQUEST"
  | "NETWORK_ERROR"
  | "TIMEOUT"
  | "UPSTREAM_HTTP_ERROR"
  | "RATE_LIMITED"
  | "INVALID_CONTENT_TYPE"
  | "INVALID_JSON"
  | "INVALID_FEED";
export interface ApiError { code: ErrorCode; message: string; upstreamStatus?: number }
export type Envelope<T> =
  | { ok: true; data: T; meta: Meta }
  | { ok: false; error: ApiError; meta: Meta };

function isEmpty(v: unknown): boolean {
  if (v == null) return true;
  if (Array.isArray(v)) return v.length === 0;
  if (typeof v === "object") return Object.keys(v as object).length === 0;
  return false;
}

/** Fetch JSON from an upstream URL and classify every failure mode honestly. */
export async function fetchJson<T = unknown>(url: string): Promise<{ env: Envelope<T>; httpStatus: number }> {
  const started = Date.now();
  const meta: Meta = { source: url, fetchedAt: new Date().toISOString(), upstreamStatus: null, contentType: null, durationMs: 0 };
  const fail = (httpStatus: number, error: ApiError) => {
    meta.durationMs = Date.now() - started;
    return { env: { ok: false, error, meta } as Envelope<T>, httpStatus };
  };

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(url, {
      cache: "no-store",
      signal: ctrl.signal,
      headers: { Accept: "application/json", "User-Agent": "TransitChennai/1.0 (student project)" },
    });
  } catch (e) {
    clearTimeout(timer);
    const aborted = e instanceof Error && e.name === "AbortError";
    return fail(504, {
      code: aborted ? "TIMEOUT" : "NETWORK_ERROR",
      message: aborted ? `Upstream did not answer within ${TIMEOUT_MS / 1000}s.` : `Could not reach upstream: ${e instanceof Error ? (e.cause as Error | undefined)?.message ?? e.message : String(e)}`,
    });
  }
  clearTimeout(timer);
  meta.upstreamStatus = res.status;
  meta.contentType = res.headers.get("content-type");
  const text = await res.text();

  if (!res.ok) {
    let detail = text.slice(0, 300);
    try { const j = JSON.parse(text); if (j && typeof j.error === "string") detail = j.error; } catch { /* keep raw text */ }
    if (res.status === 429) return fail(429, { code: "RATE_LIMITED", message: "Upstream rate limit reached (120 requests/minute/IP). Try again shortly.", upstreamStatus: 429 });
    return fail(res.status >= 400 && res.status < 500 ? res.status : 502, { code: "UPSTREAM_HTTP_ERROR", message: `Upstream returned HTTP ${res.status}: ${detail || res.statusText}`, upstreamStatus: res.status });
  }
  if (!/json/i.test(meta.contentType ?? "")) {
    return fail(502, { code: "INVALID_CONTENT_TYPE", message: `Expected JSON but upstream sent "${meta.contentType ?? "no content-type"}".`, upstreamStatus: res.status });
  }
  let data: T;
  try { data = JSON.parse(text) as T; } catch {
    return fail(502, { code: "INVALID_JSON", message: "Upstream response was not valid JSON.", upstreamStatus: res.status });
  }
  meta.durationMs = Date.now() - started;
  meta.empty = isEmpty(data);
  return { env: { ok: true, data, meta }, httpStatus: 200 };
}

/** Call a transit-API endpoint, e.g. callTransit("stops", { q: "central" }). `system` is added automatically. */
export function callTransit<T = unknown>(endpoint: string, params: Record<string, string | undefined>) {
  const qs = new URLSearchParams({ system: SYSTEM_ID });
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") qs.set(k, v);
  return fetchJson<T>(`${API_BASE}/${endpoint}?${qs.toString()}`);
}

export function reply<T>(r: { env: Envelope<T>; httpStatus: number }) {
  return NextResponse.json(r.env, { status: r.httpStatus, headers: { "Cache-Control": "no-store" } });
}

export function badRequest(message: string) {
  const meta: Meta = { source: "validation", fetchedAt: new Date().toISOString(), upstreamStatus: null, contentType: null, durationMs: 0 };
  return NextResponse.json({ ok: false, error: { code: "BAD_REQUEST", message }, meta } satisfies Envelope<never>, { status: 400 });
}

/* ---------- query-parameter validation ---------- */
const CONTROL = /[\u0000-\u001f\u007f]/;
export function cleanText(v: string | null, max = 100): string | null {
  if (v == null) return null;
  const t = v.trim();
  if (!t || t.length > max || CONTROL.test(t)) return null;
  return t;
}
export function cleanRoute(v: string | null): string | null {
  const t = cleanText(v, 20);
  return t && /^[A-Za-z0-9][A-Za-z0-9 \-\/]*$/.test(t) ? t : null;
}
export function cleanTime(v: string | null): string | null {
  const t = cleanText(v, 10);
  if (!t) return null;
  const hm = /^(\d{1,2}):(\d{2})$/.exec(t);
  if (hm) return Number(hm[1]) <= 23 && Number(hm[2]) <= 59 ? t : null;
  const ap = /^(\d{1,2}) ?(am|pm)$/i.exec(t);
  if (ap) return Number(ap[1]) >= 1 && Number(ap[1]) <= 12 ? t : null;
  return null;
}
