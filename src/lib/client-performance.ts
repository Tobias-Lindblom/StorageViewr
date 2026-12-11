/** Opt-in local diagnostics. Never pass URLs, IDs, errors or business data. */
const operations = new Set([
  "scanner.open", "scanner.decoder-load", "scanner.camera.first", "scanner.camera.repeat",
  "scanner.first-frame", "scanner.first-frame-to-code", "scanner.decode-total",
  "scanner.code-to-request", "scanner.resolve", "scanner.request",
  "inventory.scan-request", "inventory.scan-to-count", "inventory.save-feedback",
  "inventory.save-request", "inventory.save-workflow", "inventory.after-save",
  "inventory.recover-request", "inventory.reload-request", "inventory.state-to-paint",
]);
export type ClientOperation =
  | "scanner.open" | "scanner.decoder-load" | "scanner.camera.first" | "scanner.camera.repeat"
  | "scanner.first-frame" | "scanner.first-frame-to-code" | "scanner.decode-total"
  | "scanner.code-to-request" | "scanner.resolve" | "scanner.request"
  | "inventory.scan-request" | "inventory.scan-to-count" | "inventory.save-feedback"
  | "inventory.save-request" | "inventory.save-workflow" | "inventory.after-save"
  | "inventory.recover-request" | "inventory.reload-request" | "inventory.state-to-paint";
export type TimingOutcome = "ok" | "error" | "cancelled";
export type ClientTiming = (outcome?: TimingOutcome, responseBytes?: number) => void;
export function clientPerformanceNow() {
  return process.env.NEXT_PUBLIC_PERFORMANCE_LOGGING === "1" && typeof performance !== "undefined"
    ? performance.now() : undefined;
}
export function recordClientDuration(operation: ClientOperation, durationMs: number, samples?: number) {
  if (clientPerformanceNow() === undefined || !operations.has(operation) || !Number.isFinite(durationMs)) return;
  try {
    console.info(JSON.stringify({ type: "client-performance", operation,
      durationMs: Math.round(Math.max(0, durationMs) * 10) / 10,
      ...(Number.isSafeInteger(samples) && samples! >= 0 ? { samples } : {}),
    }));
  } catch { /* Diagnostics must never interrupt the workflow. */ }
}
export function startClientTiming(operation: ClientOperation): ClientTiming | undefined {
  const start = clientPerformanceNow();
  if (start === undefined || !operations.has(operation)) return;
  let finished = false;
  return (outcome = "ok", responseBytes) => {
    if (finished) return;
    finished = true;
    const name = "storageviewr." + operation;
    try {
      const end = performance.now();
      try { performance.measure(name, { start, end }); } finally { performance.clearMeasures(name); }
      console.info(JSON.stringify({ type: "client-performance", operation,
        durationMs: Math.round(Math.max(0, end - start) * 10) / 10,
        outcome: outcome === "error" || outcome === "cancelled" ? outcome : "ok",
        ...(Number.isSafeInteger(responseBytes) && responseBytes! >= 0 ? { responseBytes } : {}),
      }));
    } catch { /* Unsupported timing APIs or logging must not affect application state. */ }
  };
}
/** Proxy for the first paint after React has committed. Not a physical-device usability assertion. */
export function afterClientPaint(finish: (() => void) | undefined) {
  if (!finish || process.env.NEXT_PUBLIC_PERFORMANCE_LOGGING !== "1") return () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  const frame = requestAnimationFrame(() => { timer = setTimeout(finish, 0); });
  return () => { cancelAnimationFrame(frame); clearTimeout(timer); };
}
export function performanceResponseBytes(response: Response) {
  const value = response.headers.get("x-performance-response-bytes");
  return value === null ? undefined : Number(value);
}
