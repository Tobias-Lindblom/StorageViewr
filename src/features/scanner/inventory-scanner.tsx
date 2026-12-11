"use client";
import { COUNT_CONTRACT, COUNT_RESPONSE_HEADER } from "@/features/inventory/count-contract";
import type { InventoryDetail } from "@/features/inventory/session-queries";
import type { VerifiedInventoryLocation } from "./service";
import { afterClientPaint, startClientTiming, performanceResponseBytes } from "@/lib/client-performance";
import { QrScanner } from "./qr-scanner";

export function InventoryScanner({ inventoryId, locationId, locationCode, onResolved }: {
  inventoryId: string; locationId: string; locationCode: string; onResolved: (result: VerifiedInventoryLocation) => void;
}) {
  return <QrScanner locationCode={locationCode}
    description={"Rikta kameran mot QR-etiketten på " + locationCode + ". Räkningen öppnas när rätt kod har lästs."}
    resolveCode={async (input, signal) => {
      const finish = startClientTiming("inventory.scan-request");
      let measuredResponse: Response | undefined;
      try {
        const response = await fetch("/api/inventory/sessions/" + inventoryId + "/scan", {
          method: "POST", headers: { "Content-Type": "application/json", [COUNT_RESPONSE_HEADER]: COUNT_CONTRACT },
          body: JSON.stringify({ ...input, locationId }), signal,
        });
        measuredResponse = response;
        const result = await response.json();
        finish?.(response.ok ? "ok" : "error", performanceResponseBytes(response));
        if (!response.ok) throw new Error(result.error?.details?.[0]?.message ?? result.error?.message ?? "Platsen kunde inte öppnas.");
        if (!signal.aborted) {
          const paint = startClientTiming("inventory.scan-to-count");
          // New clients also tolerate the pre-3A full-inventory response during rollback.
          const data = result.data as VerifiedInventoryLocation & { inventory?: InventoryDetail };
          const place = data.place ?? data.inventory?.places.find(row=>row.id === data.locationId);
          if (!place || data.locationId !== locationId) throw new Error("Platsens svar kunde inte verifieras. Skanna igen.");
          onResolved({ inventoryId: data.inventoryId ?? data.inventory?.id ?? inventoryId,
            inventoryRevision: data.inventoryRevision ?? data.inventory?.revision ?? 0, locationId: data.locationId, place });
          afterClientPaint(paint);
        }
      } catch (error) {
        finish?.(signal.aborted ? "cancelled" : "error", measuredResponse ? performanceResponseBytes(measuredResponse) : undefined);
        throw error;
      }
    }} />;
}
