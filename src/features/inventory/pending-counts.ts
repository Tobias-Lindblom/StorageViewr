import { COUNT_CONTRACT } from "./count-contract";

// Store correlation only, never drafts, token, signature or an executable request.
// Per-operation keys prevent two tabs from overwriting one another.
function prefix(scope: string) {
  return "storageviewr:pending:" + COUNT_CONTRACT + ":" + scope + ":";
}

export function rememberCount(scope: string, operationId: string, locationId: string) {
  try {
    localStorage.setItem(prefix(scope) + operationId, locationId);
    return true;
  } catch { return false; }
}

export function forgetCount(scope: string, operationId: string) {
  try { localStorage.removeItem(prefix(scope) + operationId); }
  catch { /* In-memory recovery still works when storage is disabled. */ }
}

export function pendingCounts(scope: string, places: Set<string>) {
  const result = new Map<string, string[]>();
  const start = prefix(scope);
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(start)) continue;
      const id = key.slice(start.length);
      const place = localStorage.getItem(key);
      if (!place || !places.has(place) || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id)) continue;
      result.set(place, [...(result.get(place) ?? []), id]);
    }
  } catch { /* Optional local storage. */ }
  return result;
}
