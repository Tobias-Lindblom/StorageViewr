import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { PageHeading } from "@/components/page-heading";
import { ProductImport } from "@/features/products/product-import";
import { pageTenant } from "@/lib/server/page-auth";

export default async function ImportProductsPage() {
  const context = await pageTenant();
  if (context.role !== "admin") notFound();
  return (
    <AppShell context={context}>
      <PageHeading
        backHref="/products"
        backLabel="Tillbaka till produkter"
        title="Importera produkter"
        description="Lägg till flera produkter från en CSV-fil. Du får granska innehållet före importen."
      />
      <ProductImport />
    </AppShell>
  );
}
