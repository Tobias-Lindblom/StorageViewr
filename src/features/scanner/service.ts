import "server-only";
import { projectInventoryPlace } from "@/features/inventory/place-projection";
import { AppError } from "@/lib/server/errors";
import type { TenantContext } from "@/lib/server/tenant";
import { Location } from "@/models/location";
import { InventorySession } from "@/models/inventory-session";
import { InventorySessionLocation } from "@/models/inventory-session-location";
import { getLocation, getLocationByToken } from "@/features/locations/service";
import { qrOrigin } from "@/features/locations/labels";
import type { InventoryPlace } from "@/features/inventory/session-queries";
import { connectDb } from "@/lib/server/db";
import { InventoryCount } from "@/models/inventory-count";
import { InventoryLevel } from "@/models/inventory-level";
import { Product } from "@/models/product";
import { objectIdSchema } from "@/validation/organization";
import { Warehouse } from "@/models/warehouse";
import { scanLocationSchema, locationScanSchema } from "@/validation/scan";
import { qrTokenSchema } from "@/validation/location";

export function readLocationToken(input: string) {
  const origin = qrOrigin();
  let url: URL;
  try { url = new URL(input, origin); }
  catch { throw new AppError(400, "INVALID_QR", "QR-koden är inte en platskod från StorageViewr."); }
  const match = /^\/location\/([a-f0-9]{48})\/?$/.exec(url.pathname);
  if (url.origin !== origin || url.username || url.password || url.search || url.hash || !match) {
    throw new AppError(400, "INVALID_QR", "Skanna en QR-etikett för en lagerplats i StorageViewr.");
  }
  return qrTokenSchema.parse(match[1]);
}

export type VerifiedInventoryLocation = {
  inventoryId: string;
  inventoryRevision: number;
  locationId: string;
  place: InventoryPlace;
};

export async function resolveInventoryLocation(context: TenantContext, inventoryId: string, input: unknown): Promise<VerifiedInventoryLocation> {
  const data = scanLocationSchema.parse(input);
  objectIdSchema.parse(inventoryId);
  const db = await connectDb();
  // Revisions, saved counts and current stock must all describe the same snapshot.
  // Keep reads sequential within the transaction; never load another place's rows.
  return db.connection.transaction(async session => {
    const tenant = { organizationId: context.organizationId };
    const inventory = await InventorySession.findOne({ ...tenant, _id: inventoryId })
      .select("warehouseId status revision").session(session).lean();
    const warehouse = inventory && await Warehouse.findOne({ ...tenant, _id: inventory.warehouseId })
      .select("active").session(session).lean();
    if (!inventory || !warehouse) throw new AppError(404, "INVENTORY_NOT_FOUND", "Inventeringen kunde inte hittas.");
    if (inventory.status !== "active") throw new AppError(409, "INVENTORY_COMPLETED", "Inventeringen är avslutad. Välj en pågående inventering.");
    const location = await Location.findOne({ ...tenant, active: true,
      ...("qr" in data ? { qrToken: readLocationToken(data.qr) } : { warehouseId: inventory.warehouseId, code: data.code }),
    }).select("warehouseId").session(session).lean();
    if (!location) throw new AppError(404, "LOCATION_NOT_FOUND", "Platskoden kunde inte hittas i inventeringens lager.");
    if (!warehouse.active || !location.warehouseId.equals(inventory.warehouseId)) {
      throw new AppError(404, "LOCATION_NOT_IN_SCOPE", "Platsen ingår inte i den här inventeringen. Kontrollera etiketten och valt lager.");
    }
    const filter = { ...tenant, inventorySessionId: inventory._id, locationId: location._id };
    const scope = await InventorySessionLocation.findOne(filter)
      .select("locationId locationCode status revision completedByName completedAt").session(session).lean();
    if (!scope) throw new AppError(404, "LOCATION_NOT_IN_SCOPE", "Platsen ingår inte i den här inventeringen. Kontrollera etiketten och valt lager.");
    const locationId = String(location._id);
    if (data.locationId && locationId !== data.locationId.toLowerCase()) {
      throw new AppError(409, "WRONG_LOCATION", "QR-koden eller platskoden hör till en annan plats. Skanna etiketten för platsen du valt.");
    }
    const counts = await InventoryCount.find(filter)
      .select("productId productName sku expectedQuantity expectedVersion countedQuantity difference countedByName countedAt")
      .session(session).lean();
    const levels = await InventoryLevel.find({ ...tenant, warehouseId: inventory.warehouseId, locationId: location._id })
      .select("productId quantity version").session(session).lean();
    const productIds = [...new Set([...counts, ...levels].map(row => String(row.productId)))];
    const products = productIds.length ? await Product.find({ ...tenant, _id: { $in: productIds } })
      .select("name sku active").session(session).lean() : [];
    const place = projectInventoryPlace(locationId,scope,counts,levels,products);
    return { inventoryId: String(inventory._id), inventoryRevision: inventory.revision, locationId, place };
  }, { readConcern: { level: "snapshot" } });
}

export async function inventoriesForLocation(context: TenantContext, locationId: string) {
  const location = await getLocation(context, locationId);
  if (!location.active || !location.warehouseActive) return [];
  const filter = { organizationId: context.organizationId };
  const scopes = await InventorySessionLocation.find({ ...filter, locationId: location.id }).select("inventorySessionId").lean();
  const inventories = await InventorySession.find({ ...filter, _id: { $in: scopes.map(scope => scope.inventorySessionId) },
    warehouseId: location.warehouseId, status: "active" }).sort({ startedAt: -1, _id: -1 }).lean();
  return inventories.map(row => ({ id: String(row._id), name: row.name }));
}

export async function resolveLocation(context: TenantContext, input: unknown) {
  const data = locationScanSchema.parse(input);
  if ("qr" in data) {
    const location = await getLocationByToken(context, readLocationToken(data.qr));
    return [{ id: location.id, code: location.code, warehouseName: location.warehouseName, qrToken: location.qrToken }];
  }
  const records = await Location.find({ organizationId: context.organizationId, active: true, code: data.code })
    .select("code warehouseId qrToken").sort({ warehouseId: 1, _id: 1 }).lean();
  const warehouses = await Warehouse.find({ organizationId: context.organizationId, active: true,
    _id: { $in: records.map(row => row.warehouseId) } }).select("name").lean();
  const names = new Map(warehouses.map(row => [String(row._id), row.name]));
  const matches = records.filter(row => names.has(String(row.warehouseId)));
  if (!matches.length) throw new AppError(404, "LOCATION_NOT_FOUND", "Ingen aktiv lagerplats matchar platskoden.");
  return matches.map(row => ({ id: String(row._id), code: row.code, warehouseName: names.get(String(row.warehouseId))!, qrToken: row.qrToken }));
}
