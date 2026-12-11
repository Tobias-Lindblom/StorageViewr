import { COUNT_CONTRACT, COUNT_RESPONSE_HEADER, COUNT_OPERATION_HEADER } from "../src/features/inventory/count-contract";
import { InventoryCountOperation } from "../src/models/inventory-count-operation";
/** Always creates its own temporary replica set. Never reads .env or accepts a database URI. */
import { measureSaveWorkflow } from "./performance-browser";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, readFileSync, mkdirSync, appendFileSync, writeFileSync } from "node:fs";
import { once } from "node:events";
import { randomBytes, randomUUID } from "node:crypto";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { Types } from "mongoose";
import { Organization } from "../src/models/organization";
import { Membership } from "../src/models/membership";
import { Session } from "../src/models/session";
import { RateLimit } from "../src/models/rate-limit";
import { createSession } from "../src/lib/server/session";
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
import { getInventory, type InventoryDetail, type InventoryPlace } from "../src/features/inventory/session-queries";
import { resolveInventoryLocation } from "../src/features/scanner/service";

type Sample = { phases?: { transaction?: number }; serverDurationMs?: number; operation: string; durationMs: number; responseBytes: number; databaseCommands: number; databaseCommandMs: number; transactionAttempts: number; transactionRetries: number };
const http = process.env.PERFORMANCE_HTTP === "1";
const extraFixtures = process.env.PERFORMANCE_EXTRA_FIXTURES === "1";
const origin = "http://127.0.0.1:3110";
let server: ChildProcess | undefined;
const serverSamples: Sample[] = [];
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
    transactionP50Ms: rows.map(row => row.phases?.transaction ?? 0).sort((a,b)=>a-b)[Math.ceil(rows.length*.5)-1],
    transactionP95Ms: rows.map(row => row.phases?.transaction ?? 0).sort((a,b)=>a-b)[Math.ceil(rows.length*.95)-1],
    transactionRetries: rows.reduce((sum,row) => sum + row.transactionRetries, 0),
    ...(http ? { serverP50Ms: rows.map(row=>row.serverDurationMs!).sort((a,b)=>a-b)[Math.ceil(rows.length*.5)-1], serverP95Ms: rows.map(row=>row.serverDurationMs!).sort((a,b)=>a-b)[Math.ceil(rows.length*.95)-1] } : {}),
  };
}

async function startHttpServer(uri: string) {
  const distDir = process.env.PERFORMANCE_DIST_DIR ?? ".next";
  assert.ok(distDir === ".next" || distDir === ".next-e2e", "Use an owned local production build");
  assert.ok(existsSync(distDir+"/BUILD_ID"), "Build the reference before HTTP measurement");
  mkdirSync("test-results",{recursive:true});
  writeFileSync("test-results/performance-server.log","");
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "3110"], {
    stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, APP_URL: origin, NEXT_DIST_DIR: distDir, VERCEL_ENV: "preview",
      MONGODB_URI: uri, MONGODB_DB: "storageviewr_performance_baseline", PERFORMANCE_LOGGING: "1",
      SENTRY_DSN: "", NEXT_PUBLIC_SENTRY_DSN: "", SENTRY_AUTH_TOKEN: "" },
  });
  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => reject(Error("Production benchmark server did not become ready")), 30_000);
    let buffer = "";
    server!.once("error", reject);
    server!.once("exit", code => { clearTimeout(timeout); reject(Error("Benchmark server exited: "+code)); });
    server!.stdout!.on("data", chunk => {
      buffer += String(chunk);
      while (buffer.includes("\n")) {
        const index = buffer.indexOf("\n"), line = buffer.slice(0,index); buffer = buffer.slice(index+1);
        if (!line.includes("request-performance")) appendFileSync("test-results/performance-server.log",line+"\n");
        if (line.includes("Ready in")) { clearTimeout(timeout); resolve(); }
        try { const row = JSON.parse(line); if (row.type === "request-performance") serverSamples.push(row); } catch {}
      }
    });
    // Do not export arbitrary server logs, URLs, session identifiers or response bodies.
    server!.stderr!.on("data", chunk => appendFileSync("test-results/performance-server.log",chunk));
  });
}
async function operation(name: "inventory.scan" | "inventory.count" | "inventory.reload", route: string, method: string,
  work: (operationId?: string) => Promise<unknown>, cookie: string, body?: unknown) {
  const operationId = name === "inventory.count" && process.env.PERFORMANCE_COMPACT_COUNT === "1" ? randomUUID() : undefined;
  if (!http) {
    const response = await api(new Request("http://localhost/service-baseline"), () => work(operationId), 200, name);
    assert.equal(response.status, 200);
    return { data: (await response.json()).data, sample: last! };
  }
  const before = serverSamples.length;
  const start = performance.now();
  const response = await fetch(origin+route, { method, headers: { Origin: origin, Cookie: cookie, "Content-Type": "application/json", [COUNT_RESPONSE_HEADER]: COUNT_CONTRACT, ...(operationId ? { [COUNT_OPERATION_HEADER]: operationId } : {}) },
    body: body === undefined ? undefined : JSON.stringify(operationId ? {...(body as object),operationId} : body) });
  const text = await response.text();
  const result = JSON.parse(text);
  const durationMs = Math.round((performance.now()-start)*10)/10;
  assert.equal(response.status,200, "Benchmark HTTP request failed: "+name+" status "+response.status+" code "+result.error?.code+" (local diagnostic: test-results/performance-server.log)");
  for (let wait = 0; serverSamples.length <= before && wait < 100; wait++) await new Promise(resolve=>setTimeout(resolve,10));
  const measured = serverSamples[before];
  assert.ok(measured && measured.operation === name && measured.databaseCommands > 0, "Missing server command timing");
  assert.equal(Number(response.headers.get("x-performance-response-bytes")), Buffer.byteLength(text));
  return { data: result.data, sample: { ...measured, serverDurationMs: measured.durationMs, durationMs } };
}

async function main() {
  const replica = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
  process.env.MONGODB_URI = replica.getUri(); process.env.MONGODB_DB = "storageviewr_performance_baseline";
  const db = await connectDb();
  try {
    for (const model of [Product, Warehouse, Location, User, InventoryLevel, InventorySession, InventorySessionLocation, InventoryCount, InventoryCountOperation, InventoryDiscrepancy, Organization, Membership, Session, RateLimit]) {
      await model.createCollection(); await model.createIndexes();
    }
    if (process.env.PERFORMANCE_COUNT_INDEX === "off") await InventoryCount.collection.dropIndex("organizationId_1_inventorySessionId_1_locationId_1");
    if (http) await startHttpServer(replica.getUri());
    const datasets = [];
    const fixtures = [
      { products: 40, locations: 10, distribution: "uniform", target: 0 },
      { products: 100, locations: 40, distribution: "uniform", target: 0 },
      { products: 500, locations: 100, distribution: "uniform", target: 0 },
      { products: 2000, locations: 200, distribution: "uniform", target: 0 },
      ...(extraFixtures ? [
        { products: 2000, locations: 200, distribution: "skewed", target: 0 },
        { products: 2000, locations: 200, distribution: "skewed-empty", target: 199 },
      ] : []),
    ];
    for (const fixture of fixtures) {
      const { products: productCount, locations: locationCount, distribution, target } = fixture;
      const context: TenantContext = { userId: new Types.ObjectId(), organizationId: new Types.ObjectId(), role: "admin" };
      const warehouse = await Warehouse.create({ organizationId: context.organizationId, name: "Synthetic warehouse", code: "PERF" });
      const locations = await Location.insertMany(Array.from({ length: locationCount }, (_,i) => ({
        organizationId: context.organizationId, warehouseId: warehouse._id, zone: "A", shelf: String(i).padStart(3,"0"), position: "01",
        code: "A-"+String(i).padStart(3,"0")+"-01", qrToken: randomBytes(24).toString("hex"),
      })));
      const products = await Product.insertMany(Array.from({ length: productCount }, (_,i) => ({ organizationId: context.organizationId,
        name: "Synthetic product "+String(i).padStart(4,"0"), sku: "PERF-"+i, unitValue: "1.0000" })));
      await InventoryLevel.insertMany(products.map((product,i) => ({ organizationId: context.organizationId, warehouseId: warehouse._id,
        productId: product._id, locationId: locations[distribution === "uniform" ? i % locationCount : i < 500 ? 0 : 1 + (i-500) % 198]._id, quantity: 10, version: 1 })));
      const inventory = await startInventory(context, { name: "Synthetic count", warehouseId: String(warehouse._id), locationIds: locations.map(row => String(row._id)) });
      let cookie = "";
      if (http) {
        await Organization.create({ _id: context.organizationId, name: "Synthetic organization", slug: "perf-"+context.organizationId });
        await User.create({ _id: context.userId, name: "Användare", email: String(context.userId)+"@example.test", passwordHash: "synthetic-not-for-login" });
        await Membership.create({ organizationId: context.organizationId, userId: context.userId, role: "admin" });
        cookie = "__Host-storageviewr="+(await createSession(context.userId,context.organizationId)).token;
      }
      const first: Record<string, Sample> = {};
      const warm: Record<string, Sample[]> = { scan: [], save: [], reload: [] };
      for (let iteration = 0; iteration <= samples; iteration++) {
        const input = { qr: "/location/"+locations[target].qrToken, locationId: String(locations[target]._id) };
        const scanned = await operation("inventory.scan", "/api/inventory/sessions/"+inventory.id+"/scan", "POST",
          () => measureRequestPhase("verify", () => resolveInventoryLocation(context, inventory.id, input)), cookie, input);
        const result = scanned.data as { inventory?: InventoryDetail; place?: InventoryPlace; locationId: string };
        const scan = scanned.sample;
        const place = result.place ?? result.inventory!.places.find(row=>row.id === result.locationId)!;
        const count = { expectedRevision: place.revision, confirmReplace: true, confirmComplete: true,
          rows: place.rows.map(row=>({ productId: row.productId, expectedVersion: row.currentVersion, countedQuantity: row.currentQuantity })) };
        const saved = await operation("inventory.count", "/api/inventory/sessions/"+inventory.id+"/count/"+place.id, "PUT",
          operationId => saveLocationCount(context,inventory.id,place.id,count,operationId),cookie,count);
        const save = saved.sample;
        const reloaded = await operation("inventory.reload", "/api/inventory/sessions/"+inventory.id,"GET",()=>getInventory(context,inventory.id),cookie);
        const reload = reloaded.sample;
        if (iteration === 0) Object.assign(first,{scan,save,reload});
        else { warm.scan.push(scan); warm.save.push(save); warm.reload.push(reload); }
      }
      // Outside timed samples: prove selected-place reads use bounded indexed scans.
      const targetFilter = { organizationId: context.organizationId, inventorySessionId: inventory.id, locationId: locations[target]._id };
      type ExecutionPlan = { executionStats: { nReturned: number; totalDocsExamined: number; totalKeysExamined: number } };
      const countPlan = await InventoryCount.find(targetFilter).lean<ExecutionPlan>().explain("executionStats");
      const levelPlan = await InventoryLevel.find({ organizationId: context.organizationId, warehouseId: warehouse._id, locationId: locations[target]._id }).lean<ExecutionPlan>().explain("executionStats");
      const readStats = (plan: typeof countPlan) => ({ returned: plan.executionStats.nReturned,
        examinedDocuments: plan.executionStats.totalDocsExamined, examinedKeys: plan.executionStats.totalKeysExamined });
      let browserWorkflow;
      if (http && process.env.PERFORMANCE_BROWSER === "1") {
        // Separate actor/rate-limit bucket; all records remain synthetic.
        const actor = await User.create({ name: "Browser fixture", email: String(new Types.ObjectId())+"@example.test", passwordHash: "synthetic-not-for-login" });
        await Membership.create({ organizationId: context.organizationId, userId: actor._id, role: "admin" });
        const auth = await createSession(actor._id,context.organizationId);
        browserWorkflow = await measureSaveWorkflow(origin,auth.token,inventory.id,locations[target].code,Number(process.env.PERFORMANCE_BROWSER_SAMPLES ?? 10),"/location/"+locations[target].qrToken,String(locations[target]._id));
      }
      datasets.push({ ...(browserWorkflow ? { browserWorkflow } : {}), products: productCount, locations: locationCount, rowsOnCountedPlace: distribution === "uniform" ? Math.ceil(productCount/locationCount) : target === 0 ? 500 : 0,
        ...(extraFixtures ? { distribution } : {}), verificationReads: { counts: readStats(countPlan), levels: readStats(levelPlan) }, firstInvocation: first,
        warm: Object.fromEntries(Object.entries(warm).map(([key,rows])=>[key,summary(rows)])) });
    }
    log(JSON.stringify({ date: new Date().toISOString(), sourceRef: process.env.PERFORMANCE_SOURCE_REF ?? null, ...(http ? { productionBuildId: readFileSync((process.env.PERFORMANCE_DIST_DIR ?? ".next")+"/BUILD_ID","utf8").trim() } : {}), node: process.version, mongoose: db.version, countContract: process.env.PERFORMANCE_COMPACT_COUNT === "1" ? COUNT_CONTRACT : "legacy", countIndex: process.env.PERFORMANCE_COUNT_INDEX === "off" ? "off (isolated diagnostic database only)" : "on", mongodb: (await db.connection.db!.admin().serverInfo()).version,
      method: http ? "production HTTP + auth + rate-limit + services + JSON parsing, indexed temporary replica set, loopback; excludes physical camera" : "in-process services + JSON serialization, indexed temporary replica set, local loopback; excludes HTTP/auth/rate-limit/browser/camera", datasets },null,2));
  } finally { if (server && server.exitCode === null) { server.kill(); await once(server,"exit"); } await db.disconnect(); await replica.stop(); }
}
void main().catch(error => { console.error(error); process.exitCode = 1; }).finally(()=>{ console.info = log; });
