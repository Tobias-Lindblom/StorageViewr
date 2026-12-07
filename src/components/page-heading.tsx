import Link from "next/link";
import type { ReactNode } from "react";
import { AppIcon } from "./app-icon";

export function PageHeading({
  id, eyebrow, title, description, action, backHref, backLabel = "Tillbaka", titleAs: Title = "h1",
}: {
  id?: string;
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  backHref?: string;
  backLabel?: string;
  titleAs?: "h1" | "p";
}) {
  return (
    <header className="page-heading">
      <div className="page-heading-main">
        {backHref && <Link href={backHref} className="page-heading-back product-back" aria-label={backLabel} title={backLabel}>
          <AppIcon name="chevron" width={20} height={20} />
        </Link>}
        <div className="page-heading-copy">
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <Title id={id} className="page-heading-title">{title}</Title>
          {description && <p className="page-heading-description">{description}</p>}
        </div>
      </div>
      {action && <div className="page-heading-action">{action}</div>}
    </header>
  );
}
