import { expect, test, type Page } from "@playwright/test";
import QRCode from "qrcode";

import { interactionEmail, interactionPassword } from "../fixtures/interaction-users";

async function setup(page: Page, highResolution = false) {
  const post = async (path: string, data: unknown) => {
    const response = await page.request.post(path, { headers: { Origin: "http://127.0.0.1:3100" }, data });
    expect(response.ok(), "Fixture status "+response.status()).toBeTruthy();
    return (await response.json()).data;
  };
  const suffix = "lifecycle-"+Date.now()+"-"+Math.random().toString(36).slice(2);
  if (highResolution) await post("/api/auth/login", {email:interactionEmail(test.info().parallelIndex+4), password:interactionPassword});
  else await post("/api/auth/register", { name: "Scanner fixture", email: suffix+"@example.test", password: "e2e-sakert-losenord-2026" });
  await post("/api/organizations", { name: "Scanner fixture", slug: suffix });
  const warehouse = await post("/api/warehouses", { name: "Scanner fixture", code: "SCAN" });
  const place = await post("/api/locations", { warehouseId: warehouse.id, zone: "A", shelf: "01", position: "01" });
  const product = await post("/api/products", { name: "Scanner fixture", sku: "SCAN" });
  await post("/api/inventory/placements", { productId: product.id, locationId: place.id });
  const inventory = await post("/api/inventory/sessions", { name: "Scanner fixture", warehouseId: warehouse.id, locationIds: [place.id] });
  await page.addInitScript(highResolution => {
    const harness = { starts: 0, stops: 0, pending: [] as Array<(stream: MediaStream) => void>,
      showQr: null as null | ((source: string) => Promise<void>), grant() {
      const canvas = document.createElement("canvas"); canvas.width = highResolution ? 1280 : 640; canvas.height = highResolution ? 720 : 480;
      const context = canvas.getContext("2d")!;
      let qr: HTMLImageElement | undefined;
      harness.showQr = async source => { const image = new Image(); image.src = source; await image.decode(); qr = image; };
      const stream = canvas.captureStream(30);
      const frames = setInterval(() => { context.fillStyle = "white"; context.fillRect(0,0,canvas.width,canvas.height);
        if (qr) context.drawImage(qr,(canvas.width-qr.width)/2,(canvas.height-qr.height)/2); }, 33);
      for (const track of stream.getTracks()) {
        const stop = track.stop.bind(track); let stopped = false;
        track.stop = () => { if (!stopped) { stopped = true; harness.stops++; clearInterval(frames); } stop(); };
      }
      harness.pending.shift()!(stream);
    } };
    Object.assign(window, { scannerHarness: harness });
    Object.defineProperty(navigator.mediaDevices,"getUserMedia",{ configurable: true, value: () => {
      harness.starts++; return new Promise<MediaStream>(resolve => harness.pending.push(resolve));
    } });
  },highResolution);
  await page.goto("/inventories/"+inventory.id);
  return place;
}
type Harness = { starts: number; stops: number; grant: () => void; showQr: ((source: string) => Promise<void>) | null };
const count = (page: Page, field: "starts" | "stops") => page.evaluate(field =>
  (window as unknown as { scannerHarness: Harness }).scannerHarness[field], field);
const grant = (page: Page) => page.evaluate(() => (window as unknown as { scannerHarness: Harness }).scannerHarness.grant());

test("parallel decoder download, late camera cleanup, hide and restart", async ({ page }) => {
  await setup(page);
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; }); let held = 0;
  await page.route("**/_next/static/chunks/**", async route => { if (route.request().resourceType() === "script") { held++; await gate; } await route.continue(); });
  try {
    await page.locator(".inventory-place-row").first().click();
    await expect.poll(() => held).toBeGreaterThan(0);
    await expect.poll(() => count(page,"starts")).toBe(1);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await grant(page);
    await expect.poll(() => count(page,"stops")).toBe(1);
  } finally { release(); }
  await page.unrouteAll({ behavior: "wait" });
  await page.locator(".inventory-place-row").first().click();
  await expect.poll(() => count(page,"starts")).toBe(2);
  await grant(page);
  await expect(page.getByText("Söker efter QR-kod…", { exact: true })).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(document,"hidden",{ configurable: true, get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect.poll(() => count(page,"stops")).toBe(2);
  await page.evaluate(() => { Object.defineProperty(document,"hidden",{ configurable: true, get: () => false }); document.dispatchEvent(new Event("visibilitychange")); });
  await page.getByRole("button", { name: "Försök med kameran igen", exact: true }).click();
  await expect.poll(() => count(page,"starts")).toBe(3);
  await grant(page);
  await expect(page.getByText("Söker efter QR-kod…", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect.poll(() => count(page,"stops")).toBe(3);
});

test("decoder failure stops an acquired camera and keeps manual verification usable", async ({ page }) => {
  const place = await setup(page);
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; }); let held = 0;
  await page.route("**/_next/static/chunks/**", async route => { if (route.request().resourceType() === "script") { held++; await gate; await route.abort("failed"); } else await route.continue(); });
  try {
    await page.locator(".inventory-place-row").first().click();
    await expect.poll(() => held).toBeGreaterThan(0);
    await expect.poll(() => count(page,"starts")).toBe(1);
    await grant(page);
  } finally { release(); }
  try {
    await expect.poll(() => count(page,"stops")).toBe(1);
    await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
  } finally { await page.unrouteAll({ behavior: "wait" }); }
  await page.getByRole("textbox",{ name: "Platskod", exact: true }).fill(place.code);
  await page.getByRole("button",{ name: "Verifiera plats", exact: true }).click();
  await expect(page.getByRole("spinbutton")).toBeVisible();
});


test("identified QR feedback precedes server verification and never opens counting early", async ({ page }) => {
  const place = await setup(page);
  const image = await QRCode.toDataURL("http://127.0.0.1:3100/location/"+place.qrToken, { width: 400, margin: 4 });
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; }); let requests = 0;
  await page.route("**/api/inventory/sessions/*/scan", async route => { requests++; await gate; await route.continue(); });
  try {
    await page.locator(".inventory-place-row").first().click();
    await expect.poll(() => count(page,"starts")).toBe(1);
    await grant(page);
    await page.evaluate(image => (window as unknown as { scannerHarness: Harness }).scannerHarness.showQr!(image), image);
    await expect.poll(() => requests).toBe(1);
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("QR-kod identifierad – verifierar platsen…", { exact: true })).toBeVisible();
    await expect(dialog.getByRole("spinbutton")).toHaveCount(0);
    await expect.poll(() => count(page,"stops")).toBe(1);
  } finally { release(); }
  await page.unrouteAll({ behavior: "wait" });
  await expect(page.getByRole("dialog").getByRole("spinbutton")).toBeVisible();
});

test("repeated downscaled misses trigger one higher resolution attempt and one verification", async ({page}) => {
  const place = await setup(page,true);
  const qr = "http://127.0.0.1:3100/location/"+place.qrToken;
  const image = await QRCode.toDataURL(qr,{width:400,margin:4,maskPattern:2});
  await page.evaluate(() => {
    const widths: number[] = [];
    Object.assign(window,{widths});
    const read = CanvasRenderingContext2D.prototype.getImageData;
    CanvasRenderingContext2D.prototype.getImageData = function(x,y,w,h,settings) {
      const result = read.call(this,x,y,w,h,settings);
      widths.push(w);
      // Model detail lost on downscaling while keeping a real QR for jsQR.
      if (w === 960) result.data.fill(255);
      return result;
    };
  });
  const scans: string[] = [];
  page.on("request",r=>{if(r.url().endsWith("/scan")) scans.push(r.postDataJSON().qr);});
  await page.locator(".inventory-place-row").first().click();
  await expect.poll(()=>count(page,"starts")).toBe(1);
  await grant(page);
  await page.evaluate(image => (window as unknown as { scannerHarness: Harness }).scannerHarness.showQr!(image),image);
  await expect(page.getByRole("spinbutton")).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as {widths:number[]}).widths.filter(w=>w===960 || w===1280).slice(0,8))).toEqual([...Array(7).fill(960),1280]);
  expect(scans).toEqual([qr]);
  expect(await count(page,"stops")).toBe(1);
});

test("the original stage 4 missed QR reaches the server with its exact text",async ({page})=>{
  const place = await setup(page,true);
  const prefix = "http://127.0.0.1:3100/location/";
  const qr = prefix+"5467a5a43de7c2055a42941eff67792c226bf2447ac0de9a";
  const image = await QRCode.toDataURL(qr,{width:500,margin:4,maskPattern:2});
  let requests = 0;
  await page.route("**/api/inventory/sessions/*/scan",route=>{
    const data = route.request().postDataJSON();
    expect(data.qr).toBe(qr);
    requests++;
    return route.continue({postData: JSON.stringify({...data,qr:prefix+place.qrToken})});
  });
  await page.locator(".inventory-place-row").first().click();
  await expect.poll(()=>count(page,"starts")).toBe(1);
  await grant(page);
  await page.evaluate(image=>(window as unknown as {scannerHarness:Harness}).scannerHarness.showQr!(image),image);
  await expect(page.getByRole("spinbutton")).toBeVisible();
  expect(requests).toBe(1);
  expect(await count(page,"stops")).toBe(1);
});
