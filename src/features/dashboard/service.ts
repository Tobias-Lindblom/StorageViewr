import "server-only";
import { getDashboardInsights } from "./insights";
import { getDashboardActivity } from "./activity";
import { Product } from "@/models/product";
import type { TenantContext } from "@/lib/server/tenant";
import { productStockStages } from "@/features/products/product-stock";
import { legacyOreToSek, sekToUnits } from "@/lib/money";
import { getWarehouseSetupState } from "./setup-state";
import { measureServerOperation } from "@/lib/server/performance";

export async function getDashboard(context: TenantContext) {
  return measureServerOperation("dashboard.load", async () => {
  const filter = { organizationId: context.organizationId, active: true };
  const setupPromise = measureServerOperation(
    "dashboard.setup",
    () => getWarehouseSetupState(context),
  );
  const productStockPromise = measureServerOperation("dashboard.product-stock", () => Product.aggregate<{
      unitValue?: string | null;
      unitValueOre?: number | null;
      totalQuantity: string;
    }>([
      { $match: filter },
      ...productStockStages(context),
      { $project: {
        unitValue: 1,
        unitValueOre: 1,
        totalQuantity: { $toString: "$stockTotal" },
      } },
    ]));
  const activityPromise = measureServerOperation(
    "dashboard.activity",
    () => getDashboardActivity(context),
  );
  const setup = await setupPromise;
  const [productStock, insights, activity] = await Promise.all([
    productStockPromise,
    getDashboardInsights(context, setup.baselineEstablished),
    activityPromise,
  ]);
  const stockUnitCount = productStock.reduce(
    (sum, row) => sum + BigInt(row.totalQuantity),
    BigInt(0),
  );
  const inventoryValueUnits = productStock.reduce((sum, row) => {
    const unitValue = row.unitValue !== undefined
      ? row.unitValue
      : legacyOreToSek(row.unitValueOre ?? null);
    return unitValue === null
      ? sum
      : sum + BigInt(row.totalQuantity) * sekToUnits(unitValue);
  }, BigInt(0));
  const productsWithoutValue = productStock.filter(row =>
    (row.unitValue !== undefined ? row.unitValue : legacyOreToSek(row.unitValueOre ?? null)) === null,
  ).length;
  return {
    insights,
    activity,
    setup,
    warehouseCount: setup.warehouseCount,
    locationCount: setup.locationCount,
    productCount: setup.productCount,
    stockUnitCount: stockUnitCount.toString(),
    inventoryValueUnits: inventoryValueUnits.toString(),
    productsWithoutValue,
  };
  });
}
