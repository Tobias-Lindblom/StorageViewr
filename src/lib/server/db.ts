import "server-only";
import mongoose from "mongoose";
import { startDatabaseCommand } from "./request-performance";

const cache = globalThis as typeof globalThis & {
  mongoosePromise?: Promise<typeof mongoose>;
};
export async function connectDb() {
  if (!process.env.MONGODB_URI || !process.env.MONGODB_DB) {
    throw new Error("MONGODB_URI och MONGODB_DB måste konfigureras.");
  }
  if (!cache.mongoosePromise) {
    cache.mongoosePromise = mongoose
      .connect(process.env.MONGODB_URI, {
        dbName: process.env.MONGODB_DB,
        monitorCommands: process.env.PERFORMANCE_LOGGING === "1",
        autoIndex: false,
        bufferCommands: false,
        serverSelectionTimeoutMS: 5000,
      })
      .then((db) => {
        if (process.env.PERFORMANCE_LOGGING === "1") {
          const pending = new Map<number, () => void>();
          const client = db.connection.getClient();
          client.on("commandStarted", (event) => {
            const finish = startDatabaseCommand();
            // Bound retained callbacks even if an interrupted command never emits completion.
            if (pending.size >= 1024) pending.delete(pending.keys().next().value!);
            if (finish) pending.set(event.requestId, finish);
          });
          const complete = (event: { requestId: number }) => {
            pending.get(event.requestId)?.();
            pending.delete(event.requestId);
          };
          client.on("commandSucceeded", complete);
          client.on("commandFailed", complete);
        }
        return db;
      })
      .catch((error: unknown) => {
        cache.mongoosePromise = undefined;
        throw error;
      });
  }
  return cache.mongoosePromise;
}
