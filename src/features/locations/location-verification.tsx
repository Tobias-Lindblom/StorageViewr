"use client";

import { useRef, useState } from "react";
import { AppIcon } from "@/components/app-icon";
import { BottomSheet } from "@/components/bottom-sheet";
import { InventoryVerification, verificationLabels } from "@/components/inventory-verification";
import type { VerificationData } from "@/features/inventory/verification";
import Link from "next/link";

export function LocationVerification({ data, admin }: { data: VerificationData; admin: boolean }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const date = data.countedAt ? new Date(data.countedAt) : null;
  const label = verificationLabels[data.state];
  const dateLabel = date ? date.toLocaleDateString("sv-SE", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Stockholm" }).replace(/\./g, "") + ", " + date.toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Stockholm" }) : "Ingen avslutad inventering";
  return <>
    <button type="button" ref={trigger} className="location-verification" aria-haspopup="dialog"
      aria-label={"Senast inventerad, " + dateLabel + ", " + label + ". Visa inventeringsstatus"}
      onClick={() => setOpen(true)}>
      <span className={"location-verification-marker" + (data.state === "verified" ? " is-verified" : "")}><AppIcon name={data.state === "verified" ? "check" : "history"} width={23} height={23} /></span>
      <span className="location-verification-body">
        <strong>{data.state === "verified" ? "Senast verifierad" : label}</strong>
        {date ? <time dateTime={data.countedAt ?? undefined}>{dateLabel}{data.countedByName && " · Av " + data.countedByName}</time> : <span className="location-verification-none">Ingen avslutad fysisk inventering</span>}
      </span>
      <span className="location-verification-action">Se verifiering<AppIcon name="chevron" width={10} height={12} /></span>
    </button>
    {open && <BottomSheet title="Inventeringsstatus" onClose={() => { setOpen(false); trigger.current?.focus(); }}>
      <InventoryVerification data={data} />
      {admin && data.openDiscrepancies > 0 && <Link href="/discrepancies" className="button-secondary mt-4 w-full">
        Visa {data.openDiscrepancies} öppna avvikelser
      </Link>}
    </BottomSheet>}
  </>;
}
