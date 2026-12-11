import { InventoryCountOperation } from "../src/models/inventory-count-operation";
import { InventorySession } from "../src/models/inventory-session";
import { InventorySessionLocation } from "../src/models/inventory-session-location";
import { InventoryCount } from "../src/models/inventory-count";
import { InventoryDiscrepancy } from "../src/models/inventory-discrepancy";
import { InventoryLevel } from "../src/models/inventory-level";
import { InventoryMovement } from "../src/models/inventory-movement";
import { ProductPhoto } from "../src/models/product-photo";
import { Product } from "../src/models/product";
import { Warehouse } from "../src/models/warehouse";
import { Location } from "../src/models/location";
import { connectDb } from "../src/lib/server/db";
import { User } from "../src/models/user";
import { Organization } from "../src/models/organization";
import { Membership } from "../src/models/membership";
import { Session } from "../src/models/session";
import { RateLimit } from "../src/models/rate-limit";
import { PilotRequest } from "../src/models/pilot-request";
import { OrganizationInvitation } from "../src/models/organization-invitation";

async function main() {
  const db = await connectDb();
  try {
    for (const model of [
      User,
      Organization,
      Membership,
      Session,
      RateLimit,
      PilotRequest,
      OrganizationInvitation,
      Warehouse,
      Location,
      Product,
      ProductPhoto,
      InventoryLevel,
      InventoryMovement,
      InventorySession,
      InventorySessionLocation,
      InventoryCount,
      InventoryCountOperation,
      InventoryDiscrepancy,
    ]) {
      await model.createCollection();
      await model.createIndexes();
      console.log(model.collection.name + ": index klara");
    }
  } finally { await db.disconnect(); }
}
main().catch(() => { console.error("Kunde inte skapa index. Kontrollera MongoDB-konfigurationen."); process.exitCode = 1; });
