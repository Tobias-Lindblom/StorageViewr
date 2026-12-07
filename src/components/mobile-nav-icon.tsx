import { AppIcon } from "./app-icon";

export type MobileNavIconName = "dashboard" | "product" | "scan" | "location" | "more";

export function MobileNavIcon({ name, size = 20 }: { name: MobileNavIconName; size?: number }) {
  return <AppIcon name={name === "dashboard" ? "home" : name === "more" ? "menu" : name} width={size} height={size} className="mobile-nav-glyph" />;
}
