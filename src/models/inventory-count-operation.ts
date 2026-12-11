import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
/** Per-count receipts only. Never expire active-operation fences: a late PUT must remain fenced. */
const schema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, required: true, immutable: true },
  inventorySessionId: { type: Schema.Types.ObjectId, required: true, immutable: true },
  locationId: { type: Schema.Types.ObjectId, required: true, immutable: true },
  actorId: { type: Schema.Types.ObjectId, required: true, immutable: true },
  operationId: { type: String, required: true, immutable: true },
  requestHash: { type: String, immutable: true },
  outcome: { type: String, enum: ["saved", "not_saved"], required: true, immutable: true },
  response: { type: Schema.Types.Mixed, immutable: true },
  createdAt: { type: Date, default: Date.now, immutable: true },
}, { collection: "inventoryCountOperations", versionKey: false });
schema.index({ organizationId: 1, inventorySessionId: 1, operationId: 1 }, { unique: true });
type Record = InferSchemaType<typeof schema>;
export const InventoryCountOperation: Model<Record> = (models.InventoryCountOperation as Model<Record> | undefined) ?? model<Record>("InventoryCountOperation", schema);
