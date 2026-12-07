import Link from "next/link";
import type { DashboardActivity } from "./activity";
import { AppIcon, type AppIconName } from "@/components/app-icon";

const eventIcons: Record<DashboardActivity["kind"], AppIconName> = {
  receipt: "upload", transfer: "transfer", inventory: "inventory", correction: "edit",
};
const localDay = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Stockholm", year: "numeric", month: "2-digit", day: "2-digit",
});

function activityTime(date: string, includeYear = false) {
  const value = new Date(date);
  return value.toLocaleDateString("sv-SE", { day: "numeric", month: "short", timeZone: "Europe/Stockholm", ...(includeYear ? { year: "numeric" as const } : {}) }).replace(/\./g, "") +
    ", " + value.toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Stockholm" });
}

function relativeActivityTime(date: string, now: Date) {
  const value = new Date(date);
  // Compare calendar days in Stockholm, including across daylight-saving changes.
  const day = localDay.format(value);
  const today = localDay.format(now);
  const daysAgo = (Date.parse(today) - Date.parse(day)) / 86_400_000;
  const label = daysAgo === 0 ? "Idag" : daysAgo === 1 ? "Igår" :
    value.toLocaleDateString("sv-SE", {
      day: "numeric", month: "short", timeZone: "Europe/Stockholm",
      ...(day.slice(0, 4) !== today.slice(0, 4) ? { year: "numeric" as const } : {}),
    }).replace(/\./g, "");
  return label + " " + value.toLocaleTimeString("sv-SE", {
    hour: "2-digit", minute: "2-digit", timeZone: "Europe/Stockholm",
  });
}

export function RecentActivity({ items, admin, compactLocation = false, href, overview = false, title }: {
  items: DashboardActivity[];
  admin: boolean;
  compactLocation?: boolean;
  href?: string;
  overview?: boolean;
  title?: string;
}) {
  const now = new Date();
  return (
    <section className={"dashboard-activity " + (overview ? "dashboard-activity-overview" : "")} aria-labelledby="recent-activity-heading">
      <div className="dashboard-section-heading">
        <h2 id="recent-activity-heading">{overview && <AppIcon name="history-back" width={20} height={20} />}{title ?? (overview ? "Senaste händelser" : "Senaste aktivitet")}</h2>
        <Link href={href ?? (admin ? "/inventory/history" : "/inventories/completed")}>
          {overview ? <span className="activity-history-label">Se historik<AppIcon name="chevron" width={12} height={12} /></span> : "Visa alla"}
        </Link>
      </div>
      {items.length ? <ol className="dashboard-activity-list">
        {items.map(item => (
          <li key={item.id}>
            <Link href={item.href} className="activity-row" aria-label={overview
              ? item.title + ", " + item.description + ", " + activityTime(item.createdAt, true)
              : item.label + ", " + item.amount + ", " + item.locationCode + ", " + activityTime(item.createdAt)}>
              {overview ? <>
                <span className={"activity-event-icon is-" + item.kind}><AppIcon name={eventIcons[item.kind]} width={23} height={23} /></span>
                <span className="activity-copy">
                  <strong className="activity-title">{item.title}</strong>
                  <span className="activity-description" title={item.description}>{item.description}</span>
                </span>
                <time dateTime={item.createdAt} title={activityTime(item.createdAt, true)}>{relativeActivityTime(item.createdAt, now)}</time>
                <AppIcon name="chevron" width={13} height={17} className="activity-chevron" />
              </> : <>
                <strong className={"activity-amount metric-" + (item.amount === "INV" ? "inventory" : item.tone)} title={item.amount}>{item.amount}</strong>
                <span className="activity-name" title={item.label}>{item.label}</span>
                {!compactLocation && <span className="activity-location">{item.locationCode}</span>}
                <time dateTime={item.createdAt}>{activityTime(item.createdAt)}</time>
              </>}
            </Link>
          </li>
        ))}
      </ol> : <div className="dashboard-activity-empty"><p>{overview ? "Inga händelser ännu." : "Ingen aktivitet registrerad ännu."}</p>
        {!overview && <span>Inleveranser, flyttar, inventeringar och saldokorrigeringar visas här.</span>}</div>}
    </section>
  );
}
