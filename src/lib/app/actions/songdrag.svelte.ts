import { untrack } from "svelte";
import { SvelteMap } from "svelte/reactivity";
import { L } from "../i18n";
import { EASE_OUT, along, fly, motion, press } from "./motion.svelte";

/** A dragged song: a track row's own `Track` passes through whole (the queue keeps it). */
export type Song = {
  uri: string;
  name: string;
  artists: { name: string; uri?: string }[];
  image?: string | null;
  album?: string;
  album_uri?: string;
  duration_ms?: number;
  explicit?: boolean;
  version?: string | null;
  year?: number | null;
  linked_from?: string | null;
};

/** The sidebar row (`data-drop` uri) a dragged song is over, so that row lifts, and whether a drag is in flight; over
 *  the open queue's list (`lowkey:queue-list`), the slot it would go in (`queueIndex`) and how many songs (`count`). */
export const songDrop = $state<{ over: string | null; dragging: boolean; queueIndex: number | null; count: number }>({ over: null, dragging: false, queueIndex: null, count: 0 });
/** Songs picked for a multi-song drag (Option/Alt-click or Option/Alt-drag), in the order they were picked. */
export const songPicks = new SvelteMap<string, Song>();
/** Live song data for each mounted `[data-song-drag]` row, for Option/Alt sweep-select. */
const songsByNode = new WeakMap<HTMLElement, Song>();

let landing: ((target: string, songs: string[]) => void) | null = null;
/** Where dropped songs go (the sidebar sets it): the `data-drop` uri they were let go over. */
export const onSongDrop = (f: typeof landing) => (landing = f);
/** The queue's two targets: its player button (`lowkey:queue`, to the end) and its open list (`lowkey:queue-list`, at a slot). */
const QUEUE = "lowkey:queue", QUEUE_LIST = "lowkey:queue-list";
let queueLanding: ((songs: Song[], atIndex: number | null) => void) | null = null;
/** Where songs dropped on the queue go (the page sets it): `atIndex` the slot in up next, null the end. */
export const onQueueDrop = (f: typeof queueLanding) => (queueLanding = f);
let queuePeek: ((open: boolean, anchor?: HTMLElement) => void) | null = null;
/** Spring-loaded queue (the page sets it): a song dragged near the player opens the queue (`open`, at its button), and
 *  closes it again once dragged away or let go elsewhere (`!open`: only a queue this drag opened). */
export const onQueuePeek = (f: typeof queuePeek) => (queuePeek = f);
/** Near the player: its bar (`data-queue-zone`) grown by this much (up, then aside) counts. */
const PEEK_UP = 24, PEEK_SIDE = 16, PEEK_KEEP = 32;
const within = (b: DOMRect | undefined, x: number, y: number, side: number, up = side) =>
  !!b && b.width > 0 && x >= b.left - side && x <= b.right + side && y >= b.top - up && y <= b.bottom + side;

/** The slot in the queue's list over `y`. Each row is one step high while `.drop-slot` reserves `songDrop.count` rows:
 *  hovering anywhere inside the open slot holds its index; crossing above or below steps relative to the actual rows,
 *  so the index can't oscillate under a still pointer even for multi-song drops. */
function queueSlot(list: HTMLElement, y: number, cur: number | null) {
  const ul = list.querySelector<HTMLElement>("ul.rows");
  if (!ul) return 0;
  const count = +(ul.dataset.count ?? 0);
  if (!count) return 0;
  const sample = ul.querySelector<HTMLElement>("li[data-q-idx]");
  const gap = parseFloat(getComputedStyle(ul).rowGap) || 0;
  const step = (sample?.offsetHeight ?? 44) + gap;
  const top = ul.getBoundingClientRect().top;
  if (cur !== null && songDrop.count > 1) {
    const slotTop = top + cur * step;
    const slotBottom = slotTop + songDrop.count * step;
    if (y >= slotTop && y <= slotBottom) return cur;
    if (y > slotBottom) return Math.max(0, Math.min(count, cur + 1 + Math.floor((y - slotBottom) / step)));
  }
  return Math.max(0, Math.min(count, Math.floor((y - top) / step)));
}

let watching = false;
function watch(on: boolean) {
  if (on === watching || typeof window === "undefined") return;
  watching = on;
  const f = on ? addEventListener : removeEventListener;
  f("keydown", onKey, true);
  f("pointerdown", onOutside, true);
}
function onKey(e: KeyboardEvent) {
  if (e.key !== "Escape" || !songPicks.size || document.documentElement.classList.contains("song-dragging")) return;
  e.preventDefault();
  e.stopPropagation();
  clearSongPicks();
}
function onOutside(e: PointerEvent) {
  if (!songPicks.size || e.button !== 0 || e.altKey) return;
  const el = e.target as Element | null;
  // Let track rows handle their own click/drag, and keep picks while browsing the sidebar or using controls/menus.
  if (!el || el.closest("[data-song-drag], aside.lib, button, a, input, [role=menu], [role=listbox]")) return;
  clearSongPicks();
}
function pickAdd(song: Song) {
  songPicks.set(song.uri, song);
  watch(true);
}
function pickDel(uri: string) {
  songPicks.delete(uri);
  if (!songPicks.size) watch(false);
}
/** Clears any Option/Alt-picked songs (Escape, navigation, plain click, or a finished drop). */
export function clearSongPicks() {
  if (!untrack(() => songPicks.size)) return;
  songPicks.clear();
  watch(false);
}

/** A list being dragged over scrolls near its top or bottom edge (within `edge` px), faster the closer; one frame's
 *  step. The sidebar's own row drag and a dragged song share it. */
export function edgeScroll(list: HTMLElement, y: number, edge: number) {
  const box = list.getBoundingClientRect();
  const into = Math.max(0, edge - (y - box.top)) - Math.max(0, edge - (box.bottom - y));
  const was = list.scrollTop;
  if (into) list.scrollTop -= Math.max(-1, Math.min(1, into / edge)) * 14;
  return list.scrollTop !== was;
}

const DEAD = 6;
/** Where the card's corner sits from the pointer once lifted (the pointer over its cover). */
const HOLD = 16;

/** A song row that drags onto a sidebar playlist, as in macOS: Option/Alt-clicking or Option/Alt-dragging across rows
 *  marks or unmarks several (`.picked`); dragging a marked row carries all of them, any other carries itself. Past a
 *  few px it lifts off its row as a small card (`.drag-ghost`) and glides under the pointer, then follows it; let go
 *  over a row taking songs (`data-drop`) it flies into that row's cover and shrinks away, the row dipping; anywhere
 *  else it flies back to its row. Not from a button in the row (play, like, a link) unless Option/Alt is held. The
 *  click a drag or pick ends with plays nothing. */
export function songDrag(node: HTMLElement, song: Song) {
  let t = song;
  node.dataset.songDrag = "";
  songsByNode.set(node, t);
  function down(e: PointerEvent) {
    if (e.button !== 0 || !t.uri.startsWith("spotify:track:")) return;
    const pick = e.altKey && !e.ctrlKey && !e.metaKey;
    if (!pick && (e.target as Element).closest("button, a, input")) return;
    // No mouse press of the webview's own: it would autoscroll the page the row is in while the song is dragged.
    e.preventDefault();
    if (pick) {
      e.stopPropagation();
      const mode = songPicks.has(t.uri) ? "del" : "add";
      const apply = (s: Song) => (mode === "add" ? pickAdd(s) : pickDel(s.uri));
      apply(t);
      const x0 = e.clientX, y0 = e.clientY;
      let px = x0, py = y0, moved = false, raf = 0;
      const sc = node.closest<HTMLElement>("main");
      const paintAt = (x: number, y: number) => {
        const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-song-drag]");
        const s = el && songsByNode.get(el);
        if (s) apply(s);
      };
      const tickEdge = () => {
        if (sc && edgeScroll(sc, py, 56)) paintAt(px, py);
        raf = requestAnimationFrame(tickEdge);
      };
      const onMove = (ev: PointerEvent) => {
        if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) >= DEAD) {
          moved = true;
          getSelection()?.removeAllRanges();
          raf = requestAnimationFrame(tickEdge);
        }
        if (moved) {
          const dist = Math.hypot(ev.clientX - px, ev.clientY - py);
          const steps = Math.max(1, Math.ceil(dist / 16));
          for (let i = 1; i <= steps; i++) paintAt(px + ((ev.clientX - px) * i) / steps, py + ((ev.clientY - py) * i) / steps);
        }
        px = ev.clientX;
        py = ev.clientY;
      };
      const onEnd = () => {
        cancelAnimationFrame(raf);
        removeEventListener("pointermove", onMove);
        removeEventListener("pointerup", onEnd);
        removeEventListener("pointercancel", onEnd);
        const swallow = (c: Event) => (c.preventDefault(), c.stopPropagation());
        addEventListener("click", swallow, { capture: true, once: true });
        setTimeout(() => removeEventListener("click", swallow, true));
      };
      addEventListener("pointermove", onMove);
      addEventListener("pointerup", onEnd);
      addEventListener("pointercancel", onEnd);
      return;
    }
    const x0 = e.clientX, y0 = e.clientY;
    let ghost: HTMLElement | null = null;
    let batch: Song[] = [];
    let fromPicks = false;
    let px = x0, py = y0, t0 = 0, raf = 0;
    let from = { x: 0, y: 0 };
    // The spring-loaded queue: opened over the Queue button at once, near the player after a moment (hover intent);
    // one it opened closes a moment after the song leaves both the player and the panel, at once over a sidebar row.
    let peekTimer: ReturnType<typeof setTimeout> | undefined, awayTimer: ReturnType<typeof setTimeout> | undefined;
    let peeked = false;
    const stopPeek = () => (clearTimeout(peekTimer), clearTimeout(awayTimer), (peekTimer = awayTimer = undefined));
    const unpeek = () => (stopPeek(), (peeked = false), queuePeek?.(false));
    // Re-enter the top layer above a queue popover that just opened after the drag card.
    const raiseGhost = () => {
      if (!ghost?.isConnected) return;
      try {
        if (ghost.matches(":popover-open")) ghost.hidePopover();
        ghost.showPopover();
      } catch {}
    };
    const openPeek = (btn?: HTMLElement) => {
      peeked = true;
      queuePeek?.(true, btn);
      raiseGhost();
    };
    const peek = (over: string | null) => {
      if (!queuePeek) return;
      const btn = document.querySelector<HTMLElement>(`[data-drop="${QUEUE}"]`) ?? undefined;
      const near = over === QUEUE || within(document.querySelector<HTMLElement>("[data-queue-zone]")?.getBoundingClientRect(), px, py, PEEK_SIDE, PEEK_UP);
      const panel = document.querySelector<HTMLElement>(".menu.queue:popover-open");
      if (!panel) {
        peeked = false;
        clearTimeout(awayTimer);
        awayTimer = undefined;
        if (over === QUEUE) return void (stopPeek(), openPeek(btn));
        if (!near) return void (clearTimeout(peekTimer), (peekTimer = undefined));
        peekTimer ??= setTimeout(() => ((peekTimer = undefined), ghost && openPeek(btn)), 180);
        return;
      }
      if (!peeked) return;
      if (near || within(panel.getBoundingClientRect(), px, py, PEEK_KEEP)) return void (clearTimeout(awayTimer), (awayTimer = undefined));
      if (over) return unpeek(); // over a sidebar row: it takes the song, the queue gets out of the way
      awayTimer ??= setTimeout(() => ghost && unpeek(), 350);
    };
    const place = () => {
      if (!ghost) return;
      const k = along(t0);
      const ox = from.x + (HOLD - from.x) * k, oy = from.y + (HOLD - from.y) * k;
      ghost.style.transform = `translate(${px - ox}px, ${py - oy}px)`;
      // Over a list (`data-drop-scroll`: the sidebar's, the open queue's), near its top or bottom it scrolls, as when a row
      // of it is dragged; past them too for the sidebar's (bare `data-drop-scroll`), which runs the window's height.
      const lists = [...document.querySelectorAll<HTMLElement>("[data-drop-scroll]")].map((el) => ({ el, b: el.getBoundingClientRect() })).filter((l) => l.b.width);
      const inX = (b: DOMRect) => px >= b.left && px <= b.right;
      const hit = lists.find((l) => inX(l.b) && py >= l.b.top && py <= l.b.bottom) ?? lists.find((l) => !l.el.dataset.dropScroll && inX(l.b));
      const list = hit?.el, lb = hit?.b;
      const scrolling = !!list && !!lb && px >= lb.left && px <= lb.right && edgeScroll(list, py, (list.querySelector<HTMLElement>("li")?.offsetHeight ?? 40) * 1.5);
      // While it scrolls the list, the rows only pass under it: none is the target (nor once past the list's edge).
      const inside = !!lb && py >= lb.top && py <= lb.bottom;
      const over = scrolling || (lb && px >= lb.left && px <= lb.right && !inside) ? null : (document.elementFromPoint(px, py)?.closest<HTMLElement>("[data-drop]")?.dataset.drop ?? null);
      if (over !== songDrop.over) songDrop.over = over;
      const slot = over === QUEUE_LIST ? queueSlot(document.querySelector<HTMLElement>(`[data-drop="${QUEUE_LIST}"]`)!, py, songDrop.queueIndex) : null;
      if (slot !== songDrop.queueIndex) songDrop.queueIndex = slot;
      peek(over);
      raf = requestAnimationFrame(place);
    };
    function move(ev: PointerEvent) {
      px = ev.clientX;
      py = ev.clientY;
      if (ghost || Math.hypot(px - x0, py - y0) < DEAD) return;
      getSelection()?.removeAllRanges();
      fromPicks = songPicks.has(t.uri);
      if (fromPicks) batch = [...songPicks.values()];
      else (clearSongPicks(), (batch = [t]));
      ghost = card(batch, t);
      // It starts over the row's cover, held where the pointer took the row, and glides to the pointer.
      const at = (node.querySelector("img, .pic, .cover") ?? node).getBoundingClientRect();
      from = { x: x0 - at.left, y: y0 - at.top };
      t0 = performance.now();
      songDrop.dragging = true;
      songDrop.count = batch.length;
      document.documentElement.classList.add("song-dragging");
      place();
    }
    function up(ev: PointerEvent) {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      if (!ghost) {
        if (ev.type === "pointerup" && songPicks.size) clearSongPicks();
        return;
      }
      cancelAnimationFrame(raf);
      songDrop.dragging = false;
      songDrop.count = 0;
      document.documentElement.classList.remove("song-dragging");
      // The click that follows the release plays nothing (dropped after it, if none comes).
      const swallow = (c: Event) => (c.preventDefault(), c.stopPropagation());
      addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => removeEventListener("click", swallow, true));
      const g = ghost;
      ghost = null;
      stopPeek();
      const target = ev.type === "pointerup" ? songDrop.over : null;
      const slot = songDrop.queueIndex;
      songDrop.over = songDrop.queueIndex = null;
      const box = g.getBoundingClientRect();
      const row = target ? document.querySelector<HTMLElement>(`[data-drop="${CSS.escape(target)}"]`) : null;
      // Measured now: the slot leaves the DOM once the queue takes the songs.
      const slotBox = target === QUEUE_LIST ? row?.querySelector<HTMLElement>(".drop-slot")?.getBoundingClientRect() : undefined;
      if (target !== QUEUE && target !== QUEUE_LIST) queuePeek?.(false);
      if (row && target) {
        let x: number, y: number, scale = 0.3;
        if (slotBox) {
          // Into the queue's reserved slot: the card settles onto its first row as the new rows take its place.
          x = slotBox.left + 4;
          y = slotBox.top + Math.max(0, (Math.min(slotBox.height, box.height) - box.height) / 2);
          scale = 0.96;
        } else if (target === QUEUE_LIST) {
          const b = row.getBoundingClientRect();
          x = b.left + b.width / 2;
          y = b.top;
        } else {
          const art = (row.querySelector(".art") ?? row).getBoundingClientRect();
          x = art.left + art.width / 2;
          y = art.top + art.height / 2;
          press(row.querySelector<HTMLElement>(".art") ?? row, EASE_OUT);
        }
        if (target === QUEUE || target === QUEUE_LIST) {
          queueLanding?.(batch, target === QUEUE_LIST ? slot : null);
          if (target === QUEUE) flashQueueBtn();
        } else landing?.(target, batch.map((s) => s.uri));
        if (fromPicks) clearSongPicks();
        if (!slotBox) (x -= box.width * 0.15), (y -= box.height * 0.15);
        fly(g, { x, y, scale }, () => g.remove(), EASE_OUT); // into a sidebar row or the queue's slot: its ease-out
      } else {
        const at = (node.querySelector("img, .pic, .cover") ?? node).getBoundingClientRect();
        fly(g, { x: at.left, y: at.top, scale: 1 }, () => g.remove());
      }
    }
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
  }
  // The cover's own picture drag (the webview's) would take the pointer away.
  const native = (e: DragEvent) => e.preventDefault();
  node.addEventListener("pointerdown", down, true);
  node.addEventListener("dragstart", native);
  return {
    update: (s: Song) => {
      t = s;
      songsByNode.set(node, t);
    },
    destroy: () => {
      songsByNode.delete(node);
      delete node.dataset.songDrag;
      node.removeEventListener("pointerdown", down, true);
      node.removeEventListener("dragstart", native);
    },
  };
}

/** The dragged song's card: its cover, its name over its artists (or the count over the song names for several). */
function card(songs: Song[], lead: Song) {
  const g = document.createElement("div");
  g.className = "drag-ghost";
  g.popover = "manual";
  const img = lead.image ?? songs.find((s) => s.image)?.image;
  const pic = document.createElement(img ? "img" : "span");
  if (img) Object.assign(pic, { src: img, alt: "", decoding: "sync" });
  const text = document.createElement("span");
  const name = document.createElement("b");
  const who = document.createElement("span");
  if (songs.length > 1) {
    name.textContent = L.common.songs(songs.length);
    who.textContent = songs.map((s) => s.name).join(", ");
  } else {
    name.textContent = lead.name;
    who.textContent = lead.artists.map((a) => a.name).join(", ");
  }
  text.append(name, who);
  g.append(pic, text);
  document.body.append(g);
  try {
    g.showPopover();
  } catch {}
  return g;
}

let queueFlashTimer: ReturnType<typeof setTimeout> | undefined;
/** Brief accent flash + subtle spring on the player's Queue button to confirm songs joined the queue. */
export function flashQueueBtn() {
  const btn = document.querySelector<HTMLElement>(`[data-drop="${QUEUE}"]`);
  if (!btn) return;
  clearTimeout(queueFlashTimer);
  btn.classList.remove("queue-flash");
  void btn.offsetWidth;
  btn.classList.add("queue-flash");
  queueFlashTimer = setTimeout(() => {
    queueFlashTimer = undefined;
    btn.classList.remove("queue-flash");
  }, 650);
  if (motion.ms && !motion.reduce) {
    btn.querySelector("svg")?.animate(
      [{ transform: "none" }, { transform: "scale(0.84)", offset: 0.22 }, { transform: "scale(1.16)", offset: 0.58 }, { transform: "none" }],
      { duration: Math.max(220, Math.round(motion.ms * 1.3)), easing: EASE_OUT },
    );
  }
}

/** Flies a song card from `fromEl` (a track row) into the player's Queue button and flashes the icon on arrival.
 *  Under reduced motion or motion 0, skips the flight and flashes the Queue icon immediately. */
export function flyToQueue(songs: Song[], fromEl?: HTMLElement | null) {
  if (!songs.length) return;
  const btn = document.querySelector<HTMLElement>(`[data-drop="${QUEUE}"]`);
  const fallback = document.querySelector<HTMLElement>(".menu.queue:popover-open, [data-queue-zone]");
  const dest = btn ?? fallback;
  if (!dest) return;
  if (!motion.ms || motion.reduce) return flashQueueBtn();
  const g = card(songs, songs[0]);
  const box = g.getBoundingClientRect();
  const at = (fromEl?.querySelector("img, .pic, .cover, .art") ?? fromEl)?.getBoundingClientRect();
  const sx = at && at.width ? at.left : (innerWidth - box.width) / 2;
  const sy = at && at.height ? at.top + (at.height - box.height) / 2 : (innerHeight - box.height) / 2;
  const db = dest.getBoundingClientRect();
  const scale = 0.22;
  const tx = db.left + db.width / 2 - (box.width * scale) / 2;
  const ty = db.top + db.height / 2 - (box.height * scale) / 2;
  // Subtle lifted midpoint so the card feels tossed into the queue rather than linearly sliding.
  const mx = sx + (tx - sx) * 0.42;
  const my = sy + (ty - sy) * 0.35 - 18;
  const dur = Math.max(260, Math.round(motion.ms * 1.7));
  g.style.transform = `translate(${sx}px, ${sy}px)`;
  const arrive = setTimeout(flashQueueBtn, Math.round(dur * 0.78));
  g.animate(
    [
      { transform: `translate(${sx}px, ${sy}px) scale(1)`, opacity: 0.96 },
      { transform: `translate(${mx}px, ${my}px) scale(0.86)`, opacity: 0.96, offset: 0.42 },
      { transform: `translate(${tx}px, ${ty}px) scale(${scale})`, opacity: 0 },
    ],
    { duration: dur, easing: EASE_OUT, fill: "forwards" },
  ).finished.then(
    () => g.remove(),
    () => (clearTimeout(arrive), g.remove()),
  );
}
