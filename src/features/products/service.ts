import "server-only";
import { legacyOreToSek } from "@/lib/money";
import { assertNoOpenInventory } from "@/features/inventory/open-references";
import { Types, type PipelineStage } from "mongoose";
import { productStockStages } from "./product-stock";
import { connectDb } from "@/lib/server/db";
import { prepareProductPhoto, saveProductPhoto } from "./photos";
import { InventoryLevel } from "@/models/inventory-level";
import { Location } from "@/models/location";
import { Product, type ProductRecord } from "@/models/product";
import { AppError, isDuplicateKey } from "@/lib/server/errors";
import { requireAdmin, type TenantContext } from "@/lib/server/tenant";
import { objectIdSchema } from "@/validation/organization";
import {
  productCreateRequestSchema,
  productUpdateRequestSchema,
  productQuerySchema,
} from "@/validation/product";

function withUnitValue<T extends { unitValue?: string | null; unitValueOre?: number | null }>(input: T) {
  const { unitValueOre, ...data } = input;
  return { ...data, ...(data.unitValue === undefined && unitValueOre !== undefined
    ? { unitValue: legacyOreToSek(unitValueOre) } : {}) };
}

function productPhotoUrl(record: { _id: Types.ObjectId; hasPhoto: boolean; updatedAt: Date }) {
  return record.hasPhoto
    ? "/api/products/" + record._id + "/photo?v=" + record.updatedAt.getTime()
    : "";
}

function serialize(record: ProductRecord & { _id: Types.ObjectId }) {
  return {
    id: record._id.toString(),
    sku: record.sku,
    name: record.name,
    barcode: record.barcode,
    description: record.description,
    unitValue: record.unitValue !== undefined ? record.unitValue : legacyOreToSek(record.unitValueOre ?? null),
    imageUrl: record.imageUrl,
    photoUrl: productPhotoUrl(record),
    active: record.active,
  };
}
function productFilter(context: TenantContext, query: { q: string; status: "active" | "inactive" | "all" }) {
  const status = context.role === "admin" ? query.status : "active";
  const escaped = query.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const filter = {
    organizationId: context.organizationId,
    ...(status === "all" ? {} : { active: status === "active" }),
    ...(query.q ? { $or: ["name", "sku", "barcode"].map(key => ({
      [key]: { $regex: escaped, $options: "i" },
    })) } : {}),
  };
  return filter;
}

export async function listProducts(context: TenantContext, input: unknown = {}) {
  const query = productQuerySchema.parse(input);
  const filter = productFilter(context, query);
  const pageSize = 24;
  type Row = {
    _id: Types.ObjectId;
    sku: string;
    name: string;
    barcode: string;
    description: string;
    unitValue?: string | null;
    unitValueOre?: number | null;
    imageUrl: string;
    hasPhoto: boolean;
    active: boolean;
    updatedAt: Date;
    totalQuantity: string;
    locationCount: number;
    locationIds: Types.ObjectId[];
  };
  const project: PipelineStage[] = [
    { $project: {
      sku: 1, name: 1, barcode: 1, description: 1, unitValue: 1, unitValueOre: 1,
      imageUrl: 1, hasPhoto: 1, active: 1, updatedAt: 1,
      totalQuantity: { $toString: "$stockTotal" }, locationCount: 1,
      locationIds: { $ifNull: [{ $arrayElemAt: ["$stockSummary.locations", 0] }, []] },
    } },
  ];
  let total: number;
  let page: number;
  let records: Row[];
  if (query.stock === "all") {
    const requestedRecords = Product.aggregate<Row>([
      { $match: filter }, { $sort: { name: 1, _id: 1 } },
      { $skip: (query.page - 1) * pageSize }, { $limit: pageSize },
      ...productStockStages(context), ...project,
    ]);
    [total, records] = await Promise.all([
      Product.countDocuments(filter),
      requestedRecords,
    ]);
    page = Math.min(query.page, Math.max(1, Math.ceil(total / pageSize)));
    if (page !== query.page) {
      records = await Product.aggregate<Row>([
        { $match: filter }, { $sort: { name: 1, _id: 1 } },
        { $skip: (page - 1) * pageSize }, { $limit: pageSize },
        ...productStockStages(context), ...project,
      ]);
    }
  } else {
    const stockFilter = query.stock === "in-stock" ? { stockTotal: { $gt: 0 } } :
      query.stock === "empty" ? { stockTotal: 0 } : { locationCount: 0 };
    const pipeline: PipelineStage[] = [
      { $match: filter }, ...productStockStages(context), { $match: stockFilter },
    ];
    const window = (requested: number): PipelineStage.FacetPipelineStage[] => [
      { $sort: { name: 1, _id: 1 } }, { $skip: (requested - 1) * pageSize },
      { $limit: pageSize },
      { $set: { totalQuantity: { $toString: "$stockTotal" },
        locationIds: { $ifNull: [{ $arrayElemAt: ["$stockSummary.locations", 0] }, []] },
      } },
      { $unset: ["stockSummary", "stockTotal"] },
    ];
    const [result] = await Product.aggregate<{ count: { total: number }[]; items: Row[] }>([
      ...pipeline, { $facet: { count: [{ $count: "total" }], items: window(query.page) } },
    ]);
    total = result.count[0]?.total ?? 0;
    page = Math.min(query.page, Math.max(1, Math.ceil(total / pageSize)));
    records = page === query.page ? result.items : await Product.aggregate<Row>([...pipeline, ...window(page)]);
  }
  // Resolve placement labels once for this page; tenant and active warehouse checks
  // prevent a preview from exposing another organisation or a retired location.
  type LocationPreview = { _id: Types.ObjectId; code: string; warehouseName: string };
  const locationIds = records.flatMap(row => row.locationIds);
  const locations = locationIds.length ? await Location.aggregate<LocationPreview>([
    { $match: { organizationId: context.organizationId, active: true, _id: { $in: locationIds } } },
    { $lookup: {
      from: "warehouses", let: { warehouseId: "$warehouseId" },
      pipeline: [{ $match: { organizationId: context.organizationId, active: true,
        $expr: { $eq: ["$_id", "$$warehouseId"] },
      } }], as: "warehouse",
    } },
    { $unwind: "$warehouse" },
    { $project: { code: 1, warehouseName: "$warehouse.name" } },
  ]) : [];
  const locationsById = new Map(locations.map(location => [String(location._id), location]));
  return { items: records.map(row => {
    const placements = row.locationIds.map(id => locationsById.get(String(id)))
      .filter(place => place !== undefined)
      .sort((a, b) => a.code.localeCompare(b.code, "sv", { numeric: true }) ||
        a.warehouseName.localeCompare(b.warehouseName, "sv", { numeric: true }));
    return {
      id: row._id.toString(), sku: row.sku, name: row.name,
      barcode: row.barcode, description: row.description,
      unitValue: row.unitValue !== undefined ? row.unitValue : legacyOreToSek(row.unitValueOre ?? null),
      imageUrl: row.imageUrl, photoUrl: productPhotoUrl(row), active: row.active,
      totalQuantity: row.totalQuantity, locationCount: row.locationCount,
      primaryLocationCode: placements[0]?.code ?? null,
      primaryLocationName: placements[0] ? placements[0].warehouseName + " · " + placements[0].code : null,
      additionalLocationCount: Math.max(0, placements.length - 1),
    };
  }), total, page, pages: Math.max(1, Math.ceil(total / pageSize)) };
}
export async function getProductStockCounts(context: TenantContext, input: unknown = {}) {
  const query = productQuerySchema.parse(input);
  const [counts] = await Product.aggregate<{ all: number; inStock: number; empty: number }>([
    { $match: productFilter(context, query) }, ...productStockStages(context),
    { $group: { _id: null, all: { $sum: 1 },
      inStock: { $sum: { $cond: [{ $gt: ["$stockTotal", 0] }, 1, 0] } },
      empty: { $sum: { $cond: [{ $eq: ["$stockTotal", 0] }, 1, 0] } },
    } },
    { $project: { _id: 0, all: 1, inStock: 1, empty: 1 } },
  ]);
  return counts ?? { all: 0, inStock: 0, empty: 0 };
}

export async function getProduct(context: TenantContext, id: string) {
  const record = await Product.findOne({
    _id: objectIdSchema.parse(id),
    organizationId: context.organizationId,
    ...(context.role !== "admin" ? { active: true } : {}),
  }).lean();
  if (!record)
    throw new AppError(
      404,
      "PRODUCT_NOT_FOUND",
      "Produkten kunde inte hittas.",
    );
  return serialize(record);
}
function conflict(error: unknown): never {
  if (isDuplicateKey(error))
    throw new AppError(
      409,
      "SKU_EXISTS",
      "Artikelnumret finns redan i företaget, även bland inaktiva produkter.",
    );
  throw error;
}
export async function createProduct(context: TenantContext, input: unknown) {
  requireAdmin(context);
  const { photo: imageInput, ...parsed } = productCreateRequestSchema.parse(input);
  const data = withUnitValue(parsed);
  const photo = await prepareProductPhoto(imageInput);
  try {
    if (!photo) return serialize(await Product.create({ ...data, organizationId: context.organizationId }));
    const db = await connectDb();
    return await db.connection.transaction(async session => {
      const [record] = await Product.create([{ ...data, imageUrl: "", hasPhoto: true, organizationId: context.organizationId }], { session });
      await saveProductPhoto(context, record._id, photo, session);
      return serialize(record);
    });
  } catch (error) { return conflict(error); }
}
export async function updateProduct(context: TenantContext, id: string, input: unknown) {
  requireAdmin(context);
  const { photo: imageInput, ...parsed } = productUpdateRequestSchema.parse(input);
  const data = withUnitValue(parsed);
  const productId = objectIdSchema.parse(id);
  // Check ownership before decoding an uploaded image.
  await getProduct(context, productId);
  const photo = await prepareProductPhoto(imageInput);
  const filter = { _id: productId, organizationId: context.organizationId };
  try {
    const db = await connectDb();
    return await db.connection.transaction(async session => {
      const record = await Product.findOneAndUpdate(filter,
        { $set: { ...data, ...(photo === undefined ? {} : { hasPhoto: photo !== null, imageUrl: "" }) }, $inc: { stockRevision: 1 },
          ...(data.unitValue !== undefined ? { $unset: { unitValueOre: "" } } : {}) },
        { returnDocument: "after", runValidators: true, session });
      if (!record) throw new AppError(404, "PRODUCT_NOT_FOUND", "Produkten kunde inte hittas.");
      if (!data.active && await InventoryLevel.exists({ organizationId: context.organizationId, productId: record._id, quantity: { $gt: 0 } }).session(session)) {
        throw new AppError(409, "PRODUCT_HAS_STOCK", "Produkten har kvarvarande saldo. Nollställ saldot på dess lagerplatser innan du inaktiverar den.");
      }
      if (!data.active) await assertNoOpenInventory(context, { productId: record._id }, session);
      if (photo !== undefined) await saveProductPhoto(context, record._id, photo, session);
      return serialize(record);
    });
  } catch (error) { return conflict(error); }
}
