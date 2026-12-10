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
    return measureRequestPhase("verify", () => resolveInventoryLocation(context, id, data));
  }, 200, "inventory.scan");
}
