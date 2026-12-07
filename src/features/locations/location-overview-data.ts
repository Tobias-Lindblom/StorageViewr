import "server-only";
import { Types } from "mongoose";
import type { TenantContext } from "@/lib/server/tenant";
import { InventorySessionLocation } from "@/models/inventory-session-location";
import { getInventoryHealthSummary } from "@/features/inventory/inventory-health";
import { completedSession } from "@/features/inventory/verification";
import { listLocations } from "./service";

export async function getLocationOverview(context: TenantContext, warehouseId?: string) {
  const locations = await listLocations(context, warehouseId);
  if (!locations.length) return [];
  const [health, counts] = await Promise.all([
    getInventoryHealthSummary(context),
    InventorySessionLocation.aggregate<{ _id: Types.ObjectId; countedAt: Date | null }>([
      { $match: { organizationId: context.organizationId, locationId: { $in: locations.map(location => new Types.ObjectId(location.id)) }, status: "counted" } },
      completedSession(context),
      { $unwind: "$session" },
      { $sort: { "session.completedAt": -1, _id: -1 } },
      { $group: { _id: "$locationId", countedAt: { $first: "$completedAt" } } },
    ]),
  ]);
  const dates = new Map(counts.map(count => [String(count._id), count.countedAt]));
  const positions = new Map<string, { total: number; trusted: number }>();
  for (const position of health.positions) {
    const summary = positions.get(position.locationId) ?? { total: 0, trusted: 0 };
    summary.total++;
    if (position.trusted) summary.trusted++;
    positions.set(position.locationId, summary);
  }
  return locations.map(location => {
    const summary = positions.get(location.id);
    const date = dates.get(location.id) ?? null;
    // Empty locations can have a completed physical count, but no product positions to score.
    const verified = summary ? summary.total === summary.trusted :
      location.productCount === 0 && date !== null && Date.now() - date.getTime() < 30 * 86_400_000;
    return { ...location, lastCountedAt: date?.toISOString() ?? null,
      verified: location.active && verified,
      healthScore: summary ? Math.round(summary.trusted / summary.total * 100) : null };
  });
}
