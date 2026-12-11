import { expect, test } from "@playwright/test";

test("scan and save wait for server confirmation and emit only opt-in technical timings", async ({ page }, info) => {
  test.setTimeout(120_000);
  const enabled = process.env.NEXT_PUBLIC_PERFORMANCE_LOGGING === "1";
  const serverEnabled = process.env.PERFORMANCE_LOGGING === "1";
  const timings: Array<{ operation: string; outcome?: string }> = [];
  page.on("console", message => {
    try { const row = JSON.parse(message.text()); if (row.type === "client-performance") timings.push(row); } catch {}
  });
  const headers = { Origin: "http://127.0.0.1:3100" };
  const post = async (path: string, data: unknown) => {
    const response = await page.request.post(path, { headers, data });
    expect(response.ok(), await response.text()).toBeTruthy(); return (await response.json()).data;
  };
  const suffix = "timing-"+info.project.name+"-"+Date.now();
  await post("/api/auth/register", { name: "Timing Test", email: suffix+"@example.test", password: "e2e-sakert-losenord-2026" });
  await post("/api/organizations", { name: "Timing Fixture", slug: suffix });
  const warehouse = await post("/api/warehouses", { name: "Timing warehouse", code: "PERF" });
  const place = await post("/api/locations", { warehouseId: warehouse.id, zone: "A", shelf: "01", position: "01" });
  const product = await post("/api/products", { name: "Private fixture product", sku: "PRIVATE-SKU" });
  await post("/api/inventory/placements", { productId: product.id, locationId: place.id });
  const inventory = await post("/api/inventory/sessions", { name: "Timing inventory", warehouseId: warehouse.id, locationIds: [place.id] });
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", { configurable: true, value: async () => {
      throw new DOMException("Permission denied", "NotAllowedError");
    } });
  });
  await page.goto("/inventories/"+inventory.id);
  await page.locator(".inventory-place-row").first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox", { name: "Platskod", exact: true }).fill(place.code);
  let releaseScan!: () => void;
  const scanBarrier = new Promise<void>(resolve => { releaseScan = resolve; });
  await page.route("**/api/inventory/sessions/*/scan", async route => { await scanBarrier; await route.continue(); });
  try {
    await dialog.getByRole("button", { name: "Verifiera plats", exact: true }).click();
    await expect(dialog.getByRole("button", { name: "Verifiera plats", exact: true })).toBeDisabled();
    await expect(dialog.getByRole("spinbutton")).toHaveCount(0);
  } finally { releaseScan(); }
  await page.unrouteAll({ behavior: "wait" });
  await dialog.getByRole("spinbutton", { name: "Räknat antal Private fixture product" }).fill("10");
  await dialog.getByRole("checkbox", { name: "Alla produkter på platsen är räknade och antalen kontrollerade." }).check();
  // A new scan refreshes versions and resets confirmation without discarding drafts.
  const quantity = dialog.getByRole("spinbutton", { name: "Räknat antal Private fixture product" });
  const confirmed = dialog.getByRole("checkbox", { name: "Alla produkter på platsen är räknade och antalen kontrollerade." });
  await post("/api/inventory/movements", { type: "CORRECTION", productId: product.id, locationId: place.id,
    quantity: 7, expectedVersion: 1, reason: "Concurrent fixture change" });
  for (const value of ["0", "", "10"]) {
    await quantity.fill(value);
    await confirmed.check();
    await dialog.getByRole("button", { name: "Skanna igen", exact: true }).click();
    await dialog.getByRole("textbox", { name: "Platskod", exact: true }).fill(place.code);
    const scannedResponse = page.waitForResponse(response => response.request().method() === "POST" && response.url().endsWith("/scan"));
    await dialog.getByRole("button", { name: "Verifiera plats", exact: true }).click();
    const scanned = await scannedResponse;
    expect(scanned.ok()).toBeTruthy();
    const verified = (await scanned.json()).data;
    expect(Object.keys(verified).sort()).toEqual(["inventoryId", "inventoryRevision", "locationId", "place"]);
    expect(verified.place.rows[0].currentVersion).toBe(2);
    await expect(quantity).toHaveValue(value);
    await expect(dialog.getByText("PRIVATE-SKU · Aktuellt saldo 7 st", { exact: true })).toBeVisible();
    await expect(confirmed).not.toBeChecked();
  }
  await confirmed.check();
  let fullReads = 0;
  page.on("request",request => { if (request.method() === "GET" && request.url() === "http://127.0.0.1:3100/api/inventory/sessions/"+inventory.id) fullReads++; });
  let releaseSave!: () => void;
  const saveBarrier = new Promise<void>(resolve => { releaseSave = resolve; });
  await page.route("**/api/inventory/sessions/*/count/*", async route => { await saveBarrier; await route.continue(); });
  const responsePromise = page.waitForResponse(response => response.request().method() === "PUT" && response.url().includes("/count/"));
  try {
    await dialog.getByRole("button", { name: "Bekräfta och spara plats", exact: true }).click();
    await expect(dialog.getByRole("button", { name: "Sparar…", exact: true })).toBeDisabled();
    await expect(dialog).toBeVisible();
    await expect(page.getByText(place.code+" har räknats och sparats.", { exact: true })).toHaveCount(0);
  } finally { releaseSave(); }
  await page.unrouteAll({ behavior: "wait" });
  const saved = await responsePromise;
  expect(saved.ok()).toBeTruthy();
  expect(Boolean(saved.headers()["server-timing"])).toBe(serverEnabled);
  expect(Boolean(saved.headers()["x-performance-response-bytes"])).toBe(serverEnabled);
  await expect(dialog).toHaveCount(0);
  expect(fullReads,"normal save must not require a full inventory GET").toBe(0);
  if (enabled) {
    for (const operation of ["inventory.scan-request", "inventory.scan-to-count", "inventory.save-feedback", "inventory.save-request", "inventory.state-to-paint", "inventory.after-save", "inventory.save-workflow"]) {
      await expect.poll(() => timings.some(row => row.operation === operation && row.outcome === "ok"), { message: operation }).toBeTruthy();
    }
  } else expect(timings).toEqual([]);
  expect(JSON.stringify(timings)).not.toMatch(/PRIVATE-SKU|Private fixture|Timing Fixture|organizationId|productId|locationId|qrToken/);
});
