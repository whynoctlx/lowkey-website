/** Place a popover menu beside its trigger using viewport coordinates (works reliably on every browser/iframe
 *  regardless of CSS anchor positioning or overflow containment). */
export function placeMenu(anchor: HTMLElement | null | undefined, menu: HTMLElement, align: "left" | "right" = "left") {
  if (!anchor) return;
  const r = anchor.getBoundingClientRect();
  if (!r.width && !r.height) return;
  const pad = 8;
  const gap = 4;
  menu.style.position = "fixed";
  menu.style.margin = "0";
  menu.style.right = "auto";
  menu.style.bottom = "auto";
  menu.style.minWidth = `${Math.max(r.width + 8, 168)}px`;
  // Measure after popover is open in the top layer
  const mw = menu.offsetWidth || Math.max(r.width + 8, 180);
  const mh = menu.offsetHeight || 220;
  let left = align === "right" ? r.right - mw + 4 : r.left;
  left = Math.max(pad, Math.min(window.innerWidth - mw - pad, left));
  let top = r.bottom + gap;
  if (top + mh > window.innerHeight - pad && r.top - gap - mh > pad) {
    top = r.top - gap - mh;
  } else {
    top = Math.max(pad, Math.min(window.innerHeight - mh - pad, top));
  }
  menu.style.left = `${Math.round(left)}px`;
  menu.style.top = `${Math.round(top)}px`;
}

/** A hand-dismissed menu (`popover="manual"` + `use:dismiss`), as a native one (AGENTS.md › Interaction › Menus): while
 *  it is open the window under it is inert (`html.menu-open`), a press outside only closes it (what was under the
 *  pointer gets neither the press nor its click), Esc closes it and gives focus back to `keep`, and so does the window
 *  losing focus. A press on `keep` (the button that opens it) is left to that button. WebKit's own light dismiss
 *  swallows nothing, so a press meant to close the menu also landed on the page. */
export function dismiss(menu: HTMLElement, keep?: () => HTMLElement | null | undefined, align?: "left" | "right") {
  const close = () => menu.matches(":popover-open") && menu.hidePopover();
  const swallow = (c: Event) => (c.preventDefault(), c.stopPropagation());
  function outside(e: PointerEvent) {
    const t = e.target as Node;
    if (menu.contains(t) || keep?.()?.contains(t)) return;
    swallow(e);
    close();
    addEventListener("click", swallow, { capture: true, once: true });
    addEventListener("pointerup", () => setTimeout(() => removeEventListener("click", swallow, true)), { capture: true, once: true });
  }
  function esc(e: KeyboardEvent) {
    if (e.key !== "Escape") return;
    swallow(e);
    close();
    keep?.()?.focus({ preventScroll: true });
  }
  function listen(on: boolean) {
    document.documentElement.classList.toggle("menu-open", on);
    const f = (on ? addEventListener : removeEventListener).bind(window);
    f("pointerdown", outside as EventListener, true);
    f("contextmenu", outside as EventListener, true);
    f("keydown", esc as EventListener, true);
    f("blur", close);
  }
  const toggled = (e: Event) => {
    const on = (e as ToggleEvent).newState === "open";
    if (on && !menu.classList.contains("ctx")) {
      placeMenu(keep?.(), menu, align ?? (menu.dataset.align === "right" ? "right" : "left"));
    }
    listen(on);
  };
  menu.addEventListener("toggle", toggled);
  return { update: (k: typeof keep) => void (keep = k), destroy: () => (menu.removeEventListener("toggle", toggled), listen(false)) };
}
