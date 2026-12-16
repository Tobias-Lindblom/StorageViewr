"use client";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { forgetCount, pendingCounts, rememberCount } from "./pending-counts";
import { afterClientPaint, startClientTiming } from "@/lib/client-performance";
import { PageHeading } from "@/components/page-heading";
import { AppIcon } from "@/components/app-icon";
import { BottomSheet } from "@/components/bottom-sheet";
import { clientApi, isApiError } from "@/lib/client-api";
import type { InventoryDetail } from "./session-queries";
import { DownloadInventoryReport } from "./download-report";
import { CountPlace } from "./count-place";
import type { CountRow } from "./count-place-state";
import type { InventoryPlace } from "./session-queries";
import { newCountOperationId, parseCountResponse, COUNT_CONTRACT, COUNT_OPERATION_HEADER, COUNT_RESPONSE_HEADER, type CountResponse, type CountSaved, type CountRecovery } from "./count-contract";
import { initialWorkspace, applyFullRead, applyCountSaved, type WorkspaceState } from "./workspace-state";
class SupersededInventoryRead extends Error {}
type SaveOperation = { id: string; state: "saving" | "checking" | "unknown" | "failed" | "conflict"; error?: string; generation: number; readSequence: number; legacy?: boolean };

function restoredOperation(id: string): SaveOperation {
  return {id, state:"unknown", generation:-1, readSequence:-1,
    error:"Kontrollera den tidigare sparningen. Osparade antal lagras bara medan vyn är öppen."};
}

import { InventorySignature } from "./inventory-signature";
import { BaselineSummary } from "./baseline-summary";
import { IncomingValueEditor, type IncomingValueDraft } from "./incoming-value-editor";
import { IncomingValueSummary } from "./incoming-value-summary";
import {
  formatInventoryDate as date,
  formatInventoryNumber as number,
  inventoryDiscrepancyKey as discrepancyKey,
} from "./inventory-format";
import { CompletedInventoryPlace } from "./completed-inventory-place";

export function InventoryWorkspace({
  initial,
  recoveryScope,
  admin,
  initialLocationId,
  initialLocationVerified = false,
}: {
  initial: InventoryDetail;
  recoveryScope: string;
  admin: boolean;
  initialLocationId?: string;
  initialLocationVerified?: boolean;
}) {
  const [workspace, setWorkspace] = useState(() => initialWorkspace(initial));
  const workspaceRef = useRef(workspace);
  const data = workspace.data;
  const readSequence = useRef(0);
  const generation = useRef(0);
  const [panelGeneration,setPanelGeneration] = useState(0);
  const drafts = useRef(new Map<string, { rows: CountRow[]; snapshot: InventoryPlace }>());
  const [activeDraft,setActiveDraft] = useState<{rows:CountRow[];snapshot:InventoryPlace}>();
  const operationRef = useRef(new Map<string, SaveOperation>());
  const [operations, setOperations] = useState<Record<string, SaveOperation>>({});
  const remainingReceipts = useRef(new Map<string,string[]>());
  const [memoryOnly,setMemoryOnly] = useState(false);
  useEffect(() => {
    const pending = pendingCounts(recoveryScope, new Set(initial.places.map(place => place.id)));
    if (initial.status === "completed") {
      for (const ids of pending.values()) for (const id of ids) forgetCount(recoveryScope,id);
      return;
    }
    // Restoring never sends a request. Recovery can fence an in-flight PUT.
    let live = true;
    queueMicrotask(() => {
      if (!live) return;
      for (const [locationId, ids] of pending) {
        if (operationRef.current.has(locationId)) continue;
        const [id,...rest] = ids;
        remainingReceipts.current.set(locationId,rest);
        operationRef.current.set(locationId, restoredOperation(id));
      }
      if (pending.size) setOperations(Object.fromEntries(operationRef.current));
    });
    return () => { live = false; };
  },[initial,recoveryScope]);
  const [syncError, setSyncError] = useState("");
  const [syncing,setSyncing] = useState(false);
  const syncGeneration = useRef(0);
  const reviewSnapshot = useRef<string | null>(null);
  const finishing = useRef(false);
  function publish(next: WorkspaceState) { workspaceRef.current = next; setWorkspace(next); }
  function updateOperation(id: string, operation?: SaveOperation) {
    const previous = operationRef.current.get(id);
    if (previous && (!operation || operation.state === "failed" || operation.state === "conflict" || operation.legacy)) {
      forgetCount(recoveryScope, previous.id);
      const next = remainingReceipts.current.get(id)?.shift();
      if (next) operation = restoredOperation(next);
    }
    if (operation) operationRef.current.set(id,operation); else operationRef.current.delete(id);
    setOperations(Object.fromEntries(operationRef.current));
  }
  const [placeId, setPlaceId] = useState<string | null>(
    initial.status === "active" ? (initialLocationId ?? null) : null,
  );
  const [verifiedPlaceId, setVerifiedPlaceId] = useState<string | null>(
    initialLocationVerified ? (initialLocationId ?? null) : null,
  );
  const [closingPlace,setClosingPlace] = useState(false);
  const [review, setReview] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [signerName, setSignerName] = useState("");
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null);
  const [incomingValueEntries, setIncomingValueEntries] = useState<IncomingValueDraft[]>([]);
  const [resolutions, setResolutions] = useState<Record<string, "APPROVE" | "INVESTIGATE">>({});
  const [completion, setCompletion] = useState<"confirmed" | "unknown" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const completed = data.status === "completed";
  const unresolved = Object.values(operations).some(operation=>operation.state === "saving" || operation.state === "checking" || operation.state === "unknown");
  const ready =
    !unresolved &&
    data.counted === data.places.length &&
    !data.places.some((row) => row.stale);
  const remaining = Math.max(0, data.places.length - data.counted);
  const progress = data.places.length
    ? Math.round((data.counted / data.places.length) * 100)
    : 0;
  const allDiscrepanciesHandled = data.discrepancies.every(row =>
    Boolean(resolutions[discrepancyKey(row.productId, row.locationId)]));
  const place = data.places.find((row) => row.id === placeId);
  const openPlace = useCallback((id: string) => {
    if (finishing.current || completion) return;
    generation.current++;
    setPanelGeneration(generation.current);
    setClosingPlace(false);
    setActiveDraft(drafts.current.get(id));
    setVerifiedPlaceId(null);
    setPlaceId(id);
    setNotice("");
  }, [completion]);
  function close() {
    generation.current++;
    setPlaceId(null);
    setVerifiedPlaceId(null);
    setReview(false);

  }
  async function reload() {
    const sequence = ++readSequence.current;
    const next = await clientApi<InventoryDetail>(
      "/api/inventory/sessions/" + data.id,
      "GET",
      undefined,
      "inventory.reload-request",
    );
    const paint = startClientTiming("inventory.state-to-paint");
    const accepted = applyFullRead(workspaceRef.current,next,sequence);
    if (accepted === workspaceRef.current) throw new SupersededInventoryRead("Inventeringen har uppdaterats. Läs in den igen.");
    publish(accepted);
    afterClientPaint(paint);
    return next;
  }
  async function synchronize() {
    const current = ++syncGeneration.current;
    setSyncing(true); setSyncError("");
    try { await reload(); }
    catch (error) { if (syncGeneration.current === current && !(error instanceof SupersededInventoryRead)) setSyncError("Räkningen är sparad, men vyn kunde inte uppdateras."); }
    finally { if (syncGeneration.current === current) setSyncing(false); }
  }
  function acceptSaved(locationId: string, operation: SaveOperation, result: CountSaved | { saved: true }) {
    if (operationRef.current.get(locationId)?.id !== operation.id) return;
    const paint = startClientTiming("inventory.state-to-paint");
    if ("contract" in result) {
      publish(applyCountSaved(workspaceRef.current,result,operation.readSequence));
      syncGeneration.current++; setSyncing(false); setSyncError("");
    }
    updateOperation(locationId);
    if (generation.current === operation.generation) drafts.current.delete(locationId);
    const code = workspaceRef.current.data.places.find(row=>row.id === locationId)?.code ?? "Platsen";
    if (generation.current === operation.generation) close();
    setNotice(code+" har räknats och sparats.");
    afterClientPaint(paint);
    if (!("contract" in result)) {
      // A legacy server confirmed the mutation. Synchronization is a separate, non-blocking task.
      void synchronize();
    }
  }
  async function recover(locationId: string) {
    const operation = operationRef.current.get(locationId);
    if (!operation || operation.state !== "unknown") return;
    updateOperation(locationId,{ ...operation,state: "checking" });
    if (operation.legacy) {
      try { await reload(); } catch { /* A read cannot prove this legacy mutation. */ }
      updateOperation(locationId,{ ...operation,state: "unknown",error: "Den äldre serverns sparresultat är okänt. Senare antal eller revisioner bevisar inte den egna sparningen. Räkningen skickas inte på nytt." });
      return;
    }
    try {
      const recovery = await clientApi<CountRecovery>("/api/inventory/sessions/"+data.id+"/count/"+locationId,"POST",undefined,"inventory.recover-request",{
        timeoutMs: 15_000, headers: { [COUNT_RESPONSE_HEADER]: COUNT_CONTRACT, [COUNT_OPERATION_HEADER]: operation.id },
      });
      if (recovery.outcome === "saved") {
        const result = parseCountResponse(recovery.result,data.id,locationId,operation.id);
        if (!("contract" in result)) throw new Error("Återhämtningen saknar operationskvitto.");
        acceptSaved(locationId,operation,result);
      } else if (recovery.outcome === "not_saved") {
        const message = operation.generation < 0
          ? "Räkningen sparades inte. Verifiera platsen och ange antalen igen."
          : "Räkningen sparades inte. Dina inmatade antal finns kvar. Kontrollera dem och spara igen.";
        updateOperation(locationId,{ ...operation,state: "failed",error:message });
      }
      else throw new Error("Återhämtningens resultat är okänt.");
    } catch {
      updateOperation(locationId,{ ...operation,state: "unknown",error: "Sparresultatet är fortfarande okänt. Kontrollera anslutningen och kontrollera resultatet igen. Räkningen skickas inte på nytt." });
    }
  }
  async function savePlace(locationId: string, input: unknown) {
    const existing = operationRef.current.get(locationId);
    if (existing?.state === "saving" || existing?.state === "checking" || existing?.state === "unknown") return;
    const operation: SaveOperation = { id: newCountOperationId(),state: "saving",generation: generation.current,readSequence: ++readSequence.current };
    if (!rememberCount(recoveryScope,operation.id,locationId)) setMemoryOnly(true);
    updateOperation(locationId,operation);
    const workflow = startClientTiming("inventory.save-workflow");
    try {
      let result: CountResponse;
      try {
        result = await clientApi<CountResponse>("/api/inventory/sessions/"+data.id+"/count/"+locationId,"PUT",{...(input as object),operationId:operation.id},"inventory.save-request",{
          timeoutMs: 30_000, headers: { [COUNT_RESPONSE_HEADER]: COUNT_CONTRACT, [COUNT_OPERATION_HEADER]: operation.id },
        });
      } catch (error) {
        if (!(isApiError(error) && error.status === 400 && error.code === "VALIDATION_ERROR")) throw error;
        // Known pre-mutation schema rejection, never an unknown-outcome retry.
        operation.legacy = true;
        updateOperation(locationId,{...operation});
        result = await clientApi<CountResponse>("/api/inventory/sessions/"+data.id+"/count/"+locationId,"PUT",input,"inventory.save-request",{timeoutMs:30_000});
      }
      const afterSave = startClientTiming("inventory.after-save");
      acceptSaved(locationId,operation,parseCountResponse(result,data.id,locationId,operation.id));
      afterClientPaint(afterSave);
      afterClientPaint(workflow);
    } catch (error) {
      workflow?.("error");
      if (isApiError(error) && ((error.status >= 400 && error.status < 500 && error.status !== 408) || error.code === "COUNT_INDEX_REQUIRED")) {
        updateOperation(locationId,{ ...operation,state: error.status === 409 ? "conflict" : "failed",error: error.message });
      } else {
        updateOperation(locationId,{ ...operation,state: "unknown",error: "Sparresultatet är okänt. Kontrollerar operationen utan att skicka räkningen igen." });
        await recover(locationId);
      }
    }
  }
  async function openReview() {
    if (busy) return;
    const opened = ++generation.current;
    setBusy(true); setError(""); setConfirmed(false); setSignatureDataUrl(null); setResolutions({});
    try {
      const next = await reload();
      if (generation.current !== opened) return;
      reviewSnapshot.current = JSON.stringify(next);
      setReview(true);
    } catch (error) { if (generation.current === opened) setError(error instanceof Error ? error.message : "Kunde inte läsa inventeringen."); }
    finally { setBusy(false); }
  }
  async function checkCompletion(outcome: "confirmed" | "unknown") {
    setBusy(true);
    setError("");
    try {
      const current = await reload();
      if (current.status === "completed") {
        setCompletion(null);
        setNotice(outcome === "unknown" ? "Servern visar att inventeringen är genomförd." :
          current.establishesBaseline ? "Baseline är etablerad. Startsaldon och historik har uppdaterats." :
          "Inventeringen är genomförd. Saldon och historik har uppdaterats.");
        setSignerName("");
        setIncomingValueEntries([]);
      } else if (outcome === "unknown") {
        setCompletion(null);
        setError("Inventeringen är fortfarande öppen på servern. Kontrollera statusen och granska på nytt innan du signerar igen.");
      }
    } catch {
      // Keep the outcome visible. A failed read cannot invalidate an acknowledged completion.
      setError("Kunde inte läsa in aktuell status. Kontrollera anslutningen.");
    } finally { setBusy(false); }
  }
  async function finish() {
    if (finishing.current || completion || !ready || !review) return;
    const opened = generation.current;
    let sent = false;
    finishing.current = true;
    setBusy(true);
    setError("");
    try {
      const latest = await reload();
      if (generation.current !== opened) return;
      if (JSON.stringify(latest) !== reviewSnapshot.current) {
        reviewSnapshot.current = JSON.stringify(latest);
        setConfirmed(false); setSignatureDataUrl(null); setResolutions({});
        setError("Inventeringen har ändrats. Granska uppgifterna och signera igen.");
        return;
      }
      sent = true;
      const receipt = await clientApi<{id:string; status:string}>(
        "/api/inventory/sessions/" + data.id + "/complete",
        "POST",
        { expectedRevision: data.revision, confirmed, signerName, signatureDataUrl,
          incomingValueEntries,
          resolutions: data.discrepancies.map(row => ({
            productId: row.productId, locationId: row.locationId,
            action: resolutions[discrepancyKey(row.productId, row.locationId)],
          })) },
        undefined, {timeoutMs: 60_000},
      );
      if (receipt?.status !== "completed" || receipt.id !== data.id) throw new Error("Ogiltigt svar.");
      close();
      setSignatureDataUrl(null);
      setCompletion("confirmed");
      await checkCompletion("confirmed");
    } catch (error) {
      if (sent && !(isApiError(error) && error.status >= 400 && error.status < 500 && error.status !== 408)) {
        close();
        setConfirmed(false);
        setSignatureDataUrl(null);
        setCompletion("unknown");
        return;
      }
      setError(
        error instanceof Error
          ? error.message
          : "Kunde inte genomföra inventeringen.",
      );
      setConfirmed(false);
    } finally {
      finishing.current = false;
      setBusy(false);
    }
  }
  return (
    <article className="inventory-detail" aria-labelledby="inventory-detail-heading">
      <PageHeading title="Inventering" titleAs="p" description="Status, räkning och resultat för inventeringen."
        backHref={completed ? "/inventories/completed" : "/inventories"}
        backLabel={completed ? "Tillbaka till genomförda inventeringar" : "Tillbaka till inventeringar"} />
      <header className="inventory-detail-header">
        <span className={"inventory-detail-marker" + (completed ? " is-completed" : "")}>
          <AppIcon name={completed ? "verified" : "inventory"} width={27} height={27} />
        </span>
        <div className="inventory-detail-identity">
          <h1 id="inventory-detail-heading" ref={heading} tabIndex={-1}>{data.name}</h1>
          <p>{data.warehouseName}</p>
          <div className="inventory-detail-dates">
            <span>Startad <time dateTime={data.startedAt}>{date(data.startedAt)}</time></span>
            {data.completedAt && <span>Avslutad <time dateTime={data.completedAt}>{date(data.completedAt)}</time></span>}
          </div>
        </div>
        <span className={"inventory-card-status" + (completed ? " is-completed" : "")}>
          {completed ? "Genomförd" : "Pågående"}
        </span>
      </header>
      <section className={"inventory-detail-summary" + (completed ? " is-completed" : "")} aria-label="Inventeringsstatus">
        <div className="inventory-detail-progress-top">
          <div><p>Räknade platser</p><strong>{data.counted} <span>av {data.places.length} {data.places.length === 1 ? "plats" : "platser"}</span></strong></div>
          <span>{progress}%</span>
        </div>
        <div role="progressbar" aria-label="Räknade platser" aria-valuemin={0}
          aria-valuemax={data.places.length} aria-valuenow={data.counted} className="inventory-detail-progress">
          <div style={{ width: progress + "%" }} />
        </div>
        <div className="inventory-detail-summary-meta">
          <span>{completed ? "Inventeringen är genomförd" : remaining
            ? remaining + (remaining === 1 ? " plats kvar att räkna" : " platser kvar att räkna")
            : ready ? "Alla platser är räknade" : "Räknade platser behöver kontrolleras igen"}</span>
          <span className={data.discrepancies.length ? "has-differences" : ""}>
            {data.discrepancies.length} {data.discrepancies.length === 1 ? "avvikelse" : "avvikelser"}
          </span>
        </div>
      </section>
      {!completed && <p className="inventory-detail-note">
        Lagersaldot uppdateras när inventeringen genomförs.
      </p>}
      {completed && data.completionSignerName && data.completionSignedAt && (
        <p className="inventory-detail-signed">
          <AppIcon name="check" width={17} height={17} />
          Signerad av <strong>{data.completionSignerName}</strong>
          <span>·</span>
          <time dateTime={data.completionSignedAt}>{date(data.completionSignedAt)}</time>
        </p>
      )}
      {completed && data.baselineSummary && <BaselineSummary data={data} />}
      {completed && data.incomingValueSummary && <IncomingValueSummary data={data} />}
      {!completed && data.places.some(row => row.stale) && <p className="inventory-detail-stale-note">
        Saldot har ändrats på en räknad plats. Räkna om markerade platser före slutförande.
      </p>}
      {memoryOnly && !completed && <p role="status" className="notice notice-warning mt-4">
        Webbläsaren kan inte spara kvittoreferenser. Stanna kvar i vyn tills sparningen är bekräftad.
      </p>}
      {completion && !completed && <div role="status" className="notice notice-warning mt-4">
        <p>{completion === "confirmed"
          ? "Inventeringen är genomförd. Översikten visar fortfarande tidigare uppgifter."
          : "Resultatet av avslutet är okänt. Kontrollera statusen innan du går vidare."}</p>
        <button type="button" className="button-secondary mt-2" disabled={busy}
          onClick={() => checkCompletion(completion)}>{busy ? "Hämtar status…" : "Kontrollera inventeringens status"}</button>
      </div>}
      {notice && <p role="status" className="inventory-detail-notice">{notice}</p>}
      {syncing && <p role="status" className="inventory-detail-notice">Räkningen är sparad. Synkroniserar vyn…</p>}
      {syncError && <p role="alert" className="error">{syncError} <button type="button" className="min-h-11 text-accent" onClick={() => { void reload().then(()=>setSyncError("")).catch(()=>setSyncError("Räkningen är sparad, men vyn kunde inte uppdateras.")); }}>Försök uppdatera vyn igen</button></p>}
      {error && !review && <p role="alert" className="error">{error}</p>}
      <section className="inventory-detail-places" aria-labelledby="inventory-places-heading">
        <div className="product-section-heading">
          <h2 id="inventory-places-heading">Lagerplatser ({data.places.length})</h2>
        </div>
        <ul className="inventory-place-list">
          {data.places.map(row => <li key={row.id}>
            {completed ? <CompletedInventoryPlace place={row} establishesBaseline={data.establishesBaseline} /> : <InventoryPlaceButton
              row={row} openPlace={openPlace} operation={operations[row.id]}
              disabled={!!completion} uncertain={workspace.uncertainPlaces.includes(row.id)} />}
            {!completed && operations[row.id]?.state === "unknown" &&
              <button type="button" className="button-secondary w-full" onClick={() => recover(row.id)}>
                Kontrollera sparresultatet för {row.code}
              </button>}
          </li>)}
        </ul>
      </section>
      {(completed || data.counted > 0) && <div className="inventory-detail-actions">
        {completed ? <DownloadInventoryReport inventoryId={data.id} className="location-inventory-action inventory-report-action" /> :
          <button type="button" className={(admin && ready ? "location-inventory-action" : "inventory-review-action-secondary") + " inventory-review-action"}
            disabled={busy || !!completion} onClick={openReview}>
            <AppIcon name="inventory" width={17} height={17} />
            {admin && ready ? "Granska och genomför" : data.discrepancies.length ? "Granska avvikelser" : "Granska räkningar"}
          </button>}
      </div>}
      {place && !completed && (
        <BottomSheet title={(verifiedPlaceId === place.id ? "Räkna " : "Skanna ") + place.code} onClosing={() => setClosingPlace(true)} onClose={close}>
          <CountPlace
            scannerActive={!closingPlace}
            key={place.id + ":" + panelGeneration}
            inventoryId={data.id}
            place={place}
            verified={verifiedPlaceId === place.id}
            onVerified={() => setVerifiedPlaceId(place.id)}
            onCancel={close}
            draft={activeDraft}
            onDraft={draft => { drafts.current.set(place.id,draft); }}
            saveState={operations[place.id]}
            onSave={input => savePlace(place.id,input)}
            onRecover={() => recover(place.id)}
            onVerifiedSnapshot={() => {
              const operation = operationRef.current.get(place.id);
              if (operation?.state === "conflict" || operation?.state === "failed") updateOperation(place.id);
            }}
          />
        </BottomSheet>
      )}
      {review && !completed && <BottomSheet title="Granska inventering" onClose={close}
        footer={admin ? <>
          {error && <div role="alert" className="error mb-3">
            <p>{error}</p>
            <button type="button" className="mt-2 min-h-11 text-cyan" onClick={async () => {
              try { const next = await reload(); reviewSnapshot.current = JSON.stringify(next); setConfirmed(false); setSignatureDataUrl(null); setResolutions({}); setError(""); }
              catch { setError("Kunde inte läsa in inventeringen. Försök igen."); }
            }}>Läs in inventeringen igen</button>
          </div>}
          <button type="button" className="button w-full"
            disabled={!ready || !confirmed || !allDiscrepanciesHandled || !signatureDataUrl || signerName.trim().length < 2 || busy}
            onClick={finish}>
            {busy ? "Genomför…" : "Signera och genomför"}
          </button>
        </> : undefined}>
        <div className="inventory-review-summary">
          <dl>
            <div><dt>Räknade platser</dt><dd>{data.counted} / {data.places.length}</dd></div>
            <div><dt>Avvikelser</dt><dd>{data.discrepancies.length}</dd></div>
          </dl>
          {!ready && <p>{remaining ? remaining + (remaining === 1 ? " plats återstår att räkna." : " platser återstår att räkna.")
            : unresolved ? "Kontrollera pågående eller okända sparningar före avslut." : "Saldot har ändrats. Räkna om markerade platser."}</p>}
        </div>
        {data.discrepancies.length ? <section className="inventory-review-discrepancies" aria-labelledby="review-discrepancies-heading">
          <h3 id="review-discrepancies-heading">Avvikelser</h3>
          <ul>{data.discrepancies.map(row => <li key={row.locationId + row.productId}>
            <div className="inventory-review-product">
              <div><p>{row.productName}</p><span>{row.locationCode} · SKU {row.sku}</span></div>
              <strong className={row.difference! < 0 ? "is-negative" : "is-positive"}>
                {row.difference! > 0 ? "+" : ""}{number(row.difference!)} st
              </strong>
            </div>
            <p className="inventory-review-quantities">Förväntat {number(row.expectedQuantity)} · Räknat {number(row.countedQuantity!)}</p>
            <p className="inventory-review-actor">{row.countedByName}
              {row.countedAt && " · " + new Date(row.countedAt).toLocaleString("sv-SE", {
                timeZone: "Europe/Stockholm", dateStyle: "medium", timeStyle: "short",
              })}</p>
            {row.stale && <p className="inventory-detail-stale-note">Saldot har ändrats. Räkna om platsen.</p>}
            {admin && !row.stale && <div className="inventory-discrepancy-actions" role="group" aria-label={"Hantera avvikelse för " + row.productName}>
              <button type="button" onClick={() => { setReview(false); openPlace(row.locationId); }}>
                Räkna igen
              </button>
              <button type="button" className={resolutions[discrepancyKey(row.productId, row.locationId)] === "APPROVE" ? "is-selected" : ""}
                onClick={() => setResolutions(current => ({ ...current, [discrepancyKey(row.productId, row.locationId)]: "APPROVE" }))}>
                Godkänn räknat saldo
              </button>
              <button type="button" className={resolutions[discrepancyKey(row.productId, row.locationId)] === "INVESTIGATE" ? "is-selected" : ""}
                onClick={() => setResolutions(current => ({ ...current, [discrepancyKey(row.productId, row.locationId)]: "INVESTIGATE" }))}>
                Markera för utredning
              </button>
            </div>}
          </li>)}</ul>
        </section> : <div className="inventory-review-no-differences">
          <AppIcon name="verified" width={23} height={23} />
          <div><p>{data.establishesBaseline ? "Startsaldon redo" : "Inga avvikelser"}</p><span>{data.establishesBaseline
            ? "Räknade saldon etableras som verifierade startsaldon när inventeringen slutförs."
            : "De sparade räkningarna har inga saldoavvikelser."}</span></div>
        </div>}
        {admin && ready && allDiscrepanciesHandled && (
          <>
            <IncomingValueEditor
              entries={incomingValueEntries}
              onChange={setIncomingValueEntries}
              disabled={busy}
            />
            <InventorySignature
              signerName={signerName}
              signatureDataUrl={signatureDataUrl}
              onSignerNameChange={setSignerName}
              onSignatureChange={setSignatureDataUrl}
              disabled={busy}
            />
          </>
        )}
        {admin && <label className="inventory-review-confirm">
          <input type="checkbox" className="m-0! mt-1! h-4! min-h-0! w-4! shrink-0 px-0! accent-accent"
            checked={confirmed} disabled={!ready || !allDiscrepanciesHandled || busy} onChange={event => setConfirmed(event.target.checked)} />
          <span>{data.establishesBaseline
            ? "Jag har granskat räkningarna och bekräftar att de ska etableras som lagrets verifierade startsaldon."
            : "Jag har granskat räkningarna och valt hur varje avvikelse ska hanteras. Godkända saldon uppdateras när inventeringen slutförs."}</span>
        </label>}
      </BottomSheet>}
    </article>
  );
}


// Untouched places retain their references across partial saves.
const InventoryPlaceButton = memo(function InventoryPlaceButton({row,openPlace,operation,disabled,uncertain}: {
  row: InventoryPlace;
  openPlace: (id: string) => void;
  operation?: SaveOperation;
  disabled: boolean;
  uncertain: boolean;
}) {
  return <button type="button" className="inventory-place-row" disabled={disabled} aria-haspopup="dialog"
  onClick={() => openPlace(row.id)} data-state={row.stale ? "stale" : row.status}>
  <span className="inventory-place-marker"><AppIcon name="location" width={27} height={27}
    fill="currentColor" strokeWidth={0} fillRule="evenodd" /></span>
  <span className="inventory-place-identity">
    <span>{row.code}</span>
    <span>{operation?.state === "unknown" ? "Sparresultat behöver kontrolleras"
      : operation?.state === "checking" ? "Kontrollerar sparresultatet…"
      : operation?.state === "saving" ? "Sparar…"
      : operation?.error ?? (uncertain ? "Räkningen har uppdaterats. Verifiera platsen igen." : row.stale ? "Saldot har ändrats" : row.status === "counted"
      ? row.completedByName || "Platsen är räknad"
      : row.rows.length ? row.rows.length + (row.rows.length === 1 ? " produkt att räkna" : " produkter att räkna")
      : "Bekräfta tom plats eller lägg till produkt")}</span>
  </span>
  <span className={"inventory-place-badge " + (row.stale ? "is-stale" : row.status === "counted" ? "is-counted" : "")}>
    {row.stale ? "Räkna om" : row.status === "counted" ? "Räknad" : "Ej räknad"}
  </span>
  <AppIcon name="chevron" width={15} height={15} className="inventory-place-arrow" />
</button>;
});
