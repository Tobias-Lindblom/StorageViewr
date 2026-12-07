import "server-only";
import { Types } from "mongoose";
import type { TenantContext } from "@/lib/server/tenant";
import { InventorySessionLocation } from "@/models/inventory-session-location";
import { InventoryMovement } from "@/models/inventory-movement";
import { completedSession } from "@/features/inventory/verification";
import { checkScope, type MovementData } from "@/features/inventory/service";
import { objectIdSchema } from "@/validation/organization";

export type DashboardActivity = {
  id: string; amount: string; label: string; locationCode: string;
  createdAt: string; href: string; tone: "success" | "danger" | "neutral";
  kind: "receipt" | "transfer" | "inventory" | "correction";
  title: string; description: string;
};

export async function getDashboardActivity(context: TenantContext, options: { locationId?: string; movements?: MovementData["items"] } = {}): Promise<DashboardActivity[]> {
  const locationId = options.locationId ? objectIdSchema.parse(options.locationId) : undefined;
  if (context.role === "admin" && locationId && !options.movements)
    await checkScope(context, { locationId });
  const [movements, counts] = await Promise.all([
    context.role === "admin"
      ? options.movements
        ? Promise.resolve({ items: options.movements })
        : InventoryMovement.find({
            organizationId: context.organizationId,
            ...(locationId ? { locationId } : {}),
            type: { $in: ["RECEIPT", "TRANSFER", "CORRECTION", "INVENTORY"] },
          })
            .select("type inventorySessionId transferDirection counterpartLocationCode difference productName sku locationCode createdAt")
            .sort({ createdAt: -1, _id: -1 })
            .limit(20)
            .lean()
            .then(rows => ({ items: rows.map(row => ({
              id: String(row._id),
              type: row.type,
              inventorySessionId: row.inventorySessionId ? String(row.inventorySessionId) : null,
              transferDirection: row.transferDirection ?? null,
              counterpartLocationCode: row.counterpartLocationCode ?? null,
              difference: row.difference,
              productName: row.productName,
              sku: row.sku,
              locationCode: row.locationCode,
              createdAt: row.createdAt.toISOString(),
            })) }))
      : Promise.resolve({ items: [] }),
    InventorySessionLocation.aggregate<{
      _id: Types.ObjectId; inventorySessionId: Types.ObjectId; locationId: Types.ObjectId;
      locationCode: string; completedAt: Date; sessionName: string; warehouseName: string;
    }>([
      { $match: { organizationId: context.organizationId, ...(locationId ? { locationId: new Types.ObjectId(locationId) } : {}), status: "counted", completedAt: { $type: "date" } } },
      completedSession(context), { $unwind: "$session" },
      { $sort: locationId ? { completedAt: -1, _id: -1 } : { "session.completedAt": -1, completedAt: -1, _id: -1 } },
      // The overview shows one completion per session, even when many places were counted.
      ...(!locationId ? [
        { $group: { _id: "$inventorySessionId", place: { $first: "$$ROOT" } } },
        { $replaceRoot: { newRoot: "$place" } },
        { $sort: { "session.completedAt": -1 as const, completedAt: -1 as const, _id: -1 as const } },
      ] : []),
      { $limit: 3 },
      { $project: {
        inventorySessionId: 1, locationId: 1, locationCode: 1,
        completedAt: locationId ? "$completedAt" : { $ifNull: ["$session.completedAt", "$completedAt"] },
        sessionName: "$session.name", warehouseName: "$session.warehouseName",
      } },
    ]),
  ]);
  const sessions = new Set(counts.map(row => String(row.inventorySessionId) + ":" + row.locationCode));
  const stock: DashboardActivity[] = movements.items
    .filter(row => row.type !== "INVENTORY" || (locationId
      ? !sessions.has(row.inventorySessionId + ":" + row.locationCode)
      : !row.inventorySessionId))
    .filter(row => locationId || row.type !== "TRANSFER" || row.transferDirection === "SOURCE")
    .map(row => {
      const quantity = Math.abs(row.difference).toLocaleString("sv-SE");
      const source = row.transferDirection === "DESTINATION" ? row.counterpartLocationCode : row.locationCode;
      const destination = row.transferDirection === "DESTINATION" ? row.locationCode : row.counterpartLocationCode;
      const product = row.sku || row.productName;
      const kind = row.type === "RECEIPT" ? "receipt" : row.type === "TRANSFER" ? "transfer" : row.type === "INVENTORY" ? "inventory" : "correction";
      return {
        id: row.id,
        amount: row.type === "TRANSFER"
          ? "↔ " + quantity
          : (row.difference > 0 ? "+" : "") + row.difference.toLocaleString("sv-SE"),
        label: row.productName,
        locationCode: row.type === "TRANSFER" && source && destination
          ? source + " → " + destination
          : row.locationCode,
        createdAt: row.createdAt,
        href: "/inventory/history" + (locationId ? "?locationId=" + locationId : ""),
        tone: row.type === "TRANSFER" ? "neutral" : row.difference < 0 ? "danger" : "success",
        kind,
        title: row.type === "RECEIPT" ? "Inleverans" : row.type === "TRANSFER" ? "Flytt" : row.type === "INVENTORY" ? "Inventeringsjustering" : "Saldokorrigering",
        description: product + " – " + (row.type === "TRANSFER" && source && destination
          ? quantity + " st från " + source + " till " + destination
          : row.type === "RECEIPT"
            ? quantity + " st till " + row.locationCode
            : (row.difference > 0 ? "+" : "") + row.difference.toLocaleString("sv-SE") + " st på " + row.locationCode),
      };
    });
  const physical: DashboardActivity[] = counts.map(row => ({
    id: "count-" + row._id, amount: "INV", label: "Inventerad plats",
    locationCode: row.locationCode, createdAt: row.completedAt.toISOString(),
    href: "/inventories/" + row.inventorySessionId + (locationId ? "?location=" + locationId : ""),
    tone: "neutral", kind: "inventory",
    title: locationId ? "Inventerad plats" : "Inventering slutförd",
    description: locationId ? row.locationCode : row.sessionName + " – " + row.warehouseName,
  }));
  return [...stock, ...physical].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3);
}
