import Link from "next/link";
import { PageHeading } from "@/components/page-heading";
import { AppIcon } from "@/components/app-icon";
import type { getLocation } from "./service";
import type { TenantContext } from "@/lib/server/tenant";
import { StockPanel } from "@/features/inventory/stock-panel";
import { StartInventory } from "@/features/inventory/start-inventory";
import { inventoriesForLocation } from "@/features/scanner/service";
import { LocationEditorSheet } from "./location-editor-sheet";
import { verificationLabels } from "@/components/inventory-verification";

export async function LocationDetail({ location, admin, context }: {
  location: Awaited<ReturnType<typeof getLocation>>; admin: boolean; context: TenantContext;
}) {
  const active = location.active && location.warehouseActive;
  const inventories = active ? await inventoriesForLocation(context, location.id) : [];
  const inventoryAction = active ? <div className="location-inventory-block">
    {inventories.length ? <div className="grid gap-2">{inventories.map(inventory =>
      <Link key={inventory.id} className="location-inventory-action" href={"/inventories/" + inventory.id + "?location=" + location.id}>
        <AppIcon name="inventory" width={16} height={16} />{inventories.length === 1 ? "Inventera plats" : inventory.name}
      </Link>)}</div> : admin ?
      <StartInventory warehouses={[{ id: location.warehouseId, name: location.warehouseName }]}
        locations={[{ id: location.id, warehouseId: location.warehouseId, code: location.code }]}
        initialLocationIds={[location.id]} label={<><AppIcon name="inventory" width={16} height={16} />Inventera plats</>}
        defaultName={"Inventera " + location.code} className="location-inventory-action" /> :
      <p className="location-inventory-note">En administratör behöver starta en inventering för platsen innan du kan räkna.</p>}
  </div> : undefined;
  return <article className="location-detail" aria-labelledby="location-heading">
    <PageHeading title="Lagerplats" titleAs="p" description="Information, innehåll och historik för lagerplatsen."
      backHref="/locations" backLabel="Tillbaka till lagerplatser" />
    <StockPanel context={context} kind="location" id={location.id}
      label={location.warehouseName + " · " + location.code} active={active} inventoryAction={inventoryAction}
      locationHeader={verification => <header className="location-detail-header">
      <div className="location-detail-identity-row">
        <span className="location-detail-marker"><AppIcon name="location" width={32} height={32} /></span>
        <div className="location-detail-identity">
          <div className="location-detail-heading">
            <h1 id="location-heading">{location.code}</h1>
            {admin && location.warehouseActive && <LocationEditorSheet warehouses={[]} initial={location}
          label="Redigera plats" className="location-edit-action" />}
          </div>
          <p>{location.warehouseName}</p>
          <dl className="location-detail-tags">
            <div className={"location-status-tag" + (active && verification.state === "verified" ? " is-verified" : "")}><dt className="sr-only">Status</dt>
              <dd><AppIcon name={active && verification.state === "verified" ? "check" : "history"} width={13} height={13} />{!active ? "Inaktiv" : verificationLabels[verification.state]}</dd></div>
            <div><dt><AppIcon name="layers" width={13} height={13} />Zon</dt><dd>{location.zone}</dd></div>
            <div><dt>Sektion</dt><dd>{location.shelf}</dd></div>
          </dl>
        </div>
      </div>
    </header>} />
  </article>;
}
