import { parseCountResponse } from "../src/features/inventory/count-contract";
import { randomUUID } from "node:crypto";
import { recoverLocationCount } from "../src/features/inventory/count-operations";
import type { CountSaved } from "../src/features/inventory/count-contract";
import { initialWorkspace, applyCountSaved, applyFullRead } from "../src/features/inventory/workspace-state";
import { InventoryCountOperation } from "../src/models/inventory-count-operation";
import assert from "node:assert/strict";
import { before, after, test, mock } from "node:test";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { Types } from "mongoose";
import { connectDb } from "../src/lib/server/db";
import { AppError } from "../src/lib/server/errors";
import type { TenantContext } from "../src/lib/server/tenant";
import { Product } from "../src/models/product";
import { ProductPhoto } from "../src/models/product-photo";
import { Warehouse } from "../src/models/warehouse";
import { Location } from "../src/models/location";
import { User } from "../src/models/user";
import { InventoryLevel } from "../src/models/inventory-level";
import { InventoryMovement } from "../src/models/inventory-movement";
import { InventorySession } from "../src/models/inventory-session";
import { InventorySessionLocation } from "../src/models/inventory-session-location";
import { InventoryCount } from "../src/models/inventory-count";
import { InventoryDiscrepancy } from "../src/models/inventory-discrepancy";
import { createProduct, updateProduct, getProduct } from "../src/features/products/service";
import { createWarehouse } from "../src/features/warehouses/service";
import { createLocation, updateLocation, getLocation } from "../src/features/locations/service";
import { listStock, getStockPair, listMovements, placeProduct, registerStockMovement } from "../src/features/inventory/service";
import { correctStockForTest as correctStock } from "./helpers/stock";
import { testInventorySignature } from "./helpers/inventory-signature";
import { startInventory, saveLocationCount, finishInventory } from "../src/features/inventory/sessions";
import { getDashboard } from "../src/features/dashboard/service";
import { getDashboardActivity } from "../src/features/dashboard/activity";
import { getWarehouseSetupState } from "../src/features/dashboard/setup-state";
import { getLocationOverview } from "../src/features/locations/location-overview-data";
import { getVerification } from "../src/features/inventory/verification";
import { getInventoryHealthSummary } from "../src/features/inventory/inventory-health";
import { listDiscrepancies, updateDiscrepancy } from "../src/features/inventory/discrepancies";
import { getInventory, listInventories } from "../src/features/inventory/session-queries";
import { startInventorySchema, saveCountSchema, finishInventorySchema } from "../src/validation/inventory-session";

let replica: MongoMemoryReplSet;
before(async () => {
  replica = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  process.env.MONGODB_URI = replica.getUri();
  process.env.MONGODB_DB = "storageviewr_counting_tests";
  await connectDb();
  for (const model of [Product, ProductPhoto, Warehouse, Location, User, InventoryLevel, InventoryMovement, InventorySession, InventorySessionLocation, InventoryCount, InventoryCountOperation, InventoryDiscrepancy]) {
    await model.createCollection(); await model.createIndexes();
  }
});
after(async () => { await (await connectDb()).disconnect(); await replica?.stop(); });
const tenant = (): TenantContext => ({ userId: new Types.ObjectId(), organizationId: new Types.ObjectId(), role: "admin" });
const status = (expected: number) => (error: unknown) => error instanceof AppError && error.status === expected;
const productInput = { name: "Arbetshandske", sku: "GLOVE-01" };
const parts = { zone: "A", shelf: "01", position: "01" };
async function fixture(quantity?: number) {
  const context = tenant();
  const product = await createProduct(context, productInput);
  const warehouse = await createWarehouse(context, { name: "Huvudlager", code: "MAIN" });
  const location = await createLocation(context, { ...parts, warehouseId: warehouse.id });
  const empty = await createLocation(context, { ...parts, position: "02", warehouseId: warehouse.id });
  const pair = { productId: product.id, locationId: location.id };
  if (quantity !== undefined) await correctStock(context, { ...pair, quantity, expectedVersion: null, reason: "Inleverans" });
  const inventory = await startInventory(context, { name: "September", warehouseId: warehouse.id, locationIds: [location.id, empty.id] });
  const count = (countedQuantity: number, expectedVersion: number | null = quantity === undefined ? null : 1, expectedRevision = 0) =>
    ({ expectedRevision, confirmComplete: true, confirmReplace: expectedRevision > 0, rows: [{ productId: product.id, expectedVersion, countedQuantity }] });
  const blank = { expectedRevision: 0, confirmComplete: true, rows: [] };
  return { context, product, warehouse, location, empty, pair, inventory, count, blank };
}
async function finish(f: Awaited<ReturnType<typeof fixture>>) {
  const detail = await getInventory(f.context, f.inventory.id);
  return finishInventory(f.context, f.inventory.id, {
    expectedRevision: detail.revision,
    confirmed: true,
    ...testInventorySignature,
  });
}

test("warehouse setup progresses from empty organization to an established baseline", async () => {
  const context = tenant();
  const foreign = tenant();
  assert.equal((await getWarehouseSetupState(context)).phase, "NO_WAREHOUSE");

  const warehouse = await createWarehouse(context, {
    name: "Första lagret",
    code: "START",
  });
  assert.equal((await getWarehouseSetupState(context)).phase, "NO_LOCATIONS");

  const location = await createLocation(context, {
    ...parts,
    warehouseId: warehouse.id,
  });
  const empty = await createLocation(context, {
    ...parts,
    position: "02",
    warehouseId: warehouse.id,
  });
  assert.equal((await getWarehouseSetupState(context)).phase, "NO_PRODUCTS");

  const product = await createProduct(context, {
    name: "Basprodukt",
    sku: "BASE-01",
    unitValue: "12.5000",
  });
  const unvaluedProduct = await createProduct(context, {
    name: "Reservprodukt",
    sku: "BASE-02",
  });
  await createProduct(context, { name: "Ej placerad", sku: "BASE-03" });
  let setup = await getWarehouseSetupState(context);
  assert.equal(setup.phase, "UNPLACED_PRODUCTS");
  assert.equal(setup.unplacedProductCount, 3);

  await placeProduct(context, {
    productId: product.id,
    locationId: location.id,
  });
  await placeProduct(context, {
    productId: unvaluedProduct.id,
    locationId: location.id,
  });
  setup = await getWarehouseSetupState(context);
  assert.equal(setup.phase, "READY_FOR_BASELINE");
  assert.equal(setup.placedProductCount, 2);
  assert.equal(setup.unplacedProductCount, 1);
  assert.equal((await getInventoryHealthSummary(context)).score, null);

  await assert.rejects(
    startInventory(context, {
      name: "Ofullständig baseline",
      baseline: true,
      warehouseId: warehouse.id,
      locationIds: [location.id],
    }),
    status(400),
  );

  await startInventory(context, {
    name: "Vanlig delinventering",
    warehouseId: warehouse.id,
    locationIds: [location.id],
  });
  setup = await getWarehouseSetupState(context);
  assert.equal(setup.phase, "READY_FOR_BASELINE");
  assert.equal(setup.activeInitialInventory, null);

  const emptyWarehouse = await createWarehouse(context, {
    name: "Lager utan positioner",
    code: "EMPTY",
  });
  const emptyWarehouseLocation = await createLocation(context, {
    ...parts,
    warehouseId: emptyWarehouse.id,
  });
  await assert.rejects(
    startInventory(context, {
      name: "Tom baseline",
      baseline: true,
      warehouseId: emptyWarehouse.id,
      locationIds: [emptyWarehouseLocation.id],
    }),
    status(400),
  );

  const inventory = await startInventory(context, {
    name: "Första inventeringen",
    baseline: true,
    warehouseId: warehouse.id,
    locationIds: [location.id, empty.id],
  });
  setup = await getWarehouseSetupState(context);
  assert.equal(setup.phase, "BASELINE_IN_PROGRESS");
  assert.equal(setup.activeInitialInventory?.countedLocations, 0);
  assert.equal(setup.activeInitialInventory?.totalLocations, 2);

  await saveLocationCount(context, inventory.id, location.id, {
    expectedRevision: 0,
    confirmComplete: true,
    rows: [
      {
        productId: product.id,
        expectedVersion: 1,
        countedQuantity: 24,
      },
      {
        productId: unvaluedProduct.id,
        expectedVersion: 1,
        countedQuantity: 2,
      },
    ],
  });
  let detail = await getInventory(context, inventory.id);
  assert.equal(detail.establishesBaseline, true);
  assert.equal(detail.discrepancies.length, 0);
  assert.equal(
    await InventoryDiscrepancy.countDocuments({
      organizationId: context.organizationId,
    }),
    0,
  );
  assert.equal((await getStockPair(context, {
    productId: product.id,
    locationId: location.id,
  })).quantity, 0);
  setup = await getWarehouseSetupState(context);
  assert.equal(setup.activeInitialInventory?.countedLocations, 1);

  await saveLocationCount(context, inventory.id, empty.id, {
    expectedRevision: 0,
    confirmComplete: true,
    rows: [],
  });
  detail = await getInventory(context, inventory.id);
  await finishInventory(context, inventory.id, {
    expectedRevision: detail.revision,
    confirmed: true,
    ...testInventorySignature,
  });

  assert.equal((await getStockPair(context, {
    productId: product.id,
    locationId: location.id,
  })).quantity, 24);
  setup = await getWarehouseSetupState(context);
  assert.equal(setup.phase, "BASELINE_ESTABLISHED");
  assert.equal(setup.baselineEstablished, true);
  assert.equal((await getWarehouseSetupState(foreign)).phase, "NO_WAREHOUSE");
  assert.equal((await getInventoryHealthSummary(context)).score, 100);
  const completed = await getInventory(context, inventory.id);
  assert.equal(completed.baselineSummary?.products, 2);
  assert.equal(completed.baselineSummary?.positions, 2);
  assert.equal(completed.baselineSummary?.countedUnits, "26");
  assert.equal(completed.baselineSummary?.inventoryValueUnits, "3000000");
  assert.equal(completed.baselineSummary?.productsWithoutValue, 1);
  assert.equal(
    await InventoryMovement.countDocuments({
      organizationId: context.organizationId,
      inventorySessionId: inventory.id,
      type: "INVENTORY",
    }),
    2,
  );

  const followUp = await startInventory(context, {
    name: "Kontrollinventering",
    warehouseId: warehouse.id,
    locationIds: [location.id],
  });
  await saveLocationCount(context, followUp.id, location.id, {
    expectedRevision: 0,
    confirmComplete: true,
    rows: [
      {
        productId: product.id,
        expectedVersion: 2,
        countedQuantity: 22,
      },
      {
        productId: unvaluedProduct.id,
        expectedVersion: 2,
        countedQuantity: 2,
      },
    ],
  });
  const followUpDetail = await getInventory(context, followUp.id);
  assert.equal(followUpDetail.establishesBaseline, false);
  assert.equal(followUpDetail.discrepancies.length, 1);
  assert.equal(
    await InventoryDiscrepancy.countDocuments({
      organizationId: context.organizationId,
      status: "OPEN",
    }),
    1,
  );
});

test("baseline remains in setup until every relevant warehouse has been inventoried", async () => {
  const context = tenant();
  const product = await createProduct(context, productInput);
  const firstWarehouse = await createWarehouse(context, {
    name: "Lager ett",
    code: "ONE",
  });
  const secondWarehouse = await createWarehouse(context, {
    name: "Lager två",
    code: "TWO",
  });
  const firstLocation = await createLocation(context, {
    ...parts,
    warehouseId: firstWarehouse.id,
  });
  const secondLocation = await createLocation(context, {
    ...parts,
    warehouseId: secondWarehouse.id,
  });
  await placeProduct(context, {
    productId: product.id,
    locationId: firstLocation.id,
  });
  await placeProduct(context, {
    productId: product.id,
    locationId: secondLocation.id,
  });

  for (const [warehouseId, locationId] of [
    [firstWarehouse.id, firstLocation.id],
    [secondWarehouse.id, secondLocation.id],
  ]) {
    const inventory = await startInventory(context, {
      name: "Första inventeringen",
      baseline: true,
      warehouseId,
      locationIds: [locationId],
    });
    await saveLocationCount(context, inventory.id, locationId, {
      expectedRevision: 0,
      confirmComplete: true,
      rows: [
        {
          productId: product.id,
          expectedVersion: 1,
          countedQuantity: 0,
        },
      ],
    });
    const detail = await getInventory(context, inventory.id);
    await finishInventory(context, inventory.id, {
      expectedRevision: detail.revision,
      confirmed: true,
      ...testInventorySignature,
    });
    const setup = await getWarehouseSetupState(context);
    if (warehouseId === firstWarehouse.id) {
      assert.equal(setup.phase, "READY_FOR_BASELINE");
      assert.equal(setup.baselineWarehouseCount, 1);
      assert.equal(setup.baselineWarehouseTotal, 2);
      assert.equal((await getInventoryHealthSummary(context)).score, null);
    } else {
      assert.equal(setup.phase, "BASELINE_ESTABLISHED");
      assert.equal(setup.baselineWarehouseCount, 2);
      assert.equal((await getInventoryHealthSummary(context)).score, 100);
    }
  }
});

test("counting freezes location scope, tracks empty places, preserves stock until completion and saves snapshots", async () => {
  const f = await fixture(10);
  await User.create({ _id: f.context.userId, name: "Anna Lager", email: f.context.userId + "@test.example", passwordHash: "unused" });
  await createLocation(f.context, { ...parts, position: "03", warehouseId: f.warehouse.id });
  await saveLocationCount(f.context, f.inventory.id, f.location.id, f.count(8));
  assert.equal((await getStockPair(f.context, f.pair)).quantity, 10);
  assert.equal((await getInventory(f.context, f.inventory.id)).places.length, 2);
  await assert.rejects(finish(f), status(409));
  await saveLocationCount(f.context, f.inventory.id, f.empty.id, f.blank);
  const reviewed = await getInventory(f.context, f.inventory.id);
  assert.equal(reviewed.counted, 2); assert.equal(reviewed.discrepancies[0].difference, -2);
  assert.equal(reviewed.discrepancies[0].expectedQuantity, 10);
  await finish(f);
  assert.equal((await getStockPair(f.context, f.pair)).quantity, 8);
  const completed = await getInventory(f.context, f.inventory.id);
  assert.equal(completed.completionSignerName, "Anna Lager");
  assert.ok(completed.completionSignedAt);
  assert.equal((await getStockPair(f.context, f.pair)).version, 2);
  const history = await InventoryMovement.findOne({ inventorySessionId: f.inventory.id }).lean();
  assert.equal(history?.type, "INVENTORY"); assert.equal(history?.performedByName, "Anna Lager");
  assert.equal(history?.previousQuantity, 10); assert.equal(history?.newQuantity, 8);
  const done = await getInventory(f.context, f.inventory.id);
  assert.equal(done.status, "completed"); assert.equal(done.discrepancies[0].expectedQuantity, 10);
  assert.equal(done.discrepancies[0].countedByName, "Anna Lager");
  await assert.rejects(saveLocationCount(f.context, f.inventory.id, f.location.id, f.count(7, 2, 1)), status(409));
});

test("organization and warehouse references remain isolated for all inventory operations", async () => {
  const a = await fixture(3), b = await fixture(9);
  await assert.rejects(getInventory(a.context, b.inventory.id), status(404));
  await assert.rejects(startInventory(a.context, { name: "Fel lager", warehouseId: b.warehouse.id, locationIds: [b.location.id] }), status(404));
  await assert.rejects(startInventory(a.context, { name: "Fel plats", warehouseId: a.warehouse.id, locationIds: [b.location.id] }), status(400));
  await assert.rejects(saveLocationCount(a.context, b.inventory.id, b.location.id, b.count(1)), status(404));
  await assert.rejects(saveLocationCount(a.context, a.inventory.id, b.location.id, b.blank), status(404));
  await assert.rejects(saveLocationCount(a.context, a.inventory.id, a.location.id, { ...a.count(1), rows: [{ productId: b.product.id, expectedVersion: null, countedQuantity: 1 }] }), status(400));
  await assert.rejects(finishInventory(a.context, b.inventory.id, { expectedRevision: 0, confirmed: true, ...testInventorySignature }), status(404));
  const otherWarehouse = await createWarehouse(a.context, { name: "Annat", code: "OTHER" });
  const otherPlace = await createLocation(a.context, { ...parts, warehouseId: otherWarehouse.id });
  await assert.rejects(startInventory(a.context, { name: "Fel omfattning", warehouseId: a.warehouse.id, locationIds: [otherPlace.id] }), status(400));
  assert.equal((await listInventories(a.context)).items.length, 1);
});

test("warehouse users can count but only administrators can start and finish", async () => {
  const f = await fixture(3), worker: TenantContext = { ...f.context, role: "warehouse" };
  await assert.rejects(startInventory(worker, { name: "Otillåten", warehouseId: f.warehouse.id, locationIds: [f.location.id] }), status(403));
  await saveLocationCount(worker, f.inventory.id, f.location.id, f.count(3));
  await saveLocationCount(worker, f.inventory.id, f.empty.id, f.blank);
  assert.equal((await getInventory(worker, f.inventory.id)).counted, 2);
  await assert.rejects(finishInventory(worker, f.inventory.id, { expectedRevision: 2, confirmed: true, ...testInventorySignature }), status(403));
  await finish(f);
  assert.equal(await InventoryMovement.countDocuments({ inventorySessionId: f.inventory.id }), 0);
});

test("stale versions reject counting and recount requires explicit confirmation and its own revision", async () => {
  const f = await fixture(10);
  await correctStock(f.context, { ...f.pair, quantity: 11, expectedVersion: 1, reason: "Leverans" });
  await assert.rejects(saveLocationCount(f.context, f.inventory.id, f.location.id, f.count(8)), status(409));
  assert.equal(await InventoryCount.countDocuments({ inventorySessionId: f.inventory.id }), 0);
  await saveLocationCount(f.context, f.inventory.id, f.location.id, f.count(8, 2));
  await assert.rejects(saveLocationCount(f.context, f.inventory.id, f.location.id, { ...f.count(9, 2, 1), confirmReplace: false }), status(409));
  const results = await Promise.allSettled([
    saveLocationCount(f.context, f.inventory.id, f.location.id, f.count(9, 2, 1)),
    saveLocationCount(f.context, f.inventory.id, f.location.id, f.count(7, 2, 1)),
  ]);
  assert.equal(results.filter(row => row.status === "fulfilled").length, 1);
  assert.equal(await InventoryCount.countDocuments({ inventorySessionId: f.inventory.id }), 1);
  assert.equal((await getInventory(f.context, f.inventory.id)).places[0].rows[0].expectedQuantity, 11);
});

test("changes after review block completion until recounted, including new products on an empty place", async () => {
  const f = await fixture(10);
  await saveLocationCount(f.context, f.inventory.id, f.location.id, f.count(8));
  await saveLocationCount(f.context, f.inventory.id, f.empty.id, f.blank);
  const review = await getInventory(f.context, f.inventory.id);
  await saveLocationCount(f.context, f.inventory.id, f.location.id, f.count(9, 1, 1));
  await assert.rejects(finishInventory(f.context, f.inventory.id, { expectedRevision: review.revision, confirmed: true, ...testInventorySignature }), status(409));
  await correctStock(f.context, { ...f.pair, quantity: 12, expectedVersion: 1, reason: "Leverans" });
  await assert.rejects(finish(f), status(409));
  assert.equal((await getInventory(f.context, f.inventory.id)).places[0].stale, true);
  await saveLocationCount(f.context, f.inventory.id, f.location.id, f.count(9, 2, 2));
  await correctStock(f.context, { ...f.pair, locationId: f.empty.id, quantity: 4, expectedVersion: null, reason: "Ny placering" });
  await assert.rejects(finish(f), status(409));
  assert.equal((await getInventory(f.context, f.inventory.id)).places[1].stale, true);
  await saveLocationCount(f.context, f.inventory.id, f.empty.id, { ...f.count(4, 1, 1) });
  await finish(f);
});

test("concurrent and repeated completion creates each movement once, including after deactivation", async () => {
  const f = await fixture(10);
  await saveLocationCount(f.context, f.inventory.id, f.location.id, f.count(0));
  await saveLocationCount(f.context, f.inventory.id, f.empty.id, f.blank);
  const review = await getInventory(f.context, f.inventory.id);
  const input = { expectedRevision: review.revision, confirmed: true, ...testInventorySignature };
  await Promise.all([finishInventory(f.context, f.inventory.id, input), finishInventory(f.context, f.inventory.id, input)]);
  await updateProduct(f.context, f.product.id, { ...productInput, active: false });
  await updateLocation(f.context, f.location.id, { ...parts, active: false });
  await finishInventory(f.context, f.inventory.id, input);
  assert.equal(await InventoryMovement.countDocuments({ inventorySessionId: f.inventory.id }), 1);
  assert.equal((await getStockPair(f.context, f.pair)).version, 2);
});

test("movement failure rolls back all balances and completion state", async () => {
  const f = await fixture(10);
  await saveLocationCount(f.context, f.inventory.id, f.location.id, f.count(8));
  await saveLocationCount(f.context, f.inventory.id, f.empty.id, f.count(3, null));
  const original = InventoryMovement.create.bind(InventoryMovement);
  let writes = 0;
  const failure = mock.method(InventoryMovement, "create", async (...args: Parameters<typeof InventoryMovement.create>) => {
    if (++writes === 2) throw new Error("Injected completion failure");
    return original(...args);
  });
  try { await assert.rejects(finish(f), /Injected completion failure/); }
  finally { failure.mock.restore(); }
  assert.equal((await getStockPair(f.context, f.pair)).quantity, 10);
  assert.equal((await getStockPair(f.context, { ...f.pair, locationId: f.empty.id })).version, null);
  assert.equal((await getInventory(f.context, f.inventory.id)).status, "active");
  assert.equal(await InventoryMovement.countDocuments({ inventorySessionId: f.inventory.id }), 0);
  await finish(f);
  assert.equal(await InventoryMovement.countDocuments({ inventorySessionId: f.inventory.id }), 2);
});

test("open inventories prevent deactivating empty places, zero balances and newly found counted products", async () => {
  const f = await fixture(0);
  await assert.rejects(updateLocation(f.context, f.empty.id, { ...parts, position: "02", active: false }), status(409));
  await assert.rejects(updateProduct(f.context, f.product.id, { ...productInput, active: false }), status(409));
  const extra = await createProduct(f.context, { name: "Ny produkt", sku: "EXTRA" });
  await saveLocationCount(f.context, f.inventory.id, f.empty.id, { ...f.blank, rows: [{ productId: extra.id, expectedVersion: null, countedQuantity: 0 }] });
  await assert.rejects(updateProduct(f.context, extra.id, { name: "Ny produkt", sku: "EXTRA", active: false }), status(409));
  await saveLocationCount(f.context, f.inventory.id, f.location.id, f.count(0));
  await finish(f);
  await updateProduct(f.context, extra.id, { name: "Ny produkt", sku: "EXTRA", active: false });
});

test("counting versus product deactivation never leaves an inactive product in an open count", async () => {
  const f = await fixture();
  const results = await Promise.allSettled([
    saveLocationCount(f.context, f.inventory.id, f.location.id, f.count(2)),
    updateProduct(f.context, f.product.id, { ...productInput, active: false }),
  ]);
  assert.equal(results.filter(result => result.status === "fulfilled").length, 1);
  const product = await getProduct(f.context, f.product.id);
  assert.ok(product.active || !(await InventoryCount.exists({ inventorySessionId: f.inventory.id, productId: f.product.id })));
  assert.equal((await getLocation(f.context, f.location.id)).active, true);
});

test("completion racing a stock correction either commits consistently or rejects the stale writer", async () => {
  const f = await fixture(10);
  await saveLocationCount(f.context, f.inventory.id, f.location.id, f.count(8));
  await saveLocationCount(f.context, f.inventory.id, f.empty.id, f.blank);
  const outcomes = await Promise.allSettled([
    finish(f), correctStock(f.context, { ...f.pair, quantity: 15, expectedVersion: 1, reason: "Samtidig ändring" }),
  ]);
  assert.equal(outcomes.filter(row => row.status === "fulfilled").length, 1);
  const inventory = await getInventory(f.context, f.inventory.id);
  assert.equal((await getStockPair(f.context, f.pair)).quantity, inventory.status === "completed" ? 8 : 15);
});

test("validation rejects duplicate scope, duplicate products, unsafe counts and unconfirmed saves", () => {
  const id = String(new Types.ObjectId());
  assert.equal(startInventorySchema.safeParse({ name: "Test", warehouseId: id, locationIds: [id, id] }).success, false);
  const row = { productId: id, expectedVersion: null, countedQuantity: 0 };
  const input = { expectedRevision: 0, confirmComplete: true, rows: [row] };
  for (const quantity of [-1, 1.5, Number.MAX_SAFE_INTEGER + 1, "3"]) {
    assert.equal(saveCountSchema.safeParse({ ...input, rows: [{ ...row, countedQuantity: quantity }] }).success, false);
  }
  assert.equal(saveCountSchema.safeParse({ ...input, rows: [row, row] }).success, false);
  assert.equal(saveCountSchema.safeParse({ ...input, confirmComplete: false }).success, false);
  assert.equal(saveCountSchema.safeParse({ ...input, organizationId: id }).success, false);
  assert.equal(finishInventorySchema.safeParse({ expectedRevision: 1, confirmed: true }).success, false);
  assert.equal(finishInventorySchema.safeParse({ expectedRevision: 1, confirmed: true, signerName: "A", signatureDataUrl: "data:image/png;base64,AAAA" }).success, false);
  const completion = {
    expectedRevision: 1,
    confirmed: true,
    ...testInventorySignature,
  };
  const parsed = finishInventorySchema.parse({
    ...completion,
    incomingValueEntries: [
      { label: "  HMD  ", amount: "10 000,125" },
      { label: "Nollvärde", amount: "0" },
    ],
  });
  assert.deepEqual(parsed.incomingValueEntries, [
    { label: "HMD", amountUnits: "100001250" },
    { label: "Nollvärde", amountUnits: "0" },
  ]);
  for (const incomingValueEntries of [
    [{ label: "", amount: "1" }],
    [{ label: "A".repeat(121), amount: "1" }],
    [{ label: "Fel", amount: "-1" }],
    [{ label: "Fel", amount: "inte pengar" }],
    [{ label: "Fel", amount: "1,12345" }],
    Array.from({ length: 51 }, (_, index) => ({
      label: "Post " + index,
      amount: "1",
    })),
  ]) {
    assert.equal(
      finishInventorySchema.safeParse({ ...completion, incomingValueEntries }).success,
      false,
    );
  }
});

test("scope creation racing location deactivation cannot freeze an inactive place", async () => {
  const context = tenant();
  const warehouse = await createWarehouse(context, { name: "Lager", code: "MAIN" });
  const location = await createLocation(context, { ...parts, warehouseId: warehouse.id });
  const outcomes = await Promise.allSettled([
    startInventory(context, { name: "Samtidig start", warehouseId: warehouse.id, locationIds: [location.id] }),
    updateLocation(context, location.id, { ...parts, active: false }),
  ]);
  assert.equal(outcomes.filter(row => row.status === "fulfilled").length, 1);
  const place = await getLocation(context, location.id);
  assert.ok(place.active || !(await InventorySessionLocation.exists({ organizationId: context.organizationId, locationId: location.id })));
});

test("ObjectId casing is normalized before counting and duplicate validation", async () => {
  const f = await fixture(5);
  await saveLocationCount(f.context, f.inventory.id, f.location.id, {
    ...f.count(4), rows: [{ productId: f.product.id.toUpperCase(), expectedVersion: 1, countedQuantity: 4 }],
  });
  assert.equal((await getInventory(f.context, f.inventory.id)).discrepancies[0].difference, -1);
  assert.equal(startInventorySchema.safeParse({
    name: "Dubblett", warehouseId: f.warehouse.id, locationIds: [f.location.id, f.location.id.toUpperCase()],
  }).success, false);
});

test("QR scans resolve only active scoped places and manual codes normalize within the selected warehouse", async () => {
  process.env.APP_URL = "https://storageviewr.example";
  const { resolveInventoryLocation, inventoriesForLocation } = await import("../src/features/scanner/service");
  const f = await fixture(5), other = await fixture(9);
  const worker: TenantContext = { ...f.context, role: "warehouse" };
  const qr = process.env.APP_URL + "/location/" + f.location.qrToken;
  const resolved = await resolveInventoryLocation(worker, f.inventory.id, { qr });
  assert.equal(resolved.locationId, f.location.id);
  assert.equal(resolved.place.rows[0].currentQuantity, 5);
  assert.equal((await resolveInventoryLocation(worker, f.inventory.id, { code: " a-1-1 " })).locationId, f.location.id);
  await assert.rejects(resolveInventoryLocation(f.context, f.inventory.id, { qr: process.env.APP_URL + "/location/" + other.location.qrToken }), status(404));
  await assert.rejects(resolveInventoryLocation(other.context, f.inventory.id, { qr }), status(404));
  const outside = await createLocation(f.context, { ...parts, position: "03", warehouseId: f.warehouse.id });
  await assert.rejects(resolveInventoryLocation(f.context, f.inventory.id, { qr: process.env.APP_URL + "/location/" + outside.qrToken }), status(404));
  await assert.rejects(resolveInventoryLocation(f.context, f.inventory.id, { code: "A-01-03" }), status(404));
  const secondWarehouse = await createWarehouse(f.context, { name: "Annat lager", code: "SECOND" });
  const sameCode = await createLocation(f.context, { ...parts, warehouseId: secondWarehouse.id });
  await assert.rejects(resolveInventoryLocation(f.context, f.inventory.id, { qr: process.env.APP_URL + "/location/" + sameCode.qrToken }), status(404));
  assert.equal((await inventoriesForLocation(f.context, f.location.id)).length, 1);
  await startInventory(f.context, { name: "Parallell inventering", warehouseId: f.warehouse.id, locationIds: [f.location.id] });
  assert.equal((await inventoriesForLocation(f.context, f.location.id)).length, 2);
  await assert.rejects(inventoriesForLocation(other.context, f.location.id), status(404));
  await saveLocationCount(f.context, f.inventory.id, f.location.id, f.count(5));
  await saveLocationCount(f.context, f.inventory.id, f.empty.id, f.blank);
  await finish(f);
  await assert.rejects(resolveInventoryLocation(f.context, f.inventory.id, { qr }), status(409));
  assert.equal((await inventoriesForLocation(f.context, f.location.id)).length, 1);
});

test("QR parsing rejects arbitrary destinations, malformed tokens and ambiguous requests", async () => {
  process.env.APP_URL = "https://storageviewr.example";
  const { readLocationToken } = await import("../src/features/scanner/service");
  const { scanLocationSchema } = await import("../src/validation/scan");
  const token = "a".repeat(48);
  assert.equal(readLocationToken("/location/" + token), token);
  assert.equal(readLocationToken(process.env.APP_URL + "/location/" + token), token);
  for (const qr of ["javascript:alert(1)", "https://evil.example/location/" + token,
    "//evil.example/location/" + token, "/products/" + token, "/location/short", "/location/" + token + "?next=https://evil.example",
    "/location/" + token + "#anything", "https://user:secret@storageviewr.example/location/" + token]) {
    assert.throws(() => readLocationToken(qr), status(400));
  }
  for (const input of [{ qr: "/location/" + token, code: "A-01-01" }, { code: { $ne: null } }, { code: "A-00-01" },
    { qr: "x".repeat(2049) }, { qr: "/location/" + token, organizationId: String(new Types.ObjectId()) }]) {
    assert.equal(scanLocationSchema.safeParse(input).success, false);
  }
});

test("inventory lists separate active and completed sessions without losing place counts", async () => {
  const f = await fixture(3);
  await saveLocationCount(f.context, f.inventory.id, f.location.id, f.count(3));
  let active = await listInventories(f.context, 1, "active");
  assert.equal(active.items.length, 1);
  assert.equal(active.items[0].total, 2);
  assert.equal(active.items[0].counted, 1);
  assert.equal((await listInventories(f.context, 1, "completed")).items.length, 0);
  await saveLocationCount(f.context, f.inventory.id, f.empty.id, f.blank);
  await finish(f);
  active = await listInventories(f.context, 1, "active");
  assert.equal(active.items.length, 0);
  const completed = await listInventories({ ...f.context, role: "warehouse" }, 1, "completed");
  assert.equal(completed.items.length, 1);
  assert.equal(completed.items[0].id, f.inventory.id);
  assert.equal(completed.items[0].total, 2);
  assert.equal(completed.items[0].counted, 2);
  assert.ok(completed.items[0].completedAt);
  assert.equal((await listInventories(tenant(), 1, "completed")).items.length, 0);
  await assert.rejects(listInventories(f.context, 1, "invalid"));
});

test("inventory pagination filters before counting and sorts completed sessions by completion date", async () => {
  const context = tenant();
  const warehouseId = new Types.ObjectId();
  const rows = Array.from({ length: 21 }, (_, index) => ({
    organizationId: context.organizationId,
    warehouseId,
    warehouseName: "Testlager",
    startedBy: context.userId,
    name: "Genomförd " + index,
    status: "completed",
    startedAt: new Date(Date.UTC(2020, 0, 22 - index)),
    completedAt: new Date(Date.UTC(2020, 1, index + 1)),
  }));
  await InventorySession.insertMany([
    ...rows,
    ...Array.from({ length: 21 }, (_, index) => ({
      ...rows[index],
      name: "Pågående " + index,
      status: "active",
      completedAt: undefined,
    })),
    { ...rows[0], organizationId: new Types.ObjectId(), name: "Annat företag" },
  ]);
  for (const status of ["active", "completed"] as const) {
    const first = await listInventories(context, 1, status);
    const last = await listInventories(context, 100, status);
    assert.equal(first.total, 21);
    assert.equal(last.total, 21);
    assert.equal(first.pages, 2);
    assert.equal(first.items.length, 20);
    assert.equal(last.page, 2);
    assert.equal(last.items.length, 1);
    assert.ok([...first.items, ...last.items].every(item => item.status === status));
    assert.equal(new Set([...first.items, ...last.items].map(item => item.id)).size, 21);
    if (status === "completed") {
      assert.equal(first.items[0].name, "Genomförd 20");
      assert.equal(last.items[0].name, "Genomförd 0");
    }
  }
  assert.equal((await listInventories(context)).pages, 3);
});

test("verification derives completed physical counts, corrected versions, empty places and later changes", async () => {
  const f = await fixture(10);
  const verify = async (scope: { productId: string } | { locationId: string }) =>
    getVerification(f.context, scope, await listStock(f.context, scope));
  await saveLocationCount(f.context, f.inventory.id, f.location.id, f.count(7));
  await saveLocationCount(f.context, f.inventory.id, f.empty.id, f.blank);
  assert.equal((await verify({ productId: f.product.id })).state, "never");
  await finish(f);
  const product = await verify({ productId: f.product.id });
  assert.equal(product.state, "verified");
  assert.equal(product.checked, 1);
  assert.equal(product.corrections, 1);
  assert.equal((await verify({ locationId: f.empty.id })).state, "verified");
  assert.equal((await verify({ locationId: f.location.id })).state, "verified");
  await correctStock(f.context, { ...f.pair, quantity: 8, expectedVersion: 2, reason: "Efter kontroll" });
  assert.equal((await verify({ productId: f.product.id })).state, "changed");
  assert.equal((await verify({ locationId: f.location.id })).state, "changed");
  const foreign = tenant();
  await assert.rejects(listStock(foreign, { productId: f.product.id }), status(404));
  assert.equal((await getVerification(foreign, { productId: f.product.id }, { items: [], total: "0" })).state, "never");
});

test("product verification requires every current placement and marks old unchanged counts for recounting", async () => {
  const f = await fixture(10);
  await saveLocationCount(f.context, f.inventory.id, f.location.id, f.count(10));
  await saveLocationCount(f.context, f.inventory.id, f.empty.id, f.blank);
  await finish(f);
  const oldDate = new Date(Date.now() - 49 * 86400000);
  await InventoryCount.collection.updateMany({ organizationId: f.context.organizationId }, { $set: { countedAt: oldDate } });
  const scope = { productId: f.product.id };
  assert.equal((await getVerification(f.context, scope, await listStock(f.context, scope))).state, "old");
  await correctStock(f.context, { productId: f.product.id, locationId: f.empty.id,
    quantity: 3, expectedVersion: null, reason: "Ny placering" });
  const partial = await getVerification(f.context, scope, await listStock(f.context, scope));
  assert.equal(partial.state, "partial");
  assert.equal(partial.checked, 1);
  assert.equal(partial.total, 2);
});

test("general scanner resolves tenant-owned QR labels and disambiguates codes across active warehouses", async () => {
  process.env.APP_URL = "https://storageviewr.example";
  const { resolveLocation } = await import("../src/features/scanner/service");
  const f = await fixture();
  const secondWarehouse = await createWarehouse(f.context, { name: "Andra lagret", code: "SECOND" });
  const second = await createLocation(f.context, { ...parts, warehouseId: secondWarehouse.id });
  const worker: TenantContext = { ...f.context, role: "warehouse" };
  const matches = await resolveLocation(worker, { code: " a-01-01 " });
  assert.equal(matches.length, 2);
  assert.deepEqual(new Set(matches.map(row => row.id)), new Set([f.location.id, second.id]));
  assert.equal((await resolveLocation(worker, { qr: process.env.APP_URL + "/location/" + f.location.qrToken }))[0].id, f.location.id);
  await assert.rejects(resolveLocation(tenant(), { qr: process.env.APP_URL + "/location/" + f.location.qrToken }), status(404));
  await assert.rejects(resolveLocation(worker, { qr: "https://evil.example/location/" + f.location.qrToken }), status(400));
});

test("dashboard prioritizes real open discrepancies and excludes unplaced products from health", async () => {
  const f = await fixture(10);
  await saveLocationCount(f.context, f.inventory.id, f.location.id, f.count(10));
  await saveLocationCount(f.context, f.inventory.id, f.empty.id, f.blank);
  await finish(f);
  const oldDate = new Date(Date.now() - 49 * 86400000);
  await InventorySessionLocation.collection.updateOne({ organizationId: f.context.organizationId, locationId: new Types.ObjectId(f.empty.id),
    inventorySessionId: new Types.ObjectId(f.inventory.id) }, { $set: { completedAt: oldDate } });
  const uncounted = await createLocation(f.context, { ...parts, position: "03", warehouseId: f.warehouse.id });
  await createProduct(f.context, { name: "Ingen placering", sku: "MISSING" });
  await fixture(99);
  const pending = await startInventory(f.context, { name: "Ny kontroll", warehouseId: f.warehouse.id, locationIds: [f.location.id] });
  await saveLocationCount(f.context, pending.id, f.location.id, f.count(12));
  const result = await getDashboard(f.context);
  assert.equal(result.insights.health.score, 0);
  assert.equal(result.insights.health.openDiscrepancies, 1);
  assert.equal(result.insights.health.productsWithoutInventory, 1);
  assert.equal(result.insights.pendingDiscrepancies, 1);
  assert.equal(result.insights.health.attentionItems[0].locationId, f.location.id);
  assert.ok(!result.insights.health.attentionItems.some(row => row.locationId === uncounted.id));
});

test("dashboard health verifies every placement, ignores active counts and separates old or changed stock", async () => {
  const f = await fixture(10);
  await saveLocationCount(f.context, f.inventory.id, f.location.id, f.count(10));
  await saveLocationCount(f.context, f.inventory.id, f.empty.id, f.blank);
  await finish(f);
  await createProduct(f.context, { name: "Inte räknad", sku: "UNCOUNTED" });
  await fixture(99);
  let dashboard = await getDashboard(f.context);
  assert.equal(dashboard.insights.health.score, 100);
  assert.equal(dashboard.insights.health.fullyVerifiedProducts, 1);
  assert.equal(dashboard.insights.health.productsWithoutInventory, 1);
  assert.ok(dashboard.activity.some(row => row.amount === "INV"));
  const worker = await getDashboard({ ...f.context, role: "warehouse" });
  assert.deepEqual(worker.insights.health, dashboard.insights.health);
  assert.ok(worker.activity.every(row => row.amount === "INV"));

  await correctStock(f.context, { ...f.pair, quantity: 11, expectedVersion: 1, reason: "Senare ändring" });
  dashboard = await getDashboard(f.context);
  assert.equal(dashboard.insights.health.score, 0);
  assert.equal(dashboard.insights.health.manualCorrections, 1);
  const recount = await startInventory(f.context, { name: "Ny kontroll", warehouseId: f.warehouse.id, locationIds: [f.location.id] });
  await saveLocationCount(f.context, recount.id, f.location.id, {
    expectedRevision: 0, confirmComplete: true, rows: [{ productId: f.product.id, expectedVersion: 2, countedQuantity: 11 }],
  });
  await finishInventory(f.context, recount.id, { confirmed: true, expectedRevision: (await getInventory(f.context, recount.id)).revision, ...testInventorySignature });
  await InventoryCount.collection.updateMany({ organizationId: f.context.organizationId, inventorySessionId: new Types.ObjectId(recount.id) },
    { $set: { countedAt: new Date(Date.now() - 91 * 86400000) } });
  dashboard = await getDashboard(f.context);
  assert.equal(dashboard.insights.health.score, 0);
  assert.equal(dashboard.insights.health.stale, 1);
  await correctStock(f.context, { productId: f.product.id, locationId: f.empty.id, quantity: 3, expectedVersion: null, reason: "Ny placering" });
  dashboard = await getDashboard(f.context);
  assert.equal(dashboard.insights.health.score, 0);
  assert.equal(dashboard.insights.health.stale, 1);
  assert.equal(dashboard.insights.health.neverCounted, 1);
});

test("investigated discrepancies stay open and do not change the current balance", async () => {
  const f = await fixture(10);
  await saveLocationCount(f.context, f.inventory.id, f.location.id, f.count(8));
  await saveLocationCount(f.context, f.inventory.id, f.empty.id, f.blank);
  const detail = await getInventory(f.context, f.inventory.id);
  await finishInventory(f.context, f.inventory.id, {
    confirmed: true,
    expectedRevision: detail.revision,
    ...testInventorySignature,
    resolutions: [{ productId: f.product.id, locationId: f.location.id, action: "INVESTIGATE" }],
  });
  assert.equal((await getStockPair(f.context, f.pair)).quantity, 10);
  const discrepancy = await InventoryDiscrepancy.findOne({ organizationId: f.context.organizationId }).lean();
  assert.equal(discrepancy?.status, "OPEN");
  const health = await getInventoryHealthSummary(f.context);
  assert.equal(health.openDiscrepancies, 1);
  assert.equal(health.attentionItems[0].reason, "OPEN_DISCREPANCY");
  const listed = await listDiscrepancies(f.context);
  assert.equal(listed.length, 1);
  assert.equal(listed[0].productName, f.product.name);
  assert.equal(listed[0].locationCode, f.location.code);
  await updateDiscrepancy(f.context, listed[0].id, { action: "INVESTIGATE", comment: "Kontrollera leveransen" });
  assert.equal((await listDiscrepancies(f.context))[0].comment, "Kontrollera leveransen");
  await assert.rejects(updateDiscrepancy(tenant(), listed[0].id, { action: "APPROVE", comment: "" }), status(404));
  await updateDiscrepancy(f.context, listed[0].id, { action: "APPROVE", comment: "Fysisk räkning bekräftad" });
  assert.equal((await getStockPair(f.context, f.pair)).quantity, 8);
  assert.equal((await InventoryDiscrepancy.findById(listed[0].id).lean())?.status, "RESOLVED");
});

test("approved discrepancies update stock, create audit history and become a new baseline", async () => {
  const f = await fixture(10);
  await saveLocationCount(f.context, f.inventory.id, f.location.id, f.count(8));
  await saveLocationCount(f.context, f.inventory.id, f.empty.id, f.blank);
  const detail = await getInventory(f.context, f.inventory.id);
  await finishInventory(f.context, f.inventory.id, {
    confirmed: true,
    expectedRevision: detail.revision,
    ...testInventorySignature,
    resolutions: [{ productId: f.product.id, locationId: f.location.id, action: "APPROVE" }],
  });
  assert.equal((await getStockPair(f.context, f.pair)).quantity, 8);
  assert.equal((await InventoryDiscrepancy.findOne({ organizationId: f.context.organizationId }).lean())?.status, "RESOLVED");
  assert.equal(await InventoryMovement.countDocuments({ organizationId: f.context.organizationId, type: "INVENTORY" }), 1);
  const health = await getInventoryHealthSummary(f.context);
  assert.equal(health.score, 100);
  assert.equal(health.verified, 1);
});

test("registered receipts preserve real position trust", async () => {
  const context = tenant();
  const product = await createProduct(context, productInput);
  const warehouse = await createWarehouse(context, { name: "Spårbart lager", code: "TRACE" });
  const location = await createLocation(context, { ...parts, warehouseId: warehouse.id });
  await correctStock(context, { productId: product.id, locationId: location.id, quantity: 20, expectedVersion: null, reason: "Startsaldo" });
  const inventory = await startInventory(context, { name: "Baslinje", warehouseId: warehouse.id, locationIds: [location.id] });
  await saveLocationCount(context, inventory.id, location.id, { expectedRevision: 0, confirmComplete: true,
    rows: [{ productId: product.id, expectedVersion: 1, countedQuantity: 20 }] });
  await finishInventory(context, inventory.id, { confirmed: true, expectedRevision: (await getInventory(context, inventory.id)).revision, ...testInventorySignature });
  await registerStockMovement(context, { type: "RECEIPT", productId: product.id, locationId: location.id,
    quantity: 5, expectedVersion: 1, reason: "Leverans" });
  const health = await getInventoryHealthSummary(context);
  assert.equal(health.score, 100);
  assert.equal(health.trustedPositions, 1);
  assert.ok(health.positions.every(row => row.reason === "VERIFIED"));
});
test("location activity scopes physical counts and stock history without duplicates or worker history access", async () => {
  const f = await fixture(10), foreign = await fixture(99);
  await saveLocationCount(f.context, f.inventory.id, f.location.id, f.count(12));
  await saveLocationCount(f.context, f.inventory.id, f.empty.id, f.blank);
  await finish(f);
  const worker: TenantContext = { ...f.context, role: "warehouse" };
  const history = await listMovements(f.context, { locationId: f.location.id });
  const activity = await getDashboardActivity(f.context, { locationId: f.location.id });
  assert.equal(activity.filter(row => row.amount === "INV").length, 1);
  assert.ok(activity.every(row => row.locationCode === f.location.code));
  assert.ok(activity.find(row => row.amount === "INV")?.href.includes("location=" + f.location.id));
  assert.deepEqual(await getDashboardActivity(f.context, { locationId: f.location.id, movements: history.items }), activity);
  const counted = await getDashboardActivity(worker, { locationId: f.location.id, movements: history.items });
  assert.equal(counted.length, 1);
  assert.equal(counted[0].amount, "INV");
  assert.ok(counted[0].href.includes(f.inventory.id));
  assert.equal((await getDashboardActivity(worker, { locationId: f.empty.id })).length, 1);
  assert.deepEqual(await getDashboardActivity({ ...foreign.context, role: "warehouse" }, { locationId: f.location.id }), []);
  await assert.rejects(getDashboardActivity(foreign.context, { locationId: f.location.id }), status(404));
  await assert.rejects(getDashboardActivity(worker, { locationId: "invalid" }));
  const pending = await startInventory(f.context, { name: "Pågående kontroll", warehouseId: f.warehouse.id, locationIds: [f.location.id] });
  await saveLocationCount(f.context, pending.id, f.location.id, f.count(13, 2));
  assert.deepEqual(await getDashboardActivity(worker, { locationId: f.location.id }), counted);
});

test("overview events group completed inventories and describe receipts and transfers without duplicate destinations", async () => {
  const f = await fixture(10);
  await saveLocationCount(f.context, f.inventory.id, f.location.id, f.count(10));
  await saveLocationCount(f.context, f.inventory.id, f.empty.id, f.blank);
  await finish(f);
  const receipt = await registerStockMovement(f.context, {
    type: "RECEIPT", productId: f.product.id, locationId: f.location.id,
    quantity: 5, expectedVersion: 1, reason: "Leverans",
  });
  assert.equal(receipt.type, "RECEIPT");
  await registerStockMovement(f.context, {
    type: "TRANSFER", productId: f.product.id,
    sourceLocationId: f.location.id, destinationLocationId: f.empty.id,
    quantity: 2, expectedSourceVersion: receipt.version, expectedDestinationVersion: null,
    reason: "Fördela material",
  });
  const items = await getDashboardActivity(f.context);
  assert.equal(items.length, 3);
  assert.deepEqual(new Set(items.map(row => row.kind)), new Set(["receipt", "transfer", "inventory"]));
  assert.equal(items.find(row => row.kind === "receipt")?.description, "GLOVE-01 – 5 st till A-01-01");
  const transfer = items.filter(row => row.kind === "transfer");
  assert.equal(transfer.length, 1);
  assert.equal(transfer[0].description, "GLOVE-01 – 2 st från A-01-01 till A-01-02");
  const completed = items.find(row => row.kind === "inventory")!;
  assert.equal(completed.title, "Inventering slutförd");
  assert.equal(completed.description, "September – Huvudlager");
  assert.equal(completed.href, "/inventories/" + f.inventory.id);
  assert.equal(completed.createdAt, (await InventorySession.findById(f.inventory.id).lean())?.completedAt?.toISOString());
  const worker = await getDashboardActivity({ ...f.context, role: "warehouse" });
  assert.equal(worker.length, 1);
  assert.equal(worker[0].id, completed.id);
  assert.deepEqual(await getDashboardActivity(tenant()), []);
});


test("location overview uses completed tenant counts and real ledger trust, leaving unscored places unknown", async () => {
  const f = await fixture(10);
  await saveLocationCount(f.context, f.inventory.id, f.location.id, f.count(10));
  await saveLocationCount(f.context, f.inventory.id, f.empty.id, f.blank);
  const pending = await getLocationOverview(f.context);
  assert.ok(pending.every(row => row.lastCountedAt === null && !row.verified));
  await finish(f);
  const completed = await getLocationOverview(f.context, f.warehouse.id);
  const occupied = completed.find(row => row.id === f.location.id)!;
  const empty = completed.find(row => row.id === f.empty.id)!;
  assert.equal(occupied.verified, true);
  assert.equal(occupied.healthScore, 100);
  assert.ok(occupied.lastCountedAt);
  assert.equal(empty.verified, true);
  assert.equal(empty.healthScore, null);
  assert.ok(empty.lastCountedAt);
  const never = await createLocation(f.context, { warehouseId: f.warehouse.id, zone: "B", shelf: "02", position: "01" });
  const neverCounted = (await getLocationOverview(f.context)).find(row => row.id === never.id)!;
  assert.equal(neverCounted.lastCountedAt, null);
  assert.equal(neverCounted.healthScore, null);
  assert.equal(neverCounted.verified, false);
  await correctStock(f.context, { ...f.pair, quantity: 11, expectedVersion: 1, reason: "Manuell korrigering" });
  const changed = (await getLocationOverview(f.context)).find(row => row.id === f.location.id)!;
  assert.equal(changed.verified, false);
  assert.equal(changed.healthScore, 0);
  assert.equal(changed.lastCountedAt, occupied.lastCountedAt);
  const oldDate = new Date(Date.now() - 40 * 86_400_000);
  await InventorySessionLocation.updateOne({ organizationId: f.context.organizationId, locationId: f.empty.id }, { $set: { completedAt: oldDate } });
  const staleEmpty = (await getLocationOverview(f.context)).find(row => row.id === f.empty.id)!;
  assert.equal(staleEmpty.verified, false);
  assert.equal(staleEmpty.healthScore, null);
  assert.equal(staleEmpty.lastCountedAt, oldDate.toISOString());
  assert.deepEqual(await getLocationOverview(tenant()), []);
  assert.deepEqual(await getLocationOverview(tenant(), f.warehouse.id), []);
  await updateLocation(f.context, never.id, { zone: "B", shelf: "02", position: "01", active: false });
  assert.ok((await getLocationOverview({ ...f.context, role: "warehouse" })).every(row => row.active && row.id !== never.id));
});


test("targeted verification matches full-detail snapshots without returning other places or totals", async () => {
  const { resolveInventoryLocation } = await import("../src/features/scanner/service");
  const f = await fixture(5);
  async function same(locationId = f.location.id) {
    const result = await resolveInventoryLocation(f.context, f.inventory.id, {
      code: locationId === f.location.id ? "A-01-01" : f.empty.code, locationId,
    });
    const detail = await getInventory(f.context, f.inventory.id);
    assert.deepEqual(Object.keys(result).sort(), ["inventoryId", "inventoryRevision", "locationId", "place"]);
    assert.equal(result.inventoryId, detail.id);
    assert.equal(result.inventoryRevision, detail.revision);
    assert.deepEqual(result.place, detail.places.find(place => place.id === locationId));
    return result.place;
  }
  assert.equal((await same()).rows[0].countedQuantity, null);
  assert.deepEqual((await same(f.empty.id)).rows, []);
  await saveLocationCount(f.context, f.inventory.id, f.location.id, f.count(4));
  await saveLocationCount(f.context, f.inventory.id, f.empty.id, f.blank);
  assert.equal((await same()).rows[0].countedQuantity, 4);
  assert.equal((await same(f.empty.id)).status, "counted");
  await updateProduct(f.context, f.product.id, { ...productInput, name: "Nytt produktnamn", active: true });
  const saved = await same();
  assert.equal(saved.rows[0].productName, productInput.name);
  await correctStock(f.context, { ...f.pair, quantity: 8, expectedVersion: 1, reason: "Efter räkning" });
  const stale = await same();
  assert.equal(stale.stale, true);
  assert.equal(stale.rows[0].expectedVersion, 1);
  assert.equal(stale.rows[0].currentVersion, 2);
  assert.equal(stale.rows[0].expectedQuantity, 5);
  assert.equal(stale.rows[0].currentQuantity, 8);
  // Simulate legacy/inconsistent active flags to preserve the established stale semantics.
  await Product.updateOne({ _id: f.product.id }, { $set: { active: false } });
  const inactive = await same();
  assert.equal(inactive.rows[0].currentVersion, null);
  assert.equal(inactive.rows[0].countedQuantity, 4);
  assert.equal(inactive.stale, true);
});

test("targeted verification retains scope identity and rejects wrong, inactive and cross-tenant references", async () => {
  const { resolveInventoryLocation } = await import("../src/features/scanner/service");
  const f = await fixture(5);
  await assert.rejects(resolveInventoryLocation(f.context, f.inventory.id, { code: f.location.code, locationId: f.empty.id }),
    (error: unknown) => error instanceof AppError && error.code === "WRONG_LOCATION");
  await updateLocation(f.context, f.location.id, { ...parts, position: "09", active: true });
  const qr = "/location/"+f.location.qrToken;
  const renamed = await resolveInventoryLocation(f.context, f.inventory.id, { qr, locationId: f.location.id });
  assert.equal(renamed.place.code, f.location.code); // Frozen scope code, not the current label.
  await Location.updateOne({ _id: f.location.id }, { $set: { active: false } });
  await assert.rejects(resolveInventoryLocation(f.context, f.inventory.id, { qr }), status(404));
  await Location.updateOne({ _id: f.location.id }, { $set: { active: true } });
  await Warehouse.updateOne({ _id: f.warehouse.id }, { $set: { active: false } });
  await assert.rejects(resolveInventoryLocation(f.context, f.inventory.id, { qr }), status(404));
  await Warehouse.updateOne({ _id: f.warehouse.id }, { $set: { organizationId: new Types.ObjectId(), active: true } });
  await assert.rejects(resolveInventoryLocation(f.context, f.inventory.id, { qr }), status(404));
});

test("targeted verification uses one snapshot even when another count commits between its reads", async () => {
  const { resolveInventoryLocation } = await import("../src/features/scanner/service");
  const f = await fixture(5);
  const before = await resolveInventoryLocation(f.context, f.inventory.id, { code: f.location.code });
  const original = InventoryCount.find.bind(InventoryCount);
  let committed = false;
  const interception = mock.method(InventoryCount, "find", (...args: Parameters<typeof InventoryCount.find>) => {
    const query = original(...args);
    const execute = query.exec.bind(query);
    query.exec = async (...execArgs: Parameters<typeof query.exec>) => {
      if (!committed) {
        committed = true;
        await saveLocationCount(f.context, f.inventory.id, f.location.id, f.count(4));
      }
      return execute(...execArgs);
    };
    return query;
  });
  try {
    const during = await resolveInventoryLocation(f.context, f.inventory.id, { code: f.location.code });
    assert.equal(committed, true);
    assert.deepEqual(during, before);
  } finally { interception.mock.restore(); }
  const after = await resolveInventoryLocation(f.context, f.inventory.id, { code: f.location.code });
  assert.equal(after.inventoryRevision, before.inventoryRevision+1);
  assert.equal(after.place.revision, before.place.revision+1);
  assert.equal(after.place.rows[0].countedQuantity, 4);
});

test("targeted verification preserves drafts while stock-version and concurrent-count conflicts still reject stale saves", async () => {
  const { resolveInventoryLocation } = await import("../src/features/scanner/service");
  const { createCountRows, mergeRefreshedCountRows } = await import("../src/features/inventory/count-place-state");
  const f = await fixture(5);
  const verified = await resolveInventoryLocation(f.context, f.inventory.id, { code: f.location.code });
  const draft = createCountRows(verified.place);
  draft[0].edited = true;
  draft[0].value = "0";
  await correctStock(f.context, { ...f.pair, quantity: 9, expectedVersion: 1, reason: "Under räkning" });
  await assert.rejects(saveLocationCount(f.context, f.inventory.id, f.location.id, f.count(0, 1)), status(409));
  const rescanned = await resolveInventoryLocation(f.context, f.inventory.id, { code: f.location.code });
  const merged = mergeRefreshedCountRows(draft, rescanned.place);
  assert.equal(merged[0].value, "0");
  assert.equal(merged[0].currentVersion, 2);
  assert.equal(merged[0].currentQuantity, 9);
  await saveLocationCount(f.context, f.inventory.id, f.location.id, f.count(8, 2));
  await assert.rejects(saveLocationCount(f.context, f.inventory.id, f.location.id, f.count(0, 2, rescanned.place.revision)), status(409));
  const latest = await resolveInventoryLocation(f.context, f.inventory.id, { code: f.location.code });
  assert.equal(latest.place.rows[0].countedQuantity, 8);
  // A prefilled field is not an edit, even when it contains an old count.
  for (const countedQuantity of [null, 5]) {
    const old = createCountRows({ ...latest.place, rows: [{ ...latest.place.rows[0], countedQuantity }] });
    const refreshed = mergeRefreshedCountRows(old, latest.place);
    assert.equal(refreshed[0].value, "8");
    assert.equal(refreshed[0].edited, false);
    assert.equal(mergeRefreshedCountRows(old, {...latest.place, rows: []}).length, 0);
  }
  for (const value of ["", "0", "17"]) {
    merged[0].value = value;
    assert.equal(mergeRefreshedCountRows(merged, latest.place)[0].value, value);
  }
  await saveLocationCount(f.context, f.inventory.id, f.location.id, f.count(0, 2, latest.place.revision));
  assert.equal((await getInventory(f.context, f.inventory.id)).places[0].rows[0].countedQuantity, 0);
});

// 3B: receipts prove this operation, independently of later counts and quantities.
test("compact writes fail before mutation when the unique operation index is missing",async t => {
  const f=await fixture(10);
  const indexes=mock.method(InventoryCountOperation.collection,"indexes",async()=>[]);
  t.after(()=>indexes.mock.restore());
  await assert.rejects(saveLocationCount(f.context,f.inventory.id,f.location.id,f.count(10),randomUUID()),error=>error instanceof AppError && error.code === "COUNT_INDEX_REQUIRED");
  assert.equal((await getInventory(f.context,f.inventory.id)).revision,0);
  assert.equal(await InventoryCount.countDocuments({inventorySessionId:f.inventory.id}),0);
});
test("compact count receipt matches full place, progress, empty place and recount", async () => {
  const f = await fixture(10);
  const first = await saveLocationCount(f.context,f.inventory.id,f.location.id,f.count(10),randomUUID()) as CountSaved;
  assert.deepEqual(first.place,(await getInventory(f.context,f.inventory.id)).places.find(row=>row.id === f.location.id));
  assert.deepEqual(first.progress,{ counted:1,total:2 });
  assert.equal(first.inventoryRevision,1);
  const blank = await saveLocationCount(f.context,f.inventory.id,f.empty.id,f.blank,randomUUID()) as CountSaved;
  assert.deepEqual(blank.place.rows,[]);
  assert.deepEqual(blank.progress,{counted:2,total:2});
  const recount = await saveLocationCount(f.context,f.inventory.id,f.location.id,f.count(11,1,1),randomUUID()) as CountSaved;
  assert.deepEqual(recount.progress,{counted:2,total:2});
  assert.equal(recount.place.revision,2);
});
test("operation replay and concurrent double submission mutate only once", async () => {
  const f = await fixture(10), operation = randomUUID();
  const input = f.count(9);
  const results = await Promise.all([saveLocationCount(f.context,f.inventory.id,f.location.id,input,operation),saveLocationCount(f.context,f.inventory.id,f.location.id,input,operation)]);
  assert.deepEqual(results[0],results[1]);
  assert.equal((await getInventory(f.context,f.inventory.id)).revision,1);
  assert.equal(await InventoryCountOperation.countDocuments({inventorySessionId:f.inventory.id}),1);
  await assert.rejects(saveLocationCount(f.context,f.inventory.id,f.location.id,f.count(8),operation),status(409));
});
test("lost-response recovery returns the original receipt even after another recount",async () => {
  const f = await fixture(10), operation = randomUUID();
  const first = await saveLocationCount(f.context,f.inventory.id,f.location.id,f.count(8),operation);
  await saveLocationCount(f.context,f.inventory.id,f.location.id,f.count(7,1,1),randomUUID());
  assert.deepEqual(await recoverLocationCount(f.context,f.inventory.id,f.location.id,operation),{outcome:"saved",result:first});
  await assert.rejects(recoverLocationCount({...f.context,userId:new Types.ObjectId()},f.inventory.id,f.location.id,operation),status(404));
  await assert.rejects(recoverLocationCount(tenant(),f.inventory.id,f.location.id,operation),status(404));
  await assert.rejects(recoverLocationCount(f.context,f.inventory.id,f.empty.id,operation),status(404));
});
test("recovery fences absent operations and prevents delayed writes",async () => {
  const f = await fixture(10), operation = randomUUID();
  assert.deepEqual(await recoverLocationCount(f.context,f.inventory.id,f.location.id,operation),{outcome:"not_saved"});
  await assert.rejects(saveLocationCount(f.context,f.inventory.id,f.location.id,f.count(9),operation),status(409));
  const detail = await getInventory(f.context,f.inventory.id);
  assert.equal(detail.revision,0); assert.equal(detail.counted,0);
});
test("concurrent locations return serialized authoritative progress",async () => {
  const f = await fixture(10);
  const results = await Promise.all([saveLocationCount(f.context,f.inventory.id,f.location.id,f.count(10),randomUUID()),saveLocationCount({...f.context,userId:new Types.ObjectId()},f.inventory.id,f.empty.id,f.blank,randomUUID())]) as CountSaved[];
  results.sort((a,b)=>a.inventoryRevision-b.inventoryRevision);
  assert.deepEqual(results.map(row=>row.progress.counted),[1,2]);
  assert.deepEqual(results.map(row=>row.inventoryRevision),[1,2]);
  assert.equal((await getInventory(f.context,f.inventory.id)).counted,2);
});
test("partial saves never imply all cached place rows are fresh and old GETs cannot regress state",async () => {
  const f = await fixture(10), initial = await getInventory(f.context,f.inventory.id);
  const first = await saveLocationCount(f.context,f.inventory.id,f.location.id,f.count(10),randomUUID()) as CountSaved;
  const second = await saveLocationCount(f.context,f.inventory.id,f.empty.id,f.blank,randomUUID()) as CountSaved;
  let state = applyCountSaved(initialWorkspace(initial),second,2);
  assert.equal(state.data.counted,2);
  assert.deepEqual(state.uncertainPlaces,[f.location.id]);
  assert.equal(state.fullRevision,0);
  assert.equal(applyFullRead(state,initial,3),state);
  state = applyCountSaved(state,first,1);
  assert.equal(state.data.counted,2);
  assert.equal(state.data.revision,2);
  assert.deepEqual(state.uncertainPlaces,[]);
  const full = await getInventory(f.context,f.inventory.id);
  const fresh = applyFullRead(state,full,4);
  assert.equal(fresh.fullRevision,2);
  assert.equal(applyFullRead(fresh,full,3),fresh);
  assert.deepEqual(applyCountSaved(fresh,first,1).data,fresh.data);
});

test("recovery racing an in-flight transaction either proves commit or rolls back every write",async t => {
  const f = await fixture(10), operation = randomUUID();
  let reached!: () => void, release!: () => void;
  const barrier = new Promise<void>(resolve=>{release=resolve;});
  const started = new Promise<void>(resolve=>{reached=resolve;});
  // Pause the final receipt write, after counts/scope have been changed but before commit.
  const create = InventoryCountOperation.create.bind(InventoryCountOperation);
  const stub = mock.method(InventoryCountOperation,"create",async (...args: Parameters<typeof create>) => { reached(); await barrier; return create(...args); });
  t.after(()=>stub.mock.restore());
  const saving = saveLocationCount(f.context,f.inventory.id,f.location.id,f.count(9),operation);
  const rejected = assert.rejects(saving,status(409));
  await started;
  try { assert.deepEqual(await recoverLocationCount(f.context,f.inventory.id,f.location.id,operation),{outcome:"not_saved"}); }
  finally { release(); }
  await rejected;
  assert.equal((await getInventory(f.context,f.inventory.id)).revision,0);
  assert.equal(await InventoryCount.countDocuments({inventorySessionId:f.inventory.id}),0);
  assert.equal(await InventoryDiscrepancy.countDocuments({inventorySessionId:f.inventory.id}),0);
});

test("same-revision stock refresh is not overwritten by an older count acknowledgment or GET",async () => {
  const f=await fixture(10);
  const ack=await saveLocationCount(f.context,f.inventory.id,f.location.id,f.count(10),randomUUID()) as CountSaved;
  const before=await getInventory(f.context,f.inventory.id);
  await correctStock(f.context,{...f.pair,quantity:11,expectedVersion:1,reason:"Concurrent stock"});
  const after=await getInventory(f.context,f.inventory.id);
  assert.equal(after.revision,before.revision);
  const fresh=applyFullRead(initialWorkspace(before),after,3);
  assert.equal(fresh.data.places.find(row=>row.id === f.location.id)!.stale,true);
  assert.equal(applyFullRead(fresh,before,2),fresh);
  assert.deepEqual(applyCountSaved(fresh,ack,1).data,fresh.data);
});

test("malformed and foreign acknowledgments cannot prove this operation",async()=>{
  const f=await fixture(10),operation=randomUUID();
  const ack=await saveLocationCount(f.context,f.inventory.id,f.location.id,f.count(10),operation) as CountSaved;
  assert.deepEqual(parseCountResponse(ack,f.inventory.id,f.location.id,operation),ack);
  assert.deepEqual(parseCountResponse({saved:true},f.inventory.id,f.location.id,operation),{saved:true});
  assert.equal(saveCountSchema.safeParse({...f.count(10),operationId:operation}).success,false,"legacy strict schemas reject the v1 discriminator before mutation");
  for(const value of [null,{}, {saved:false}, {...ack,operationId:randomUUID()}, {...ack,place:{...ack.place,rows:null}}, {...ack,progress:{counted:2,total:2}}])
    assert.throws(()=>parseCountResponse(value,f.inventory.id,f.location.id,operation));
});
