import { test, expect } from "@playwright/test";

test("worker updates preserve unrelated caches and only serve an offline navigation shell",async ({page,context})=>{
  await page.goto("/offline.html");
  await page.evaluate(async () => {
    await caches.open("storageviewr-shell-v4");
    await caches.open("unrelated");
  });
  await page.goto("/login");
  const worker = await page.request.get("/sw.js");
  expect(worker.headers()["cache-control"]).toContain("no-store");
  const urls = await page.evaluate(async () => {
    await navigator.serviceWorker.register("/sw.js", {updateViaCache:"none"});
    const registration = await navigator.serviceWorker.ready;
    await registration.update();
    await fetch("/api/health",{cache:"no-store"});
    const shell = (await caches.keys()).find(key=>key.startsWith("storageviewr-shell-"));
    if (!shell) throw new Error("Missing offline cache");
    return (await (await caches.open(shell)).keys()).map(req=>new URL(req.url).pathname).sort();
  });
  expect(urls).toEqual(["/icons/apple-touch-icon.png","/icons/icon-192.png","/icons/icon-512.png","/offline.html"]);
  await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
  const keys = await page.evaluate(()=>caches.keys());
  expect(keys).toContain("unrelated");
  expect(keys).not.toContain("storageviewr-shell-v4");
  try {
    await context.setOffline(true);
    expect(await page.evaluate(()=>fetch("/api/health",{cache:"no-store"}).then(()=>true,()=>false))).toBe(false);
    await page.goto("/login?offline-check=1");
    await expect(page.getByRole("heading",{name:"Du verkar vara offline."})).toBeVisible();
  } finally { await context.setOffline(false); }
  await page.goto("/login");
  await expect(page.getByLabel("E-postadress")).toBeVisible();
});
