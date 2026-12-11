import type { InventoryPlace } from "./session-queries";
type Id = { toString(): string };
type Scope = { locationCode: string; status: "pending" | "counted"; revision: number; completedByName?: string | null; completedAt?: Date | null };
type Count = { productId: Id; productName: string; sku: string; expectedQuantity: number; expectedVersion?: number | null; countedQuantity: number; difference: number; countedByName?: string | null; countedAt: Date };
type Level = { productId: Id; quantity: number; version: number };
type Product = { _id: Id; name: string; sku: string; active: boolean };
/** Pure place projection shared by verification and the committed count receipt. */
export function projectInventoryPlace(locationId: string, scope: Scope, counts: Count[], levels: Level[], products: Product[]): InventoryPlace {
    const productMap = new Map(products.map(row => [String(row._id), row]));
    const saved = new Map(counts.map(row => [String(row.productId), row]));
    const current = new Map(levels.filter(row => productMap.get(String(row.productId))?.active)
      .map(row => [String(row.productId), row]));
    // Match the existing full-detail place contract, including historical names
    // and saved expectedVersion. Current versions remain separate for save checks.
    const rows = [...new Set([...saved.keys(), ...current.keys()])].map(productId => {
      const count = saved.get(productId), level = current.get(productId), product = productMap.get(productId);
      return {
        productId,
        productName: count?.productName ?? product?.name ?? "Produkt",
        sku: count?.sku ?? product?.sku ?? "",
        expectedQuantity: count?.expectedQuantity ?? level?.quantity ?? 0,
        expectedVersion: count?.expectedVersion ?? null,
        currentQuantity: level?.quantity ?? 0,
        currentVersion: level?.version ?? null,
        countedQuantity: count?.countedQuantity ?? null,
        difference: count?.difference ?? null,
        countedByName: count?.countedByName ?? null,
        countedAt: count?.countedAt.toISOString() ?? null,
        stale: scope.status === "counted" && (!count || (level?.version ?? null) !== count.expectedVersion || !product?.active),
      };
    }).sort((a,b) => a.productName.localeCompare(b.productName,"sv"));
    return {
      id: locationId,
      code: scope.locationCode,
      status: scope.status,
      revision: scope.revision,
      completedByName: scope.completedByName ?? null,
      completedAt: scope.completedAt?.toISOString() ?? null,
      stale: rows.some(row => row.stale),
      rows,
    } satisfies InventoryPlace;
}
