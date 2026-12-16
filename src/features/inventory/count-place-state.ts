import type { InventoryPlace } from "./session-queries";

export type CountRow = {
  productId: string;
  productName: string;
  sku: string;
  currentQuantity: number;
  currentVersion: number | null;
  value: string;
  edited: boolean;
};

export type ProductChoice = { id: string; name: string; sku: string };

export function createCountRows(place: InventoryPlace): CountRow[] {
  return place.rows.map((row) => ({
    ...row,
    edited: false,
    value: row.countedQuantity === null ? "" : String(row.countedQuantity),
  }));
}

export function mergeRefreshedCountRows(
  current: CountRow[],
  latest: InventoryPlace,
) {
  const existing = new Map(current.map((row) => [row.productId, row]));
  const refreshed = createCountRows(latest).map(row => {
    const draft = existing.get(row.productId);
    existing.delete(row.productId);
    return draft?.edited ? { ...row, edited: true, value: draft.value } : row;
  });
  // Keep manually added products, never resurrect untouched rows removed by the server.
  return [...refreshed, ...Array.from(existing.values()).filter(row => row.edited)];
}
