import { measureRequestPhase } from "@/lib/server/request-performance";
import { api } from "@/lib/server/api";
import { requireTenant } from "@/lib/server/tenant";
import { getInventory } from "@/features/inventory/session-queries";
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return api(request, async () => getInventory(await measureRequestPhase("auth_tenant", () => requireTenant()), (await params).id), 200, "inventory.reload");
}
