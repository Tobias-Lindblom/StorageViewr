import { COUNT_CONTRACT, COUNT_RESPONSE_HEADER } from "@/features/inventory/count-contract";
import { getInventory } from "@/features/inventory/session-queries";
import { AppError } from "@/lib/server/errors";
import { measureRequestPhase } from "@/lib/server/request-performance";
import { api, assertOrigin, readJson } from "@/lib/server/api";
import { requireTenant } from "@/lib/server/tenant";
import { rateLimit } from "@/lib/server/rate-limit";
import { resolveInventoryLocation } from "@/features/scanner/service";
import { scanLocationSchema } from "@/validation/scan";
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return api(request, async () => {
    assertOrigin(request);
    const context = await measureRequestPhase("auth_tenant", () => requireTenant());
    await measureRequestPhase("rate_limit", () => rateLimit("inventory:scan:" + context.userId, 120));
    const id = (await params).id;
    const data = await measureRequestPhase("validation", () => readJson(request, scanLocationSchema));
    const verified = await measureRequestPhase("verify", () => resolveInventoryLocation(context, id, data));
    if (request.headers.get(COUNT_RESPONSE_HEADER) === COUNT_CONTRACT) return verified;
    // Compatibility for open pre-3A tabs/PWAs: all returned rows/revisions come from ONE full snapshot.
    // The compact negotiated path above never pays this full-reader cost.
    const inventory = await getInventory(context,id);
    const place = inventory.places.find(row=>row.id === verified.locationId);
    if (!place || inventory.status !== "active") throw new AppError(409,"INVENTORY_CONFLICT","Inventeringen har ändrats. Öppna den igen.");
    return { ...verified, inventoryRevision: inventory.revision, place, inventory };
  }, 200, "inventory.scan");
}
