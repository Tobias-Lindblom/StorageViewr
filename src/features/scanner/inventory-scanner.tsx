"use client";
import type { InventoryDetail } from "@/features/inventory/session-queries";
import { afterClientPaint, startClientTiming, performanceResponseBytes } from "@/lib/client-performance";
import { QrScanner } from "./qr-scanner";

type Resolved = { inventory: InventoryDetail; locationId: string };
export function InventoryScanner({ inventoryId, locationId, locationCode, onResolved }: {
  inventoryId: string; locationId: string; locationCode: string; onResolved: (result: Resolved) => void;
}) {
  return <QrScanner locationCode={locationCode}
    description={"Rikta kameran mot QR-etiketten på " + locationCode + ". Räkningen öppnas när rätt kod har lästs."}
    resolveCode={async (input, signal) => {
      const finish = startClientTiming("inventory.scan-request");
      let measuredResponse: Response | undefined;
      try {
        const response = await fetch("/api/inventory/sessions/" + inventoryId + "/scan", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...input, locationId }), signal,
        });
        measuredResponse = response;
        const result = await response.json();
        finish?.(response.ok ? "ok" : "error", performanceResponseBytes(response));
        if (!response.ok) throw new Error(result.error?.details?.[0]?.message ?? result.error?.message ?? "Platsen kunde inte öppnas.");
        if (!signal.aborted) {
          const paint = startClientTiming("inventory.scan-to-count");
          onResolved(result.data);
          afterClientPaint(paint);
        }
      } catch (error) {
        finish?.(signal.aborted ? "cancelled" : "error", measuredResponse ? performanceResponseBytes(measuredResponse) : undefined);
        throw error;
      }
    }} />;
}
