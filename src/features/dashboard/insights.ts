import "server-only";
import type { TenantContext } from "@/lib/server/tenant";
import { getInventoryHealthSummary } from "@/features/inventory/inventory-health";

export async function getDashboardInsights(
  context: TenantContext,
  baselineEstablished?: boolean,
) {
  const health = await getInventoryHealthSummary(context, {
    baselineEstablished,
  });
  return {
    health: { ...health, positions: [], attentionItems: health.attentionItems.slice(0, 50) },
    pendingDiscrepancies: health.openDiscrepancies,
  };
}
