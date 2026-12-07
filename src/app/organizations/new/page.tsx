import { PageHeading } from "@/components/page-heading";
import { pageSession } from "@/lib/server/page-auth";
import { OrganizationShell } from "@/features/organizations/organization-shell";
import { OrganizationForm } from "@/features/organizations/organization-form";

export default async function NewOrganizationPage() {
  const session = await pageSession();
  return <OrganizationShell session={session}>
    <section className="organization-create" aria-labelledby="create-organization-heading">
      <PageHeading id="create-organization-heading" title="Skapa företag"
        description="Du blir administratör och kan sedan lägga till lager, platser och medlemmar."
        backHref="/organizations" backLabel="Tillbaka till företagsvalet" />
      <div className="organization-form-panel">
        <h2>Företagsuppgifter</h2>
        <OrganizationForm compact />
      </div>
    </section>
  </OrganizationShell>;
}
