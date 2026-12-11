import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
/** Synthetic fixture only; caller owns the temporary database and production server. */
export async function measureSaveWorkflow(origin: string, token: string, inventoryId: string, code: string, samples: number, qr: string, locationId: string) {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 393, height: 852 }, reducedMotion: "reduce", extraHTTPHeaders: { Cookie: "__Host-storageviewr="+token } });
    const page = await context.newPage();
    // Historical fixtures include shelf 000, so verify their genuine QR token rather than normalizing the frozen fixture.
    await page.route("**/api/inventory/sessions/*/scan",route => route.continue({ postData: JSON.stringify({qr,locationId}) }));
    await page.addInitScript(() => {
      Object.defineProperty(navigator.mediaDevices, "getUserMedia", { configurable: true, value: async () => { throw new DOMException("Synthetic denied", "NotAllowedError"); } });
    });
    const measurements: Array<Record<string, number>> = [];
    let timings: Record<string, number> = {};
    let fullReads = 0;
    page.on("request", request => { if (request.method() === "GET" && request.url() === origin+"/api/inventory/sessions/"+inventoryId) fullReads++; });
    page.on("console", message => { try { const row = JSON.parse(message.text()); if (row.type === "client-performance" && row.outcome === "ok") timings[row.operation] = row.durationMs; } catch {} });
    await page.goto(origin+"/inventories/"+inventoryId);
    for (let iteration = 0; iteration <= samples; iteration++) {
      await page.locator(".inventory-place-row").filter({ hasText: code }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("textbox", { name: "Platskod", exact: true }).fill(code);
      await dialog.getByRole("button", { name: "Verifiera plats", exact: true }).click();
      await dialog.getByText("Lagerplats verifierad", { exact: true }).waitFor();
      const inputs = dialog.getByRole("spinbutton");
      const values = await inputs.evaluateAll(elements => elements.map(element => (element as HTMLInputElement).value));
      for (let i=0; i<values.length; i++) if (values[i] !== "10") await inputs.nth(i).fill("10");
      const replace = dialog.getByRole("checkbox", { name: "Ersätt den tidigare räkningen på den här platsen." });
      if (await replace.count()) await replace.check();
      await dialog.getByRole("checkbox").last().check();
      timings = {}; fullReads = 0;
      const started = performance.now();
      await dialog.getByRole("button", { name: "Bekräfta och spara plats", exact: true }).click();
      await dialog.waitFor({ state: "detached" });
      const continueMs = performance.now()-started;
      // Two animation frames separate acknowledged state from the paint proxy.
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const workflowMs = performance.now()-started;
      assert.ok(timings["inventory.save-request"] !== undefined, "Build with NEXT_PUBLIC_PERFORMANCE_LOGGING=1");
      if (process.env.PERFORMANCE_COMPACT_COUNT === "1") assert.equal(fullReads,0,"Normal v1 save must not issue a full inventory GET");
      if (iteration) measurements.push({ ...timings, clickToContinueMs: continueMs, clickToPaintMs: workflowMs, blockingFullReads: fullReads });
    }
    const keys = [...new Set(measurements.flatMap(row => Object.keys(row)))];
    return { samples, method: "production Chromium mobile viewport, synthetic QR payload via manual trigger; Playwright click-to-detached and two-frame paint proxy, no physical camera/device", timings: Object.fromEntries(keys.map(key => {
      const values = measurements.map(row => row[key]).filter(value => value !== undefined).sort((a,b)=>a-b);
      return [key, { samples: values.length, p50: values[Math.ceil(values.length*.5)-1], p95: values[Math.ceil(values.length*.95)-1] }];
    })) };
  } finally { await browser.close(); }
}
