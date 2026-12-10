/** Always creates its own temporary replica set. Never reads .env or accepts a database URI. */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { Types } from "mongoose";
import { connectDb } from "../src/lib/server/db";
import { api } from "../src/lib/server/api";
import { measureRequestPhase } from "../src/lib/server/request-performance";
import type { TenantContext } from "../src/lib/server/tenant";
import { Product } from "../src/models/product";
import { Warehouse } from "../src/models/warehouse";
import { Location } from "../src/models/location";
import { User } from "../src/models/user";
import { InventoryLevel } from "../src/models/inventory-level";
import { InventorySession } from "../src/models/inventory-session";
import { InventorySessionLocation } from "../src/models/inventory-session-location";
import { InventoryCount } from "../src/models/inventory-count";
import { InventoryDiscrepancy } from "../src/models/inventory-discrepancy";
import { startInventory, saveLocationCount } from "../src/features/inventory/sessions";
import { getInventory, type InventoryDetail } from "../src/features/inventory/session-queries";
import { resolveInventoryLocation } from "../src/features/scanner/service";

type Sample = { operation: string; durationMs: number; responseBytes: number; databaseCommands: number; databaseCommandMs: number; transactionAttempts: number; transactionRetries: number };
const samples = Number(process.env.PERFORMANCE_SAMPLES ?? 20);
assert.ok(Number.isInteger(samples) && samples >= 5 && samples <= 200, "PERFORMANCE_SAMPLES must be between 5 and 200");
process.env.PERFORMANCE_LOGGING = "1";
process.env.APP_URL = "http://localhost:3000";
const log = console.info;
let last: Sample | undefined;
console.info = (...args) => {
  try { const row = JSON.parse(String(args[0])); if (row.type === "request-performance") last = row; }
  catch { /* Do not export arbitrary service logs. */ }
};
function summary(rows: Sample[]) {
  const sorted = rows.map(row => row.durationMs).sort((a,b) => a-b);
  return { samples: rows.length, p50Ms: sorted[Math.ceil(rows.length * .5)-1], p95Ms: sorted[Math.ceil(rows.length * .95)-1],
    minMs: sorted[0], maxMs: sorted.at(-1), responseBytes: rows.at(-1)!.responseBytes,
    databaseCommands: rows.at(-1)!.databaseCommands,
    databaseCommandP50Ms: rows.map(row => row.databaseCommandMs).sort((a,b)=>a-b)[Math.ceil(rows.length*.5)-1],
    transactionRetries: rows.reduce((sum,row) => sum + row.transactionRetries, 0) };
}
async function main() {
  const replica = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
  process.env.MONGODB_URI = replica.getUri(); process.env.MONGODB_DB = "storageviewr_performance_baseline";
  const db = await connectDb();
  try {
    for (const model of [Product, Warehouse, Location, User, InventoryLevel, InventorySession, InventorySessionLocation, InventoryCount, InventoryDiscrepancy]) {
      await model.createCollection(); await model.createIndexes();
    }
    const datasets = [];
    for (const [productCount, locationCount] of [[40,10],[100,40],[500,100],[2000,200]]) {
      const context: TenantContext = { userId: new Types.ObjectId(), organizationId: new Types.ObjectId(), role: "admin" };
      const warehouse = await Warehouse.create({ organizationId: context.organizationId, name: "Synthetic warehouse", code: "PERF" });
      const locations = await Location.insertMany(Array.from({ length: locationCount }, (_,i) => ({
        organizationId: context.organizationId, warehouseId: warehouse._id, zone: "A", shelf: String(i).padStart(3,"0"), position: "01",
        code: "A-"+String(i).padStart(3,"0")+"-01", qrToken: randomBytes(24).toString("hex"),
      })));
      const products = await Product.insertMany(Array.from({ length: productCount }, (_,i) => ({ organizationId: context.organizationId,
        name: "Synthetic product "+String(i).padStart(4,"0"), sku: "PERF-"+i, unitValue: "1.0000" })));
      await InventoryLevel.insertMany(products.map((product,i) => ({ organizationId: context.organizationId, warehouseId: warehouse._id,
        productId: product._id, locationId: locations[i % locationCount]._id, quantity: 10, version: 1 })));
      const inventory = await startInventory(context, { name: "Synthetic count", warehouseId: String(warehouse._id), locationIds: locations.map(row => String(row._id)) });
      const first: Record<string, Sample> = {};
      const warm: Record<string, Sample[]> = { scan: [], save: [], reload: [] };
      for (let iteration = 0; iteration <= samples; iteration++) {
        const scanResponse = await api(new Request("http://localhost/service-baseline"), () => measureRequestPhase("verify", () =>
          resolveInventoryLocation(context, inventory.id, { qr: "/location/"+locations[0].qrToken, locationId: String(locations[0]._id) })), 200, "inventory.scan");
        assert.equal(scanResponse.status,200); const scanned = (await scanResponse.json()).data as { inventory: InventoryDetail; locationId: string };
        const scan = last!;
        const place = scanned.inventory.places.find(row => row.id === scanned.locationId)!;
        const saveResponse = await api(new Request("http://localhost/service-baseline"), () => saveLocationCount(context, inventory.id, place.id, {
          expectedRevision: place.revision, confirmReplace: true, confirmComplete: true,
          rows: place.rows.map(row => ({ productId: row.productId, expectedVersion: row.currentVersion, countedQuantity: row.currentQuantity })),
        }),200,"inventory.count");
        assert.equal(saveResponse.status,200); const save = last!;
        const reloadResponse = await api(new Request("http://localhost/service-baseline"), () => getInventory(context, inventory.id),200,"inventory.reload");
        assert.equal(reloadResponse.status,200); const reload = last!;
        if (iteration === 0) Object.assign(first,{scan,save,reload});
        else { warm.scan.push(scan); warm.save.push(save); warm.reload.push(reload); }
      }
      datasets.push({ products: productCount, locations: locationCount, rowsOnCountedPlace: Math.ceil(productCount/locationCount), firstInvocation: first,
        warm: Object.fromEntries(Object.entries(warm).map(([key,rows])=>[key,summary(rows)])) });
    }
    log(JSON.stringify({ date: new Date().toISOString(), node: process.version, mongodb: (await db.connection.db!.admin().serverInfo()).version,
      method: "in-process services + JSON serialization, indexed temporary replica set, local loopback; excludes HTTP/auth/rate-limit/browser/camera", datasets },null,2));
  } finally { await db.disconnect(); await replica.stop(); }
}
void main().catch(error => { console.error(error); process.exitCode = 1; }).finally(()=>{ console.info = log; });
