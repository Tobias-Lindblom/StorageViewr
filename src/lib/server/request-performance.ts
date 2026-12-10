import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";

export type RequestOperation = "scanner.resolve" | "inventory.scan" | "inventory.count" | "inventory.reload";
export type RequestPhase = "auth_tenant" | "rate_limit" | "validation" | "verify" | "inventory_read" | "transaction" | "serialize";
type Measurement = { operation: RequestOperation; phases: Partial<Record<RequestPhase, number>>;
  commands: number; commandMs: number; transactionAttempts: number; responseBytes?: number };
const context = new AsyncLocalStorage<Measurement>();
const round = (value: number) => Math.round(value * 10) / 10;
export function requestPerformanceEnabled() { return Boolean(context.getStore()); }
export function recordResponseBytes(bytes: number) {
  const current = context.getStore();
  if (current) current.responseBytes = bytes;
}
export function recordTransactionAttempt() {
  const current = context.getStore();
  if (current) current.transactionAttempts++;
}
/** Called only by MongoDB command monitoring; never reads a command or reply document. */
export function startDatabaseCommand() {
  const current = context.getStore();
  if (!current) return;
  const start = performance.now();
  current.commands++;
  return () => { current.commandMs += performance.now() - start; };
}
export async function measureRequestPhase<T>(phase: RequestPhase, work: () => Promise<T>): Promise<T> {
  const current = context.getStore();
  if (!current) return work();
  const start = performance.now();
  try { return await work(); }
  finally { current.phases[phase] = (current.phases[phase] ?? 0) + performance.now() - start; }
}
export async function withPerformanceRequest(operation: RequestOperation | undefined, work: () => Promise<Response>) {
  if (process.env.PERFORMANCE_LOGGING !== "1" || !operation) return work();
  const current: Measurement = { operation, phases: {}, commands: 0, commandMs: 0, transactionAttempts: 0 };
  return context.run(current, async () => {
    const start = performance.now();
    const response = await work();
    try {
      const durationMs = round(performance.now() - start);
      const phases = Object.fromEntries(Object.entries(current.phases).map(([key, ms]) => [key, round(ms)]));
      response.headers.set("Server-Timing", ["sv_total;dur=" + durationMs,
        ...Object.entries(phases).map(([key, ms]) => "sv_" + key + ";dur=" + ms),
        "sv_db;dur=" + round(current.commandMs),
      ].join(", "));
      if (current.responseBytes !== undefined) response.headers.set("x-performance-response-bytes", String(current.responseBytes));
      console.info(JSON.stringify({ type: "request-performance", operation, status: response.status,
        durationMs, phases, databaseCommands: current.commands, databaseCommandMs: round(current.commandMs),
        transactionAttempts: current.transactionAttempts, transactionRetries: Math.max(0, current.transactionAttempts - 1),
        ...(current.responseBytes === undefined ? {} : { responseBytes: current.responseBytes }),
      }));
    } catch { /* Never turn a committed mutation into an apparent failure because diagnostics failed. */ }
    return response;
  });
}
