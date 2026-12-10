import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { testInventorySignature } from "../helpers/inventory-signature";

test("arbetsvyer delar glastema och behåller lagerflöden och utskrifter", async ({ page, isMobile }, testInfo) => {
  test.setTimeout(420_000);
  page.setDefaultTimeout(15_000);
  // next dev compiles a cold route; keep UI assertions strict but allow that navigation to finish.
  page.setDefaultNavigationTimeout(60_000);
  await page.setViewportSize(isMobile ? { width: 394, height: 854 } : { width: 1440, height: 1000 });
  const headers = { Origin: "http://127.0.0.1:3100" };
  const post = async <T,>(path: string, data: unknown, expectedStatus = 201): Promise<T> => {
    const response = await page.request.post(path, { headers, data });
    expect(response.status(), await response.text()).toBe(expectedStatus);
    return (await response.json()).data as T;
  };
  const suffix = `${testInfo.project.name}-${Date.now()}`;
  await post("/api/auth/register", { name: "Design Testare", email: `${suffix}@example.test`, password: "e2e-sakert-losenord-2026" });
  await post("/api/organizations", { name: "Nordlager", slug: suffix });
  const warehouse = await post<{ id: string }>("/api/warehouses", { name: "Huvudlager", code: "HQ", address: "" });
  const location = await post<{ id: string; code: string }>("/api/locations", { warehouseId: warehouse.id, zone: "A", shelf: "01", position: "03" });
  const destination = await post<{ id: string; code: string }>("/api/locations", { warehouseId: warehouse.id, zone: "A", shelf: "01", position: "04" });
  const productName = "DISPO VAN 0,5ml 31G x 6mm";
  const photo = "data:image/jpeg;base64," + readFileSync("public/images/Application-background.jpg").toString("base64");
  const product = await post<{ id: string }>("/api/products", { sku: "SV-10024", name: productName, barcode: "", description: "Galvaniserat beslag för lagerinredning", imageUrl: "", photo, unitValue: "0.8451" });
  await post("/api/inventory/placements", { productId: product.id, locationId: location.id });
  const baseline = await post<{ id: string }>("/api/inventory/sessions", { name: "Första lagerkontrollen", baseline: true, warehouseId: warehouse.id, locationIds: [location.id, destination.id] });
  const detail = async (id: string) => {
    const response = await page.request.get(`/api/inventory/sessions/${id}`);
    expect(response.ok()).toBeTruthy();
    return (await response.json()).data as { revision: number; places: Array<{ id: string; revision: number; rows: Array<{ productId: string; currentVersion: number | null }> }> };
  };
  const first = await detail(baseline.id);
  for (const place of first.places) {
    const count = await page.request.put(`/api/inventory/sessions/${baseline.id}/count/${place.id}`, {
      headers, data: { expectedRevision: place.revision, confirmReplace: false, confirmComplete: true, rows: place.rows.map(row => ({ productId: row.productId, expectedVersion: row.currentVersion, countedQuantity: 533223 })) },
    });
    expect(count.ok(), await count.text()).toBeTruthy();
  }
  const ready = await detail(baseline.id);
  const complete = await page.request.post(`/api/inventory/sessions/${baseline.id}/complete`, {
    headers, data: { expectedRevision: ready.revision, confirmed: true, ...testInventorySignature, incomingValueEntries: [{ label: "Leverans på väg", amount: "1500,50" }, { label: "Beställda förbrukningsvaror", amount: "249,50" }] },
  });
  expect(complete.ok(), await complete.text()).toBeTruthy();
  await page.goto("/dashboard");
  await expect(page.locator(".health-trusted")).toHaveText("Er enda produktplacering är verifierad.");
  await expect(page.locator(".dashboard-health")).toHaveClass(/is-verified/);
  const healthyCard = await page.locator(".dashboard-health").boundingBox();
  expect(healthyCard).not.toBeNull();
  await expect(page.locator(".page-heading-description")).toHaveText("Huvudlager · Samlad lageröversikt");
  await expect(page.getByText("Totalt antal i lager", { exact: true })).toBeVisible();
  await expect(page.locator(".health-metrics")).toHaveCount(0);
  await expect(page.locator(".health-attention")).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath("dashboard-healthy.png"), fullPage: true, scale: "css", style: "nextjs-portal { visibility: hidden; }" });
  await page.goto("/products/" + product.id);
  await expect(page.locator(".product-verification-copy strong")).toHaveText("Verifierad");
  await expect(page.locator(".product-verification-meta")).toContainText("533 223 st verifierade");
  await expect(page.locator(".product-verification-score")).toContainText("100%");
  await page.screenshot({ path: testInfo.outputPath("product-detail-verified.png"), fullPage: true, scale: "css", style: "nextjs-portal { visibility: hidden; }" });
  const current = (await detail(baseline.id)).places.find(place => place.id === location.id)!;
  const receipt = await post<{ version: number }>("/api/inventory/movements", {
    type: "RECEIPT", productId: product.id, locationId: location.id,
    quantity: 50, expectedVersion: current.rows[0].currentVersion, reason: "Leverans",
  }, 200);
  await post("/api/inventory/movements", {
    type: "TRANSFER", productId: product.id, sourceLocationId: location.id, destinationLocationId: destination.id,
    quantity: 20, expectedSourceVersion: receipt.version, expectedDestinationVersion: null, reason: "Fördela material",
  }, 200);
  const active = await post<{ id: string }>("/api/inventory/sessions", { name: "Veckokontroll", warehouseId: warehouse.id, locationIds: [location.id] });

  const emptyLocation = await post<{ id: string }>("/api/locations", { warehouseId: warehouse.id, zone: "B", shelf: "02", position: "01" });
  await post("/api/locations", { warehouseId: warehouse.id, zone: "C", shelf: "03", position: "02" });

  for (const [name, sku] of [["Skyddshandskar Nitril Blå 100-pack", "SV-GLV-100-BL"], ["Etikett 100×150 mm", "SV-LBL-100150"], ["Packtejp Transparent 66 m", "SV-TAP-66-TR"], ["Förvaringslåda 32 L", "SV-BOX-32L-GR"], ["Kabelclips 100-pack", "SV-CAB-CLP-100"]]) {
    await post("/api/products", { name, sku, unitValue: "0" });
  }

  const capture = async (name: string) => {
    await page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true, scale: "css", caret: "initial", style: "nextjs-portal { visibility: hidden; } input, textarea { caret-color: transparent; }" });
  };
  const checkAccessibility = async () => {
    const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    const serious = result.violations.filter(item => item.impact === "serious" || item.impact === "critical");
    expect(serious, JSON.stringify(serious.map(item => ({ id: item.id, nodes: item.nodes.map(node => node.target) })))).toEqual([]);
  };
  const parentRoutes: Record<string, string> = {
    "product-detail": "/products", "product-new": "/products", "product-edit": "/products/" + product.id, "product-import": "/products",
    "location-detail": "/locations", "location-detail-empty": "/locations", "location-new": "/locations", "location-edit": "/locations/" + location.id,
    "warehouse-new": "/warehouses", "warehouse-edit": "/warehouses", "organization-new": "/organizations",
    "inventory-detail": "/inventories", "inventory-completed-detail": "/inventories/completed",
    account: "/dashboard", organization: "/dashboard", members: "/settings/organization",
  };
  for (const [name, path] of [
    ["dashboard", "/dashboard"], ["products", "/products"], ["product-detail", `/products/${product.id}`],
    ["product-new", "/products/new"], ["product-edit", `/products/${product.id}/edit`], ["product-import", "/products/import"],
    ["locations", "/locations"], ["location-detail", `/locations/${location.id}`], ["location-detail-empty", `/locations/${emptyLocation.id}`], ["warehouses", "/warehouses"],
    ["warehouse-new", "/warehouses/new"], ["warehouse-edit", `/warehouses/${warehouse.id}/edit`],
    ["location-new", "/locations/new"], ["location-edit", `/locations/${location.id}/edit`],
    ["organization-new", "/organizations/new"], ["inventory-completed-detail", `/inventories/${baseline.id}`],
    ["inventories", "/inventories"], ["inventory-detail", `/inventories/${active.id}`],
    ["completed", "/inventories/completed"], ["discrepancies", "/discrepancies"],
    ["history", "/inventory/history"], ["reports", "/reports"], ["account", "/settings/account"],
    ["organization", "/settings/organization"], ["members", "/settings/organization/members"],
    ["organizations", "/organizations"],
  ]) {
    await page.goto(path);
    await expect(page.locator("#main-content")).toBeVisible();
    await expect(page.locator(".workspace-theme")).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    await checkAccessibility();
    const pageTitle = page.locator(".page-heading .page-heading-title");
    await expect(pageTitle).toBeVisible();
    await expect(page.locator(".page-heading-description")).toBeVisible();
    const titleStyle = await pageTitle.evaluate(element => {
      const style = getComputedStyle(element);
      return { size: style.fontSize, weight: style.fontWeight, lineHeight: style.lineHeight, letterSpacing: style.letterSpacing };
    });
    expect(titleStyle, name + " must use the shared page title style").toEqual({
      size: isMobile ? "28px" : "32px", weight: "700", lineHeight: isMobile ? "33.6px" : "38.4px", letterSpacing: isMobile ? "-0.7px" : "-0.8px",
    });
    const back = page.locator(".page-heading-back");
    if (parentRoutes[name]) {
      await expect(back).toHaveAttribute("href", parentRoutes[name]);
      await expect(back).toHaveAccessibleName(/^Tillbaka till /);
    } else await expect(back).toHaveCount(0);
    if (name === "dashboard") {
      // Check the compiled styles: prefix ordering previously discarded the standard filter.
      await expect(page.locator(".workspace-header")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      await expect(page.locator(".workspace-header")).toHaveCSS("backdrop-filter", "none");
      await expect(page.locator(".dashboard-health")).toHaveCSS("backdrop-filter", /blur\(/);
      const moneyLines = await page.locator(".dashboard-overview-card.is-value strong").evaluate(element => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return new Set(Array.from(range.getClientRects(), rect => Math.round(rect.top))).size;
      });
      expect(moneyLines, "The currency must stay with the amount at mobile width").toBe(1);
      await expect(page.getByRole("heading", { name: "Dagens fokus", exact: true })).toHaveCount(0);
      await expect(page.getByRole("region", { name: "Snabbåtgärder", exact: true })).toHaveCount(0);
      const events = page.getByRole("region", { name: "Senaste händelser", exact: true });
      await expect(events).toBeVisible();
      await expect(events.locator("li")).toHaveCount(3);
      await expect(events.getByRole("link", { name: "Se historik", exact: true })).toHaveAttribute("href", "/inventory/history");
      await expect(events.getByText("SV-10024 – 50 st till A-01-03", { exact: true })).toBeVisible();
      await expect(events.getByText("SV-10024 – 20 st från A-01-03 till A-01-04", { exact: true })).toBeVisible();
      await expect(events.getByText("Första lagerkontrollen – Huvudlager", { exact: true })).toBeVisible();
      await expect(events.locator("time").first()).toContainText("Idag");
      await events.screenshot({ path: testInfo.outputPath("activity-card.png"), scale: "css" });
      await expect(page.locator(".health-trusted")).toHaveText("1 av 2 produktplaceringar är verifierade.");
      await expect(page.locator(".health-attention")).toHaveText("1 behöver uppmärksamhet");
      await expect(page.locator(".dashboard-health")).not.toHaveClass(/is-verified/);
      expect((await page.locator(".dashboard-health").boundingBox())!.height).toBeGreaterThan(healthyCard!.height);
      expect((await events.locator(".activity-row").first().boundingBox())!.height).toBeLessThanOrEqual(70);
      if (!isMobile) {
        await page.setViewportSize({ width: 320, height: 854 });
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
        await capture("dashboard-320");
        await page.setViewportSize({ width: 1440, height: 1000 });
      }
    }
    if (name === "product-new") {
      await expect(page.getByRole("heading", { name: "Ny produkt", exact: true })).toBeVisible();
      await expect(page.locator(".product-editor-card")).toHaveCount(3);
      await expect(page.getByRole("link", { name: "Tillbaka till produkter", exact: true })).toHaveAttribute("href", "/products");
      const required = page.getByRole("region", { name: "Produktuppgifter", exact: true });
      await expect(required.getByRole("textbox")).toHaveCount(2);
      await expect(required.getByRole("textbox", { name: "Produktnamn", exact: true })).toHaveAttribute("required", "");
      await expect(required.getByRole("textbox", { name: "Artikelnummer (SKU)", exact: true })).toHaveAttribute("required", "");
      const optional = page.getByRole("region", { name: "Valfria uppgifter", exact: true });
      await expect(optional.getByRole("textbox", { name: /^Streckkod/ })).not.toHaveAttribute("required");
      await expect(optional.getByRole("textbox", { name: /^Styckvärde/ })).not.toHaveAttribute("required");
      await expect(optional.getByRole("textbox", { name: /^Beskrivning/ })).not.toHaveAttribute("required");
      await expect(page.getByRole("button", { name: "Skapa produkt", exact: true })).toHaveAccessibleDescription(/Lagerplats och saldo/);
      await expect(page.locator(".product-editor-actions")).toHaveCSS("position", "static");
      await page.locator(".product-create-note").scrollIntoViewIfNeeded();
      await capture("product-new-actions");
      if (!isMobile) {
        for (const width of [320, 360, 430]) {
          await page.setViewportSize({ width, height: 854 });
          await expect.poll(() => page.locator("#main-content").evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBeTruthy();
          await page.locator(".product-create-note").scrollIntoViewIfNeeded();
          await capture("product-new-actions-" + width);
          await page.locator(".page-heading").scrollIntoViewIfNeeded();
          await capture("product-new-" + width);
        }
        await page.setViewportSize({ width: 1440, height: 1000 });
      }
    }
    if (name === "product-edit") {
      const nameField = page.getByRole("textbox", { name: "Produktnamn", exact: true });
      await expect(nameField).toHaveValue(productName);
      await expect(page.getByRole("textbox", { name: "Artikelnummer (SKU)", exact: true })).toHaveValue("SV-10024");
      await expect(page.getByRole("checkbox", { name: "Aktiv produkt", exact: true })).toBeChecked();
      const preview = page.locator(".product-photo-preview img");
      const originalSource = await preview.getAttribute("src");
      await expect.poll(() => preview.evaluate(element => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
      const checkEditorLayout = async () => {
        await expect(page.locator(".product-editor-actions")).toHaveCSS("position", "static");
        const layout = (await page.locator(".product-editor-layout").boundingBox())!;
        const actions = (await page.locator(".product-editor-actions").boundingBox())!;
        expect(actions.y, "Save and cancel must follow the form without covering it").toBeGreaterThanOrEqual(layout.y + layout.height + 8);
        const frame = (await page.locator(".product-photo-preview").boundingBox())!;
        const image = (await preview.boundingBox())!;
        expect(Math.abs(frame.width - image.width)).toBeLessThan(1);
        expect(Math.abs(frame.height - image.height)).toBeLessThan(1);
        await expect(preview).toHaveCSS("object-fit", "cover");
      };
      await checkEditorLayout();
      await page.getByRole("button", { name: "Ta bort bild", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Ingen bild vald", exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Ångra ändring", exact: true }).click();
      await expect(preview).toHaveAttribute("src", originalSource!);
      await page.getByLabel("Välj produktbild", { exact: true }).setInputFiles("public/images/Application-background.jpg");
      await expect(preview).toHaveAttribute("src", /^data:image\/jpeg;base64,/);
      await expect(page.getByRole("button", { name: "Byt bild", exact: true })).toBeEnabled();
      await page.getByRole("button", { name: "Ångra ändring", exact: true }).click();
      await expect(preview).toHaveAttribute("src", originalSource!);
      await checkAccessibility();
      await page.locator(".product-editor-actions").scrollIntoViewIfNeeded();
      await capture("product-edit-photo-actions");
      if (!isMobile) {
        for (const width of [320, 360, 430]) {
          await page.setViewportSize({ width, height: 854 });
          await expect.poll(() => page.locator("#main-content").evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBeTruthy();
          await checkEditorLayout();
          await page.locator(".product-editor-actions").scrollIntoViewIfNeeded();
          await capture("product-edit-photo-actions-" + width);
          await page.locator(".page-heading").scrollIntoViewIfNeeded();
          await capture("product-edit-" + width);
        }
        await page.setViewportSize({ width: 1440, height: 1000 });
      }
      await nameField.fill("Ändring som avbryts");
      await page.getByRole("link", { name: "Avbryt", exact: true }).click();
      await expect(page.getByRole("heading", { name: productName, exact: true })).toBeVisible();
      await page.goto(path);
      await expect(nameField).toHaveValue(productName);
      await expect(page.locator(".product-photo-preview img")).toHaveAttribute("src", originalSource!);
    }
    if (name === "products") {
      await expect(page.getByRole("heading", { name: "Produkter", exact: true })).toBeVisible();
      await expect(page.locator(".product-list-row")).toHaveCount(6);
      const productCard = page.locator(".product-list-row", { hasText: productName });
      await expect(productCard.locator(".product-list-location")).toContainText("A-01-03");
      await expect(productCard.locator(".product-list-location")).toContainText("+1");
      await expect(productCard.locator(".product-stock-label")).toHaveText("Saldo");
      const stockLines = await productCard.locator(".product-list-stock > strong").evaluate(element => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return new Set(Array.from(range.getClientRects(), rect => Math.round(rect.top))).size;
      });
      expect(stockLines, "Six-digit quantities must stay together").toBe(1);
      await expect(page.getByRole("link", { name: "Alla produkter (6)", exact: true })).toHaveAttribute("aria-current", "page");
      await page.getByRole("button", { name: "Filter", exact: true }).click();
      await expect(page.getByRole("dialog", { name: "Filtrera produkter" })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.locator(".product-stock-label.is-empty")).toHaveCount(5);
      await expect(page.locator(".product-stock-label.is-empty").first()).toHaveText("Slut");
      await expect(productCard.locator(".product-list-stock")).toHaveCSS("align-items", "flex-end");
      const titleBox = (await page.getByRole("heading", { name: "Produkter", exact: true }).boundingBox())!;
      const createBox = (await page.getByRole("link", { name: "Ny produkt", exact: true }).boundingBox())!;
      expect(Math.abs(titleBox.y + titleBox.height / 2 - createBox.y - createBox.height / 2)).toBeLessThan(2);

      // The toolbar must stick inside the actual content scroller, above the rows.
      await page.setViewportSize({ width: 394, height: 600 });
      const content = page.locator("#main-content");
      await content.evaluate(element => element.scrollTo(0, 200));
      await expect.poll(() => content.evaluate(element => element.scrollTop)).toBeGreaterThan(60);
      const toolbar = page.locator(".product-list-controls");
      const toolbarBox = (await toolbar.boundingBox())!;
      const contentBox = (await content.boundingBox())!;
      expect(Math.abs(toolbarBox.y - contentBox.y)).toBeLessThan(2);
      await expect(toolbar).toHaveCSS("backdrop-filter", /blur\(/);
      await expect(toolbar.locator(".product-search-field")).toHaveCSS("backdrop-filter", "none");
      const rows = await page.locator(".product-list-row").evaluateAll(elements => elements.map(element => element.getBoundingClientRect().height));
      expect(Math.max(...rows)).toBeLessThanOrEqual(86);
      expect(Math.max(...rows) - Math.min(...rows)).toBeLessThanOrEqual(2);
      await page.getByRole("button", { name: "Filter", exact: true }).click();
      await expect(page.getByRole("dialog", { name: "Filtrera produkter" })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("button", { name: "Filter", exact: true })).toBeFocused();
      await capture("products-scrolled");
      await content.evaluate(element => element.scrollTo(0, 0));
      await page.setViewportSize(isMobile ? { width: 394, height: 854 } : { width: 1440, height: 1000 });

      await page.getByRole("searchbox", { name: "Sök produkt, SKU eller streckkod" }).fill("SV-10024");
      await page.getByRole("button", { name: "Sök produkter", exact: true }).click();
      await expect(page.locator(".product-list-row")).toHaveCount(1);
      await page.getByRole("link", { name: "Slut", exact: true }).click();
      await expect(page.getByRole("searchbox")).toHaveValue("SV-10024");
      await expect(page.getByRole("heading", { name: "Inga produkter matchar", exact: true })).toBeVisible();
      await page.getByRole("link", { name: "Rensa sökning och filter", exact: true }).click();
      await expect(page.locator(".product-list-row")).toHaveCount(6);
      await expect(page.getByRole("searchbox")).toHaveValue("");
      await expect(page.getByRole("link", { name: "Alla produkter (6)", exact: true })).toHaveAttribute("aria-current", "page");
      if (!isMobile) {
        for (const width of [320, 360, 430]) {
          await page.setViewportSize({ width, height: 854 });
          await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
          const lines = await productCard.locator(".product-list-stock > strong").evaluate(element => {
            const range = document.createRange();
            range.selectNodeContents(element);
            return new Set(Array.from(range.getClientRects(), rect => Math.round(rect.top))).size;
          });
          expect(lines, "Quantities must remain readable at " + width + "px").toBe(1);
          await capture("products-" + width);
        }
        await page.setViewportSize({ width: 1440, height: 1000 });
      }
    }
    if (name === "locations") {
      const cards = page.locator(".location-card");
      await expect(cards).toHaveCount(4);
      const verified = cards.filter({ hasText: "A-01-03" });
      await expect(verified.locator(".location-card-verification")).toHaveText("Verifierad");
      await expect(verified.locator(".location-card-health strong")).toHaveText("100 %");
      await expect(verified.locator("time")).toHaveCount(1);
      const unverified = cards.filter({ hasText: "A-01-04" });
      await expect(unverified.locator(".location-card-verification")).toHaveText("Ej verifierad");
      await expect(unverified.locator(".location-card-health strong")).toHaveText("0 %");
      const zone = page.getByRole("combobox", { name: "Filtrera efter zon", exact: true });
      const status = page.getByRole("combobox", { name: "Filtrera efter verifiering", exact: true });
      const health = page.getByRole("combobox", { name: "Filtrera efter lagerhälsa", exact: true });
      const all = page.getByRole("button", { name: "Alla platser (4)", exact: true });
      await zone.selectOption("B");
      await expect(cards).toHaveCount(1);
      await expect(cards).toContainText("B-02-01");
      await all.click();
      await status.selectOption("verified");
      await expect(cards).toHaveCount(1);
      await expect(cards).toContainText("A-01-03");
      await all.click();
      await health.selectOption("attention");
      await expect(cards).toHaveCount(1);
      await expect(cards).toContainText("A-01-04");
      await all.click();
      await health.selectOption("unknown");
      await expect(cards).toHaveCount(2);
      await expect(cards.locator(".location-card-health strong")).toHaveText(["–", "–"]);
      await all.click();
      const search = page.getByRole("searchbox", { name: "Sök lagerplats eller lager", exact: true });
      await search.fill("C-03-02");
      await expect(cards).toHaveCount(1);
      await expect(cards).toContainText("C-03-02");
      await search.fill("finns-inte");
      await expect(page.getByRole("heading", { name: "Inga matchande lagerplatser" })).toBeVisible();
      await search.fill("");
      await page.getByRole("button", { name: "Filter", exact: true }).click();
      const filter = page.getByRole("dialog", { name: "Filtrera lagerplatser", exact: true });
      await expect(filter).toBeVisible();
      await filter.getByRole("combobox", { name: /^Beläggning/ }).selectOption("empty");
      await filter.getByRole("button", { name: "Tillämpa filter", exact: true }).click();
      await expect(cards).toHaveCount(2);
      await all.click();
      await expect(page.getByRole("link", { name: "QR-etiketter", exact: true })).toHaveAttribute("href", "/locations/labels");
      if (!isMobile) {
        for (const width of [320, 360, 430]) {
          await page.setViewportSize({ width, height: 854 });
          await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
          await capture("locations-" + width);
        }
        await page.setViewportSize({ width: 1440, height: 1000 });
      }
    }
    if (name === "reports") {
      await expect(page.getByRole("region", { name: "Rapportsammanfattning", exact: true })).toContainText("450 669,01 kr");
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        page.getByRole("button", { name: "Exportera PDF", exact: true }).click(),
      ]);
      expect(await download.failure()).toBeNull();
      await page.getByLabel("Lagervärde för", { exact: true }).selectOption(warehouse.id);
      await page.getByRole("button", { name: "Visa", exact: true }).click();
      await expect(page).toHaveURL(new URL("/reports?warehouseId=" + warehouse.id, "http://127.0.0.1:3100").href, { timeout: 60_000 });
      await expect(page.getByLabel("Lagervärde för", { exact: true })).toHaveValue(warehouse.id);
      await expect(page.getByRole("link", { name: /QR-underlag/ })).toHaveAttribute("href", "/locations/labels?warehouseId=" + warehouse.id);
      await page.getByRole("heading", { name: "Dokument", exact: true }).scrollIntoViewIfNeeded();
      await capture("reports-documents");
      await page.getByRole("link", { name: "Visa inventeringsrapporter", exact: true }).click();
      await expect(page.locator("#inventory-reports-heading")).toBeInViewport();
      await expect(page.getByRole("link", { name: "Visa Första lagerkontrollen", exact: true })).toHaveAttribute("href", "/inventories/" + baseline.id);
      await capture("reports-archive");
    }
    if (name === "inventory-completed-detail") {
      const incoming = page.getByRole("region", { name: "Inkommande varuvärde", exact: true });
      await expect(incoming).toBeVisible();
      await incoming.locator("summary").click();
      await expect(incoming.getByText("Leverans på väg", { exact: true })).toBeVisible();
      await expect(incoming.getByText("1 500,50 kr", { exact: true })).toBeVisible();
      const countedPlace = page.locator(".inventory-place-details").first();
      await countedPlace.locator("summary").click();
      await expect(countedPlace.locator(".inventory-result")).toHaveCount(1);
      await expect(countedPlace.locator(".inventory-result")).toContainText(productName);
      await expect(countedPlace.locator(".inventory-result dd")).toHaveText(["0", "533 223", "533 223"]);
      await checkAccessibility();
      await incoming.scrollIntoViewIfNeeded();
      await capture("inventory-completed-values");
      await countedPlace.scrollIntoViewIfNeeded();
      await capture("inventory-completed-counts");
      if (!isMobile) {
        await page.setViewportSize({ width: 320, height: 854 });
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
        await incoming.scrollIntoViewIfNeeded();
        await capture("inventory-completed-values-320");
        await page.setViewportSize({ width: 1440, height: 1000 });
      }
      await incoming.locator("summary").click();
      await countedPlace.locator("summary").click();
    }
    if (name === "location-detail") {
      await expect(page.locator(".workspace-header")).toBeVisible();
      await expect(page.getByRole("heading", { name: "A-01-03", exact: true })).toBeVisible();
      const summary = page.getByRole("region", { name: "Saldo, lagervärde och lagerhälsa", exact: true });
      await expect(summary.locator(".location-metric-value")).toHaveText(["533 253", "450 652,11"]);
      await expect(summary.locator(".location-health-value")).toHaveText("100 %");
      await expect(page.locator(".location-verification time")).toContainText("Design Testare");
      await page.locator(".location-verification").click();
      await expect(page.getByRole("dialog", { name: "Inventeringsstatus", exact: true })).toBeVisible();
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: "Redigera plats", exact: true }).click();
      const editDialog = page.getByRole("dialog", { name: "Redigera lagerplats", exact: true });
      await expect(editDialog).toBeVisible();
      await checkAccessibility();
      await capture("location-editor-sheet");
      await editDialog.getByRole("button", { name: "Ta bort lagerplats", exact: true }).click();
      const removal = page.getByRole("dialog", { name: "Ta bort lagerplats", exact: true });
      await expect(removal).toBeVisible();
      await expect(removal.getByText("Ta bort A-01-03 permanent?", { exact: true })).toBeVisible();
      await removal.getByRole("button", { name: "Avbryt", exact: true }).click();
      await expect(removal).toHaveCount(0);
      await expect(editDialog).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Fler platsalternativ", exact: true })).toHaveCount(0);
      await expect(page.getByRole("button", { name: "QR-kod och platsuppgifter", exact: true })).toHaveCount(0);
      await expect(page.getByRole("heading", { name: "Produkter på lagerplatsen", exact: true })).toBeVisible();
      const manage = page.getByRole("button", { name: "Hantera produkter på lagerplatsen", exact: true });
      await manage.click();
      await expect(manage).toHaveAttribute("aria-expanded", "true");
      const actions = page.locator(".location-management-panel");
      await expect(actions.getByRole("link", { name: "Inventera plats", exact: true })).toHaveAttribute("href", "/inventories/" + active.id + "?location=" + location.id);
      await actions.getByRole("button", { name: "Placera produkt", exact: true }).click();
      await expect(page.getByRole("dialog", { name: "Placera produkt", exact: true })).toBeVisible();
      await page.keyboard.press("Escape");
      await actions.getByRole("button", { name: "Inleverans", exact: true }).click();
      await expect(page.getByRole("dialog", { name: "Registrera lagerhändelse", exact: true })).toBeVisible();
      await page.keyboard.press("Escape");
      await manage.click();
      await expect(manage).toHaveAttribute("aria-expanded", "false");
      await expect(page.getByRole("region", { name: "Senaste händelser på platsen", exact: true })).toBeVisible();
      await page.getByRole("link", { name: "Tillbaka till lagerplatser", exact: true }).scrollIntoViewIfNeeded();
      if (!isMobile) {
        for (const width of [320, 360, 430]) {
          await page.setViewportSize({ width, height: 854 });
          await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
          await page.getByRole("link", { name: "Tillbaka till lagerplatser", exact: true }).scrollIntoViewIfNeeded();
          const quantityLines = await page.locator(".location-quantity-value").evaluate(element => {
            const range = document.createRange(); range.selectNodeContents(element);
            return new Set(Array.from(range.getClientRects(), rect => Math.round(rect.top))).size;
          });
          expect(quantityLines, "Location product quantities must stay together at " + width + "px").toBe(1);
          await capture("location-detail-" + width);
        }
        await page.setViewportSize({ width: 1440, height: 1000 });
      }
    }
    if (name === "location-detail-empty") {
      await expect(page.locator(".location-detail-summary .location-metric-value")).toHaveText(["0", "0,00"]);
      await expect(page.locator(".location-health-value")).toHaveText("–");
      await expect(page.getByRole("heading", { name: "Inga produkter", exact: true })).toBeVisible();
      await capture(name);
    }
    if (name === "product-detail") {
      await expect.poll(() => page.locator("img.product-detail-photo").evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
      await page.locator(".product-photo-trigger").click();
      await expect(page.locator(".product-photo-lightbox")).toBeVisible();
      await expect(page.locator(".product-photo-lightbox-image")).toHaveCSS("object-fit", "contain");
      await capture("product-photo-full");
      await page.keyboard.press("Escape");
      await expect(page.locator(".product-photo-lightbox")).toHaveCount(0);
      await expect(page.locator(".workspace-header")).toBeVisible();
      await expect(page.locator(".product-edit-link")).toHaveAttribute("href", "/products/" + product.id + "/edit");
      const checkDetailLayout = async () => {
        const heading = await page.getByRole("heading", { name: productName, exact: true }).boundingBox();
        const edit = await page.locator(".product-edit-link").boundingBox();
        expect(heading).not.toBeNull();
        expect(edit).not.toBeNull();
        expect(heading!.x + heading!.width + 8, "Product names must leave space for editing").toBeLessThanOrEqual(edit!.x);
        const amounts = await page.locator(".product-metric-value").evaluateAll(elements => elements.map(element => {
          const range = document.createRange();
          range.selectNodeContents(element);
          return { top: element.getBoundingClientRect().top, lines: new Set(Array.from(range.getClientRects(), rect => Math.round(rect.top))).size, fits: element.scrollWidth <= element.clientWidth };
        }));
        expect(amounts.every(amount => amount.lines === 1 && amount.fits), "Summary amounts must fit without wrapping or clipping").toBeTruthy();
        expect(Math.max(...amounts.map(amount => amount.top)) - Math.min(...amounts.map(amount => amount.top)), "Summary amounts share a baseline").toBeLessThan(1);
        const values = await page.getByRole("region", { name: "Saldo och lagervärde", exact: true }).boundingBox();
        const verification = await page.getByRole("region", { name: "Inventeringsstatus", exact: true }).boundingBox();
        expect(values).not.toBeNull();
        expect(verification).not.toBeNull();
        expect(verification!.y, "Verification belongs in a separate card below values").toBeGreaterThanOrEqual(values!.y + values!.height + 10);
      };
      await checkDetailLayout();
      await expect(page.locator(".product-detail-tags .product-detail-tag")).toHaveCount(1);
      await expect(page.locator(".product-verification-meta time")).toHaveAttribute("datetime", /T/);
      await expect(page.locator(".product-verification-meta time")).toHaveAttribute("title", /^Inventerad /);
      await expect(page.locator(".product-verification-meta")).toContainText("Ej komplett verifiering");
      const editSize = (await page.locator(".product-edit-link").boundingBox())!;
      expect(editSize.width).toBeGreaterThanOrEqual(44);
      expect(editSize.height).toBeGreaterThanOrEqual(44);
      await expect(page.getByRole("heading", { name: "Lagerplatser", exact: true })).toBeVisible();
      await expect(page.locator(".product-summary .product-verification-strip")).toHaveCount(0);
      await expect(page.locator(".product-summary-metric")).toHaveCount(3);
      await expect(page.locator(".product-summary-metric.is-quantity .product-metric-value")).toHaveText("533 273");
      await expect(page.locator(".product-summary-metric.is-unit-value .product-metric-value")).toHaveText("0,8451");
      await expect(page.locator(".product-summary-metric.is-total-value .product-metric-value")).toHaveText("450 669,01");
      await page.getByRole("button", { name: /^Senast inventerad,/ }).click();
      await expect(page.getByRole("dialog", { name: "Inventeringsstatus", exact: true })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.getByRole("button", { name: /^Senast inventerad,/ })).toBeFocused();
      const manage = page.getByRole("button", { name: "Hantera lagerplatser", exact: true });
      await manage.click();
      await expect(manage).toHaveAttribute("aria-expanded", "true");
      await page.locator(".product-management-panel").getByRole("button", { name: "Inleverans", exact: true }).click();
      await expect(page.getByRole("dialog", { name: "Registrera lagerhändelse", exact: true })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await manage.click();
      await expect(manage).toHaveAttribute("aria-expanded", "false");
      await page.locator(".product-recent-movements").scrollIntoViewIfNeeded();
      await capture("product-detail-events");
      const eventHeights = await page.locator(".product-recent-movements .activity-row").evaluateAll(elements => elements.map(element => element.getBoundingClientRect().height));
      expect(Math.max(...eventHeights)).toBeLessThanOrEqual(70);
      await page.locator(".product-back").scrollIntoViewIfNeeded();
      if (!isMobile) {
        for (const width of [320, 360, 430]) {
          await page.setViewportSize({ width, height: 854 });
          await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
          await expect.poll(() => page.locator("#main-content").evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBeTruthy();
          await page.locator(".product-back").scrollIntoViewIfNeeded();
          await checkDetailLayout();
          await capture("product-detail-" + width);
        }
        await page.setViewportSize({ width: 1440, height: 1000 });
      }
    }
    await page.locator("#main-content").evaluate(element => { element.scrollTop = 0; });
    await capture(name);
    if (!isMobile && ["warehouses", "warehouse-new", "warehouse-edit", "location-new", "location-edit", "organization-new", "inventories", "inventory-detail", "completed", "discrepancies", "history", "reports", "account", "organization", "members", "organizations", "product-import"].includes(name)) {
      await page.setViewportSize({ width: 320, height: 854 });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
      await expect.poll(() => page.locator("#main-content").evaluate(element => element.scrollWidth <= element.clientWidth + 1)).toBeTruthy();
      await capture(name + "-320");
      await page.setViewportSize({ width: 1440, height: 1000 });
    }
  }

  // Parent links must work after a direct navigation, without relying on browser history.
  for (const [source, target, label, screenshot] of [
    ["/settings/organization/members", "/settings/organization", "Tillbaka till företagsinställningar", ""],
    ["/products/new", "/products", "Tillbaka till produkter", ""],
    ["/inventory/history?productId=" + product.id, "/products/" + product.id, "Tillbaka till produkten", "product-history"],
    ["/inventory/history?locationId=" + location.id, "/locations/" + location.id, "Tillbaka till lagerplatsen", "location-history"],
    ["/locations?warehouseId=" + warehouse.id, "/warehouses", "Tillbaka till lager", "warehouse-locations"],
  ]) {
    await page.goto(source);
    if (screenshot) await capture(screenshot);
    await page.getByRole("link", { name: label, exact: true }).click();
    await expect(page).toHaveURL(new URL(target, "http://127.0.0.1:3100").href, { timeout: 60_000 });
  }

  await page.goto("/dashboard");
  const background = await page.locator(".workspace-backdrop").evaluate(element => getComputedStyle(element).backgroundImage);
  expect(background).toContain("workspace-background.webp");
  // The transfer creates a second placement without a physical product count: one of two is trusted.
  await expect(page.getByRole("progressbar", { name: "Verifierade produktplaceringar" })).toHaveAttribute("aria-valuenow", "50");
  await page.getByRole("button", { name: "Lagerhälsa", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await checkAccessibility();
  await expect(page.getByRole("heading", { name: "Så räknas lagerhälsan", exact: true })).toBeVisible();
  await expect(page.locator(".health-details-explanation")).toContainText("Varje kombination av produkt och lagerplats räknas som en produktplacering.");
  await capture("health-sheet");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.getByRole("button", { name: "Företag och konto, DT", exact: true }).click();
  await expect(page.locator(".profile-menu")).toBeVisible();
  await checkAccessibility();
  await capture("account-menu");
  await page.keyboard.press("Escape");
  for (const [title, image] of [["Kontoinställningar", "account-sheet"], ["Företagsinställningar", "organization-sheet"]]) {
    await page.getByRole("button", { name: "Företag och konto, DT", exact: true }).click();
    await page.getByRole("button", { name: title, exact: true }).click();
    await expect(page.getByRole("dialog", { name: title, exact: true })).toBeVisible();
    await checkAccessibility();
    await capture(image);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  if (isMobile) {
    await page.getByRole("button", { name: "Mer", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Mer", exact: true })).toBeVisible();
    await checkAccessibility();
    await capture("more-menu");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }

  await page.addInitScript(() => {
    let attempts = 0;
    Object.defineProperty(window, "__scannerCameraAttempts", { get: () => attempts });
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", { configurable: true, value: async () => {
      attempts++;
      throw new DOMException("Permission denied", "NotAllowedError");
    } });
  });
  await page.goto("/scanner");
  await expect(page).toHaveURL(/\/dashboard\?scan=1$/, { timeout: 60_000 });
  const scanner = page.getByRole("dialog", { name: "Skanna lagerplats", exact: true });
  await expect(scanner).toBeVisible();
  await expect(scanner.getByText("Kameran är inte tillgänglig", { exact: true })).toBeVisible();
  await expect(scanner.getByRole("alert")).toContainText("Kameraåtkomst nekades");
  await checkAccessibility();
  await capture("scanner");
  expect(await scanner.locator("video").evaluate(element => getComputedStyle(element).filter)).toBe("none");
  await scanner.getByRole("button", { name: "Starta kameran igen", exact: true }).click();
  await expect.poll(() => page.evaluate(() => Reflect.get(window, "__scannerCameraAttempts"))).toBe(2);
  await expect(scanner.getByRole("alert")).toContainText("Kameraåtkomst nekades");
  if (!isMobile) {
    await page.setViewportSize({ width: 320, height: 854 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    await capture("scanner-320");
    await page.setViewportSize({ width: 1440, height: 1000 });
  }
  await scanner.getByRole("button", { name: "Ange platskod manuellt", exact: true }).click();
  const manual = scanner.getByRole("textbox", { name: "Platskod", exact: true });
  await expect(manual).toBeFocused();
  await manual.fill("Z-99-99");
  await scanner.getByRole("button", { name: "Öppna lagerplats", exact: true }).click();
  await expect(scanner.getByRole("alert")).toContainText("Ingen aktiv lagerplats matchar platskoden.");
  await manual.fill("B-02-01");
  await capture("scanner-manual");
  await scanner.getByRole("button", { name: "Öppna lagerplats", exact: true }).click();
  // This route is compiled on its first visit by the development test server.
  await expect(page).toHaveURL(/\/location\/[^/?]+$/, { timeout: 60_000 });
  await expect(page.getByRole("heading", { name: "B-02-01", exact: true })).toBeVisible();
  await expect(page.locator(".workspace-header")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.goto(`/inventories/${active.id}`);
  await page.locator(".inventory-place-row").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("textbox", { name: "Platskod", exact: true }).fill(location.code);
  await page.getByRole("button", { name: "Verifiera plats", exact: true }).click();
  await page.getByRole("spinbutton", { name: "Räknat antal " + productName }).fill("533253");
  await page.getByRole("checkbox", { name: "Alla produkter på platsen är räknade och antalen kontrollerade." }).check();
  await capture("count-sheet");
  await checkAccessibility();
  await page.getByRole("button", { name: "Bekräfta och spara plats" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Granska och genomför", exact: true }).click();
  await checkAccessibility();
  await capture("review-sheet");
  await page.getByRole("button", { name: "Öppna signeringsytan" }).click();
  const canvas = page.getByLabel("Skriv din signatur här");
  await expect(canvas).toBeVisible();
  expect(await canvas.evaluate(element => ({ filter: getComputedStyle(element).filter, touchAction: getComputedStyle(element).touchAction }))).toEqual({ filter: "none", touchAction: "none" });
  expect(await page.locator(".signature-capture-pad").evaluate(element => getComputedStyle(element).backgroundColor)).toBe("rgb(251, 250, 252)");
  const bounds = (await canvas.boundingBox())!;
  await page.mouse.move(bounds.x + bounds.width * 0.2, bounds.y + bounds.height * 0.55);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width * 0.45, bounds.y + bounds.height * 0.35, { steps: 8 });
  await page.mouse.move(bounds.x + bounds.width * 0.7, bounds.y + bounds.height * 0.6, { steps: 8 });
  await page.mouse.up();
  await capture("signature");
  await page.getByRole("button", { name: "Använd signaturen", exact: true }).click();
  await expect(page.getByAltText("Sparad signatur")).toBeVisible();
  await page.keyboard.press("Escape");


  await page.goto("/dashboard");
  const media = await page.context().newCDPSession(page);
  await media.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-transparency", value: "reduce" }, { name: "prefers-reduced-motion", value: "reduce" }] });
  await expect(page.locator(".workspace-backdrop")).toBeHidden();
  await expect(page.locator(".dashboard-health")).toHaveCSS("backdrop-filter", "none");
  await capture("reduced-transparency");
  await page.getByRole("button", { name: "Lagerhälsa", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCSS("backdrop-filter", "none");
  await capture("sheet-reduced-transparency");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await media.send("Emulation.setEmulatedMedia", { features: [] });
  await media.detach();
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await page.evaluate(() => { document.documentElement.style.fontSize = ""; });

  await page.goto("/locations/labels");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".workspace-backdrop")).toBeHidden();
  expect(await page.locator(".qr-label").first().evaluate(element => getComputedStyle(element).backgroundColor)).toBe("rgb(255, 255, 255)");
  await page.emulateMedia({ media: "screen" });

  await page.goto("/products/new");
  const formSku = "form-" + suffix;
  await page.getByRole("textbox", { name: "Produktnamn", exact: true }).fill("Testprodukt med styckvärde");
  await page.getByRole("textbox", { name: "Artikelnummer (SKU)", exact: true }).fill(formSku);
  await page.getByRole("textbox", { name: /^Streckkod/ }).fill("7350000000006");
  await page.getByRole("textbox", { name: /^Beskrivning/ }).fill("Skapad via produktformuläret.");
  await page.getByLabel("Välj produktbild", { exact: true }).setInputFiles("public/images/Application-background.jpg");
  await expect(page.locator(".product-photo-preview img")).toHaveAttribute("src", /^data:image\/jpeg;base64,/);
  await expect(page.getByRole("button", { name: "Byt bild", exact: true })).toBeEnabled();
  await expect(page.getByRole("textbox", { name: "Artikelnummer (SKU)", exact: true })).toHaveValue(formSku);
  await capture("product-new-with-photo");
  const price = page.getByRole("textbox", { name: /^Styckvärde/ });
  await price.fill("0,84511");
  await page.getByRole("button", { name: "Skapa produkt", exact: true }).click();
  await expect(page.locator(".product-editor-error")).toContainText("högst fyra decimaler");
  await expect(page.getByRole("textbox", { name: "Produktnamn", exact: true })).toHaveValue("Testprodukt med styckvärde");
  await price.fill("0,8451");
  const [saveResponse] = await Promise.all([
    page.waitForResponse(response => new URL(response.url()).pathname === "/api/products" && response.request().method() === "POST"),
    page.getByRole("button", { name: "Skapa produkt", exact: true }).click(),
  ]);
  expect(saveResponse.status()).toBe(201);
  // Allow the development server to compile and stream the newly created route.
  await expect(page.getByRole("heading", { name: "Testprodukt med styckvärde", exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".product-summary-metric.is-unit-value .product-metric-value")).toHaveText("0,8451");
  const createdId = page.url().split("/").at(-1)!;
  const createdResponse = await page.request.get("/api/products/" + createdId);
  expect(createdResponse.ok()).toBeTruthy();
  expect((await createdResponse.json()).data).toMatchObject({ sku: formSku.toUpperCase(), barcode: "7350000000006", unitValue: "0.8451", description: "Skapad via produktformuläret." });
  await expect(page.locator("img.product-detail-photo")).toBeVisible();
  await page.getByRole("link", { name: "Redigera produkt", exact: true }).click();
  await expect(page.getByRole("textbox", { name: /^Styckvärde/ })).toHaveValue("0,8451");
  await expect(page.getByRole("checkbox", { name: "Aktiv produkt", exact: true })).toBeChecked();
  await page.getByRole("textbox", { name: "Produktnamn", exact: true }).fill("Uppdaterad testprodukt");
  await page.getByRole("button", { name: "Spara ändringar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Uppdaterad testprodukt", exact: true })).toBeVisible({ timeout: 20_000 });

  // Only name and SKU are needed; optional fields and stock are added later.
  await page.goto("/products/new");
  await page.getByRole("textbox", { name: "Produktnamn", exact: true }).fill("Enkel ny produkt");
  await page.getByRole("textbox", { name: "Artikelnummer (SKU)", exact: true }).fill("minimal-" + suffix);
  const [minimalResponse] = await Promise.all([
    page.waitForResponse(response => new URL(response.url()).pathname === "/api/products" && response.request().method() === "POST"),
    page.getByRole("button", { name: "Skapa produkt", exact: true }).click(),
  ]);
  expect(minimalResponse.status()).toBe(201);
  expect((await minimalResponse.json()).data).toMatchObject({ barcode: "", description: "", unitValue: null, photoUrl: "", active: true });
  await expect(page.getByRole("heading", { name: "Enkel ny produkt", exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".product-summary-metric.is-quantity .product-metric-value")).toHaveText("0");
  await expect(page.locator(".product-summary-metric.is-unit-value .product-metric-value")).toHaveText("Ej angivet");
  await expect(page.getByRole("heading", { name: "Inga lagerplatser", exact: true })).toBeVisible();

  for (const path of ["/", "/pilot"]) {
    await page.goto(path);
    await expect(page.locator(".workspace-theme")).toHaveCount(0);
    await expect(page.locator(".workspace-backdrop")).toBeHidden();
    expect(await page.locator("body").evaluate(element => getComputedStyle(element).getPropertyValue("--color-accent").trim())).toMatch(/^#(?:aa88ff|a8f)$/i);
  }
  await page.goto("/login");
  await checkAccessibility();
  await capture("login");
  await page.goto("/register");
  await checkAccessibility();
  await capture("register");
  await page.goto("/missing-workspace-review-page");
  await expect(page.getByRole("heading", { name: "Sidan kunde inte hittas", exact: true })).toBeVisible();
  await checkAccessibility();
  await capture("not-found");
  await page.goto("/offline.html");
  await expect(page.getByRole("heading", { name: "Du verkar vara offline.", exact: true })).toBeVisible();
  await checkAccessibility();
  await capture("offline");
});
