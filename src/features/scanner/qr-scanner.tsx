"use client";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { afterClientPaint, clientPerformanceNow, recordClientDuration, startClientTiming, type ClientTiming } from "@/lib/client-performance";

import { AppIcon } from "@/components/app-icon";

let cameraStarts = 0;
let decoderPromise: Promise<typeof import("jsqr")> | undefined;
function loadDecoder() {
  return decoderPromise ??= import("jsqr").catch(error => {
    decoderPromise = undefined;
    throw error;
  });
}

export function QrScanner({ locationCode, description, resolveCode, actionLabel = "Verifiera plats", compact = false, active = true }: {
  locationCode: string; description: string; actionLabel?: string; compact?: boolean; active?: boolean;
  resolveCode: (input: { qr: string } | { code: string }, signal: AbortSignal) => Promise<void>;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const manualInput = useRef<HTMLInputElement>(null);
  const manualId = useId();
  const [manualOpen, setManualOpen] = useState(false);
  useEffect(() => { if (manualOpen) manualInput.current?.focus({ preventScroll: true }); }, [manualOpen]);
  const stopCamera = useRef<() => void>(() => {});
  const request = useRef<AbortController | null>(null);
  const resolving = useRef(false);
  const codeReadAt = useRef<number | undefined>(undefined);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<"starting" | "scanning" | "paused">(
    "starting",
  );
  const [error, setError] = useState("");
  const [cameraIssue, setCameraIssue] = useState(false);
  const [busy, setBusy] = useState(false);
  const [identified, setIdentified] = useState(false);
  const [code, setCode] = useState("");

  async function resolve(input: { qr: string } | { code: string }) {
    if (!active || resolving.current) return;
    setIdentified("qr" in input);
    resolving.current = true;
    stopCamera.current();
    setState("paused");
    setBusy(true);
    setError("");
    setCameraIssue(false);
    const finish = startClientTiming("scanner.resolve");
    const dispatch = codeReadAt.current === undefined ? startClientTiming("scanner.code-to-request") : undefined;
    const controller = new AbortController();
    request.current = controller;
    try {
      if (codeReadAt.current !== undefined) {
        recordClientDuration("scanner.code-to-request", performance.now() - codeReadAt.current);
        codeReadAt.current = undefined;
      } else dispatch?.();
      await resolveCode(input, controller.signal);
      afterClientPaint(() => finish?.());
    } catch (error) {
      finish?.(controller.signal.aborted ? "cancelled" : "error");
      if (!controller.signal.aborted)
        setError(
          error instanceof Error
            ? error.message
            : "Platsen kunde inte öppnas. Försök igen.",
        );
    } finally {
      if (controller.signal.aborted) finish?.("cancelled");
      if (!controller.signal.aborted) {
        resolving.current = false;
        setBusy(false);
      }
    }
  }
  const onRead = useRef(resolve);
  useEffect(() => {
    onRead.current = resolve;
  });

  useEffect(() => {
    if (!active) return;
    let disposed = false;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    let decodeMs = 0, decodedFrames = 0;
    let sawFrame = false;
    let misses = 0;
    let toCode: ClientTiming | undefined;
    const toFrame = startClientTiming("scanner.first-frame");
    let decoder: ClientTiming | undefined, camera: ClientTiming | undefined;
    const element = video.current;
    function stop() {
      if (!stopped) {
        toFrame?.("cancelled"); toCode?.("cancelled");
        decoder?.("cancelled"); camera?.("cancelled");
        if (decodedFrames) recordClientDuration("scanner.decode-total", decodeMs, decodedFrames);
      }
      stopped = true;
      if (timer) clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
      if (element && element.srcObject === stream) element.srcObject = null;
    }
    stopCamera.current = stop;
    function pause() {
      stop();
      setState("paused");
    }
    function visibility() {
      if (document.hidden) pause();
    }
    window.addEventListener("pagehide", pause);
    document.addEventListener("visibilitychange", visibility);
    async function start() {
      try {
        if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
          throw new Error(
            "Kameran kräver en säker anslutning (HTTPS).",
          );
        }
        decoder = startClientTiming("scanner.decoder-load");
        const decoderReady = loadDecoder().then(module => { decoder?.(); return module; });
        camera = startClientTiming(cameraStarts === 0 ? "scanner.camera.first" : "scanner.camera.repeat");
        if (camera) cameraStarts++;
        const cameraReady = navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        }).then(async acquired => {
          camera?.();
          stream = acquired;
          // A permission request may settle after close, hide or a decoder failure.
          if (disposed || stopped || document.hidden || !element) { stop(); return; }
          element.srcObject = acquired;
          await element.play();
        });
        const [{ default: jsQR }] = await Promise.all([decoderReady, cameraReady]);
        if (disposed || stopped || !element) return;
        setCameraIssue(false);
        setState("scanning");
        const canvas = canvasRef.current ??= document.createElement("canvas");
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context)
          throw new Error(
            "Kamerabilden kunde inte läsas.",
          );
        function frame() {
          if (disposed || stopped || !element || !context) return;
          const frameStarted = performance.now();
          try {
            if (element.readyState >= 2 && element.videoWidth > 0) {
              if (!sawFrame) { sawFrame = true; toFrame?.(); toCode = startClientTiming("scanner.first-frame-to-code"); }
              // Replace one ordinary attempt, never decode twice on the same frame.
              const limit = misses === 7 ? 1280 : 960;
              const scale = Math.min(1, limit / Math.max(element.videoWidth, element.videoHeight));
              const width = Math.round(element.videoWidth * scale);
              const height = Math.round(element.videoHeight * scale);
              if (canvas.width !== width) canvas.width = width;
              if (canvas.height !== height) canvas.height = height;
              context.drawImage(element, 0, 0, canvas.width, canvas.height);
              const pixels = context.getImageData(
                0,
                0,
                canvas.width,
                canvas.height,
              );
              const decodeStart = clientPerformanceNow();
              const result = jsQR(pixels.data, pixels.width, pixels.height, {
                inversionAttempts: "dontInvert",
              });
              if (decodeStart !== undefined) { decodeMs += performance.now() - decodeStart; decodedFrames++; }
              misses = (misses + 1) % 8;
              if (result?.data) {
                codeReadAt.current = clientPerformanceNow();
                toCode?.();
                stop();
                setState("paused");
                void onRead.current({ qr: result.data });
                return;
              }
            }
            // Bound decode frequency while preserving idle time on slower devices.
            timer = setTimeout(frame, Math.max(50, 100 - (performance.now() - frameStarted)));
          } catch {
            stop();
            setState("paused");
            setCameraIssue(true);
            setError(
              "Kamerabilden kunde inte läsas. Försök starta kameran igen.",
            );
          }
        }
        frame();
      } catch (error) {
        decoder?.("error"); camera?.("error"); toFrame?.("error");
        if (disposed || stopped) return;
        stop();
        setState("paused");
        setCameraIssue(true);
        setError(
          error instanceof DOMException && error.name === "NotAllowedError"
            ? "Kameraåtkomst nekades. Tillåt kameran i webbläsarens inställningar och försök igen."
            : error instanceof DOMException &&
                (error.name === "NotFoundError" ||
                  error.name === "NotReadableError")
              ? "Ingen tillgänglig kamera hittades. Kontrollera att kameran inte används av en annan app."
              : error instanceof Error
                ? error.message
                : "Kameran kunde inte startas.",
        );
      }
    }
    if (document.hidden) pause();
    else void start();
    return () => {
      disposed = true;
      stop();
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", pause);
    };
  }, [attempt, active]);
  useEffect(
    () => () => {
      request.current?.abort();
    },
    [active],
  );

  function manual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void resolve({ code });
  }
  function retry() {
    setError(""); setCameraIssue(false); setManualOpen(false); setIdentified(false);
    setState("starting"); setAttempt(value => value + 1);
  }
  if (compact) return <div className="scanner-content">
    <div className="scanner-camera" data-state={state} data-manual={manualOpen}>
      <video ref={video} muted playsInline autoPlay aria-label="Kamera för QR-skanning" />
      {state === "scanning" && <>
        <div className="scanner-target" aria-hidden="true"><i /><i /><i /><i /></div>
        <p className="scanner-camera-hint"><AppIcon name="scan" width={20} height={20} />Håll QR-koden inom ramen</p>
      </>}
      {state !== "scanning" && <div className="scanner-camera-status" role="status">
        <AppIcon name={busy ? "location" : "camera"} width={30} height={30} />
        <strong>{busy ? identified ? "QR-kod identifierad – öppnar platsen…" : "Öppnar lagerplats…" : state === "starting" ? "Startar kameran…" :
          cameraIssue ? "Kameran är inte tillgänglig" : manualOpen ? "Ange platskoden nedan" : "Kameran är pausad"}</strong>
        {!busy && state === "paused" && <button type="button" className="scanner-retry" onClick={retry}>Starta kameran igen</button>}
      </div>}
    </div>
    {error && <p role="alert" className="scanner-error">{error}</p>}
    <button type="button" className="scanner-manual-trigger" disabled={busy}
      aria-expanded={manualOpen} aria-controls={manualId} onClick={() => {
        if (manualOpen) { retry(); return; }
        stopCamera.current(); setState("paused"); setError(""); setCameraIssue(false); setManualOpen(true);
      }}>
      <AppIcon name="keyboard" width={25} height={25} />
      <span>Ange platskod manuellt</span><AppIcon name="chevron" width={17} height={17} />
    </button>
    {manualOpen && <form id={manualId} className="scanner-manual-form" onSubmit={manual}>
      <label>Platskod<input ref={manualInput} name="locationCode" value={code} required maxLength={16}
        autoComplete="off" autoCapitalize="characters" placeholder={locationCode} spellCheck={false}
        disabled={busy} onChange={event => setCode(event.target.value)} /></label>
      <button type="submit" className="scanner-submit" disabled={busy || !code.trim()}>
        {busy ? "Öppnar lagerplats…" : actionLabel}
      </button>
    </form>}
    <p className="scanner-help"><AppIcon name="info" width={17} height={17} />Kan du inte skanna? Verifiera platsen manuellt.</p>
  </div>;
  return (
    <div>
      <p className="text-sm leading-6 text-muted">
        {description}
      </p>
      {state === "starting" || state === "scanning" ? (
        <div className="relative mt-5 aspect-[4/3] overflow-hidden rounded-xl border border-line bg-canvas">
          <video
            ref={video}
            muted
            playsInline
            autoPlay
            aria-label="Kamera för QR-skanning"
            className="h-full w-full object-cover"
          />
          {state === "scanning" ? (
            <>
              <div className="scanner-target" aria-hidden="true"><i /><i /><i /><i /></div>
              <p className="absolute inset-x-0 bottom-4 text-center text-xs font-medium text-white">
                Söker efter QR-kod…
              </p>
            </>
          ) : (
            <div className="absolute inset-0 flex items-center justify-center bg-canvas/80 p-6 text-center text-sm text-muted" role="status">
              Startar kameran…
            </div>
          )}
        </div>
      ) : (
        <div className="form-card mt-4 flex items-center gap-3" role="status">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-raised text-muted">
            <AppIcon name="camera" />
          </span>
          <div>
            <p className="text-sm font-medium">
              {busy
                ? identified ? "QR-kod identifierad – verifierar platsen…" : "Verifierar platskoden…"
                : error
                  ? cameraIssue
                    ? "Kameran är inte tillgänglig"
                    : "Verifieringen avbröts"
                  : "Kameran är pausad"}
            </p>
            {!busy && <p className="mt-1 text-xs leading-5 text-muted">Starta kameran igen eller verifiera platsen manuellt.</p>}
          </div>
        </div>
      )}
      {error && (
        <div role="alert" className="error mt-4">
          <p className="font-medium">
            {cameraIssue ? "Kunde inte använda kameran" : "Platsen kunde inte verifieras"}
          </p>
          <p className="mt-1 leading-5">{error}</p>
        </div>
      )}
      {state === "paused" && !busy && (
        <button
          type="button"
          className="button-secondary mt-4 w-full"
          onClick={() => {
            setError("");
            setCameraIssue(false);
            setState("starting");
            setAttempt((value) => value + 1);
          }}
        >
          Försök med kameran igen
        </button>
      )}
      <form onSubmit={manual} className="mt-6 border-t border-line/60 pt-5">
        <div className="mb-4">
          <h3 className="mb-1! text-base!">Verifiera manuellt</h3>
          <p className="text-xs leading-5 text-muted">Ange platskoden om QR-koden inte kan skannas.</p>
        </div>
        <label>
          Platskod
          <input
            name="locationCode"
            value={code}
            required
            maxLength={16}
            autoComplete="off"
            autoCapitalize="characters"
            placeholder={locationCode}
            spellCheck={false}
            disabled={busy}
            onChange={(event) => setCode(event.target.value)}
          />
        </label>
        <button
          className="button-secondary mt-3 w-full"
          disabled={busy || !code.trim()}
        >
          {actionLabel}
        </button>
      </form>
    </div>
  );
}
