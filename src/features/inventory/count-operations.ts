import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import type { ClientSession } from "mongoose";
import type { TenantContext } from "@/lib/server/tenant";
import { AppError, isDuplicateKey } from "@/lib/server/errors";
import { connectDb } from "@/lib/server/db";
import { InventoryCountOperation } from "@/models/inventory-count-operation";
import { InventorySessionLocation } from "@/models/inventory-session-location";
import { objectIdSchema } from "@/validation/organization";
import type { saveCountSchema } from "@/validation/inventory-session";
import { COUNT_CONTRACT, COUNT_OPERATION_HEADER, COUNT_RESPONSE_HEADER, type CountSaved, type CountRecovery } from "./count-contract";
let indexReady: Promise<void> | undefined;
export async function ensureCountOperationStorage() {
  await connectDb();
  indexReady ??= InventoryCountOperation.collection.indexes().then(indexes => {
    if (!indexes.some(index => index.unique && JSON.stringify(index.key) === JSON.stringify({organizationId:1,inventorySessionId:1,operationId:1})))
      throw new AppError(503,"COUNT_INDEX_REQUIRED","Sparfunktionen väntar på databasens index. Kontakta administratören.");
  }).catch(error => { indexReady = undefined; throw error; });
  await indexReady;
}
export const countOperationSchema = z.string().uuid().transform(value=>value.toLowerCase());
export function readCountOperation(request: Request) {
  const contract = request.headers.get(COUNT_RESPONSE_HEADER);
  const operation = request.headers.get(COUNT_OPERATION_HEADER);
  if (!contract && !operation) return undefined;
  if (contract !== COUNT_CONTRACT) throw new AppError(400,"COUNT_CONTRACT","Okänt svarskontrakt.");
  return countOperationSchema.parse(operation);
}
export function countRequestHash(input: z.infer<typeof saveCountSchema>) {
  return createHash("sha256").update(JSON.stringify({ ...input, rows: [...input.rows].sort((a,b)=>a.productId.localeCompare(b.productId)) })).digest("hex");
}
export function countOperationFilter(context: TenantContext, id: string, operationId: string) {
  return { organizationId: context.organizationId, inventorySessionId: objectIdSchema.parse(id), operationId: countOperationSchema.parse(operationId) };
}
export async function savedCountOperation(context: TenantContext, id: string, locationId: string, operationId: string, hash: string, session?: ClientSession): Promise<CountSaved | undefined> {
  const query = InventoryCountOperation.findOne(countOperationFilter(context,id,operationId));
  if (session) query.session(session);
  const receipt = await query.lean();
  if (!receipt) return undefined;
  if (String(receipt.actorId) !== String(context.userId) || String(receipt.locationId) !== locationId) throw new AppError(409,"COUNT_OPERATION_REUSED","Operations-ID används redan.");
  if (receipt.outcome === "not_saved") throw new AppError(409,"COUNT_NOT_SAVED","Sparningen avbröts säkert. Kontrollera uppgifterna och spara igen.");
  if (receipt.requestHash !== hash) throw new AppError(409,"COUNT_OPERATION_REUSED","Operations-ID har andra räkningsuppgifter.");
  return receipt.response as CountSaved;
}
/** POST recovery: atomically fence an absent operation, never infer success from quantities/revisions.
 * If the PUT is still in flight, its unique receipt insert either wins or rolls back its entire transaction.
 */
export async function recoverLocationCount(context: TenantContext, id: string, locationId: string, operationId: string): Promise<CountRecovery> {
  locationId = objectIdSchema.parse(locationId).toLowerCase();
  await ensureCountOperationStorage();
  const filter = countOperationFilter(context,id,operationId);
  const scope = await InventorySessionLocation.exists({ organizationId: context.organizationId, inventorySessionId: id, locationId });
  if (!scope) throw new AppError(404,"LOCATION_NOT_IN_SCOPE","Platsen ingår inte i inventeringen.");
  let receipt;
  try {
    receipt = await InventoryCountOperation.findOneAndUpdate(filter, { $setOnInsert: { ...filter, locationId, actorId: context.userId, outcome: "not_saved" } }, { upsert: true, returnDocument: "after", writeConcern: { w: "majority" } }).lean();
  } catch (error) {
    if (!isDuplicateKey(error)) throw error;
    receipt = await InventoryCountOperation.findOne(filter).lean();
  }
  if (!receipt || String(receipt.actorId) !== String(context.userId) || String(receipt.locationId) !== locationId) throw new AppError(404,"COUNT_OPERATION_NOT_FOUND","Sparningen kunde inte hittas.");
  return receipt.outcome === "saved" ? { outcome: "saved", result: receipt.response as CountSaved } : { outcome: "not_saved" };
}
