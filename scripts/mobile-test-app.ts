import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:https";
import { request as upstreamRequest } from "node:http";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { request } from "@playwright/test";

// Own temporary database only. Never accepts a database URI or loads .env files.
async function main() {
  const origin = new URL(process.env.MOBILE_TEST_ORIGIN || "https://localhost:3443");
  if (origin.protocol !== "https:" || origin.pathname !== "/" || origin.search || origin.hash || origin.username || origin.password ||
    !/^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|[a-z0-9-]+\.(test|local))$/i.test(origin.hostname))
    throw new Error("Use an explicit local HTTPS origin, never a production domain.");
  const pfx = process.env.MOBILE_TEST_PFX;
  if (!pfx) throw new Error("MOBILE_TEST_PFX must point to a local test certificate; see docs/mobile-verification.md.");
  const tls = { pfx: readFileSync(pfx), passphrase: process.env.MOBILE_TEST_PFX_PASSWORD || "" };
  const reference = process.argv.includes("--existing-e2e-build");
  const dist = reference ? ".next-e2e" : ".next-mobile";
  if (reference) console.log("EXISTING BUILD", readFileSync(dist + "/BUILD_ID", "utf8").trim());
  const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
  const instrumented = process.env.MOBILE_TEST_PERFORMANCE === "1";
  const env = { ...process.env, APP_URL: origin.origin, NEXT_DIST_DIR: dist,
    MONGODB_URI: mongo.getUri(), MONGODB_DB: "storageviewr-mobile-synthetic", REGISTRATION_ENABLED: "true",
    STORAGEVIEWR_OWNED_TEST_DB: "1", VERCEL_ENV: "preview", SENTRY_DSN: "", NEXT_PUBLIC_SENTRY_DSN: "", SENTRY_AUTH_TOKEN: "",
    PERFORMANCE_LOGGING: instrumented ? "1" : "0", NEXT_PUBLIC_PERFORMANCE_LOGGING: instrumented ? "1" : "0" };
  let child: ChildProcess | undefined;
  let stopping = false;
  const proxy = createServer(tls, (incoming, outgoing) => {
    if (incoming.headers.host !== origin.host) { outgoing.writeHead(421).end(); return; }
    const upstream = upstreamRequest({ hostname: "127.0.0.1", port: 3112, path: incoming.url, method: incoming.method,
      headers: { ...incoming.headers, host: origin.host, "x-forwarded-host": origin.host, "x-forwarded-proto": "https" } }, response => {
      outgoing.writeHead(response.statusCode || 502, response.headers); response.pipe(outgoing);
    });
    upstream.on("error", () => { if (!outgoing.headersSent) outgoing.writeHead(502); outgoing.end(); });
    outgoing.on("close", () => upstream.destroy()); incoming.pipe(upstream);
  });
  async function stop() {
    if (stopping) return; stopping = true;
    proxy.close(); proxy.closeAllConnections(); child?.kill(); await mongo.stop();
  }
  process.once("SIGINT", () => void stop()); process.once("SIGTERM", () => void stop());
  function run(args: string[]) {
    child = spawn(process.execPath, args, { stdio: "inherit", env });
    return new Promise<number>(resolve => { child!.once("exit", code => resolve(code ?? 1)); child!.once("error", () => resolve(1)); });
  }
  try {
    if (await run(["--conditions=react-server", "--import", "tsx", "scripts/create-indexes.ts"])) throw new Error("Index preparation failed");
    if (await run(["--conditions=react-server", "--import", "tsx", "scripts/seed-interaction-users.ts"])) throw new Error("Synthetic account preparation failed");
    if (!reference && await run(["node_modules/next/dist/bin/next", "build"])) throw new Error("Production build failed");
    const exited = run(["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "3112"]);
    await new Promise<void>((resolve, reject) => { proxy.once("error", reject); proxy.listen(Number(origin.port || 443), process.env.MOBILE_TEST_BIND || "127.0.0.1", resolve); });
    const client = await request.newContext({ baseURL: origin.origin, ignoreHTTPSErrors: true, extraHTTPHeaders: { Origin: origin.origin } });
    try {
      let ready = false;
      for (let i = 0; i < 100 && !stopping; i++) {
        const response = await client.get("/login", { timeout: 5000 }).catch(() => null);
        if (response?.ok()) { ready = true; break; }
        await new Promise(resolve => setTimeout(resolve, 200));
      }
      if (!ready) throw new Error("Test app failed to start");
      async function post(path: string, data: unknown) {
        const response = await client.post(path, { data });
        if (!response.ok()) throw new Error("Synthetic setup failed: " + path + " " + response.status());
        return (await response.json()).data;
      }
      const password = randomBytes(18).toString("base64url");
      const email = "mobile@example.test";
      await post("/api/auth/register", { name: "Mobiltest", email, password });
      await post("/api/organizations", { name: "Syntetiskt mobiltest", slug: "mobile-test" });
      const warehouse = await post("/api/warehouses", { name: "Testlager", code: "MOBILE" });
      const a = await post("/api/locations", { warehouseId: warehouse.id, zone: "A", shelf: "01", position: "01" });
      const b = await post("/api/locations", { warehouseId: warehouse.id, zone: "A", shelf: "01", position: "02" });
      const product = await post("/api/products", { name: "Syntetiska handskar", sku: "MOBILE-01", unitValue: "12.5000" });
      await post("/api/inventory/placements", { productId: product.id, locationId: a.id });
      const inventory = await post("/api/inventory/sessions", { name: "Mobiltest", warehouseId: warehouse.id, locationIds: [a.id, b.id] });
      mkdirSync("test-results/mobile", { recursive: true });
      const labels = await client.get("/api/locations/labels?warehouseId=" + warehouse.id);
      if (!labels.ok()) throw new Error("QR label generation failed");
      writeFileSync("test-results/mobile/labels.pdf", await labels.body());
      writeFileSync("test-results/mobile/access.json", JSON.stringify({ origin: origin.origin, email, password, inventory: "/inventories/" + inventory.id, dist, instrumented }, null, 2));
      console.log("Synthetic HTTPS test ready:", origin.origin, "Credentials/QR: test-results/mobile (temporary test data only).");
    } finally { await client.dispose(); }
    await exited;
  } finally { await stop(); }
}
void main().catch(error => { console.error(error instanceof Error ? error.message : "Mobile setup failed"); process.exitCode = 1; });
