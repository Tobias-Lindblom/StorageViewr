import Link from "next/link";
import { PageHeading } from "@/components/page-heading";
import { ProductPhotoLightbox } from "@/components/product-photo-lightbox";
import { AppShell } from "@/components/app-shell";
import { AppIcon } from "@/components/app-icon";
import { StockPanel } from "@/features/inventory/stock-panel";
import { getProduct } from "@/features/products/service";
import { pageTenant } from "@/lib/server/page-auth";
import { pageResource } from "@/lib/server/page-resource";

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const context = await pageTenant();
  const { id } = await params;
  const product = await pageResource(() => getProduct(context, id));
  const photo = product.photoUrl || product.imageUrl;
  return <AppShell context={context}>
    <article className="product-detail" aria-labelledby="product-heading">
      <PageHeading title="Produkt" titleAs="p" description="Produktinformation och lagerstatus."
        backHref="/products" backLabel="Tillbaka till produkter" />
      <StockPanel context={context} kind="product" id={id}
        label={product.name + " · " + product.sku} active={product.active} unitValue={product.unitValue}
        productHeader={count => <header className="product-detail-header">
          {photo ? <ProductPhotoLightbox src={photo} alt={product.name} /> :
            <span className="product-detail-photo product-photo-placeholder"><AppIcon name="product" width={32} height={32} /></span>}
          <div className="product-detail-identity">
            <div className="product-detail-heading">
              <h1 id="product-heading">{product.name}</h1>
              {context.role === "admin" && <Link href={"/products/" + product.id + "/edit"} className="product-edit-link" aria-label="Redigera produkt"><AppIcon name="edit" width={18} height={18} /></Link>}
            </div>
            <p>SKU: {product.sku}</p>
            {product.barcode && <p>EAN {product.barcode}</p>}
            <div className="product-detail-tags">
              <span className={"product-detail-tag" + (product.active ? " is-active" : "")}>{product.active && <AppIcon name="check" width={13} height={13} />}{product.active ? "Aktiv" : "Inaktiv"}</span>
              <span className="product-detail-tag">{count} {count === 1 ? "lagerplats" : "lagerplatser"}</span>
            </div>
          </div>
        </header>} />
    </article>
  </AppShell>;
}
