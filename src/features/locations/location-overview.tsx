"use client";

import Link from "next/link";
import { PageHeading } from "@/components/page-heading";
import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AppIcon } from "@/components/app-icon";
import { EmptyState } from "@/components/empty-state";
import { LocationFilters, type LocationFiltersValue } from "./location-filters";
import type { getLocationOverview } from "./location-overview-data";

const dateFormat = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm", dateStyle: "medium" });
const timeFormat = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm", timeStyle: "short" });

export function LocationOverview({ locations, warehouses, warehouseId, admin, createAction, toolbarAction }: {
  locations: Awaited<ReturnType<typeof getLocationOverview>>;
  warehouses: { id: string; name: string; active: boolean }[];
  warehouseId?: string;
  admin: boolean;
  createAction?: ReactNode;
  toolbarAction?: ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [occupancy, setOccupancy] = useState<LocationFiltersValue["occupancy"]>("all");
  const selectedWarehouse = warehouses.find(warehouse => warehouse.id === warehouseId);
  const [status, setStatus] = useState<LocationFiltersValue["status"]>(admin && selectedWarehouse?.active === false ? "all" : "active");
  const [zone, setZone] = useState("");
  const [verification, setVerification] = useState("");
  const [health, setHealth] = useState("");
  const zones = [...new Set(locations.map(location => location.zone))].sort((a, b) => a.localeCompare(b, "sv", { numeric: true }));
  const normalized = query.trim().toLocaleLowerCase("sv");
  const matching = locations.filter(location =>
    (status === "all" || location.active === (status === "active")) &&
    (location.code + " " + location.warehouseName).toLocaleLowerCase("sv").includes(normalized));
  const visible = matching.filter(location =>
    (occupancy === "all" || location.occupied === (occupancy === "occupied")) &&
    (!zone || location.zone === zone) &&
    (!verification || location.verified === (verification === "verified")) &&
    (!health || (health === "unknown" ? location.healthScore === null :
      location.healthScore !== null && (health === "healthy" ? location.healthScore === 100 : location.healthScore < 100))));
  const quickFiltered = Boolean(zone || verification || health || occupancy !== "all");
  const filtered = Boolean(query || warehouseId || quickFiltered || status !== "active");
  function apply(value: LocationFiltersValue) {
    if (value.warehouseId !== (warehouseId ?? "")) { setZone(""); setVerification(""); setHealth(""); }
    setOccupancy(value.occupancy);
    setStatus(value.status);
    if (pending || value.warehouseId !== (warehouseId ?? "")) startTransition(() => router.push(
      "/locations" + (value.warehouseId ? "?" + new URLSearchParams({ warehouseId: value.warehouseId }) : ""),
      { scroll: false },
    ));
  }
  function clearQuickFilters() { setZone(""); setVerification(""); setHealth(""); setOccupancy("all"); }
  function reset() {
    setQuery("");
    clearQuickFilters();
    apply({ warehouseId: "", occupancy: "all", status: "active" });
  }
  return <section className="location-overview" aria-labelledby="locations-heading">
    <PageHeading id="locations-heading" title="Lagerplatser" description="Översikt och status för alla lagerplatser."
      action={createAction} backHref={selectedWarehouse ? "/warehouses" : undefined} backLabel="Tillbaka till lager" />
    {selectedWarehouse && <div className="location-warehouse-scope">
      <span>{selectedWarehouse.name}{!selectedWarehouse.active && <em>Inaktivt lager</em>}</span>
    </div>}
    <div className="location-search">
      <form className="location-search-field" role="search" aria-label="Sök lagerplatser" onSubmit={event => event.preventDefault()}>
        <button type="submit" aria-label="Sök lagerplatser"><AppIcon name="search" width={20} height={20} /></button>
        <label htmlFor="location-search" className="sr-only">Sök lagerplats eller lager</label>
        <input id="location-search" type="search" value={query} onChange={event => setQuery(event.target.value)}
          maxLength={100} placeholder="Sök lagerplats (t.ex. A-01-01)" />
      </form>
    </div>
    <div className="location-overview-chips" role="group" aria-label="Filtrera lagerplatser">
      <button type="button" aria-pressed={!quickFiltered} className={"location-all-chip" + (!quickFiltered ? " is-active" : "")}
        onClick={clearQuickFilters}>Alla platser ({matching.length.toLocaleString("sv-SE")})</button>
      <label className={"location-select-chip" + (zone ? " is-selected" : "")}>
        <span className="sr-only">Filtrera efter zon</span>
        <select value={zone} onChange={event => setZone(event.target.value)}>
          <option value="">Zon</option>
          {zones.map(value => <option key={value} value={value}>Zon {value}</option>)}
        </select><AppIcon name="chevron" width={11} height={11} />
      </label>
      <label className={"location-select-chip" + (verification ? " is-selected" : "")}>
        <span className="sr-only">Filtrera efter verifiering</span>
        <select value={verification} onChange={event => setVerification(event.target.value)}>
          <option value="">Status</option><option value="verified">Verifierad</option><option value="unverified">Ej verifierad</option>
        </select><AppIcon name="chevron" width={11} height={11} />
      </label>
      <label className={"location-select-chip" + (health ? " is-selected" : "")}>
        <span className="sr-only">Filtrera efter lagerhälsa</span>
        <select value={health} onChange={event => setHealth(event.target.value)}>
          <option value="">Lagerhälsa</option><option value="healthy">100 %</option>
          <option value="attention">Under 100 %</option><option value="unknown">Ej bedömd</option>
        </select><AppIcon name="chevron" width={11} height={11} />
      </label>
    </div>
    <div className="location-list-toolbar">
      <p role="status" className="sr-only">{pending ? "Hämtar lagerplatser…" : visible.length + (visible.length === 1 ? " lagerplats" : " lagerplatser")}</p>
      <LocationFilters value={{ warehouseId: warehouseId ?? "", occupancy, status }} warehouses={warehouses} admin={admin} onApply={apply} onReset={reset} />
      {filtered && <button type="button" onClick={reset} className="location-clear-filter">Rensa filter</button>}
      {toolbarAction}
    </div>
    <div aria-busy={pending} className={pending ? "opacity-60" : ""}>
      {visible.length ? <ul className="location-card-list">
        {visible.map(location => <li key={location.id} className="min-w-0">
          <Link href={"/locations/" + location.id} className="location-card">
            <div className="location-card-heading">
              <span className="location-card-marker"><AppIcon name="location" width={29} height={29} /></span>
              <span className="location-card-identity">
                <strong className="location-card-code">{location.code}</strong>
                <span className="location-card-section"><AppIcon name="layers" width={13} height={13} />Zon {location.zone} · Sektion {location.shelf}</span>
                <span className="location-card-warehouse">{location.warehouseName}</span>
              </span>
              <span className={"location-card-verification " + (!location.active ? "is-inactive" : location.verified ? "is-verified" : "is-unverified")}>
                <AppIcon name={location.verified ? "check" : "history"} width={13} height={13} />
                {!location.active ? "Inaktiv" : location.verified ? "Verifierad" : "Ej verifierad"}
              </span>
              <AppIcon name="chevron" width={13} height={16} className="location-card-arrow" />
            </div>
            <div className="location-card-details">
              <span className="location-card-products"><AppIcon name="product" width={21} height={21} />
                <span><strong>{location.productCount.toLocaleString("sv-SE")}</strong> {location.productCount === 1 ? "produkt" : "produkter"}</span>
              </span>
              <span className="location-card-counted"><AppIcon name="calendar" width={20} height={20} />
                <span><small>Senast räknad</small>{location.lastCountedAt ?
                  <time dateTime={location.lastCountedAt}>{dateFormat.format(new Date(location.lastCountedAt))}<span>{timeFormat.format(new Date(location.lastCountedAt))}</span></time>
                  : <span className="location-card-no-count">Ej inventerad</span>}
                </span>
              </span>
              <span className={"location-card-health" + (location.healthScore === null ? " is-unknown" : location.healthScore < 100 ? " needs-attention" : "")}>
                <svg viewBox="0 0 36 36" width={29} height={29} aria-hidden="true">
                  <circle className="health-ring-track" cx="18" cy="18" r="14" fill="none" strokeWidth="4" />
                  {location.healthScore !== null && <circle className="health-ring-value" cx="18" cy="18" r="14" pathLength="100" fill="none" strokeWidth="4"
                    strokeDasharray={location.healthScore + " 100"} strokeLinecap="round" transform="rotate(-90 18 18)" />}
                </svg>
                <span><small>Lagerhälsa</small><strong>{location.healthScore === null ? "–" : location.healthScore + " %"}</strong></span>
              </span>
            </div>
          </Link>
        </li>)}
      </ul> : <EmptyState icon="location" title={selectedWarehouse && !locations.length ? "Inga lagerplatser i lagret" : filtered ? "Inga matchande lagerplatser" : "Inga lagerplatser ännu"}>
        {selectedWarehouse && !locations.length ? !selectedWarehouse.active
          ? "Lagret är inaktivt. Aktivera det från lagerkortets meny för att skapa platser."
          : admin ? "Lägg till din första lagerplats i detta lager." : "En administratör behöver lägga till lagerplatser i detta lager."
          : filtered ? "Prova en annan sökning eller ändra filtren." : admin
          ? warehouses.some(warehouse => warehouse.active) ? "Lägg till din första lagerplats för att komma igång." : "Börja med att skapa ett lager och lägg sedan till lagerplatser."
          : "En administratör behöver lägga till lagerplatser innan de visas här."}
      </EmptyState>}
    </div>
  </section>;
}
