"use client";

import { useRef, useState } from "react";
import { AppIcon } from "@/components/app-icon";
import { formatSek, formatUnitValue, sekToUnits } from "@/lib/money";
import { BottomSheet } from "@/components/bottom-sheet";
import { InventoryVerification, verificationLabels } from "@/components/inventory-verification";
import type { VerificationData } from "@/features/inventory/verification";
import Link from "next/link";

export function ProductStockSummary({ total, verification, unitValue, admin }: {
  total: string; verification: VerificationData; unitValue: string | null; admin: boolean;
}) {
  const totalValueUnits = unitValue === null ? null : BigInt(total) * sekToUnits(unitValue);
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const date = verification.countedAt ? new Date(verification.countedAt) : null;
  const dateLabel = date?.toLocaleString("sv-SE", { timeZone: "Europe/Stockholm", dateStyle: "medium", timeStyle: "short" }) ?? "Ingen avslutad inventering";
  const shortDate = date?.toLocaleDateString("sv-SE", { timeZone: "Europe/Stockholm", dateStyle: "medium" });
  const verifiedQuantity = verification.verifiedQuantity === null ? "Ej komplett verifiering" : BigInt(verification.verifiedQuantity).toLocaleString("sv-SE") + " st verifierade";
  const labels = verificationLabels;
  return <>
    <section className="product-summary" aria-label="Saldo och lagervärde">
      <dl className="product-summary-metrics">
        <div className="product-summary-metric is-quantity">
          <dt><AppIcon name="product" width={20} height={20} />Saldo</dt>
          <dd className={total === "0" ? "is-empty" : undefined}>
            <span className="product-metric-value">{BigInt(total).toLocaleString("sv-SE")}</span>
            <small>st</small>
          </dd>
        </div>
        <div className="product-summary-metric is-unit-value">
          <dt><AppIcon name="coins" width={20} height={20} />Styckvärde</dt>
          <dd className={unitValue === null ? "is-unset" : undefined}><span className="product-metric-value">{unitValue === null ? "Ej angivet" : formatUnitValue(unitValue).replace(/\s+kr$/, "")}</span><small>{unitValue === null ? "per st" : "kr / st"}</small></dd>
        </div>
        <div className="product-summary-metric is-total-value">
          <dt><AppIcon name="chart" width={20} height={20} />Totalt värde</dt>
          <dd className={totalValueUnits === null ? "is-unset" : undefined}><span className="product-metric-value">{totalValueUnits === null ? "Ej beräknat" : formatSek(totalValueUnits).replace(/\s+kr$/, "")}</span>{totalValueUnits !== null && <small>kr</small>}</dd>
        </div>
      </dl>
    </section>
    <section className="product-verification-card" aria-label="Inventeringsstatus">
      <button type="button" className={"product-verification-strip" + (verification.state === "verified" ? " is-verified" : "")} aria-haspopup="dialog"
        aria-label={"Senast inventerad, " + dateLabel + ", " + labels[verification.state] + ". Visa inventeringsstatus"}
        ref={trigger} onClick={() => setOpen(true)}>
        <AppIcon name="verified" width={19} height={19} />
        <span className="product-verification-copy">
          <strong>{labels[verification.state]}</strong>
          <span className="product-verification-meta">
            {date ? <time dateTime={date.toISOString()} title={"Inventerad " + dateLabel}>{shortDate}</time> : <span>Ingen avslutad inventering</span>}
            <span>{verifiedQuantity}</span>
          </span>
        </span>
        <span className="product-verification-score">{verification.healthScore === null ? "–" : verification.healthScore + "%"}<small>lagerhälsa</small></span>
        <AppIcon name="chevron" width={12} height={16} />
      </button>
      {admin && verification.openDiscrepancies > 0 && <Link href="/discrepancies" className="product-open-discrepancies">
        <AppIcon name="alert" width={16} height={16} />Visa {verification.openDiscrepancies} öppna avvikelser<AppIcon name="chevron" width={12} height={14} />
      </Link>}
    </section>
    {open && <BottomSheet title="Inventeringsstatus" onClose={() => { setOpen(false); trigger.current?.focus(); }}>
      <InventoryVerification data={verification} />
    </BottomSheet>}
  </>;
}
