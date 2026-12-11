import type { InventoryPlace } from "./session-queries";
/** Negotiated through headers, keeping the strict legacy request body unchanged. */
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
