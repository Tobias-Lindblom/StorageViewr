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
    <div className="product-photo-content">
      {source ? (
        <div className="product-photo-preview">
          <ProductPhoto src={source} alt="Förhandsvisning av produktbild" eager />
        </div>
      ) : (
        <div className="product-photo-empty">
          <AppIcon name="camera" width={28} height={28} />
          <div>
            <h3>Ingen bild vald</h3>
            <p>Ett foto gör produkten enklare att känna igen.</p>
          </div>
        </div>
      )}
      <div className="product-photo-tools">
        <div className="product-photo-actions">
          <button type="button" className="button-secondary" onClick={() => camera.current?.click()} disabled={disabled || busy}><AppIcon name="camera" width={18} height={18} />Ta foto</button>
          <button type="button" className="button-secondary" onClick={() => gallery.current?.click()} disabled={disabled || busy}><AppIcon name="upload" width={18} height={18} />{source ? "Byt bild" : "Välj bild"}</button>
        </div>
        {(source || (value !== undefined && existing)) && (
          <div className="product-photo-changes">
            {source && <button type="button" className="product-photo-remove" onClick={() => { onChange(null); setError(""); }} disabled={disabled || busy}>Ta bort bild</button>}
            {value !== undefined && existing && <button type="button" onClick={() => { onChange(undefined); setError(""); }} disabled={disabled || busy}>Ångra ändring</button>}
          </div>
        )}
        <p className="product-photo-format" role="status">{busy ? "Förbereder bilden…" : "JPG, PNG eller WebP."}</p>
      </div>
    </div>
    {error && <p className="error mt-3" role="alert">{error}</p>}
  </section>;
}
