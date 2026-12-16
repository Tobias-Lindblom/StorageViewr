"use client";
import { COUNT_CONTRACT, COUNT_RESPONSE_HEADER } from "@/features/inventory/count-contract";
import type { InventoryDetail } from "@/features/inventory/session-queries";
import type { VerifiedInventoryLocation } from "./service";
import { afterClientPaint, startClientTiming } from "@/lib/client-performance";
import { clientApi } from "@/lib/client-api";
import { QrScanner } from "./qr-scanner";

export function InventoryScanner({ active, inventoryId, locationId, locationCode, onResolved }: {
  active: boolean; inventoryId: string; locationId: string; locationCode: string; onResolved: (result: VerifiedInventoryLocation) => void;
}) {
  return <QrScanner active={active} locationCode={locationCode}
    description={"Rikta kameran mot QR-etiketten på " + locationCode + ". Räkningen öppnas när rätt kod har lästs."}
    resolveCode={async (input, signal) => {
      const data = await clientApi<VerifiedInventoryLocation & { inventory?: InventoryDetail }>(
        "/api/inventory/sessions/" + inventoryId + "/scan", "POST", { ...input, locationId }, "inventory.scan-request",
        { headers: { [COUNT_RESPONSE_HEADER]: COUNT_CONTRACT }, signal, timeoutMs: 15_000 },
      );
      if (signal.aborted) return;
      const paint = startClientTiming("inventory.scan-to-count");
      // Accept both place-v1 and the full inventory returned during rollback.
      const place = data?.place ?? data?.inventory?.places.find(row=>row.id === locationId);
      const sessionId = data?.inventoryId ?? data?.inventory?.id ?? inventoryId;
      if (place?.id !== locationId || data.locationId !== locationId || sessionId !== inventoryId) {
        paint?.("error");
        throw new Error("Platsens svar kunde inte verifieras. Skanna igen.");
      }
      onResolved({ inventoryId: sessionId, inventoryRevision: data.inventoryRevision ?? data.inventory?.revision ?? 0, locationId, place });
      afterClientPaint(paint);
    }} />;
}
