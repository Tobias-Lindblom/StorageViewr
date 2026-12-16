import assert from "node:assert/strict";
import { test, mock, type TestContext } from "node:test";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { api } from "../src/lib/server/api";
import { AppError } from "../src/lib/server/errors";
import { measureServerOperation } from "../src/lib/server/performance";
import { measureRequestPhase, recordTransactionAttempt, startDatabaseCommand, withPerformanceRequest } from "../src/lib/server/request-performance";
import { startClientTiming, recordClientDuration, type ClientOperation } from "../src/lib/client-performance";

function flags(t: TestContext) {
  const server = process.env.PERFORMANCE_LOGGING, client = process.env.NEXT_PUBLIC_PERFORMANCE_LOGGING;
  t.after(() => {
    if (server === undefined) delete process.env.PERFORMANCE_LOGGING; else process.env.PERFORMANCE_LOGGING = server;
    if (client === undefined) delete process.env.NEXT_PUBLIC_PERFORMANCE_LOGGING; else process.env.NEXT_PUBLIC_PERFORMANCE_LOGGING = client;
    mock.restoreAll();
  });
}
function records(lines: unknown[][]) {
  return lines.flatMap(args => {
    try { const row = JSON.parse(String(args[0])); return row.type === "request-performance" ? [row] : []; }
    catch { return []; }
  });
}
test("disabled timing preserves API envelope, headers and failures without diagnostics", async t => {
  flags(t); process.env.PERFORMANCE_LOGGING = "0"; process.env.NEXT_PUBLIC_PERFORMANCE_LOGGING = "0";
  const log = mock.method(console, "info", () => {});
  assert.equal(startClientTiming("scanner.open"), undefined);
  const response = await api(new Request("http://localhost/test"), async () => ({ text: "ÅÄÖ" }), 201, "inventory.count");
  assert.deepEqual(await response.json(), { data: { text: "ÅÄÖ" } });
  assert.equal(response.status, 201); assert.equal(response.headers.get("server-timing"), null);
  assert.equal(response.headers.get("cache-control"), "no-store"); assert.ok(response.headers.get("x-request-id"));
  assert.equal(records(log.mock.calls.map(c => c.arguments)).length, 0);
  const sentinel = new Error("original");
  await assert.rejects(withPerformanceRequest("inventory.count", async () => { throw sentinel; }), e => e === sentinel);
});
test("enabled request timings isolate concurrent work, count retries and measure exact UTF-8 bytes", async t => {
  flags(t); process.env.PERFORMANCE_LOGGING = "1";
  const log = mock.method(console, "info", () => {});
  const [first, second] = await Promise.all([
    api(new Request("http://localhost/private-qr-token"), async () => {
      await measureRequestPhase("transaction", async () => {
        recordTransactionAttempt(); recordTransactionAttempt();
        const finish = startDatabaseCommand(); await new Promise(resolve => setTimeout(resolve, 5)); finish?.();
      });
      return { secret: "produktvärde ÅÄÖ" };
    }, 200, "inventory.count"),
    api(new Request("http://localhost/another-private-token"), async () => ({ ok: true }), 200, "inventory.reload"),
  ]);
  const text = await first.text();
  assert.equal(Number(first.headers.get("x-performance-response-bytes")), Buffer.byteLength(text));
  assert.match(first.headers.get("server-timing")!, /sv_transaction;dur=/);
  assert.ok(second.headers.get("server-timing"));
  const rows = records(log.mock.calls.map(c => c.arguments));
  const count = rows.find(row => row.operation === "inventory.count")!;
  const reload = rows.find(row => row.operation === "inventory.reload")!;
  assert.equal(count.transactionRetries, 1); assert.equal(count.databaseCommands, 1);
  assert.equal(reload.transactionAttempts, 0); assert.equal(reload.databaseCommands, 0);
  assert.doesNotMatch(JSON.stringify(rows), /produktvärde|private|requestId|organizationId|userId|secret/);
});
test("instrumentation failures cannot replace committed results or original errors", async t => {
  flags(t); process.env.PERFORMANCE_LOGGING = "1";
  mock.method(console, "info", () => { throw new Error("logging failed"); });
  assert.equal(await measureServerOperation("test", async () => "committed"), "committed");
  const sentinel = new Error("business failure");
  await assert.rejects(measureServerOperation("test", async () => { throw sentinel; }), e => e === sentinel);
  const response = await withPerformanceRequest("inventory.count", async () => new Response("committed"));
  assert.equal(await response.text(), "committed");
});
test("API validation failures remain failures and retain diagnostic phases", async t => {
  flags(t); process.env.PERFORMANCE_LOGGING = "1";
  mock.method(console, "info", () => {}); mock.method(console, "warn", () => {});
  const response = await api(new Request("http://localhost/test"), () => measureRequestPhase("validation", async () => {
    throw new AppError(409, "INVENTORY_CONFLICT", "Changed");
  }), 200, "inventory.count");
  assert.equal(response.status, 409); assert.equal((await response.json()).error.code, "INVENTORY_CONFLICT");
  assert.match(response.headers.get("server-timing")!, /sv_validation;dur=/);
});
test("client measurements finish once, clear User Timing entries and reject arbitrary operation data", t => {
  flags(t); process.env.NEXT_PUBLIC_PERFORMANCE_LOGGING = "1";
  const log = mock.method(console, "info", () => {});
  const finish = startClientTiming("scanner.open")!; finish("ok", 123); finish("error", 456);
  assert.equal(log.mock.calls.length, 1);
  const row = JSON.parse(String(log.mock.calls[0].arguments[0]));
  assert.equal(row.responseBytes, 123); assert.equal(row.outcome, "ok");
  assert.equal(performance.getEntriesByName("storageviewr.scanner.open").length, 0);
  assert.equal(startClientTiming("secret-token" as ClientOperation), undefined);
  recordClientDuration("secret-product" as ClientOperation, 20);
  assert.equal(log.mock.calls.length, 1);
  mock.restoreAll(); mock.method(console, "info", () => { throw Error("unavailable"); });
  assert.doesNotThrow(() => startClientTiming("scanner.open")?.());
});
test("MongoDB monitoring records actual commands without command contents", async t => {
  flags(t); process.env.PERFORMANCE_LOGGING = "1";
  const log = mock.method(console, "info", () => {});
  const replica = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  process.env.MONGODB_URI = replica.getUri(); process.env.MONGODB_DB = "storageviewr_performance_test";
  const { connectDb } = await import("../src/lib/server/db");
  const db = await connectDb();
  try {
    await withPerformanceRequest("inventory.reload", async () => {
      await db.connection.db!.collection("synthetic").insertOne({ secret: "must never appear in performance logs" });
      await db.connection.db!.collection("synthetic").findOne({ secret: "must never appear in performance logs" });
      return new Response("ok");
    });
    const rows = records(log.mock.calls.map(c => c.arguments));
    assert.equal(rows.length, 1); assert.ok(rows[0].databaseCommands >= 2); assert.ok(rows[0].databaseCommandMs > 0);
    assert.doesNotMatch(JSON.stringify(rows), /secret|synthetic|must never/);
  } finally { await db.disconnect(); await replica.stop(); }
});

test("client deadlines abort stalled requests without replaying mutations", async () => {
  const {clientApi} = await import("../src/lib/client-api");
  const original = globalThis.fetch;
  let calls = 0;
  try {
    globalThis.fetch = async (_, options) => {
      calls++;
      return new Promise((_,reject) => options?.signal?.addEventListener("abort", () => reject(new Error("aborted"))));
    };
    await assert.rejects(clientApi("/held","PUT",{},undefined,{timeoutMs:15}), {code:"REQUEST_TIMEOUT"});
    assert.equal(calls,1);
  } finally { globalThis.fetch = original; }
});

test("count recovery references are scoped, validated, independently removable and optional",async ()=>{
  const {pendingCounts,rememberCount,forgetCount} = await import("../src/features/inventory/pending-counts");
  const original = Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  const records = new Map<string,string>();
  const first = "12345678-1234-4234-8234-123456789abc";
  const second = "12345678-1234-4234-8234-123456789abd";
  try {
    Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{
      get length(){ return records.size; },
      key:(i:number)=>Array.from(records.keys())[i],
      setItem:(key:string,value:string)=>records.set(key,value),
      getItem:(key:string)=>records.get(key),
      removeItem:(key:string)=>records.delete(key),
    }});
    const places = new Set(["a"]);
    assert.equal(rememberCount("one",first,"a"),true);
    rememberCount("one",second,"a");
    rememberCount("one","invalid","a");
    rememberCount("two",first,"b");
    assert.deepEqual(pendingCounts("one",places).get("a"),[first,second]);
    assert.equal(pendingCounts("two",places).size,0);
    forgetCount("one",first);
    assert.deepEqual(pendingCounts("one",places).get("a"),[second]);
    Object.defineProperty(globalThis,"localStorage",{configurable:true,get(){throw new Error("disabled");}});
    assert.equal(rememberCount("one",first,"a"),false);
    assert.equal(pendingCounts("one",places).size,0);
    forgetCount("one",second);
  } finally {
    if (original) Object.defineProperty(globalThis,"localStorage",original);
    else Reflect.deleteProperty(globalThis,"localStorage");
  }
});
