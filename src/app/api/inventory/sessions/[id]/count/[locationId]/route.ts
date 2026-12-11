import { z } from "zod";
import { countOperationSchema, readCountOperation, recoverLocationCount } from "@/features/inventory/count-operations";
import { AppError } from "@/lib/server/errors";
import { measureRequestPhase } from "@/lib/server/request-performance";
import { api, assertOrigin, readJson } from "@/lib/server/api";
import { requireTenant } from "@/lib/server/tenant";
import { rateLimit } from "@/lib/server/rate-limit";
import { saveLocationCount } from "@/features/inventory/sessions";
import { saveCountSchema } from "@/validation/inventory-session";
const countRequestSchema = z.union([saveCountSchema.extend({operationId: countOperationSchema}),saveCountSchema]);
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string; locationId: string }> },
) {
  return api(request, async () => {
    assertOrigin(request);
    const context = await measureRequestPhase("auth_tenant", () => requireTenant());
    await measureRequestPhase("rate_limit", () => rateLimit("inventory:count:" + context.userId, 120));
    const { id, locationId } = await params;
    const parsed = await measureRequestPhase("validation",()=>readJson(request,countRequestSchema,100_000));
    const {operationId,...count} = {...parsed,operationId:"operationId" in parsed ? parsed.operationId : undefined};
    if (operationId !== readCountOperation(request)) throw new AppError(400,"COUNT_CONTRACT","Operations-ID i kropp och huvud måste stämma överens.");
    // The body discriminator makes old strict servers reject v1 BEFORE any mutation.
    return saveLocationCount(context,id,locationId,count,operationId);
  }, 200, "inventory.count");
}

/** Recovery can fence an in-flight write, so this is deliberately POST, never a cacheable GET. */
export async function POST(request: Request, { params }: { params: Promise<{id:string;locationId:string}> }) {
  return api(request,async () => {
    assertOrigin(request);
    const context = await measureRequestPhase("auth_tenant",()=>requireTenant());
    await measureRequestPhase("rate_limit",()=>rateLimit("inventory:count-recover:"+context.userId,120));
    const operationId = readCountOperation(request);
    if (!operationId) throw new AppError(400,"COUNT_OPERATION_REQUIRED","Ange operations-ID.");
    const {id,locationId} = await params;
    return recoverLocationCount(context,id,locationId,operationId);
  },200,"inventory.count");
}
