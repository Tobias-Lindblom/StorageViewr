import "server-only";
import { measureRequestPhase } from "@/lib/server/request-performance";
import { z } from "zod";
import { connectDb } from "@/lib/server/db";
import { AppError } from "@/lib/server/errors";
import type { TenantContext } from "@/lib/server/tenant";
import { InventorySession } from "@/models/inventory-session";
import { InventorySessionLocation } from "@/models/inventory-session-location";
import { InventoryCount } from "@/models/inventory-count";
import { InventoryDiscrepancy } from "@/models/inventory-discrepancy";
import { InventoryLevel } from "@/models/inventory-level";
import { Product } from "@/models/product";
import { Warehouse } from "@/models/warehouse";
import { objectIdSchema } from "@/validation/organization";
import { sekToUnits } from "@/lib/money";
import { measureServerOperation } from "@/lib/server/performance";

export async function listInventories(
  context: TenantContext,
  input: unknown = 1,
  statusInput?: unknown,
) {
  const requested = z.coerce.number().int().min(1).max(100000).parse(input);
  const status = z.enum(["active", "completed"]).optional().parse(statusInput);
  const filter = {
    organizationId: context.organizationId,
    ...(status ? { status } : {}),
  };
  const pageRecords = (page: number) => InventorySession.find(filter)
    .select("name warehouseName status startedAt completedAt")
    .sort(status === "completed" ? { completedAt: -1, _id: -1 } : { startedAt: -1, _id: -1 })
    .skip((page - 1) * 20)
    .limit(20)
    .lean();
  const [total, requestedRecords] = await Promise.all([
    InventorySession.countDocuments(filter),
    pageRecords(requested),
  ]);
  const pages = Math.max(1, Math.ceil(total / 20)),
    page = Math.min(requested, pages);
  const records = page === requested
    ? requestedRecords
    : await pageRecords(page);
  const scopes = await InventorySessionLocation.find({
    organizationId: context.organizationId,
    inventorySessionId: { $in: records.map((row) => row._id) },
  }).select("inventorySessionId status").lean();
  return {
    page,
    pages,
    total,
    items: records.map((row) => {
      const places = scopes.filter((scope) =>
        scope.inventorySessionId.equals(row._id),
      );
      return {
        id: String(row._id),
        name: row.name,
        warehouseName: row.warehouseName,
        status: row.status,
        total: places.length,
        counted: places.filter((scope) => scope.status === "counted").length,
        startedAt: row.startedAt.toISOString(),
        completedAt: row.completedAt?.toISOString() ?? null,
      };
    }),
  };
}

async function loadInventory(context: TenantContext, id: string) {
  objectIdSchema.parse(id);
  const db = await connectDb();
  // A consistent snapshot keeps the displayed review revision tied to its counts.
  return db.connection.transaction(async (session) => {
    const filter = {
      organizationId: context.organizationId,
      inventorySessionId: id,
    };
    const inventory = await InventorySession.findOne({
      _id: id,
      organizationId: context.organizationId,
    })
      .session(session)
      .lean();
    if (
      !inventory ||
      !(await Warehouse.exists({
        _id: inventory.warehouseId,
        organizationId: context.organizationId,
      }).session(session))
    ) {
      throw new AppError(
        404,
        "INVENTORY_NOT_FOUND",
        "Inventeringen kunde inte hittas.",
      );
    }
    const establishesBaseline = Boolean(inventory.establishesBaseline);
    const scopes = await InventorySessionLocation.find(filter)
      .session(session)
      .lean();
    const counts = await InventoryCount.find(filter).session(session).lean();
    const levels = await InventoryLevel.find({
      organizationId: context.organizationId,
      warehouseId: inventory.warehouseId,
      locationId: { $in: scopes.map((row) => row.locationId) },
    })
      .session(session)
      .lean();
    const products = await Product.find({
      organizationId: context.organizationId,
      _id: {
        $in: [
          ...levels.map((row) => row.productId),
          ...counts.map((row) => row.productId),
        ],
      },
    })
      .session(session)
      .lean();
    const productMap = new Map(products.map((row) => [String(row._id), row]));
    const inventoryValueUnits = counts
      .reduce(
        (sum, row) =>
          row.unitValue == null
            ? sum
            : sum + BigInt(row.countedQuantity) * sekToUnits(row.unitValue),
        BigInt(0),
      );
    const productsWithoutValue = new Set(
      counts
        .filter((row) => row.unitValue == null)
        .map((row) => String(row.productId)),
    ).size;
    const incomingValueEntries = (inventory.incomingValueEntries ?? []).map(
      (entry) => ({ label: entry.label, amountUnits: entry.amountUnits }),
    );
    const incomingValueUnits = incomingValueEntries.reduce(
      (sum, entry) => sum + BigInt(entry.amountUnits),
      BigInt(0),
    );
    const places = scopes
      .map((scope) => {
        const saved = counts.filter((row) =>
          row.locationId.equals(scope.locationId),
        );
        const current = levels.filter(
          (row) =>
            row.locationId.equals(scope.locationId) &&
            productMap.get(String(row.productId))?.active,
        );
        const ids =
          inventory.status === "completed"
            ? saved.map((row) => String(row.productId))
            : [
                ...new Set([
                  ...saved.map((row) => String(row.productId)),
                  ...current.map((row) => String(row.productId)),
                ]),
              ];
        const rows = ids
          .map((productId) => {
            const count = saved.find(
              (row) => String(row.productId) === productId,
            );
            const level = current.find(
              (row) => String(row.productId) === productId,
            );
            const product = productMap.get(productId);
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
              stale:
                inventory.status === "active" &&
                scope.status === "counted" &&
                (!count ||
                  (level?.version ?? null) !== count.expectedVersion ||
                  !product?.active),
            };
          })
          .sort((a, b) => a.productName.localeCompare(b.productName, "sv"));
        return {
          id: String(scope.locationId),
          code: scope.locationCode,
          status: scope.status,
          revision: scope.revision,
          completedByName: scope.completedByName ?? null,
          completedAt: scope.completedAt?.toISOString() ?? null,
          stale: rows.some((row) => row.stale),
          rows,
        };
      })
      .sort((a, b) => a.code.localeCompare(b.code, "sv", { numeric: true }));
    const baselineSummary =
      inventory.status === "completed" && establishesBaseline
        ? {
            products: new Set(counts.map((row) => String(row.productId))).size,
            positions: counts.length,
            places: scopes.length,
            countedUnits: counts
              .reduce(
                (sum, row) => sum + BigInt(row.countedQuantity),
                BigInt(0),
              )
              .toString(),
            inventoryValueUnits: inventoryValueUnits.toString(),
            productsWithoutValue,
            openDiscrepancies: await InventoryDiscrepancy.countDocuments({
              organizationId: context.organizationId,
              inventorySessionId: inventory._id,
              status: "OPEN",
            }).session(session),
          }
        : null;
    return {
      id: String(inventory._id),
      name: inventory.name,
      warehouseName: inventory.warehouseName,
      warehouseId: String(inventory.warehouseId),
      status: inventory.status,
      establishesBaseline,
      baselineSummary,
      incomingValueSummary:
        inventory.status === "completed" && incomingValueEntries.length
          ? {
              entries: incomingValueEntries,
              inventoryValueUnits: inventoryValueUnits.toString(),
              incomingValueUnits: incomingValueUnits.toString(),
              totalGoodsValueUnits: (
                inventoryValueUnits + incomingValueUnits
              ).toString(),
              productsWithoutValue,
            }
          : null,
      revision: inventory.revision,
      startedAt: inventory.startedAt.toISOString(),
      completedAt: inventory.completedAt?.toISOString() ?? null,
      completionSignerName: inventory.completionSignerName ?? null,
      completionSignedAt: inventory.completionSignedAt?.toISOString() ?? null,
      counted: places.filter((row) => row.status === "counted").length,
      places,
      discrepancies: places.flatMap((place) =>
        place.rows
          .filter(
            (row) =>
              row.difference !== null &&
              row.difference !== 0 &&
              !(establishesBaseline && row.expectedQuantity === 0),
          )
          .map((row) => ({
            ...row,
            locationId: place.id,
            locationCode: place.code,
          })),
      ),
    };
  });
}
export async function getInventory(context: TenantContext, id: string) {
  return measureServerOperation(
    "inventory.detail",
    () => measureRequestPhase("inventory_read", () => loadInventory(context, id)),
  );
}
export type InventoryDetail = Awaited<ReturnType<typeof getInventory>>;
export type InventoryPlace = InventoryDetail["places"][number];
