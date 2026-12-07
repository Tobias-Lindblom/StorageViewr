import "server-only";
import type { TenantContext } from "@/lib/server/tenant";
import type { StockData } from "@/features/inventory/service";
import { Product } from "@/models/product";
import { legacyOreToSek, sekToUnits } from "@/lib/money";

export async function getLocationValuation(context: TenantContext, items: StockData["items"]) {
  const products = items.length ? await Product.find({ organizationId: context.organizationId,
    _id: { $in: items.map(item => item.productId) },
  }).select("unitValue unitValueOre").lean() : [];
  const values = new Map(products.map(product => [String(product._id), product.unitValue !== undefined
    ? product.unitValue : legacyOreToSek(product.unitValueOre ?? null)]));
  let total = BigInt(0);
  let missingValues = 0;
  for (const item of items) {
    const value = values.get(item.productId);
    if (value == null) { if (item.quantity !== 0) missingValues++; }
    else total += BigInt(item.quantity) * sekToUnits(value);
  }
  return { totalValueUnits: missingValues ? null : total.toString(), missingValues };
}
