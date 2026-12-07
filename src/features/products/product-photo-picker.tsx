"use client";
import { useRef, useState, type ChangeEvent } from "react";
import { ProductPhoto } from "@/components/product-photo";
import { AppIcon } from "@/components/app-icon";
import { preparePhotoForUpload } from "./prepare-photo";

export function ProductPhotoPicker({ existing, value, onChange, onBusy, disabled }: {
  existing?: string; value: string | null | undefined; onChange: (value: string | null | undefined) => void;
  onBusy: (busy: boolean) => void; disabled: boolean;
}) {
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const source = value === undefined ? existing : value;
  async function select(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError(""); setBusy(true); onBusy(true);
    try { onChange(await preparePhotoForUpload(file)); }
    catch (error) { setError(error instanceof Error ? error.message : "Bilden kunde inte läsas."); }
    finally { setBusy(false); onBusy(false); }
  }
  return <section className="product-editor-card product-photo-section" aria-labelledby="product-photo-heading">
    <header className="product-editor-card-heading">
      <span className="product-editor-section-icon"><AppIcon name="camera" width={21} height={21} /></span>
      <div><h2 id="product-photo-heading">Produktbild <span>(valfritt)</span></h2><p>Foto eller bild från enheten.</p></div>
    </header>
    <input ref={camera} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" aria-label="Ta produktfoto" className="hidden" onChange={select} disabled={disabled || busy} />
    <input ref={gallery} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Välj produktbild" className="hidden" onChange={select} disabled={disabled || busy} />
    <div className="form-card overflow-hidden p-0!">
      <div className={source ? "grid sm:grid-cols-[180px_minmax(0,1fr)]" : ""}>
        {source ? (
          <div className="product-photo-preview flex min-h-44 items-center justify-center border-b border-line/60 bg-canvas p-3 sm:border-r sm:border-b-0">
            <ProductPhoto src={source} alt="Förhandsvisning av produktbild" eager className="max-h-44 w-full object-contain" />
          </div>
        ) : (
          <div className="product-photo-empty flex items-center gap-4 form-card-body">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line/60 bg-surface-raised text-muted">
              <AppIcon name="camera" />
            </span>
            <div className="min-w-0">
              <h3 className="mb-1! text-sm! font-semibold">Ingen bild vald</h3>
              <p className="text-xs leading-5 text-muted">Ett foto gör produkten enklare att känna igen.</p>
            </div>
          </div>
        )}

        <div className={source ? "flex flex-col justify-center form-card-body" : "border-t border-line/60 form-card-body"}>
          {source && (
            <div className="mb-4">
              <h3 className="mb-1! text-sm! font-semibold">Produktbild vald</h3>
              <p className="text-xs leading-5 text-muted">Bilden sparas tillsammans med produkten.</p>
            </div>
          )}
          <div className="product-photo-actions grid grid-cols-2 gap-2">
            <button type="button" className="button-secondary gap-2! px-3!" onClick={() => camera.current?.click()} disabled={disabled || busy}><AppIcon name="camera" />Ta foto</button>
            <button type="button" className="button-secondary px-3!" onClick={() => gallery.current?.click()} disabled={disabled || busy}><AppIcon name="upload" width={18} height={18} />Välj bild</button>
          </div>
          {(source || (value !== undefined && existing)) && (
            <div className="mt-2 flex flex-wrap gap-x-5">
              {source && <button type="button" className="min-h-11 text-sm text-accent" onClick={() => { onChange(null); setError(""); }} disabled={disabled || busy}>Ta bort bild</button>}
              {value !== undefined && existing && <button type="button" className="min-h-11 text-sm text-muted" onClick={() => { onChange(undefined); setError(""); }} disabled={disabled || busy}>Ångra ändring</button>}
            </div>
          )}
          <p className="mt-3 text-xs leading-5 text-muted" role="status">{busy ? "Förbereder bilden…" : "JPG, PNG eller WebP."}</p>
        </div>
      </div>
    </div>
    {error && <p className="error mt-3" role="alert">{error}</p>}
  </section>;
}
