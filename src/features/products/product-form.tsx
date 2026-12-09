"use client";
import { useId, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AppIcon } from "@/components/app-icon";
import { clientApi } from "@/lib/client-api";
import { formatSekInput, parseSekValue } from "@/lib/money";
import type { getProduct } from "./service";
import { ProductPhotoPicker } from "./product-photo-picker";

export function ProductForm({
  initial,
}: {
  initial?: Awaited<ReturnType<typeof getProduct>>;
}) {
  const router = useRouter();
  const fieldId = useId();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [photo, setPhoto] = useState<string | null | undefined>(undefined);
  const [photoBusy, setPhotoBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || photoBusy) return;
    setPending(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const result = await clientApi<{ id: string }>(
        initial ? "/api/products/" + initial.id : "/api/products",
        initial ? "PATCH" : "POST",
        {
          sku: form.get("sku"),
          name: form.get("name"),
          barcode: form.get("barcode"),
          description: form.get("description"),
          unitValue: parseSekValue(String(form.get("unitValue") ?? "")),
          imageUrl: photo === undefined ? initial?.imageUrl ?? "" : "",
          ...(photo !== undefined ? { photo } : {}),
          ...(initial ? { active: form.get("active") === "on" } : {}),
        },
      );
      router.push("/products/" + result.id);
      router.refresh();
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Kunde inte spara produkten.",
      );
    } finally {
      setPending(false);
    }
  }
  const skuField = (
    <div className="product-editor-field">
      <label htmlFor={fieldId + "-sku"}>Artikelnummer (SKU)</label>
      <input id={fieldId + "-sku"} name="sku" required maxLength={64} defaultValue={initial?.sku}
        placeholder="HANDSKE-01" autoCapitalize="characters" spellCheck={false} aria-describedby={fieldId + "-sku-help"} />
      <p id={fieldId + "-sku-help"} className="product-editor-help">Unikt artikelnummer. Sparas med stora bokstäver.</p>
    </div>
  );
  const barcodeField = (
    <div className="product-editor-field">
      <label htmlFor={fieldId + "-barcode"}>Streckkod <span>(valfritt)</span></label>
      <input id={fieldId + "-barcode"} name="barcode" maxLength={100} defaultValue={initial?.barcode}
        placeholder="Skriv in streckkod" spellCheck={false} />
    </div>
  );
  const unitValueField = (
    <div className="product-editor-field">
      <label htmlFor={fieldId + "-value"}>Styckvärde (kr) <span>(valfritt)</span></label>
      <input id={fieldId + "-value"} name="unitValue" type="text" inputMode="decimal" maxLength={19}
        defaultValue={formatSekInput(initial?.unitValue ?? null)} placeholder="Exempel: 0,8451" autoComplete="off"
        spellCheck={false} aria-describedby={fieldId + "-value-help"} />
      <p id={fieldId + "-value-help"} className="product-editor-help">SEK per styck, högst fyra decimaler. Lämna tomt om värdet saknas.</p>
    </div>
  );
  return (
    <form onSubmit={submit} className="editor-form product-editor-form" aria-label={initial ? "Redigera produkt" : "Ny produkt"}>
      <fieldset disabled={pending || photoBusy} className="product-editor-layout">
        <div className="product-editor-fields">
          <section className="product-editor-card" aria-labelledby={fieldId + "-information"}>
            <header className="product-editor-card-heading">
              <span className="product-editor-section-icon"><AppIcon name="product" width={21} height={21} /></span>
              <div><h2 id={fieldId + "-information"}>Produktuppgifter</h2><p>Namn och artikelnummer är obligatoriska.</p></div>
            </header>
            <div className="product-editor-card-body">
              <div className="product-editor-field">
                <label htmlFor={fieldId + "-name"}>Produktnamn</label>
                <input id={fieldId + "-name"} name="name" required minLength={2} maxLength={160}
                  defaultValue={initial?.name} placeholder="Exempel: Arbetshandske" autoComplete="off" />
              </div>
              {initial ? <div className="product-editor-identifiers">{skuField}{barcodeField}</div> : skuField}
              {initial && <div className="product-editor-status">
                <label><input type="checkbox" name="active" defaultChecked={initial.active} />Aktiv produkt</label>
                <p className="product-editor-help">Produkter med saldo måste nollställas innan de kan inaktiveras.</p>
              </div>}
            </div>
          </section>
          <section className="product-editor-card" aria-labelledby={fieldId + "-details"}>
            <header className="product-editor-card-heading">
              <span className="product-editor-section-icon"><AppIcon name="coins" width={21} height={21} /></span>
              <div><h2 id={fieldId + "-details"}>{initial ? "Värde och beskrivning" : "Valfria uppgifter"}</h2><p>{initial ? "Komplettera med värde och information." : "Streckkod, värde och beskrivning kan läggas till senare."}</p></div>
            </header>
            <div className="product-editor-card-body">
              {initial ? unitValueField : <div className="product-editor-identifiers">{barcodeField}{unitValueField}</div>}
              <div className="product-editor-field">
                <label htmlFor={fieldId + "-description"}>Beskrivning <span>(valfritt)</span></label>
                <textarea id={fieldId + "-description"} name="description" maxLength={2000} rows={3}
                  defaultValue={initial?.description} placeholder="Kort information om produkten" />
              </div>
            </div>
          </section>
        </div>
        <ProductPhotoPicker existing={initial?.photoUrl || initial?.imageUrl} value={photo}
          onChange={setPhoto} onBusy={setPhotoBusy} disabled={pending} />
      </fieldset>
      {error && <p className="error product-editor-error" role="alert">{error}</p>}
      <div className="form-actions product-editor-actions">
        <Link className="button-secondary" href={initial ? "/products/" + initial.id : "/products"}>Avbryt</Link>
        <button type="submit" className="button" disabled={pending || photoBusy} aria-describedby={initial ? undefined : fieldId + "-create-help"}>
          <AppIcon name={initial ? "check" : "plus"} width={18} height={18} />
          {pending ? (initial ? "Sparar…" : "Skapar…") : initial ? "Spara ändringar" : "Skapa produkt"}
        </button>
      </div>
      {!initial && <p id={fieldId + "-create-help"} className="product-create-note">Lagerplats och saldo lägger du till på produktsidan efter att produkten har skapats.</p>}
    </form>
  );
}
