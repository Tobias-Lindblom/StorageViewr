"use client";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { afterClientPaint, startClientTiming } from "@/lib/client-performance";
import { AppIcon } from "@/components/app-icon";
import { MaterialArrow } from "@/components/material-arrow";
import { InventoryScanner } from "@/features/scanner/inventory-scanner";
import { clientApi } from "@/lib/client-api";
import type { InventoryPlace } from "./session-queries";
import {
  createCountRows,
  mergeRefreshedCountRows,
  type CountRow,
  type ProductChoice,
} from "./count-place-state";

export function CountPlace({
  scannerActive,
  inventoryId,
  place,
  verified,
  onVerified,
  onCancel,
  draft,
  onDraft,
  saveState,
  onSave,
  onRecover,
  onVerifiedSnapshot,
}: {
  scannerActive: boolean;
  inventoryId: string;
  place: InventoryPlace;
  verified: boolean;
  onVerified: () => void;
  onCancel: () => void;
  draft?: { rows: CountRow[]; snapshot: InventoryPlace };
  onDraft: (draft: { rows: CountRow[]; snapshot: InventoryPlace }) => void;
  saveState?: { state: "saving" | "checking" | "unknown" | "failed" | "conflict"; error?: string };
  onSave: (input: unknown) => Promise<void>;
  onRecover: () => Promise<void>;
  onVerifiedSnapshot: () => void;
}) {
  const countHeading = useRef<HTMLHeadingElement>(null);
  const [rows, setRows] = useState<CountRow[]>(() => draft?.rows ?? createCountRows(place));
  const [snapshot, setSnapshot] = useState(draft?.snapshot ?? place);
  const [scanning, setScanning] = useState(() => !verified);
  useLayoutEffect(() => {
    if (!scanning) countHeading.current?.focus({ preventScroll: true });
  }, [scanning]);
  const [confirmed, setConfirmed] = useState(false);
  const [replace, setReplace] = useState(false);
  const [localBusy, setBusy] = useState(false);
  const busy = localBusy || saveState?.state === "saving" || saveState?.state === "checking";
  const unknown = saveState?.state === "unknown";
  const [error, setError] = useState("");
  const conflict = saveState?.state === "conflict";
  useEffect(() => { onDraft({ rows, snapshot }); }, [rows, snapshot, onDraft]);
  const [search, setSearch] = useState("");
  const [choices, setChoices] = useState<ProductChoice[]>([]);
  const [searched, setSearched] = useState(false);
  const recount = snapshot.status === "counted";
  async function findProducts() {
    setBusy(true);
    setError("");
    try {
      const result = await clientApi<{ items: ProductChoice[] }>(
        "/api/products?" + new URLSearchParams({ q: search, status: "active" }),
        "GET",
      );
      setChoices(
        result.items.filter(
          (item) => !rows.some((row) => row.productId === item.id),
        ),
      );
      setSearched(true);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Kunde inte söka.");
    } finally {
      setBusy(false);
    }
  }
  async function addProduct(choice: ProductChoice) {
    setBusy(true);
    setError("");
    try {
      const pair = await clientApi<{
        quantity: number;
        version: number | null;
      }>(
        "/api/inventory/level?" +
          new URLSearchParams({ productId: choice.id, locationId: place.id }),
        "GET",
      );
      setRows((current) => [
        ...current,
        {
          productId: choice.id,
          productName: choice.name,
          sku: choice.sku,
          currentQuantity: pair.quantity,
          currentVersion: pair.version,
          value: "",
          edited: true,
        },
      ]);
      setChoices([]);
      setSearch("");
      setSearched(false);
      setConfirmed(false);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Kunde inte lägga till produkten.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!verified || scanning || busy || unknown) return;
    const feedback = startClientTiming("inventory.save-feedback");
    afterClientPaint(feedback);
    setError("");
    await onSave({
      expectedRevision: snapshot.revision,
      confirmReplace: replace,
      confirmComplete: confirmed,
      rows: rows.map(row => ({ productId: row.productId, expectedVersion: row.currentVersion, countedQuantity: Number(row.value) })),
    });
  }
  return (
    <>
      {scanning && (
        <div className="space-y-4">
          <button
            type="button"
            className="inline-flex min-h-11 items-center gap-2 text-sm text-accent"
            onClick={() => verified ? setScanning(false) : onCancel()}
          >
            <MaterialArrow name="back" />
            {verified ? "Tillbaka till räkningen" : "Tillbaka"}
          </button>
          <InventoryScanner
            active={scannerActive}
            inventoryId={inventoryId}
            locationId={place.id}
            locationCode={place.code}
            onResolved={(result) => {
              const latest = result.place;
              setSnapshot(latest);
              onVerified();
              setRows((current) => mergeRefreshedCountRows(current, latest));
              setConfirmed(false);
              setReplace(false);
              onVerifiedSnapshot();
              setError("");
              setScanning(false);
            }}
          />
        </div>
      )}
      {verified && (
        <form onSubmit={save} className={scanning ? "hidden" : ""}>
          <div className="notice notice-success count-verification">
            <p
              role="status"
              className="font-medium"
            >
              <AppIcon name="check" className="shrink-0" />
              Lagerplats verifierad
            </p>
            <button
              type="button"
              className="inline-flex min-h-11 shrink-0 items-center gap-2 text-sm text-accent"
              disabled={busy || unknown}
              onClick={() => setScanning(true)}
            >
              <AppIcon name="qr" />
              Skanna igen
            </button>
          </div>
          <p className="mt-4 text-sm leading-6 text-muted">
            Ange faktiskt antal för varje produkt. Saldot ändras först när hela inventeringen genomförs.
          </p>
          {snapshot.stale && (
            <p className="notice notice-warning mt-4">
              Saldot har ändrats sedan förra räkningen. Kontrollera antal mot
              aktuellt saldo nedan.
            </p>
          )}
          <fieldset disabled={busy || conflict || unknown} className="mt-6">
            <legend className="sr-only">Produkter att räkna</legend>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 ref={countHeading} tabIndex={-1} className="text-base font-semibold">Produkter</h3>
              <span className="text-xs text-muted">
                {rows.length} {rows.length === 1 ? "produkt" : "produkter"}
              </span>
            </div>
            {rows.length ? (
              <div className="count-product-list">
                {rows.map((row) => {
                  const valid =
                    row.value !== "" &&
                    Number.isSafeInteger(Number(row.value)) &&
                    Number(row.value) >= 0;
                  const difference = valid
                    ? Number(row.value) - row.currentQuantity
                    : 0;
                  return (
                    <div key={row.productId} className="count-product-row">
                      <div className="count-product-identity">
                        <p>{row.productName}</p>
                        <p>{row.sku} · Aktuellt saldo {row.currentQuantity.toLocaleString("sv-SE")} st</p>
                      </div>
                      <label>
                        Räknat antal
                        <span className="sr-only"> {row.productName}</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={Number.MAX_SAFE_INTEGER}
                          step={1}
                          required
                          value={row.value}
                          onChange={(event) => {
                            setRows((current) =>
                              current.map((item) =>
                                item.productId === row.productId
                                  ? { ...item, value: event.target.value, edited: true }
                                  : item,
                              ),
                            );
                            setConfirmed(false);
                          }}
                        />
                      </label>
                      {valid && (
                        <p
                          className={
                            "mt-2 text-xs " +
                            (difference < 0
                              ? "text-destructive"
                              : difference > 0
                                ? "text-cyan"
                                : "text-muted")
                          }
                        >
                          {difference === 0
                            ? "Ingen avvikelse"
                            : "Avvikelse " + (difference > 0 ? "+" : "") + difference.toLocaleString("sv-SE") + " st"}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="form-card text-sm leading-6 text-muted">
                Inga produkter finns registrerade här. Bekräfta att platsen är
                tom, eller lägg till en produkt du hittat.
              </p>
            )}
            <details className="group mt-4 overflow-hidden rounded-lg border border-line bg-surface">
              <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-3 px-4 text-sm text-accent">
                Lägg till hittad produkt
                <MaterialArrow name="expand" size={18} className="transition group-open:rotate-180" />
              </summary>
              <div className="border-t border-line/60 p-4">
                <label>
                  Sök produkt
                  <input
                    value={search}
                    maxLength={100}
                    placeholder="Namn eller artikelnummer"
                    onChange={(event) => {
                      setSearch(event.target.value);
                      setSearched(false);
                      setChoices([]);
                    }}
                  />
                </label>
                <button type="button" className="button-secondary mt-3 w-full" onClick={findProducts}>
                  Sök produkter
                </button>
                {choices.length > 0 && (
                  <ul className="mt-3 overflow-hidden rounded-lg border border-line bg-canvas">
                    {choices.map((choice) => (
                      <li key={choice.id} className="border-b border-line/60 last:border-0">
                        <button
                          type="button"
                          className="min-h-14 w-full px-4 py-3 text-left text-sm transition workspace-hover-row"
                          onClick={() => addProduct(choice)}
                        >
                          <span className="block font-medium">{choice.name}</span>
                          <span className="mt-1 block text-xs text-muted">{choice.sku}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {searched && (
                  <p className="mt-3 text-xs text-muted">
                    {choices.length
                      ? "Visar upp till 24 träffar. Sök mer specifikt vid behov."
                      : "Inga fler matchande produkter hittades."}
                  </p>
                )}
              </div>
            </details>
            {recount && (
              <label className="mt-4 flex min-h-13 items-start gap-3 rounded-lg border border-line bg-surface p-4 text-sm leading-6">
                <input
                  type="checkbox"
                  className="mt-1! h-4! min-h-0! w-4! shrink-0 px-0! accent-accent"
                  checked={replace}
                  onChange={(event) => setReplace(event.target.checked)}
                />
                <span>Ersätt den tidigare räkningen på den här platsen.</span>
              </label>
            )}
            <label className="mt-4 flex min-h-13 items-start gap-3 rounded-lg border border-line bg-surface p-4 text-sm leading-6">
              <input
                type="checkbox"
                className="mt-1! h-4! min-h-0! w-4! shrink-0 px-0! accent-accent"
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
              />
              <span>
                {rows.length
                  ? "Alla produkter på platsen är räknade och antalen kontrollerade."
                  : "Jag har kontrollerat att platsen är tom."}
              </span>
            </label>
          </fieldset>
          {(error || saveState?.error) && (
            <p role="alert" className="error mt-4">
              {error || saveState?.error}
            </p>
          )}
          {conflict && <button type="button" className="button-secondary mt-4 w-full" disabled={busy}
            onClick={() => setScanning(true)}>Läs in platsen igen</button>}
          {unknown && <button type="button" className="button-secondary mt-4 w-full" onClick={onRecover}>Kontrollera sparresultatet</button>}
          <div className="mt-6 border-t border-line/60 pt-5">
            <button
              className="button w-full"
              disabled={busy || unknown || conflict || !confirmed || (recount && !replace)}
            >
              {saveState?.state === "checking" ? "Kontrollerar sparresultatet…" : busy ? "Sparar…" : "Bekräfta och spara plats"}
            </button>
          </div>
        </form>
      )}
    </>
  );
}
