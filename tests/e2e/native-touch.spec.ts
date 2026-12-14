import { test, expect, type Page, type TestInfo, type Locator, devices } from "@playwright/test";
import { interactionEmail, interactionPassword } from "../fixtures/interaction-users";
const baseUrl = () => test.info().project.use.baseURL || "http://127.0.0.1:3100";
async function fixture(page: Page, info: TestInfo) {
  const headers = { Origin: new URL(baseUrl()).origin };
  const post = async (path: string, data: unknown) => {
    const response = await page.request.post(path, { headers, data });
    expect(response.ok(), await response.text()).toBeTruthy(); return (await response.json()).data;
  };
  const suffix = "touch-" + info.project.name + "-" + Date.now();
  await post("/api/auth/login", { email: interactionEmail(info.parallelIndex), password: interactionPassword });
  await post("/api/organizations", { name: "Touch fixture", slug: suffix });
  const warehouse = await post("/api/warehouses", { name: "Testlager", code: "TOUCH" });
  const location = await post("/api/locations", { warehouseId: warehouse.id, zone: "A", shelf: "01", position: "01" });
  const product = await post("/api/products", { name: "Touch product", sku: "TOUCH", description: "Syntetisk produktinformation för scrollkontroll. ".repeat(40) });
  await post("/api/inventory/placements", { productId: product.id, locationId: location.id });
  await page.addInitScript(() => Object.defineProperty(navigator.mediaDevices, "getUserMedia", { configurable: true, value: async () => { throw new DOMException("Synthetic denied", "NotAllowedError"); } }));
  return { product, location };
}
async function activate(locator: Locator, touch: boolean) { if (touch) await locator.tap(); else await locator.click(); }
async function noOutline(locator: Locator) { await expect.poll(() => locator.evaluate(e => getComputedStyle(e).outlineStyle)).toBe("none"); }
async function keyboardFocus(page: Page, locator: Locator) {
  // Use real Tab events (also after pointer use); never emulate focus-visible in CSS.
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press("Tab");
    if (await locator.evaluate(e => e === document.activeElement)) return;
  }
  throw new Error("Control missing from keyboard focus order");
}
for (const reduced of [false, true]) {
  test("scanner touch, native return, scroll and active tab" + (reduced ? " reduced motion" : ""), async ({ page, isMobile }, info) => {
    await fixture(page, info);
    await page.setViewportSize({ width: 393, height: 852 });
    await page.emulateMedia({ reducedMotion: reduced ? "reduce" : "no-preference" });
    await page.goto("/products");
    const selected = page.locator('.mobile-nav-item.is-active[href="/products"]');
    const scanner = page.locator('.mobile-nav-item[aria-label="Skanna lagerplats"]');
    const scroll = page.locator(".app-content");
    const before = await scroll.evaluate(e => e.scrollTop);
    const bounds = await scanner.boundingBox();
    await activate(scanner, isMobile);
    const dialog = page.getByRole("dialog", { name: "Skanna lagerplats", exact: true });
    await expect(dialog.getByRole("heading", { name: "Skanna lagerplats", exact: true })).toBeFocused();
    await activate(dialog.getByRole("button", { name: "Ange platskod manuellt", exact: true }), isMobile);
    const field = dialog.getByRole("textbox", { name: "Platskod", exact: true });
    await field.fill("A-01-01"); await expect(field).toBeFocused();
    expect(await field.evaluate(e => getComputedStyle(e).outlineStyle)).toBe("solid");
    await activate(dialog.getByRole("button", { name: "Stäng skanna lagerplats", exact: true }), isMobile);
    await expect(dialog).toHaveCount(0); await expect(scanner).toBeFocused(); await noOutline(scanner);
    expect(await scroll.evaluate(e => e.scrollTop)).toBe(before);
    expect(await scanner.boundingBox()).toEqual(bounds);
    if (isMobile) { await expect(selected).toBeVisible(); expect(await selected.evaluate(e => getComputedStyle(e, "::after").backgroundColor)).not.toBe("rgba(0, 0, 0, 0)"); }
    await keyboardFocus(page, scanner); expect(await scanner.evaluate(e => e.matches(":focus-visible"))).toBeTruthy();
    expect(await scanner.evaluate(e => getComputedStyle(e).outlineStyle)).toBe("solid");
    await page.keyboard.press("Enter"); await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape"); await expect(dialog).toHaveCount(0); await expect(scanner).toBeFocused();
    expect(await scanner.evaluate(e => getComputedStyle(e).outlineStyle)).toBe("solid");
    await page.goto("/scanner"); await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape"); await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(/\/dashboard$/); await expect(scanner).toBeFocused();
  });
}

test("product health and hybrid hover use the current input, not viewport width", async ({ browser }, info) => {
  const context = await browser.newContext({ ...devices["Desktop Chrome"], hasTouch: true, viewport: { width: 1280, height: 540 }, baseURL: baseUrl(), ignoreHTTPSErrors: true });
  try {
    const page = await context.newPage(); const f = await fixture(page, info);
    await page.goto("/products/" + f.product.id);
    const trigger = page.locator(".product-verification-strip");
    const profile = page.locator(".profile-menu-trigger");
    const scroll = page.locator(".app-content");
    await scroll.evaluate(e => { e.scrollTop = 80; });
    const before = await scroll.evaluate(e => e.scrollTop);
    expect(before).toBeGreaterThan(0);
    await profile.hover();
    await expect(page.locator("html")).not.toHaveAttribute("data-touch-input", "");
    await trigger.tap();
    await expect(page.locator("html")).toHaveAttribute("data-touch-input", "");
    const dialog = page.getByRole("dialog", { name: "Inventeringsstatus", exact: true });
    await dialog.getByRole("button", { name: "Stäng inventeringsstatus", exact: true }).tap();
    await expect(dialog).toHaveCount(0); await expect(trigger).toBeFocused(); await noOutline(trigger);
    expect(await scroll.evaluate(e => e.scrollTop)).toBe(before);
    expect(await trigger.evaluate(e => getComputedStyle(e).borderRadius)).not.toBe("0px");
    await keyboardFocus(page, trigger); expect(await trigger.evaluate(e => getComputedStyle(e).outlineStyle)).toBe("solid");
    await page.keyboard.press("Space"); await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape"); await expect(dialog).toHaveCount(0); await expect(trigger).toBeFocused();
    await profile.hover(); await expect(page.locator("html")).not.toHaveAttribute("data-touch-input", "");
    // Real fine-pointer CSS plus a synthetic touch sequence models a hybrid:
    // Playwright's hasTouch=true changes the primary CSS pointer to coarse.
    const fine = await browser.newContext({ ...devices["Desktop Chrome"], baseURL: baseUrl(), ignoreHTTPSErrors: true,
      storageState: await context.storageState() });
    try {
      const hybrid = await fine.newPage(); await hybrid.goto("/products");
      const filter = hybrid.getByRole("button", { name: "Filter", exact: true });
      expect(await hybrid.evaluate(() => matchMedia("(hover: hover) and (pointer: fine)").matches)).toBeTruthy();
      await hybrid.mouse.move(0, 0);
      const normal = await filter.evaluate(e => getComputedStyle(e).backgroundImage);
      await filter.hover();
      const hovered = await filter.evaluate(e => getComputedStyle(e).backgroundImage);
      expect(hovered).not.toBe(normal);
      await filter.dispatchEvent("pointerdown", { pointerType: "touch", isPrimary: true, button: 0 });
      await filter.evaluate(e => (e as HTMLButtonElement).click());
      await expect(hybrid.getByRole("dialog")).toBeVisible();
      expect(await filter.evaluate(e => getComputedStyle(e).backgroundImage)).toBe(normal);
      await hybrid.keyboard.press("Escape"); await expect(hybrid.getByRole("dialog")).toHaveCount(0);
      await hybrid.mouse.move(0, 0); await filter.hover();
      await expect.poll(() => filter.evaluate(e => getComputedStyle(e).backgroundImage)).toBe(hovered);
    } finally { await fine.close(); }
  } finally { await context.close(); }
});

test("sheets and account disclosure preserve keyboard focus and trap Tab", async ({ page, isMobile }, info) => {
  await fixture(page, info); await page.goto("/products");
  const filter = page.getByRole("button", { name: "Filter", exact: true });
  await keyboardFocus(page, filter); await page.keyboard.press("Space");
  const dialog = page.getByRole("dialog", { name: "Filtrera produkter", exact: true });
  await expect(dialog.getByRole("heading")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  expect(await dialog.evaluate(e => e.contains(document.activeElement))).toBeTruthy();
  await page.keyboard.press("Tab");
  await expect(dialog.getByRole("button", { name: "Stäng filtrera produkter", exact: true })).toBeFocused();
  await page.keyboard.press("Tab"); await expect(dialog.getByLabel("Lagersaldo")).toBeFocused();
  await page.keyboard.press("Escape"); await expect(dialog).toHaveCount(0); await expect(filter).toBeFocused();
  const profile = page.locator(".profile-menu-trigger");
  await keyboardFocus(page, profile); await page.keyboard.press("Enter");
  await page.keyboard.press("Tab"); await expect(page.getByRole("button", { name: "Kontoinställningar", exact: true })).toBeFocused();
  await page.keyboard.press("Escape"); await expect(profile).toBeFocused(); await expect(page.locator(".profile-menu")).toBeHidden();
  await activate(profile, isMobile);
  await activate(page.getByRole("button", { name: "Kontoinställningar", exact: true }), isMobile);
  const account = page.getByRole("dialog"); await expect(account).toBeVisible();
  await page.keyboard.press("Escape"); await expect(account).toHaveCount(0); await expect(profile).toBeFocused();
  await profile.evaluate(e => (e as HTMLButtonElement).click());
  await page.getByRole("button", { name: "Företagsinställningar", exact: true }).evaluate(e => (e as HTMLButtonElement).click());
  const organization = page.getByRole("dialog"); await expect(organization).toBeVisible();
  await organization.getByRole("button", { name: /^Stäng / }).evaluate(e => (e as HTMLButtonElement).click());
  await expect(organization).toHaveCount(0); await expect(profile).toBeFocused();
  await expect(profile).not.toHaveAttribute("data-pointer-focus", "");
  if (isMobile) {
    await page.setViewportSize({ width: 393, height: 360 });
    const more = page.locator('.mobile-nav-item[aria-label="Mer"]'); await more.tap();
    const menu = page.getByRole("dialog", { name: "Mer", exact: true }); await expect(menu).toBeVisible();
    await page.keyboard.press("Shift+Tab");
    await expect(menu.getByRole("link").last()).toBeFocused();
    await expect.poll(() => menu.evaluate(e => {
      const area = e.querySelector(".bottom-sheet-content")!;
      const links = e.querySelectorAll("a"); const target = links[links.length - 1].getBoundingClientRect();
      const bounds = area.getBoundingClientRect();
      return area.scrollTop > 0 && target.top >= bounds.top && target.bottom <= bounds.bottom + 1;
    })).toBeTruthy();
    await menu.getByRole("button", { name: "Stäng mer", exact: true }).tap();
    await expect(menu).toHaveCount(0); await expect(more).toBeFocused(); await noOutline(more);
    await expect(more).not.toHaveClass(/is-active/);
  }
});
