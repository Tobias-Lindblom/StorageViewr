import { writeFileSync } from "node:fs";
import QRCode from "qrcode";
import { expect, test } from "@playwright/test";

test("synthetic camera reference with cold decoder and 100 warm scans", async ({ page, browser }, info) => {
  test.skip(process.env.SCANNER_BENCHMARK !== "1", "Explicit production performance experiment; not a physical camera test.");
  test.setTimeout(180_000); // 101 camera/HTTP cycles, not a per-interaction latency allowance.
  const revealMs = Number(process.env.SCANNER_REVEAL_MS ?? 60);
  const headers = { Origin: "http://127.0.0.1:3100" };
  const post = async (path: string, data: unknown) => {
    const response = await page.request.post(path, { headers, data });
    expect(response.ok(), "Fixture request status "+response.status()).toBeTruthy();
    return (await response.json()).data;
  };
  const suffix = "scanner-bench-"+Date.now();
  await post("/api/auth/register", { name: "Scanner fixture", email: suffix+"@example.test", password: "e2e-sakert-losenord-2026" });
  await post("/api/organizations", { name: "Scanner fixture", slug: suffix });
  const warehouse = await post("/api/warehouses", { name: "Scanner fixture", code: "SCAN" });
  const place = await post("/api/locations", { warehouseId: warehouse.id, zone: "A", shelf: "01", position: "01" });
  const product = await post("/api/products", { name: "Synthetic scanner product", sku: "SCAN" });
  await post("/api/inventory/placements", { productId: product.id, locationId: place.id });
  const inventory = await post("/api/inventory/sessions", { name: "Scanner fixture", warehouseId: warehouse.id, locationIds: [place.id] });
  const qrImage = await QRCode.toDataURL("http://127.0.0.1:3100/location/"+place.qrToken, { width: 500, margin: 4 });
  await page.addInitScript(({ image, revealMs }) => {
    const harness = { starts: 0, stops: 0, resizes: 0 };
    Object.assign(window, { scannerHarness: harness });
    for (const field of ["width", "height"] as const) {
      const original = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype,field)!;
      Object.defineProperty(HTMLCanvasElement.prototype,field,{ ...original, set(value: number) {
        if (this.dataset.fixture !== "camera") harness.resizes++;
        original.set!.call(this,value);
      } });
    }
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", { configurable: true, value: async () => {
      harness.starts++;
      const canvas = document.createElement("canvas"); canvas.dataset.fixture = "camera";
      canvas.width = 1280; canvas.height = 720;
      const context = canvas.getContext("2d")!; context.fillStyle = "white"; context.fillRect(0,0,1280,720);
      const qr = new Image(); qr.src = image; await qr.decode();
      const stream = canvas.captureStream(30);
      const started = performance.now();
      const reveal = setInterval(() => {
        context.fillRect(0,0,1280,720);
        if (performance.now()-started >= revealMs) context.drawImage(qr,390,110,500,500);
      }, 1000/30);
      for (const track of stream.getTracks()) {
        const stop = track.stop.bind(track); let stopped = false;
        track.stop = () => { if (!stopped) { harness.stops++; stopped = true; clearInterval(reveal); } stop(); };
      }
      return stream;
    } });
  }, { image: qrImage, revealMs });
  const records: Array<{ operation: string; durationMs: number; samples?: number; outcome?: string }> = [];
  page.on("console", message => { try { const row = JSON.parse(message.text()); if (row.type === "client-performance") records.push(row); } catch {} });
  await page.goto("/inventories/"+inventory.id);
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; }); let heldScripts = 0;
  await page.route("**/_next/static/chunks/**", async route => {
    if (route.request().resourceType() === "script") { heldScripts++; await held; }
    await route.continue();
  });
  await page.locator(".inventory-place-row").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  let cameraDuringDecoderDownload = false;
  try {
    await expect.poll(()=>heldScripts).toBeGreaterThan(0);
    await page.waitForTimeout(200); // Controlled cold-decoder network gate, recorded separately from warm samples.
    cameraDuringDecoderDownload = await page.evaluate(()=> (window as unknown as { scannerHarness: { starts: number } }).scannerHarness.starts > 0);
  } finally { release(); }
  await page.unrouteAll({ behavior: "wait" });
  await expect(page.getByRole("spinbutton")).toBeVisible();
  const cold = records.slice(); records.length = 0;
  for (let iteration = 0; iteration < 100; iteration++) {
    await page.getByRole("button", { name: "Skanna igen", exact: true }).click();
    await expect(page.getByRole("spinbutton")).toBeVisible();
    await expect.poll(()=>records.filter(row=>row.operation === "scanner.decode-total").length).toBe(iteration+1);
  }
  function stats(operation: string) {
    const values = records.filter(row=>row.operation === operation && (!row.outcome || row.outcome === "ok")).map(row=>row.durationMs).sort((a,b)=>a-b);
    expect(values.length,operation).toBe(100);
    return { samples: values.length, p50Ms: values[49], p95Ms: values[94], minMs: values[0], maxMs: values[99] };
  }
  const harness = await page.evaluate(()=> (window as unknown as { scannerHarness: { starts: number; stops: number; resizes: number } }).scannerHarness);
  expect(harness.stops).toBe(harness.starts);
  const result = { date: new Date().toISOString(), browser: browser.version(), profile: info.project.name,
    method: "production build, synthetic 1280x720 canvas stream at 30 fps; QR reveal delay recorded separately, not physical camera", revealMs,
    cameraDuringDecoderDownload, cold, warm: {
      firstFrame: stats("scanner.first-frame"), decodeDetection: stats("scanner.first-frame-to-code"), decodeCpuTotal: stats("scanner.decode-total"),
    }, harness };
  writeFileSync(info.outputPath("scanner-benchmark.json"),JSON.stringify(result,null,2));
});
