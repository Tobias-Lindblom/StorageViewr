import { notFound } from "next/navigation";
import { PageHeading } from "@/components/page-heading";
import { AppShell } from "@/components/app-shell";
import { ProductForm } from "@/features/products/product-form";
import { pageTenant } from "@/lib/server/page-auth";

export default async function NewProductPage() {
  const context = await pageTenant();
  if (context.role !== "admin") notFound();
  return (
    <AppShell context={context}>
      <section className="product-editor-page" aria-labelledby="product-editor-heading">
        <PageHeading id="product-editor-heading" title="Ny produkt" description="Lägg till en artikel i produktregistret."
          backHref="/products" backLabel="Tillbaka till produkter" />
        <ProductForm />
      </section>
    </AppShell>
  );
}
