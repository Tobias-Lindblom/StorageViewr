import type { InventoryPlace } from "./session-queries";
/** Negotiated through headers and a strict body discriminator; the legacy body stays unchanged. */
export const COUNT_CONTRACT = "place-v1";
export const COUNT_RESPONSE_HEADER = "X-Inventory-Response";
export const COUNT_OPERATION_HEADER = "X-Inventory-Operation";
export type ScopeStamp = [locationId: string, revision: number, counted: boolean];
export type CountSaved = {
  saved: true;
  contract: typeof COUNT_CONTRACT;
  operationId: string;
  inventoryId: string;
  inventoryRevision: number;
  place: InventoryPlace;
  progress: { counted: number; total: number };
  scopes: ScopeStamp[];
};
export type CountResponse = { saved: true } | CountSaved;
export type CountRecovery = { outcome: "saved"; result: CountSaved } | { outcome: "not_saved" };

/** Treat malformed/mismatched acknowledgments as unknown, never as proof of this operation. */
export function parseCountResponse(value: unknown, inventoryId: string, locationId: string, operationId: string): CountResponse {
  const invalid = () => { throw new Error("Sparsvaret kunde inte verifieras."); };
  if (!value || typeof value !== "object" || !("saved" in value) || value.saved !== true) return invalid();
  if (!("contract" in value)) return { saved:true };
  const result = value as CountSaved;
  const integer = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
  const place = result.place;
  if (result.contract !== COUNT_CONTRACT || result.operationId !== operationId || result.inventoryId !== inventoryId ||
    !integer(result.inventoryRevision) || !place || place.id !== locationId || place.status !== "counted" || !integer(place.revision) ||
    !Array.isArray(place.rows) || place.rows.length > 500 || !Array.isArray(result.scopes) || result.scopes.length > 200 ||
    !result.progress || !integer(result.progress.counted) || result.progress.total !== result.scopes.length ||
    result.scopes.some(stamp=>!Array.isArray(stamp) || stamp.length !== 3 || typeof stamp[0] !== "string" || !integer(stamp[1]) || typeof stamp[2] !== "boolean") ||
    result.progress.counted !== result.scopes.filter(stamp=>stamp[2]).length ||
    !result.scopes.some(([id,revision,counted])=>id === place.id && revision === place.revision && counted) ||
    place.rows.some(row=>!row || typeof row.productId !== "string" || typeof row.productName !== "string" || typeof row.sku !== "string" ||
      !integer(row.currentQuantity) || !integer(row.expectedQuantity) || !integer(row.countedQuantity) || typeof row.stale !== "boolean" || !Number.isSafeInteger(row.difference))) return invalid();
  return result;
}

/** getRandomValues is available to the manual HTTP fallback too; randomUUID requires a secure context. */
export function newCountOperationId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes,byte=>byte.toString(16).padStart(2,"0")).join("");
  return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join("-");
}
