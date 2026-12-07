import type { ReactNode } from "react";
import { PageHeading } from "@/components/page-heading";
import { InventoryList } from "./inventory-list";
import { InventoryTabs } from "./inventory-tabs";
import type { listInventories } from "./session-queries";

export function InventoryOverview({ result, completed = false, admin = false, action }: {
  result: Awaited<ReturnType<typeof listInventories>>;
  completed?: boolean;
  admin?: boolean;
  action?: ReactNode;
}) {
  return <section className="product-overview inventory-overview" aria-labelledby="inventory-heading">
    <PageHeading id="inventory-heading" title="Inventering" description="Översikt över pågående och genomförda inventeringar." />
    <InventoryTabs active={completed ? "completed" : "active"} />
    {action && <div className="inventory-list-toolbar">{action}</div>}
    <InventoryList result={result} completed={completed} admin={admin} />
  </section>;
}
