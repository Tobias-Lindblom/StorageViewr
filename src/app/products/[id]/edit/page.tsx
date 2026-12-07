import { notFound } from "next/navigation";
import { PageHeading } from "@/components/page-heading";
import { AppShell } from "@/components/app-shell";
import { ProductForm } from "@/features/products/product-form";
import { getProduct } from "@/features/products/service";
import { pageTenant } from "@/lib/server/page-auth";
import { pageResource } from "@/lib/server/page-resource";

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const context = await pageTenant();
  if (context.role !== "admin") notFound();
  const { id } = await params;
  const product = await pageResource(() => getProduct(context, id));
  return (
    <AppShell context={context}>
      <section className="product-editor-page" aria-labelledby="product-editor-heading">
        <PageHeading id="product-editor-heading" title="Redigera produkt" description={product.name + " · " + product.sku}
          backHref={"/products/" + id} backLabel="Tillbaka till produkten" />
        <ProductForm initial={product} />
      </section>
    </AppShell>
  );
}
