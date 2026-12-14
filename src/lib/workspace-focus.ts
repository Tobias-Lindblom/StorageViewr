// Native :focus-visible owns focus feedback, with a pointer-return exception
// for reproduced WebKit programmatic dialog restoration.
// No React state, device classification, delayed focus or per-list listeners.
let input: "pointer" | "keyboard" | "virtual" = "virtual";
let pointerTarget: HTMLElement | null = null;
let pointerClick = false;
const marked = new Set<HTMLElement>();
function clearMarks() { for (const element of marked) delete element.dataset.pointerFocus; marked.clear(); }
function markReturn(element: HTMLElement | null | undefined) {
  if (input !== "pointer" || !element?.matches("button, a[href], summary")) return;
  element.dataset.pointerFocus = ""; marked.add(element);
}
export function installWorkspaceInteractions() {
  const root = document.documentElement;
  function pointer(event: PointerEvent) {
    if (!event.isPrimary) return;
    if (event.pointerType === "touch") {
      if (!root.hasAttribute("data-touch-input")) root.dataset.touchInput = "";
    } else if (root.hasAttribute("data-touch-input")) delete root.dataset.touchInput;
    if (event.type !== "pointerdown") return;
    clearMarks(); input = "pointer"; pointerClick = true;
    pointerTarget = event.target instanceof Element ? event.target.closest<HTMLElement>("button, a[href], summary") : null;
  }
  function keyboard() { input = "keyboard"; pointerTarget = null; pointerClick = false; clearMarks(); }
  function click(event: MouseEvent) {
    // AT and virtual activation without an associated pointer must retain focus feedback.
    if (event.detail === 0 && !pointerClick) { input = "virtual"; pointerTarget = null; clearMarks(); }
    pointerClick = false;
  }
  function reset() { input = "virtual"; pointerTarget = null; pointerClick = false; clearMarks(); }
  function focusOut(event: FocusEvent) {
    if (event.target instanceof HTMLElement) { delete event.target.dataset.pointerFocus; marked.delete(event.target); }
  }
  document.addEventListener("pointerdown", pointer, true);
  document.addEventListener("pointermove", pointer, { capture: true, passive: true });
  document.addEventListener("keydown", keyboard, true);
  document.addEventListener("click", click, true);
  document.addEventListener("focusout", focusOut, true);
  window.addEventListener("blur", reset);
  return () => {
    document.removeEventListener("pointerdown", pointer, true);
    document.removeEventListener("pointermove", pointer, true);
    document.removeEventListener("keydown", keyboard, true);
    document.removeEventListener("click", click, true);
    document.removeEventListener("focusout", focusOut, true);
    window.removeEventListener("blur", reset); reset(); delete root.dataset.touchInput;
  };
}
export function focusWithoutScroll(element: HTMLElement | null | undefined) {
  if (!element?.isConnected || !element.getClientRects().length) return;
  const modal = Array.from(document.querySelectorAll<HTMLDialogElement>("dialog[open]")).at(-1);
  if (modal && !modal.contains(element)) return;
  markReturn(element);
  if (document.activeElement !== element) element.focus({ preventScroll: true });
}
export function showWorkspaceDialog(dialog: HTMLDialogElement, initialFocus?: HTMLElement | null) {
  // Safari touch does not necessarily focus a button. Establish the native return
  // target before showModal, so close() alone owns restoration (without scrolling).
  const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const target = input === "pointer" && pointerTarget?.isConnected && pointerTarget.getClientRects().length
    ? pointerTarget : active;
  if (target && target !== document.body) focusWithoutScroll(target);
  dialog.showModal();
  initialFocus?.focus({ preventScroll: true });
  return () => {
    if (!dialog.open) return;
    const later = document.activeElement instanceof HTMLElement && !dialog.contains(document.activeElement)
      && document.activeElement.closest("dialog[open]") ? document.activeElement : null;
    markReturn(target);
    dialog.close();
    // A closing dialog must never steal focus from an already-open newer modal.
    if (later) focusWithoutScroll(later);
  };
}
