import { test, expect, type Page, type TestInfo } from "@playwright/test";
import { interactionEmail, interactionPassword } from "../fixtures/interaction-users";
const headers = { Origin: "http://127.0.0.1:3100" };
async function fixture(page: Page, info: TestInfo, seeded = false) {
  const post = async (path: string,data: unknown) => {
    const response = await page.request.post(path,{headers,data});
    expect(response.ok(),await response.text()).toBeTruthy();
    return (await response.json()).data;
  };
  const suffix = "save-"+info.project.name+"-"+Date.now();
  if (seeded) await post("/api/auth/login", { email: interactionEmail(info.parallelIndex+2), password: interactionPassword });
  else await post("/api/auth/register",{name:"Count test",email:suffix+"@example.test",password:"e2e-sakert-losenord-2026"});
  await post("/api/organizations",{name:"Save fixture",slug:suffix});
  const warehouse = await post("/api/warehouses",{name:"Fixture",code:"SAVE"});
  const a = await post("/api/locations",{warehouseId:warehouse.id,zone:"A",shelf:"01",position:"01"});
  const b = await post("/api/locations",{warehouseId:warehouse.id,zone:"A",shelf:"01",position:"02"});
  const product = await post("/api/products",{name:"Count fixture",sku:"COUNT-FIXTURE"});
  await post("/api/inventory/placements",{productId:product.id,locationId:a.id});
  const inventory = await post("/api/inventory/sessions",{name:"Save inventory",warehouseId:warehouse.id,locationIds:[a.id,b.id]});
  await page.addInitScript(()=>Object.defineProperty(navigator.mediaDevices,"getUserMedia",{ configurable:true,value:async()=>{throw new DOMException("Synthetic denied","NotAllowedError");} }));
  await page.goto("/inventories/"+inventory.id);
  const path = "/api/inventory/sessions/"+inventory.id;
  const verify = async (code: string) => {
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("textbox",{name:"Platskod",exact:true}).fill(code);
    await dialog.getByRole("button",{name:"Verifiera plats",exact:true}).click();
    await expect(dialog.getByText("Lagerplats verifierad",{exact:true})).toBeVisible();
  };
  const open = async (code: string) => {
    await page.locator(".inventory-place-row").filter({hasText:code}).click(); await verify(code);
  };
  const prepare = async (value="0") => {
    const dialog = page.getByRole("dialog");
    const quantity = dialog.getByRole("spinbutton");
    if (await quantity.count()) await quantity.fill(value);
    const replace = dialog.getByRole("checkbox",{name:"Ersätt den tidigare räkningen på den här platsen."});
    if (await replace.count()) await replace.check();
    await dialog.getByRole("checkbox").last().check();
  };
  const save = () => page.getByRole("dialog").getByRole("button",{name:"Bekräfta och spara plats",exact:true}).click();
  return {a,b,product,inventory,path,verify,open,prepare,save};
}

test("lost response after commit recovers the exact operation without another PUT",async({page},info)=>{
  await page.addInitScript(()=>Object.defineProperty(crypto,"randomUUID",{configurable:true,value:undefined}));
  const f = await fixture(page,info);
  let puts=0,recoveries=0,fullReads=0;
  await page.route("**"+f.path,route=>{if(route.request().method()==="GET")fullReads++;return route.continue();});
  await page.route("**"+f.path+"/count/*",async route=>{
    if(route.request().method()==="PUT") {puts++;const saved=await route.fetch();expect(saved.ok()).toBeTruthy();await route.abort("failed");}
    else {recoveries++;await route.continue();}
  });
  await f.open(f.a.code);await f.prepare();await f.save();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText(f.a.code+" har räknats och sparats.",{exact:true})).toBeVisible();
  expect(puts).toBe(1);expect(recoveries).toBe(1);expect(fullReads).toBe(0);
  await expect(page.getByRole("progressbar",{name:"Räknade platser"})).toHaveAttribute("aria-valuenow","1");
});

test("conflict retains zero through verification and double click sends one mutation",async({page},info)=>{
  const f = await fixture(page,info);let puts=0;
  await page.route("**"+f.path+"/count/*",async route=>{
    if(route.request().method()!=="PUT")return route.continue();
    puts++;
    if(puts===1)await route.fulfill({status:409,json:{error:{code:"INVENTORY_CONFLICT",message:"Concurrent fixture conflict"}}});
    else await route.continue();
  });
  await f.open(f.a.code);await f.prepare();await f.save();
  const dialog=page.getByRole("dialog");
  await expect(dialog.getByRole("alert")).toContainText("Concurrent fixture conflict");
  await dialog.getByRole("button",{name:"Läs in platsen igen",exact:true}).click();
  await f.verify(f.a.code);
  await expect(dialog.getByRole("spinbutton")).toHaveValue("0");
  await expect(dialog.getByRole("checkbox").last()).not.toBeChecked();
  await f.prepare();
  await dialog.getByRole("button",{name:"Bekräfta och spara plats",exact:true}).evaluate(button=>{(button as HTMLButtonElement).click();(button as HTMLButtonElement).click();});
  await expect(dialog).toHaveCount(0);expect(puts).toBe(2);
});

test("confirmed legacy save continues even if subsequent synchronization fails",async({page},info)=>{
  const f=await fixture(page,info);
  const legacyScan = await page.request.post(f.path+"/scan",{headers,data:{code:f.a.code,locationId:f.a.id}});
  expect(legacyScan.ok()).toBeTruthy();
  const legacyData = (await legacyScan.json()).data;
  expect(legacyData.inventory.places).toHaveLength(2);
  expect(legacyData.place).toEqual(legacyData.inventory.places.find((place:{id:string})=>place.id === f.a.id));
  await page.route("**"+f.path+"/scan",route=>route.fulfill({status:200,json:{data:{locationId:f.a.id,inventory:legacyData.inventory}}}));
  await page.route("**"+f.path+"/count/*",async route=>{
    if (route.request().postDataJSON().operationId) return route.fulfill({status:400,json:{error:{code:"VALIDATION_ERROR",message:"Unrecognized key: operationId"}}});
    const response=await route.fetch();expect(response.ok()).toBeTruthy();await route.fulfill({response});
  });
  let releaseSync!:()=>void;
  const syncBarrier = new Promise<void>(resolve=>{releaseSync=resolve;});
  const failRead=async(route:import("@playwright/test").Route)=>{await syncBarrier;await route.fulfill({status:503,json:{error:{code:"SYNC_FAILED",message:"Synthetic synchronization failure"}}});};
  await page.route("**"+f.path,failRead);
  try {
    await f.open(f.a.code);await f.prepare();await f.save();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByText(f.a.code+" har räknats och sparats.",{exact:true})).toBeVisible();
    await expect(page.getByText("Räkningen är sparad. Synkroniserar vyn…",{exact:true})).toBeVisible();
  } finally {releaseSync();}
  await expect(page.locator(".inventory-detail").getByRole("alert")).toContainText("Räkningen är sparad, men vyn kunde inte uppdateras.");
  await expect(page.getByText("Räkningen kunde inte sparas.",{exact:true})).toHaveCount(0);
  await page.unroute("**"+f.path,failRead);
  await page.getByRole("button",{name:"Försök uppdatera vyn igen",exact:true}).click();
  await expect(page.locator(".inventory-detail").getByRole("alert")).toHaveCount(0);
  await expect(page.getByRole("progressbar",{name:"Räknade platser"})).toHaveAttribute("aria-valuenow","1");
});

test("late acknowledgment for A cannot close or populate the newly opened B panel",async({page},info)=>{
  const f=await fixture(page,info);let release!:()=>void;
  const barrier=new Promise<void>(resolve=>{release=resolve;});
  await page.route("**"+f.path+"/count/*",async route=>{await barrier;await route.continue();});
  try {
    await f.open(f.a.code);await f.prepare();await f.save();
    await expect(page.getByRole("button",{name:"Sparar…",exact:true})).toBeDisabled();
    await page.getByRole("dialog").getByRole("button",{name:/^Stäng /}).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await f.open(f.b.code);
    release();
    await expect(page.getByText(f.a.code+" har räknats och sparats.",{exact:true})).toBeAttached();
    await expect(page.getByRole("dialog")).toHaveAccessibleName("Räkna "+f.b.code);
    await expect(page.getByRole("dialog").getByRole("spinbutton")).toHaveCount(0);
    await expect(page.getByRole("dialog").getByRole("checkbox")).not.toBeChecked();
    expect(await page.getByRole("dialog").evaluate(e=>e.contains(document.activeElement))).toBeTruthy();
  } finally {release();}
});

test("unknown mutation retains draft across close and reopen and never automatically repeats PUT",async({page},info)=>{
  const f=await fixture(page,info);let puts=0;let offline=true;
  await page.route("**"+f.path+"/count/*",async route=>{
    if(route.request().method()==="PUT") {puts++;if(puts===1)return route.abort("failed");}
    if(route.request().method()==="POST" && offline)return route.fulfill({status:200,json:{data:{outcome:"invalid"}}});
    return route.continue();
  });
  await f.open(f.a.code);await f.prepare("7");await f.save();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("Sparresultatet är fortfarande okänt");
  expect(puts).toBe(1);
  await page.getByRole("dialog").getByRole("button",{name:/^Stäng /}).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await f.open(f.a.code);
  await expect(page.getByRole("dialog").getByRole("spinbutton")).toHaveValue("7");
  offline=false;
  await page.getByRole("button",{name:"Kontrollera sparresultatet",exact:true}).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("Räkningen sparades inte");
  expect(puts).toBe(1);
  await f.prepare("7");await f.save();
  await expect(page.getByRole("dialog")).toHaveCount(0);expect(puts).toBe(2);
});

test("GET started before a newer count cannot replace saved progress or reopen review",async({page},info)=>{
  const f=await fixture(page,info);
  const first=await page.request.put(f.path+"/count/"+f.a.id,{headers,data:{expectedRevision:0,confirmComplete:true,rows:[{productId:f.product.id,expectedVersion:1,countedQuantity:0}]}});
  expect(first.ok()).toBeTruthy();
  await page.reload();
  let release!:()=>void,reached!:()=>void;
  const barrier=new Promise<void>(resolve=>{release=resolve;});
  const fetched=new Promise<void>(resolve=>{reached=resolve;});
  await page.route("**"+f.path,async route=>{
    const response=await route.fetch();
    expect((await response.json()).data.counted).toBe(1);
    reached();await barrier;await route.fulfill({response});
  });
  try {
    await page.getByRole("button",{name:"Granska räkningar",exact:true}).click();
    await fetched;
    await f.open(f.b.code);await f.prepare();await f.save();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("progressbar",{name:"Räknade platser"})).toHaveAttribute("aria-valuenow","2");
    release();
    await page.unrouteAll({behavior:"wait"});
    await expect(page.getByRole("progressbar",{name:"Räknade platser"})).toHaveAttribute("aria-valuenow","2");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.locator(".inventory-detail").getByRole("alert")).toHaveCount(0);
  }finally{release();}
});

test("legacy fallback with lost response stays unknown even when a newer server reports matching counts",async({page},info)=>{
  const f=await fixture(page,info);let puts=0,recoveries=0,reads=0;
  page.on("request",request=>{if(request.method()==="GET" && request.url().endsWith(f.path))reads++;});
  await page.route("**"+f.path+"/count/*",async route=>{
    if(route.request().method()==="POST"){recoveries++;return route.fulfill({status:200,json:{data:{outcome:"not_saved"}}});}
    puts++;
    if(route.request().postDataJSON().operationId)return route.fulfill({status:400,json:{error:{code:"VALIDATION_ERROR",message:"Legacy strict schema rejected operationId"}}});
    const committed=await route.fetch();expect(committed.ok()).toBeTruthy();await route.abort("failed");
  });
  await f.open(f.a.code);await f.prepare("7");await f.save();
  const dialog=page.getByRole("dialog");
  await expect(dialog.getByRole("alert")).toContainText("Den äldre serverns sparresultat är okänt");
  await expect(dialog.getByRole("spinbutton")).toHaveValue("7");
  expect(puts).toBe(2);expect(recoveries).toBe(0);expect(reads).toBe(1);
  await expect(page.getByText(f.a.code+" har räknats och sparats.",{exact:true})).toHaveCount(0);
  await dialog.getByRole("button",{name:"Kontrollera sparresultatet",exact:true}).click();
  await expect.poll(()=>reads).toBe(2);
  await expect(dialog.getByRole("alert")).toContainText("Den äldre serverns sparresultat är okänt");
  expect(puts).toBe(2);expect(recoveries).toBe(0);
});


test("closing the client after commit loses memory but never replays the operation", async ({ page }, info) => {
  const f = await fixture(page, info, true);
  let committed!: () => void, release!: () => void;
  const proof = new Promise<void>(resolve => { committed = resolve; });
  const held = new Promise<void>(resolve => { release = resolve; });
  let puts = 0, operationId = "";
  await page.route("**" + f.path + "/count/*", async route => {
    if (route.request().method() !== "PUT") return route.continue();
    puts++; operationId = route.request().postDataJSON().operationId;
    const response = await route.fetch(); expect(response.ok()).toBeTruthy(); committed();
    await held;
    if (!page.isClosed()) await route.fulfill({ response });
  });
  try {
    await f.open(f.a.code); await f.prepare("7"); await f.save(); await proof;
    const context = page.context(); await page.close(); release();
    const resumed = await context.newPage();
    let newPuts = 0, recoveries = 0;
    resumed.on("request", request => { if (request.url().includes(f.path + "/count/")) { if (request.method() === "PUT") newPuts++; else if (request.method() === "POST") recoveries++; } });
    await resumed.goto("/inventories/" + f.inventory.id);
    await expect(resumed.getByRole("progressbar", { name: "Räknade platser" })).toHaveAttribute("aria-valuenow", "1");
    await expect(resumed.getByText(f.a.code + " har räknats och sparats.", { exact: true })).toHaveCount(0);
    expect(puts).toBe(1); expect(newPuts).toBe(0); expect(recoveries).toBe(0);
    await resumed.getByRole("button",{name:"Kontrollera sparresultatet för "+f.a.code}).click();
    await expect(resumed.getByText(f.a.code+" har räknats och sparats.",{exact:true})).toBeVisible();
    expect(newPuts).toBe(0);
    expect(recoveries).toBe(1);
    expect(await resumed.evaluate(id=>Object.keys(localStorage).some(key=>key.endsWith(id)),operationId)).toBe(false);
    // Verify that the server receipt remains available after local cleanup.
    const recovered = await context.request.post(f.path + "/count/" + f.a.id, { headers: { ...headers, "X-Inventory-Response": "place-v1", "X-Inventory-Operation": operationId } });
    expect(recovered.ok()).toBeTruthy(); expect((await recovered.json()).data.outcome).toBe("saved");
  } finally { release(); }
});

test("verification replaces an untouched stale count but preserves deliberate edits", async ({page},info) => {
  const f = await fixture(page,info,true);
  async function count(expectedRevision: number, countedQuantity: number) {
    const response = await page.request.put(f.path+"/count/"+f.a.id,{headers,data:{
      expectedRevision, confirmComplete:true, confirmReplace:expectedRevision>0,
      rows:[{productId:f.product.id,expectedVersion:1,countedQuantity}],
    }});
    expect(response.ok(), await response.text()).toBeTruthy();
  }
  await count(0,5);
  await page.reload();
  await count(1,8);
  await f.open(f.a.code);
  const input = page.getByRole("dialog").getByRole("spinbutton");
  await expect(input).toHaveValue("8");
  await input.fill("");
  await count(2,9);
  await page.getByRole("button",{name:"Skanna igen",exact:true}).click();
  await f.verify(f.a.code);
  await expect(input).toHaveValue("");
});

for (const lost of ["acknowledgment", "refresh"] as const) {
  test("completion never replays a signature after lost "+lost, async ({page},info) => {
    const f = await fixture(page,info,true);
    for (const location of [f.a, f.b]) {
      const result = await page.request.put(f.path+"/count/"+location.id,{headers,data:{
        expectedRevision:0,confirmComplete:true,confirmReplace:false,
        rows:location === f.a ? [{productId:f.product.id,expectedVersion:1,countedQuantity:0}] : [],
      }});
      expect(result.ok(),await result.text()).toBeTruthy();
    }
    await page.reload();
    let posts = 0, drop = false;
    await page.route("**"+f.path+"/complete", async route => {
      posts++;
      const response = await route.fetch();
      expect(response.ok(), await response.text()).toBeTruthy();
      if (lost === "acknowledgment") return route.abort("failed");
      drop = true;
      await route.fulfill({response});
    });
    await page.route("**"+f.path, route => {
      if (!drop) return route.continue();
      drop = false;
      return route.abort("failed");
    });
    await page.getByRole("button",{name:"Granska och genomför"}).click();
    await page.getByRole("button",{name:"Öppna signeringsytan"}).click();
    const canvas = page.getByLabel("Skriv din signatur här");
    await expect(canvas).toBeVisible();
    const bounds = (await canvas.boundingBox())!;
    await page.mouse.move(bounds.x+bounds.width*0.2,bounds.y+bounds.height*0.55);
    await page.mouse.down();
    await page.mouse.move(bounds.x+bounds.width*0.42,bounds.y+bounds.height*0.35,{steps:6});
    await page.mouse.move(bounds.x+bounds.width*0.68,bounds.y+bounds.height*0.62,{steps:6});
    await page.mouse.up();
    await page.getByRole("button",{name:"Använd signaturen"}).click();
    await page.getByPlaceholder("För- och efternamn").fill("Test Signatur");
    await page.locator(".inventory-review-confirm input").check();
    await page.getByRole("button",{name:"Signera och genomför"}).click();
    await expect(page.getByText(lost === "refresh" ? /Översikten visar fortfarande/ : /Resultatet av avslutet är okänt/)).toBeVisible();
    await expect(page.locator(".inventory-place-row").first()).toBeDisabled();
    await page.getByRole("button",{name:"Kontrollera inventeringens status"}).click();
    await expect(page.locator(".inventory-detail-signed")).toContainText("Test Signatur");
    expect(posts).toBe(1);
  });
}

test("count survives app switching and offline recovery without submitting a second PUT",async ({page,context},info)=>{
  const f = await fixture(page,info,true);
  await f.open(f.a.code);
  await f.prepare("17");
  const input = page.getByRole("spinbutton");
  await input.focus();
  await page.evaluate(()=>{
    window.dispatchEvent(new PageTransitionEvent("pagehide",{persisted:true}));
    window.dispatchEvent(new PageTransitionEvent("pageshow",{persisted:true}));
  });
  await expect(input).toHaveValue("17");
  await input.click();
  await expect(input).toBeFocused();
  let puts = 0;
  page.on("request",r=>{if(r.method()==="PUT" && r.url().includes(f.path+"/count/")) puts++;});
  try {
    await context.setOffline(true);
    await f.save();
    await expect(page.getByRole("dialog").getByRole("alert")).toContainText("fortfarande okänt");
    await expect(input).toHaveValue("17");
  } finally { await context.setOffline(false); }
  await page.getByRole("button",{name:"Kontrollera sparresultatet",exact:true}).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("Räkningen sparades inte");
  await expect(input).toHaveValue("17");
  expect(puts).toBe(1);
});
