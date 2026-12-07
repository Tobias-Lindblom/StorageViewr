"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";

const ScannerSheet = dynamic(
  () => import("./scanner-sheet").then(module => module.ScannerSheet),
  { ssr: false, loading: () => <p className="p-4 text-sm text-muted" role="status">Startar skannern…</p> },
);

// Compatibility for bookmarked /scanner links.
export function ScannerRouteEntry() {
  const [open, setOpen] = useState(true);
  const resolved = useRef(false);
  const router = useRouter();
  return open ? <ScannerSheet onResolved={() => { resolved.current = true; setOpen(false); }} onClose={() => {
    if (resolved.current) return;
    setOpen(false);
    router.replace("/dashboard", { scroll: false });
    requestAnimationFrame(() => Array.from(document.querySelectorAll<HTMLButtonElement>('button[aria-label="Skanna lagerplats"]'))
      .find(button => button.getClientRects().length > 0)?.focus());
  }} /> : null;
}
