"use client";

import { useLayoutEffect, useId, useRef, useState, type ReactNode } from "react";
import { showWorkspaceDialog } from "@/lib/workspace-focus";
import { createPortal } from "react-dom";

export function BottomSheet({
  id,
  title,
  children,
  footer,
  onClose,
  onClosing,
  variant = "default",
  subtitle,
}: {
  id?: string;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  onClose: () => void;
  onClosing?: () => void;
  variant?: "default" | "scanner" | "navigation";
  subtitle?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const closeDialog = useRef<(() => void) | null>(null);
  const pointer = useRef<{
    id: number;
    x: number;
    y: number;
    startedAt: number;
  } | null>(null);
  const moved = useRef(false);
  const closingRef = useRef(false);
  const exitAnimation = useRef<Animation | null>(null);
  const [closing, setClosing] = useState(false);
  const [drag, setDrag] = useState({ distance: 0, active: false });

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const previousOverflow = document.body.style.overflow;
    const previousOverscroll = document.body.style.overscrollBehavior;
    const previousRootOverflow = document.documentElement.style.overflow;
    const close = showWorkspaceDialog(element, heading.current);
    closeDialog.current = close;
    document.body.style.overflow = "hidden";
    document.body.style.overscrollBehavior = "none";
    document.documentElement.style.overflow = "hidden";
    return () => {
      exitAnimation.current?.cancel();
      close();
      document.body.style.overflow = previousOverflow;
      document.body.style.overscrollBehavior = previousOverscroll;
      document.documentElement.style.overflow = previousRootOverflow;
    };
  }, [variant]);

  function requestClose() {
    const element = dialog.current;
    if (!element?.open || closingRef.current) return;
    closingRef.current = true;
    onClosing?.();
    pointer.current = null;
    setClosing(true);

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      closeDialog.current?.();
      return;
    }

    // Continue from the current position, including an unfinished opening or drag.
    const current = getComputedStyle(element);
    const animation = element.animate(
      [
        { transform: current.transform, translate: current.translate },
        { transform: "translateY(100%)", translate: "0 0" },
      ],
      { duration: 220, easing: "cubic-bezier(0.4, 0, 1, 1)", fill: "forwards" },
    );
    exitAnimation.current = animation;
    animation.onfinish = () => closeDialog.current?.();
  }

  // Mounted only after the user opens the panel.
  return createPortal(
    <dialog
      ref={dialog}
      id={id}
      aria-labelledby={titleId}
      className={"bottom-sheet print:hidden" + (variant === "default" ? "" : variant === "scanner" ? " scanner-sheet" : " navigation-sheet")}
      data-dragging={drag.active}
      data-closing={closing}
      style={{ translate: "0 " + drag.distance + "px" }}
      onCancel={(event) => {
        event.preventDefault();
        requestClose();
      }}
      onClose={(event) => {
        if (!event.currentTarget.open) onClose();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const focusable = Array.from(
          event.currentTarget.querySelectorAll<HTMLElement>(
            'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
          ),
        ).filter(
          (element) =>
            element.tabIndex >= 0 && element.getClientRects().length > 0,
        );
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && (document.activeElement === first || document.activeElement === heading.current)) {
          event.preventDefault();
          last?.focus({ preventScroll: true });
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus({ preventScroll: true });
        }
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < bounds.left ||
          event.clientX > bounds.right ||
          event.clientY < bounds.top ||
          event.clientY > bounds.bottom
        ) {
          requestClose();
        }
      }}
    >
      <div className="bottom-sheet-header">
        <button
          type="button"
          aria-label={"Stäng " + title.toLocaleLowerCase("sv")}
          className="bottom-sheet-handle group mx-auto flex min-h-8 w-full touch-none items-center justify-center rounded-xl cursor-grab! active:cursor-grabbing!"
          onPointerDown={(event) => {
            if (!event.isPrimary || event.button !== 0) return;
            pointer.current = {
              id: event.pointerId,
              x: event.clientX,
              y: event.clientY,
              startedAt: performance.now(),
            };
            moved.current = false;
            event.currentTarget.setPointerCapture(event.pointerId);
            setDrag({ distance: 0, active: true });
          }}
          onPointerMove={(event) => {
            const start = pointer.current;
            if (!start || start.id !== event.pointerId) return;
            if (
              Math.abs(event.clientY - start.y) > 6 ||
              Math.abs(event.clientX - start.x) > 6
            )
              moved.current = true;
            setDrag({
              distance: Math.max(0, event.clientY - start.y),
              active: true,
            });
          }}
          onPointerUp={(event) => {
            const start = pointer.current;
            if (!start || start.id !== event.pointerId) return;
            const distance = Math.max(0, event.clientY - start.y);
            const elapsed = Math.max(1, performance.now() - start.startedAt);
            pointer.current = null;
            setDrag({ distance: 0, active: false });
            if (distance >= 72 || (distance >= 24 && distance / elapsed > 0.6))
              requestClose();
          }}
          onPointerCancel={() => {
            pointer.current = null;
            moved.current = true;
            setDrag({ distance: 0, active: false });
          }}
          onClick={(event) => {
            if (event.detail === 0 || !moved.current) requestClose();
          }}
        >
          <span
            aria-hidden="true"
            className="h-1 w-10 rounded-full bg-muted/40 transition-colors"
          />
        </button>
        <div className="bottom-sheet-heading-row">
          <h2 ref={heading} tabIndex={-1} id={titleId} className="bottom-sheet-title">{title}</h2>
        </div>
        {subtitle && <p className="bottom-sheet-subtitle">{subtitle}</p>}
      </div>
      <div
        className={"bottom-sheet-content" + (footer ? " has-footer" : "")}
      >
        {children}
      </div>
      {footer && (
        <div className="bottom-sheet-footer">
          {footer}
        </div>
      )}
    </dialog>,
    document.body,
  );
}
