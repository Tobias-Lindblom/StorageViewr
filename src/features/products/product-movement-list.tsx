import type { MovementData } from "@/features/inventory/service";
import { movementLabel } from "@/features/inventory/movement-label";
import { RecentActivity } from "@/features/dashboard/recent-activity";
import type { DashboardActivity } from "@/features/dashboard/activity";

export function ProductMovementList({ items, href }: { items: MovementData["items"]; href: string }) {
  const rows: DashboardActivity[] = items
    .filter(item => item.type !== "TRANSFER" || item.transferDirection === "SOURCE")
    .slice(0, 3)
    .map(item => {
      const transfer = item.type === "TRANSFER";
      const amount = (item.difference > 0 ? "+" : "") + item.difference.toLocaleString("sv-SE");
      const detail = transfer && item.counterpartLocationCode
        ? "Från " + item.locationCode + " till " + item.counterpartLocationCode
        : item.reason || item.locationCode;
      return {
        id: item.id, amount, label: item.productName, locationCode: item.locationCode,
        createdAt: item.createdAt, href,
        tone: transfer ? "neutral" : item.difference < 0 ? "danger" : "success",
        kind: item.type === "RECEIPT" ? "receipt" : transfer ? "transfer" : item.type === "INVENTORY" ? "inventory" : "correction",
        title: movementLabel(item.type),
        description: amount + " st · " + detail,
      };
    });
  return <div className="product-recent-movements"><RecentActivity items={rows} admin overview href={href} /></div>;
}
