import mongoose from "mongoose";
import { connectDb } from "../src/lib/server/db";
import { hashPassword } from "../src/lib/server/password";
import { User } from "../src/models/user";
import { interactionEmail, interactionPassword } from "../tests/fixtures/interaction-users";
async function main() {
  const uri = new URL(process.env.MONGODB_URI || "http://invalid");
  if (process.env.STORAGEVIEWR_OWNED_TEST_DB !== "1" || uri.protocol !== "mongodb:" || uri.hostname !== "127.0.0.1" ||
    !["storageviewr-e2e", "storageviewr-mobile-synthetic"].includes(process.env.MONGODB_DB || ""))
    throw new Error("Synthetic users require the launcher's owned loopback database.");
  try {
    await connectDb(); const passwordHash = await hashPassword(interactionPassword);
    await User.insertMany(Array.from({ length: 8 }, (_, index) => ({ email: interactionEmail(index), name: "Touch test", passwordHash })));
  } finally { await mongoose.disconnect(); }
}
void main().catch(() => { console.error("Synthetic account setup failed"); process.exitCode = 1; });
