import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { PageHeading } from "@/components/page-heading";
import { OrganizationMembers } from "@/features/organizations/organization-members";
import { listOrganizationMembers } from "@/features/organizations/members";
import { pageTenant } from "@/lib/server/page-auth";

export default async function OrganizationMembersPage() {
  const context = await pageTenant();
  if (context.role !== "admin") redirect("/dashboard");
  const members = await listOrganizationMembers(context);
  return <AppShell context={context}>
    <PageHeading backHref="/settings/organization" backLabel="Tillbaka till företagsinställningar" title="Medlemmar och behörigheter" description="Bjud in personer till företaget och ge dem rätt åtkomst från början." />
    <OrganizationMembers initial={members} />
  </AppShell>;
}
