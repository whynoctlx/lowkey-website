/** The app's tooltip (AGENTS.md › Interaction, `.tip`): every `title` shows in one small chip drawn by the app, never
 *  the system's. On first use an element's `title` moves to `data-tip` (an element with no other name keeps it as its
 *  `aria-label`); a tip that comes and goes with a state is set as `data-tip` directly, which the page keeps in sync.
 *  It shows 300 ms after the pointer rests, or at once on keyboard focus; moving on to a neighbour while it is up (or
 *  just gone) shows the next one at once, and the chip glides there instead of blinking. A trailing shortcut, "Search
 *  (⌘F)", is set apart as keys. Inside `[data-no-tip]` (the sidebar, the player) nothing shows normally, the system's
 *  tip neither, unless a nearer `[data-tips]` lets its part show them again. Holding Option/Alt enters hint mode: any
 *  hovered element with `data-alt-tip`, `data-key`, or an unmuted tip shows its action and shortcut immediately.
 *  Returns the cleanup. */
export function tips(): () => void {
  const tip = document.createElement("div");
  tip.className = "tip";
  tip.popover = "manual";
  tip.setAttribute("aria-hidden", "true");
  const name = document.createElement("span");
  const keys = document.createElement("span");
  keys.className = "tip-keys";
  tip.append(name, keys);
  document.body.append(tip);

  let on: Element | null = null;
  let ptr: Element | null = null;
  let alt = false;
  let wait: ReturnType<typeof setTimeout> | undefined;
  let warm = 0;
  let h = 24;
  const GAP = 6;
  const SHORTCUT = /^(.*\S) \(((?:⌘|Ctrl|⇧|Shift|Alt|⌥|Esc)[^()]*)\)$/;

  const typing = () => !!document.activeElement?.matches("input, textarea, [contenteditable]");
  const dragging = () => document.documentElement.matches(".song-dragging, .row-dragging");

  const text = (el: Element) => {
    const t = el.getAttribute("title");
    if (t !== null) {
      el.removeAttribute("title");
      el.setAttribute("data-tip", t);
      if (!el.hasAttribute("aria-label") && !el.textContent?.trim()) el.setAttribute("aria-label", t);
    }
    return el.getAttribute("data-tip") ?? "";
  };

  /** `glide`: right after another tip, it moves from there; otherwise it is placed, then rises in from its anchor. */
  function show(el: Element, glide: boolean) {
    const raw = alt ? (el.getAttribute("data-alt-tip") ?? text(el)) : text(el);
    if (!raw || !el.isConnected) return hide();
    const extraKey = alt ? (el.getAttribute("data-key") ?? "") : "";
    const m = SHORTCUT.exec(raw);
    name.textContent = m ? m[1] : raw;
    keys.textContent = extraKey || (m ? m[2] : "");
    // Under what it names, centred, kept in the window; above it when there is no room below (its side is known before
    // it shows, so it rises from the right edge).
    const r = el.getBoundingClientRect();
    const below = !el.closest("[data-tip-above]") && r.bottom + GAP + h <= innerHeight - GAP;
    tip.classList.toggle("above", !below);
    tip.classList.toggle("place", !glide);
    // Shown again each time, so it is the top layer's last (over a sheet or a menu opened since).
    if (tip.matches(":popover-open")) tip.hidePopover();
    tip.showPopover();
    const w = tip.offsetWidth;
    h = tip.offsetHeight;
    tip.style.setProperty("--x", `${Math.round(Math.max(GAP, Math.min(innerWidth - w - GAP, r.left + r.width / 2 - w / 2)))}px`);
    tip.style.setProperty("--y", `${Math.round(below ? r.bottom + GAP : r.top - GAP - h)}px`);
    // Placed without a glide: the place lands in this style pass, then glides are on again.
    void tip.offsetWidth;
    tip.classList.remove("place");
  }
  const warmNow = () => performance.now() - warm < 300;

  function hide() {
    clearTimeout(wait);
    if (tip.matches(":popover-open")) ((warm = performance.now()), tip.hidePopover());
    on = null;
  }

  // A press on what the tip names keeps it up: a toggle (aria-pressed) or a tip whose words the press changed shows
  // its new state in place; anything else lets it go.
  let pressed: Element | null = null;
  function down(e: PointerEvent) {
    pressed = on && tip.matches(":popover-open") && on.contains(e.target as Node) ? on : null;
    if (!pressed) hide();
  }
  function click() {
    const el = pressed;
    if (!el) return;
    pressed = null;
    const was = alt ? (el.getAttribute("data-alt-tip") ?? text(el)) : el.getAttribute("data-tip");
    // After the press's state has been drawn (Svelte sets the new title in a microtask).
    requestAnimationFrame(() => {
      if (on !== el) return;
      const now = alt ? (el.getAttribute("data-alt-tip") ?? text(el)) : text(el);
      if (el.isConnected && (el.hasAttribute("aria-pressed") || now !== was)) show(el, true);
      else hide();
    });
  }

  const muted = (el: Element) => !!el.closest("[data-no-tip], [data-tips]")?.hasAttribute("data-no-tip");
  const named = (t: EventTarget | null) => (t instanceof Element ? t.closest("[title], [data-tip]") : null);
  function targetOf(start: Element | null, isAlt: boolean): Element | null {
    for (let el = start; el; el = el.parentElement) {
      if (isAlt) {
        if (el.hasAttribute("data-alt-tip") || el.hasAttribute("data-key")) return el;
        if ((el.hasAttribute("title") || el.hasAttribute("data-tip")) && !muted(el)) return el;
      } else {
        if (el.hasAttribute("title") || el.hasAttribute("data-tip")) return el;
      }
    }
    return null;
  }

  function over(e: PointerEvent) {
    ptr = e.target instanceof Element ? e.target : null;
    if (!e.ctrlKey && !e.metaKey && !typing()) alt = e.altKey;
    const raw = named(ptr);
    if (raw) text(raw);
    const el = dragging() ? null : targetOf(ptr, alt);
    if (el === on) return;
    hide();
    if (!el) return;
    on = el;
    if (!alt && muted(el)) return;
    if (alt || warmNow()) show(el, warmNow());
    else wait = setTimeout(() => on === el && show(el, false), 300);
  }
  function out(e: PointerEvent) {
    if (!e.relatedTarget) ptr = null;
    if (on && !on.contains(e.relatedTarget as Node | null)) hide();
  }
  function focus(e: FocusEvent) {
    const el = named(e.target);
    if (el && el === e.target && el.matches(":focus-visible") && !(text(el), muted(el))) {
      const glide = warmNow() || tip.matches(":popover-open");
      hide();
      on = el;
      show(el, glide);
    }
  }
  function keydown(e: KeyboardEvent) {
    if (e.key === "Alt" && !e.ctrlKey && !e.metaKey) {
      if (alt || typing() || dragging()) return;
      alt = true;
      const el = targetOf(ptr, true);
      if (!el) return;
      const glide = tip.matches(":popover-open") || warmNow();
      clearTimeout(wait);
      on = el;
      show(el, glide);
      return;
    }
    if (e.metaKey || e.ctrlKey) alt = false;
    hide();
  }
  function keyup(e: KeyboardEvent) {
    if (!alt || (e.key !== "Alt" && e.altKey)) return;
    alt = false;
    const el = on;
    if (!el) return;
    if (muted(el) || !text(el)) hide();
    else show(el, true);
  }
  function blur() {
    alt = false;
    ptr = null;
    hide();
  }

  const opts = { capture: true, passive: true };
  const ev: [string, EventListener][] = [
    ["pointerover", over as EventListener],
    ["pointerout", out as EventListener],
    ["focusin", focus as EventListener],
    ["focusout", hide],
    ["pointerdown", down as EventListener],
    ["click", click],
    ["keydown", keydown as EventListener],
    ["keyup", keyup as EventListener],
    ["wheel", hide],
    ["scroll", hide],
    ["blur", blur],
  ];
  for (const [k, f] of ev) addEventListener(k, f, opts);
  return () => {
    for (const [k, f] of ev) removeEventListener(k, f, opts);
    hide();
    tip.remove();
  };
}
