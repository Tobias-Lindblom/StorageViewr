import Link from "next/link";
import { AppIcon } from "@/components/app-icon";
import { EmptyState } from "@/components/empty-state";
import { DownloadInventoryReport } from "@/features/inventory/download-report";
import { DownloadLocationReport } from "@/features/locations/download-location-report";
import type { listInventories } from "@/features/inventory/session-queries";
import type { LocationStockReport } from "@/features/locations/report-data";
import { formatSek } from "@/lib/money";
import styles from "./reports.module.css";
import { DownloadOperationalReport } from "./download-operational-report";
import type { DiscrepancyReport, HealthReport } from "./operational-report-data";

type WarehouseOption = { id: string; name: string; active: boolean };
const number = (value: number | bigint) => value.toLocaleString("sv-SE");

export function ReportsOverview({ warehouses, warehouseId, valuation, inventories, discrepancies, health }: {
  warehouses: WarehouseOption[];
  warehouseId?: string;
  valuation: LocationStockReport;
  inventories: Awaited<ReturnType<typeof listInventories>>;
  discrepancies: DiscrepancyReport | null;
  health: HealthReport | null;
}) {
  const reportQuery = warehouseId ? "&warehouseId=" + encodeURIComponent(warehouseId) : "";
  const openDiscrepancies = discrepancies?.summary.open ?? 0;
  return <div className={styles.layout}>
    <section aria-label="Rapportsammanfattning" className={styles.summary}>
      <dl>
        <div>
          <dt><AppIcon name="coins" width={21} height={21} /><span>Lagervärde</span></dt>
          <dd>{formatSek(BigInt(valuation.summary.inventoryValueUnits))}<span className={styles.metricNote}>{valuation.scopeName}</span></dd>
        </div>
        <div>
          <dt><AppIcon name="inventory" width={21} height={21} /><span>Inventeringar</span></dt>
          <dd>{number(inventories.total)}<span className={styles.metricNote}>Genomförda</span></dd>
        </div>
        <div>
          <dt><AppIcon name={discrepancies ? "alert" : "product"} width={21} height={21} /><span>{discrepancies ? "Avvikelser" : "Produkter"}</span></dt>
          <dd className={openDiscrepancies > 0 ? styles.dangerValue : undefined}>{number(discrepancies ? openDiscrepancies : valuation.summary.uniqueProducts)}<span className={styles.metricNote}>{discrepancies ? "Öppna · alla lager" : "I valt lagerurval"}</span></dd>
        </div>
      </dl>
    </section>

    <form action="/reports" className={styles.scopeForm}>
      <label htmlFor="report-warehouse">Lagervärde för</label>
      <div><select id="report-warehouse" name="warehouseId" defaultValue={warehouseId ?? ""}>
        <option value="">Alla lager</option>
        {warehouses.map(warehouse => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}{!warehouse.active && " (inaktivt)"}</option>)}
      </select><button type="submit">Visa</button></div>
    </form>
    {valuation.summary.productsWithoutValue > 0 && <p className={styles.valueNotice}>
      <AppIcon name="info" width={16} height={16} /> {valuation.summary.productsWithoutValue} {valuation.summary.productsWithoutValue === 1 ? "produkt saknar" : "produkter saknar"} styckvärde och räknas därför som 0 kr.
    </p>}

    <div className={styles.contentGrid}>
      <section aria-labelledby="available-reports-heading">
        <h2 id="available-reports-heading" className={styles.sectionTitle}>Tillgängliga rapporter</h2>
        <ul className={styles.catalog}>
          <li className={styles.reportCard}>
            <span className={styles.reportIcon}><AppIcon name="document" width={22} height={22} /></span>
            <div className={styles.reportIdentity}>
              <h3>Lagervärdesrapport PDF</h3>
              <p>Lagervärde per produkt, lagerplats och lager.</p>
              <small>{number(valuation.summary.uniqueProducts)} produkter · {number(BigInt(valuation.summary.totalQuantity))} enheter</small>
            </div>
            <DownloadLocationReport warehouseId={warehouseId} className={styles.reportAction} label="Exportera PDF" />
          </li>
          <li className={styles.reportCard}>
            <span className={styles.reportIcon}><AppIcon name="inventory" width={22} height={22} /></span>
            <div className={styles.reportIdentity}>
              <h3>Inventeringsrapport</h3>
              <p>Resultat och differenser från genomförda inventeringar.</p>
            </div>
            <Link href="#inventory-reports-heading" className={styles.reportAction} aria-label="Visa inventeringsrapporter">Visa<AppIcon name="chevron" width={14} height={14} /></Link>
          </li>
          {discrepancies && <li className={styles.reportCard + (openDiscrepancies > 0 ? " " + styles.attentionCard : "")}>
            <span className={styles.reportIcon + (openDiscrepancies > 0 ? " " + styles.attentionIcon : "")}><AppIcon name="alert" width={22} height={22} /></span>
            <div className={styles.reportIdentity}>
              <h3><Link href="/discrepancies">Avvikelserapport</Link>{openDiscrepancies > 0 && <span className={styles.statusBadge}>{number(openDiscrepancies)} öppna</span>}</h3>
              <p>Registrerat och räknat saldo, status och värdeavvikelse.</p>
            </div>
            <DownloadOperationalReport kind="discrepancies" className={styles.reportAction} label="PDF" />
          </li>}
          {health && <li className={styles.reportCard}>
            <span className={styles.reportIcon}><AppIcon name="heart" width={22} height={22} /></span>
            <div className={styles.reportIdentity}>
              <h3><Link href="/dashboard">Lagerhälsorapport</Link></h3>
              <p>Verifieringar och lagerpositioner som behöver uppmärksamhet.</p>
              <small>{number(health.health.trustedPositions)} av {number(health.health.totalPositions)} positioner verifierade</small>
            </div>
            <DownloadOperationalReport kind="health" className={styles.reportAction} label="PDF" />
          </li>}
        </ul>
      </section>

      <section aria-labelledby="report-documents-heading">
        <h2 id="report-documents-heading" className={styles.sectionTitle}>Dokument</h2>
        <ul className={styles.documentList}>
          <li><Link href="/settings/organization" className={styles.documentRow}>
            <span className={styles.reportIcon}><AppIcon name="warehouse" width={22} height={22} /></span>
            <span className={styles.documentIdentity}><strong>Företagsuppgifter</strong><span>Organisationsuppgifter och kontaktinformation.</span></span>
            <AppIcon name="chevron" width={16} height={16} />
          </Link></li>
          <li><Link href="#inventory-reports-heading" className={styles.documentRow}>
            <span className={styles.reportIcon}><AppIcon name="history" width={22} height={22} /></span>
            <span className={styles.documentIdentity}><strong>Rapportarkiv</strong><span>Genomförda inventeringar och deras PDF-rapporter.</span></span>
            <AppIcon name="chevron" width={16} height={16} />
          </Link></li>
          <li><Link href={"/locations/labels" + (warehouseId ? "?warehouseId=" + encodeURIComponent(warehouseId) : "")} className={styles.documentRow}>
            <span className={styles.reportIcon}><AppIcon name="qr" width={22} height={22} /></span>
            <span className={styles.documentIdentity}><strong>QR-underlag</strong><span>Etiketter för lagerplatser, klara att skriva ut.</span></span>
            <AppIcon name="chevron" width={16} height={16} />
          </Link></li>
        </ul>
      </section>
    </div>

    <section className={styles.archiveSection} aria-labelledby="inventory-reports-heading">
      <div className={styles.archiveHeading}>
        <div><h2 id="inventory-reports-heading" className={styles.sectionTitle}>Rapportarkiv</h2><p>Underlag från genomförda inventeringar i alla lager.</p></div>
        <Link href="/inventories/completed">Alla inventeringar<AppIcon name="chevron" width={14} height={14} /></Link>
      </div>
      {inventories.items.length ? <ol className={styles.reportList}>
        {inventories.items.map(inventory => <li key={inventory.id}>
          <span className={styles.reportIcon}><AppIcon name="document" width={21} height={21} /></span>
          <div className={styles.reportIdentity}>
            <h3>{inventory.name}</h3>
            <p>{inventory.warehouseName}</p>
            <small>{inventory.counted} {inventory.counted === 1 ? "lagerplats" : "lagerplatser"} · Slutförd {inventory.completedAt ? new Date(inventory.completedAt).toLocaleDateString("sv-SE", { timeZone: "Europe/Stockholm", day: "numeric", month: "short", year: "numeric" }) : "–"}</small>
          </div>
          <div className={styles.archiveActions}>
            <Link href={"/inventories/" + inventory.id} className={styles.secondaryAction} aria-label={"Visa " + inventory.name}>Visa</Link>
            <DownloadInventoryReport inventoryId={inventory.id} className={styles.reportAction} />
          </div>
        </li>)}
      </ol> : <EmptyState icon="document" title="Inga inventeringsrapporter ännu">När en inventering slutförs visas rapporten här.</EmptyState>}
      {inventories.pages > 1 && <nav aria-label="Rapportsidor" className="product-pagination">
        {inventories.page > 1 ? <Link className="product-page-control product-page-prev" href={"/reports?page=" + (inventories.page - 1) + reportQuery}><AppIcon name="chevron" width={15} height={15} /> Föregående</Link> : <span />}
        <span className="product-page-position">Sida {inventories.page} av {inventories.pages}</span>
        {inventories.page < inventories.pages ? <Link className="product-page-control product-page-next" href={"/reports?page=" + (inventories.page + 1) + reportQuery}>Nästa <AppIcon name="chevron" width={15} height={15} /></Link> : <span />}
      </nav>}
    </section>
  </div>;
}
