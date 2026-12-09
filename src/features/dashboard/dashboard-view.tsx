import Link from "next/link";
import { PageHeading } from "@/components/page-heading";
import type { getDashboard } from "./service";
import type { listLocations } from "@/features/locations/service";
import { AppIcon } from "@/components/app-icon";
import { DashboardInsights } from "./dashboard-insights";
import { RecentActivity } from "./recent-activity";
import { formatSek } from "@/lib/money";
import { WarehouseSetup } from "./warehouse-setup";
import { dashboardGreeting } from "./greeting";

function compactSek(units: string) {
  return formatSek(BigInt(units)).replace(",00\u00a0kr", "\u00a0kr");
}

export function DashboardView({ dashboard, locations, warehouses, admin, accountName }: {
  dashboard: Awaited<ReturnType<typeof getDashboard>>;
  locations: Awaited<ReturnType<typeof listLocations>>;
  warehouses: { id: string; name: string }[];
  admin: boolean;
  accountName: string;
}) {
  const firstName = accountName.trim().split(/\s+/)[0] ?? "";
  const greeting = dashboardGreeting() + (firstName ? ", " + firstName : "");
  const scope = warehouses.length === 1 ? warehouses[0].name :
    warehouses.length > 1 ? "Alla " + warehouses.length.toLocaleString("sv-SE") + " lager" : "Alla lager";
  if (!dashboard.setup.baselineEstablished) {
    return (
      <div className="warehouse-dashboard">
        <PageHeading title={greeting} description="Vi hjälper er att fastställa det fysiska lagret" />
        <WarehouseSetup
          setup={dashboard.setup}
          locations={locations}
          warehouses={warehouses}
          admin={admin}
        />
      </div>
    );
  }
  const overview = [
    { href: "/products", value: dashboard.productCount.toLocaleString("sv-SE"), label: "Produkter", icon: "product" as const, tone: "cyan" },
    { href: "/locations", value: dashboard.locationCount.toLocaleString("sv-SE"), label: "Lagerplatser", icon: "location" as const, tone: "blue" },
    { href: "/products", value: BigInt(dashboard.stockUnitCount).toLocaleString("sv-SE"), label: "Totalt antal i lager", icon: "units" as const, tone: "blue" },
    { href: "/reports", value: compactSek(dashboard.inventoryValueUnits), label: "Lagervärde", icon: "coins" as const, tone: "neutral",
      note: dashboard.productsWithoutValue ? dashboard.productsWithoutValue + " saknar styckvärde" : undefined },
  ];
  return (
    <div className="warehouse-dashboard">
      <PageHeading title={greeting} description={scope + " · Samlad lageröversikt"} />
      <div className="dashboard-layout">
        <section className="dashboard-overview" aria-labelledby="warehouse-overview-heading">
          <div className="dashboard-section-heading">
            <h2 id="warehouse-overview-heading"><AppIcon name="chart" width={20} height={20} />Lageröversikt</h2>
          </div>
          <div className="dashboard-overview-grid dashboard-overview-block">
            {overview.map(item => <Link key={item.label} href={item.href} className={"dashboard-overview-card" + (item.icon === "coins" ? " is-value" : "")}>
              <span className={"dashboard-overview-icon is-" + item.tone}><AppIcon name={item.icon} width={23} height={23} /></span>
              <span><strong>{item.value}</strong><small>{item.label}</small>{item.note && <small className="text-warning">{item.note}</small>}</span>
            </Link>)}
          </div>
        </section>
        <DashboardInsights dashboard={dashboard} />
        <RecentActivity items={dashboard.activity} admin={admin} overview />
      </div>
    </div>
  );
}
