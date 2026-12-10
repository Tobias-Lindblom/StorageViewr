import { measureRequestPhase } from "@/lib/server/request-performance";
import { api, assertOrigin, readJson } from "@/lib/server/api";
import { requireTenant } from "@/lib/server/tenant";
import { rateLimit } from "@/lib/server/rate-limit";
import { locationScanSchema } from "@/validation/scan";
import { resolveLocation } from "@/features/scanner/service";

export async function POST(request: Request) {
  return api(request, async () => {
    assertOrigin(request);
    const context = await measureRequestPhase("auth_tenant", () => requireTenant());
    await measureRequestPhase("rate_limit", () => rateLimit("locations:scan:" + context.userId, 120));
    const data = await measureRequestPhase("validation", () => readJson(request, locationScanSchema));
    return measureRequestPhase("verify", () => resolveLocation(context, data));
  }, 200, "scanner.resolve");
}
