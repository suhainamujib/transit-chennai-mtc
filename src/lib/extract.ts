/* Helpers for reading API responses whose exact schema is only partly documented.
   Nothing is invented: if a field cannot be found, callers show the raw data instead. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Json = any;

export const isObj = (v: unknown): v is Record<string, Json> => typeof v === "object" && v !== null && !Array.isArray(v);
export const isScalar = (v: unknown): v is string | number | boolean | null => v === null || ["string", "number", "boolean"].includes(typeof v);

/** Find the array of records in a response: try the named keys, then any array of objects. */
export function findArray(data: Json, keys: string[]): Json[] | null {
  if (Array.isArray(data)) return data;
  if (!isObj(data)) return null;
  for (const k of keys) if (Array.isArray(data[k])) return data[k];
  for (const v of Object.values(data)) if (Array.isArray(v) && v.length && isObj(v[0])) return v;
  return null;
}

export function firstString(o: Json, keys: string[]): string | null {
  if (!isObj(o)) return null;
  for (const k of keys) { const v = o[k]; if ((typeof v === "string" && v) || typeof v === "number") return String(v); }
  return null;
}
export function firstNumber(o: Json, keys: string[]): number | null {
  if (!isObj(o)) return null;
  for (const k of keys) { const v = o[k]; if (typeof v === "number" && Number.isFinite(v)) return v; }
  return null;
}

export interface StopItem { name: string; id: string | null; lat: number | null; lon: number | null; raw: Json }
export function toStop(o: Json): StopItem | null {
  if (typeof o === "string") return { name: o, id: null, lat: null, lon: null, raw: o };
  if (!isObj(o)) return null;
  const name = firstString(o, ["name", "stop_name", "title", "label"]);
  const id = firstString(o, ["stop_id", "id"]) ?? (Array.isArray(o.stop_ids) && o.stop_ids.length ? String(o.stop_ids[0]) : null);
  if (!name && !id) return null;
  return { name: name ?? id ?? "", id, lat: firstNumber(o, ["lat", "latitude", "stop_lat"]), lon: firstNumber(o, ["lon", "lng", "longitude", "stop_lon"]), raw: o };
}
/** Value to send as `stop`/`from`/`to`: the id when the API gave one, else the name. */
export const stopQuery = (s: StopItem) => s.id ?? s.name;
