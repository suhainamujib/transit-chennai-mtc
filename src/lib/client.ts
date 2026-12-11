"use client";
import { useSyncExternalStore } from "react";

export interface ClientMeta { source: string; fetchedAt: string; upstreamStatus: number | null; contentType: string | null; durationMs: number; empty?: boolean }
export interface ClientError { code: string; message: string; upstreamStatus?: number }
export type ClientEnvelope<T> =
  | { ok: true; data: T; meta: ClientMeta }
  | { ok: false; error: ClientError; meta?: ClientMeta };

/* ---- global connection status: only ever set from real responses ---- */
export interface ApiStatus {
  state: "unknown" | "online" | "error";
  lastSuccess: string | null; // ISO time of last successful, valid response
  lastError: string | null;
  lastErrorAt: string | null;
}
let status: ApiStatus = { state: "unknown", lastSuccess: null, lastError: null, lastErrorAt: null };
const listeners = new Set<() => void>();
function setStatus(next: ApiStatus) { status = next; listeners.forEach((l) => l()); }
export function useApiStatus(): ApiStatus {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, () => status, () => status);
}

/** GET a local /api/* route. Never throws: network failures and invalid JSON become `{ok:false}`. */
export async function apiGet<T>(path: string, params: Record<string, string | undefined> = {}): Promise<ClientEnvelope<T>> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) qs.set(k, v);
  const url = qs.toString() ? `${path}?${qs}` : path;
  let env: ClientEnvelope<T>;
  try {
    const res = await fetch(url, { cache: "no-store" });
    let body: unknown;
    try { body = await res.json(); } catch {
      env = { ok: false, error: { code: "INVALID_JSON", message: `Server answered HTTP ${res.status} with a body that is not JSON.` } };
      return record(env);
    }
    const b = body as Partial<ClientEnvelope<T>>;
    if (b && typeof b === "object" && typeof (b as { ok?: unknown }).ok === "boolean") env = b as ClientEnvelope<T>;
    else env = { ok: false, error: { code: "INVALID_JSON", message: "Server response did not have the expected structure." } };
  } catch (e) {
    env = { ok: false, error: { code: "NETWORK_ERROR", message: `Could not reach the Transit server: ${e instanceof Error ? e.message : String(e)}` } };
  }
  return record(env);
}
function record<T>(env: ClientEnvelope<T>): ClientEnvelope<T> {
  // BAD_REQUEST is a validation problem on our side, not an API-connection problem
  if (env.ok) setStatus({ ...status, state: "online", lastSuccess: env.meta.fetchedAt, lastError: null });
  else if (env.error.code !== "BAD_REQUEST") setStatus({ ...status, state: "error", lastError: env.error.message, lastErrorAt: new Date().toISOString() });
  return env;
}

export function fmtTime(iso: string | number | null | undefined): string {
  if (iso == null) return "—";
  const d = typeof iso === "number" ? new Date(iso * 1000) : new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleTimeString("en-IN", { hour12: true });
}
export function fmtAge(sec: number | null | undefined): string {
  if (sec == null) return "unknown";
  if (sec < 60) return `${sec}s ago`;
  if (sec < 3600) return `${Math.floor(sec / 60)}m ${sec % 60}s ago`;
  return `${Math.floor(sec / 3600)}h ${Math.floor((sec % 3600) / 60)}m ago`;
}
