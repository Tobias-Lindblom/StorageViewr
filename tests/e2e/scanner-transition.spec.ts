import { expect, test } from "@playwright/test";

for (const reducedMotion of [false, true]) {
  test("Skanna öppnas utan layoutskifte med långsam laddning" + (reducedMotion ? " och reducerad rörelse" : ""), async ({ page, isMobile }) => {
    test.skip(!isMobile, "Regression för bottennavigationen på mobil.");
    test.setTimeout(120_000);
    await page.emulateMedia({ reducedMotion: reducedMotion ? "reduce" : "no-preference" });
    const suffix = "scanner-" + Date.now() + "-" + Number(reducedMotion);
    const headers = { Origin: "http://127.0.0.1:3100" };
    const post = async <T,>(path: string, data: unknown): Promise<T> => {
      const response = await page.request.post(path, { headers, data });
      expect(response.status(), await response.text()).toBe(201);
      return (await response.json()).data as T;
    };
    await post("/api/auth/register", { name: "Skanner Testare", email: suffix + "@example.test", password: "e2e-sakert-losenord-2026" });
    await post("/api/organizations", { name: "Skannerlager", slug: suffix });
    const warehouse = await post<{ id: string }>("/api/warehouses", { name: "Huvudlager", code: "HQ", address: "" });
    await post("/api/locations", { warehouseId: warehouse.id, zone: "A", shelf: "01", position: "03" });
    await page.addInitScript(() => {
      // Startup is parallel now: hold camera permission as well as the decoder
      // while asserting the pending UI, then deny it to exercise the fallback.
      let denied = false;
      const pending: Array<(error: DOMException) => void> = [];
      Object.assign(window, { denyScannerCamera() {
        denied = true;
        for (const reject of pending.splice(0)) reject(new DOMException("Permission denied", "NotAllowedError"));
      } });
      Object.defineProperty(navigator.mediaDevices, "getUserMedia", { configurable: true, value: () => {
        if (denied) return Promise.reject(new DOMException("Permission denied", "NotAllowedError"));
        return new Promise<MediaStream>((_, reject) => pending.push(reject));
      } });
    });
    await page.goto("/products");
    // Open a client interaction before holding scripts so hydration has finished.
    await page.getByRole("button", { name: "Filter", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Filtrera produkter", exact: true })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    const dock = page.locator(".mobile-dock");
    const before = await dock.boundingBox();
    const sourceUrl = page.url();
    let release!: () => void;
    const loading = new Promise<void>(resolve => { release = resolve; });
    let heldScripts = 0;
    await page.route("**/_next/static/chunks/**", async route => {
      if (route.request().resourceType() === "script") { heldScripts++; await loading; }
      await route.continue();
    });
    const trigger = page.getByRole("button", { name: "Skanna lagerplats", exact: true });
    const scanner = page.getByRole("dialog", { name: "Skanna lagerplats", exact: true });
    try {
      await trigger.click();
      await expect.poll(() => heldScripts, { message: "The cold scanner download is held back" }).toBeGreaterThan(0);
      expect(await dock.boundingBox(), "Downloading scanner code must not resize the navigation").toEqual(before);
      await expect(scanner).toBeVisible();
      await expect(scanner.getByText("Startar kameran…", { exact: true })).toBeVisible();
      await expect(page.locator(".app-navigation").getByRole("status")).toHaveCount(0);
      await expect(page).toHaveURL(sourceUrl);
      await page.screenshot({ path: test.info().outputPath("scanner-loading.png"), scale: "css", style: "nextjs-portal { visibility: hidden; }" });
    } finally { release(); }
    await page.unrouteAll({ behavior: "wait" });
    await page.evaluate(() => (window as unknown as { denyScannerCamera: () => void }).denyScannerCamera());
    await expect(scanner.getByRole("alert")).toContainText("Kameraåtkomst nekades");
    await page.keyboard.press("Escape");
    await expect(scanner).toHaveCount(0);
    await expect(trigger).toBeFocused();
    expect(await dock.boundingBox()).toEqual(before);
    await trigger.click();
    await expect(scanner).toBeVisible();
    await scanner.getByRole("button", { name: "Ange platskod manuellt", exact: true }).click();
    await scanner.getByRole("textbox", { name: "Platskod", exact: true }).fill("A-01-03");
    await scanner.getByRole("button", { name: "Öppna lagerplats", exact: true }).click();
    // This checks the destination, not production latency: next dev may compile the cold route.
    // The immediate scanner presentation assertions above retain their existing timeouts.
    await expect(page).toHaveURL(/\/location\/[^/?]+$/, { timeout: 60_000 });
    await expect(page.getByRole("heading", { name: "A-01-03", exact: true })).toBeVisible();
    await expect(scanner).toHaveCount(0);
    await page.goto("/scanner");
    await expect(page).toHaveURL(/\/dashboard\?scan=1$/);
    await expect(scanner).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(scanner).toHaveCount(0);
    await expect(page).toHaveURL(/\/dashboard$/);
  });
}
