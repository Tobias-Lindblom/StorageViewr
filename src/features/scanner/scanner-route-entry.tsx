"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { focusWithoutScroll } from "@/lib/workspace-focus";

const ScannerSheet = dynamic(
  () => import("./scanner-sheet").then(module => module.ScannerSheet),
  { ssr: false, loading: () => null },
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
    // A bookmarked scanner has no native opener. Use the existing navigation
    // synchronously; never schedule focus across a later route/dialog.
    if (document.activeElement === document.body) focusWithoutScroll(
      Array.from(document.querySelectorAll<HTMLButtonElement>('button[aria-label="Skanna lagerplats"]'))
        .find(button => button.getClientRects().length > 0),
    );
  }} /> : null;
}
