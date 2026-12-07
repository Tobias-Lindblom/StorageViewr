import { AppIcon } from "@/components/app-icon";
import type { TenantContext } from "@/lib/server/tenant";
import type { StockData } from "@/features/inventory/service";
import type { VerificationData } from "@/features/inventory/verification";
import { formatSek } from "@/lib/money";
import { getLocationValuation } from "./location-valuation";

export async function LocationStockSummary({ context, data, verification }: {
  context: TenantContext; data: StockData; verification: VerificationData;
}) {
  const value = await getLocationValuation(context, data.items);
  return <section className="location-detail-summary" aria-label="Saldo, lagervärde och lagerhälsa">
    <dl className="product-summary-metrics">
      <div className="product-summary-metric">
        <dt><AppIcon name="product" width={18} height={18} />Saldo</dt>
        <dd><span className="location-metric-value">{BigInt(data.total).toLocaleString("sv-SE")}</span><small>st</small></dd>
      </div>
      <div className="product-summary-metric">
        <dt><AppIcon name="coins" width={18} height={18} />Lagervärde</dt>
        <dd><span className="location-metric-value">{value.totalValueUnits === null ? "Ej komplett" : formatSek(BigInt(value.totalValueUnits)).replace(/\s+kr$/, "")}</span>
          <small>{value.missingValues ? value.missingValues + " saknar pris" : "kr"}</small></dd>
      </div>
      <div className="product-summary-metric">
        <dt><AppIcon name="heart" width={18} height={18} />Lagerhälsa</dt>
        <dd><span className="location-health-value">
          <svg viewBox="0 0 36 36" width={25} height={25} aria-hidden="true">
            <circle cx="18" cy="18" r="14" fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="4" />
            {verification.healthScore !== null && <circle cx="18" cy="18" r="14" pathLength="100" fill="none" stroke="currentColor" strokeWidth="4"
              strokeDasharray={verification.healthScore + " 100"} strokeLinecap="round" transform="rotate(-90 18 18)" />}
          </svg>{verification.healthScore === null ? "–" : verification.healthScore + " %"}
        </span><small>{verification.healthScore === null ? "Ej bedömd" : verification.healthScore === 100 ? "Verifierad" : "Behöver kontroll"}</small></dd>
      </div>
    </dl>
  </section>;
}
