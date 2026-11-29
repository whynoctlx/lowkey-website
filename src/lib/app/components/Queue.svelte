<script lang="ts">
  /** The queue (AGENTS.md › Player): a glass panel over the player at its Queue button. What plays, then up next, each
   *  row dragging to a new place as the sidebar's do (Option/Alt marks several), its × taking it out, its right-click a
   *  menu; a song dragged from a track list drops into it at a slot. Open, it behaves as a menu (`menu.ts`): the page
   *  under it is inert (`html.menu-open`), a press outside only closes it, Esc closes it; a spring-loaded drag keeps the
   *  page live till it ends (its drop targets). Spotify holding the queue, it shows
   *  Spotify's up next in the same rows: acting on any of them hands the queue to Lowkey as it shows (`queue.svelte.ts`). */
  import { flushSync, untrack } from "svelte";
  import { SvelteSet } from "svelte/reactivity";
  import { L } from "../i18n";
  import Marquee from "./Marquee.svelte";
  import { EASE_OUT, enter, exit, flips, glides, reorders, settle } from "../actions/motion.svelte";
  import { dismiss } from "../actions/menu";
  import { edgeScroll, songDrop } from "../actions/songdrag.svelte";
  import { clear, jumpTo, moveToTop, queue, remove, reorder, reshuffle, restoreUpcoming, resumeRestored } from "../queue.svelte";
  import type { QueueItem } from "../utils/queue";
  import type { Track } from "../views/Playlist.svelte";

  let {
    playing = false,
    now = null,
    onOpenSource,
    onOpenAlbum,
    onOpenArtist,
    onSavePlaylist,
    liked,
    setLiked,
    addTo,
    anchor,
  }: {
    playing?: boolean;
    /** The playing song as the page knows it: what plays while Spotify has the queue (Lowkey's own `current` is stale then). */
    now?: Track | null;
    onOpenSource?: (uri: string, name: string) => void;
    onOpenAlbum?: (uri: string, name: string, image?: string | null) => void;
    onOpenArtist?: (uri: string, name: string) => void;
    /** Saves what plays and up next as a playlist; its name once made. */
    onSavePlaylist?: () => Promise<string | undefined>;
    liked?: (uri: string) => boolean | undefined;
    setLiked?: (uri: string, on: boolean) => void;
    addTo?: (uri: string, at: HTMLElement) => void;
    /** Where it opens when `toggle` names no button (the Queue button hidden). */
    anchor?: HTMLElement;
  } = $props();

  const LIST = "lowkey:queue-list";
  let panel = $state<HTMLDivElement>();
  let listEl = $state<HTMLDivElement>();
  let ul = $state<HTMLUListElement>();
  let at = $state<HTMLElement | null>(null);

  /** Opened by a song dragged near the player (`openForDrag`): it closes again when the drag goes elsewhere. */
  let autoOpened = false;
  function show(el: HTMLElement | undefined, focus: boolean) {
    if (!panel) return;
    at?.style.removeProperty("anchor-name");
    at = el ?? anchor ?? at;
    at?.style.setProperty("anchor-name", "--queue");
    panel.showPopover();
    // Website: placed from the button's box (the anchor() rules don't resolve inside the demo frame).
    if (at) {
      const r = at.getBoundingClientRect();
      panel.style.inset = `auto ${Math.max(8, innerWidth - r.right - 8)}px ${innerHeight - r.top + 8}px auto`;
    }
    listEl?.scrollTo({ top: 0 });
    if (focus) panel.focus();
  }
  /** Opens the queue at `el` (else `anchor`); open, it closes. */
  export function toggle(el?: HTMLElement) {
    autoOpened = false;
    if (panel?.matches(":popover-open")) return close();
    show(el, true);
  }
  export function close() {
    if (panel?.matches(":popover-open")) panel.hidePopover();
  }
  /** Spring-loaded (`onQueuePeek`): opens at `el` without taking the focus from the drag. */
  export function openForDrag(el?: HTMLElement) {
    if (!panel || panel.matches(":popover-open")) return;
    show(el, false);
    autoOpened = true;
  }
  export function closeIfAutoOpened() {
    if (!autoOpened || drag) return;
    autoOpened = false;
    close();
  }
  // A drag that ended without closing it (dropped into it, on its button) leaves it open as the user's own.
  $effect(() => void (songDrop.dragging || (autoOpened = false)));

  // Open, as a menu (`menu.ts`): a press outside only closes it (what was under the pointer gets neither the press nor
  // its click), but not one in another open menu (the save menu from a row); Esc first clears the picks, then closes it.
  const otherMenu = () => [...document.querySelectorAll(".menu:popover-open")].some((m) => m !== panel);
  const swallow = (c: Event) => (c.preventDefault(), c.stopPropagation());
  function outside(e: MouseEvent) {
    const t = e.target as Element;
    if (panel?.contains(t)) autoOpened = false; // touched: the user's own now
    if (drag || panel?.contains(t) || at?.contains(t) || t.closest?.(".menu:popover-open")) return;
    swallow(e);
    close();
    addEventListener("click", swallow, { capture: true, once: true });
    addEventListener("pointerup", () => setTimeout(() => removeEventListener("click", swallow, true)), { capture: true, once: true });
  }
  const blurred = () => void (!drag && !songDrop.dragging && close());
  // The page under it inert while open, but live under a spring-loaded drag (its drop targets must stay hit-testable).
  const inert = () => document.documentElement.classList.toggle("menu-open", (queue.open && !songDrop.dragging) || otherMenu());
  $effect(() => void (queue.open, songDrop.dragging, inert()));
  // Another menu closing (`dismiss` drops `menu-open` outright) leaves it on while the queue is still open.
  const retoggle = (e: Event) => void (e.target !== panel && setTimeout(inert));
  function esc(e: KeyboardEvent) {
    if (e.key !== "Escape" || drag || otherMenu()) return;
    e.preventDefault();
    e.stopPropagation();
    if (picks.size) return picks.clear();
    close();
    at?.focus();
  }
  $effect(() => {
    const p = panel;
    if (!p) return;
    const listen = (on: boolean) => {
      const f = (on ? addEventListener : removeEventListener).bind(window);
      f("pointerdown", outside as EventListener, true);
      f("contextmenu", outside as EventListener, true);
      f("keydown", esc as EventListener, true);
      f("toggle", retoggle, true);
      f("blur", blurred);
    };
    const toggled = (e: Event) => {
      const on = (e as ToggleEvent).newState === "open";
      queue.open = on;
      listen(on);
      if (on) return void requestAnimationFrame(() => (edges(), measure()));
      dropUndo();
      pointed = null;
      picks.clear();
      if (ctx?.matches(":popover-open")) ctx.hidePopover();
    };
    p.addEventListener("toggle", toggled);
    return () => (p.removeEventListener("toggle", toggled), listen(false), (queue.open = false), otherMenu() || document.documentElement.classList.remove("menu-open"));
  });

  const lowkey = $derived(queue.mode === "lowkey");
  /** Up next as it shows: Lowkey's, or Spotify's (the same rows; any action on them takes the queue over). */
  const list = $derived(lowkey ? queue.upcoming : queue.spotifyQueue);
  const playingTrack = $derived(lowkey ? (queue.current?.track ?? null) : (now ?? null));
  const artistsOf = (t: Track) => t.artists.map((a) => a.name).join(", ");

  // --- Header ---------------------------------------------------------------------------------------------------------

  /** Clear acts at once; for 12 s an Undo under the header puts the cleared rows back. */
  let undone = $state<{ items: QueueItem[]; count: number } | null>(null);
  let undoTimer: ReturnType<typeof setTimeout> | undefined;
  const dropUndo = () => (clearTimeout(undoTimer), (undone = null));
  function clearNow() {
    const snap = list.map((x) => ({ ...x }));
    reflow(clear);
    undone = { items: snap, count: snap.length };
    clearTimeout(undoTimer);
    undoTimer = setTimeout(() => (undone = null), 12000);
  }
  function undoClear() {
    if (undone) restoreUpcoming(undone.items);
    dropUndo();
  }
  // Songs queued since the clear: Undo would drop them, so it goes.
  $effect(() => void (undone && queue.upcoming.some((x) => x.bucket !== "autoplay") && untrack(dropUndo)));
  $effect(() => () => clearTimeout(undoTimer));
  let savedName = $state<string | null>(null);
  let saving = $state(false);
  let savedTimer: ReturnType<typeof setTimeout> | undefined;
  async function save() {
    if (saving || !onSavePlaylist) return;
    saving = true;
    try {
      const name = await onSavePlaylist();
      if (!name) return;
      savedName = name;
      clearTimeout(savedTimer);
      savedTimer = setTimeout(() => (savedName = null), 2400);
    } finally {
      saving = false;
    }
  }
  $effect(() => () => clearTimeout(savedTimer));
  const shuffleAgain = () => reorders(listEl, () => flushSync(reshuffle), EASE_OUT);

  // --- Up next: picks, the drag, the window -----------------------------------------------------------------------------

  /** Rows marked with Option/Alt (ids), dragged or removed together. */
  const picks = new SvelteSet<string>();
  type Drag = { id: string; ids: string[]; fromPicks: boolean; y: number; off: number; py: number; dy: number; moved: boolean; h: number; order: string[] };
  let drag = $state<Drag | null>(null);
  let dragged = false;
  const byId = $derived(new Map(list.map((x) => [x.id, x])));
  const order = $derived(drag?.moved ? drag.order.map((id) => byId.get(id)).filter((x): x is QueueItem => !!x) : list);
  // While a row is dragged no other row shows hover or its ×: the pointer only passes over them (as the sidebar's).
  $effect(() => {
    const on = !!drag?.moved;
    document.documentElement.classList.toggle("row-dragging", on);
    return () => void (on && document.documentElement.classList.remove("row-dragging"));
  });
  /** A change of the rows (a removal, a move to the top): the rest glide to their new places. */
  const reflow = (f: () => void) => reorders(listEl, () => flushSync(f), EASE_OUT);
  const rowOf = (id: string) => ul?.querySelector<HTMLElement>(`li[data-k="${CSS.escape(id)}"]`);
  const pickedIds = () => list.filter((x) => picks.has(x.id)).map((x) => x.id);

  // Over 100 rows only those near the view (± 20) are drawn, spacers standing in for the rest (not while dragging).
  const WHOLE = 100;
  const OVER = 20;
  let first = $state(0);
  let last = $state(60);
  let step = $state(0);
  const long = $derived(order.length > WHOLE);
  /** A song dragged from a track list over the rows: the slot it would go in, a real row-high well (`.drop-slot`). */
  const over = $derived(songDrop.over === LIST ? songDrop.queueIndex : null);
  // Whole while a song is over the rows too: every row in place, so the slot's index math and the glides hold.
  const windowed = $derived(long && !drag?.moved && songDrop.over !== LIST);
  const start = $derived(windowed ? first : 0);
  const rows = $derived(windowed ? order.slice(first, last) : order);
  function measure() {
    if (!listEl || !ul || !windowed) return;
    const li = ul.querySelector<HTMLElement>("li[data-k]");
    if (li) step = li.offsetHeight + (parseFloat(getComputedStyle(ul).rowGap) || 0);
    if (!step) return;
    const top = listEl.scrollTop - (ul.getBoundingClientRect().top - listEl.getBoundingClientRect().top + listEl.scrollTop);
    const f = Math.max(0, Math.floor(top / step) - OVER);
    const l = Math.min(order.length, Math.ceil((top + listEl.clientHeight) / step) + OVER);
    if (f !== first) first = f;
    if (l !== last) last = l;
  }
  $effect(() => void (order.length, windowed, requestAnimationFrame(measure)));
  // The slot opening, moving or closing (or the dropped songs taking it): the rows glide apart and together, as in a
  // row's own drag. Noted before the DOM changes, played after; a new row (a drop) just stands in the slot's place.
  let playSlot: (() => void) | undefined;
  $effect.pre(() => {
    void over;
    untrack(() => (playSlot = flips(ul, EASE_OUT, 0, false)));
  });
  $effect(() => {
    void over;
    untrack(() => (playSlot?.(), (playSlot = undefined)));
  });

  // Which ends have more beyond them: that end fades (a mask on the rows, not the glass), as in Select and AddTo.
  let more = $state({ up: false, down: false });
  function edges() {
    if (!listEl) return;
    const { scrollTop: t, scrollHeight: h, clientHeight: c } = listEl;
    const up = t > 1, down = t + c < h - 1;
    if (up !== more.up || down !== more.down) more = { up, down };
  }
  $effect(() => void (order.length, playingTrack, listEl && requestAnimationFrame(edges)));
  const scrolled = () => (edges(), measure());

  const swallowClick = () => {
    const swallow = (c: Event) => (c.preventDefault(), c.stopPropagation());
    addEventListener("click", swallow, { capture: true, once: true });
    setTimeout(() => removeEventListener("click", swallow, true));
  };

  // A row reorders by dragging, as the sidebar's (Library.svelte): past 4 px it lifts and follows the pointer, the rows
  // it crosses glide out of its way, near the list's ends it scrolls, and it settles into its slot on release. Listened
  // on the window, not with pointer capture: the keyed list moves the row's element, which would lose its capture.
  function grab(e: PointerEvent, it: QueueItem) {
    if (e.button !== 0 || e.ctrlKey || e.metaKey) return;
    if (e.altKey) return sweep(e, it);
    if ((e.target as Element).closest("button")) return;
    const li = (e.currentTarget as HTMLElement).parentElement!;
    const fromPicks = picks.has(it.id) && picks.size > 1;
    const ids = fromPicks ? pickedIds() : [it.id];
    const gap = parseFloat(getComputedStyle(li.parentElement!).rowGap) || 0;
    drag = { id: it.id, ids, fromPicks, y: e.clientY, off: e.clientY - li.getBoundingClientRect().top, py: e.clientY, dy: 0, moved: false, h: li.offsetHeight + gap, order: list.map((x) => x.id) };
    const end = (ev: PointerEvent) => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", end);
      removeEventListener("pointercancel", end);
      drop(ev.type === "pointerup");
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", end);
    addEventListener("pointercancel", end);
  }
  /** Option/Alt-press or -drag across rows marks them (or unmarks, as the first one went), edge-scrolling the list. */
  function sweep(e: PointerEvent, it: QueueItem) {
    e.preventDefault();
    const add = !picks.has(it.id);
    const apply = (id: string) => (add ? picks.add(id) : picks.delete(id));
    apply(it.id);
    const x0 = e.clientX, y0 = e.clientY;
    let px = x0, py = y0, moved = false, raf = 0;
    const paintAt = (x: number, y: number) => {
      const id = document.elementFromPoint(x, y)?.closest<HTMLElement>("li[data-k]")?.dataset.k;
      if (id && byId.has(id)) apply(id);
    };
    const tickEdge = () => {
      if (listEl && edgeScroll(listEl, py, 48)) paintAt(px, py);
      raf = requestAnimationFrame(tickEdge);
    };
    const onMove = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) >= 4) {
        moved = true;
        getSelection()?.removeAllRanges();
        raf = requestAnimationFrame(tickEdge);
      }
      if (moved) {
        const n = Math.max(1, Math.ceil(Math.hypot(ev.clientX - px, ev.clientY - py) / 16));
        for (let i = 1; i <= n; i++) paintAt(px + ((ev.clientX - px) * i) / n, py + ((ev.clientY - py) * i) / n);
      }
      px = ev.clientX;
      py = ev.clientY;
    };
    const onEnd = () => {
      cancelAnimationFrame(raf);
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onEnd);
      removeEventListener("pointercancel", onEnd);
      swallowClick();
    };
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onEnd);
    addEventListener("pointercancel", onEnd);
  }
  function move(e: PointerEvent) {
    const d = drag;
    if (!d) return;
    d.py = e.clientY;
    if (d.moved || Math.abs(e.clientY - d.y) < 4) return;
    getSelection()?.removeAllRanges();
    if (!d.fromPicks) picks.clear();
    if (d.ids.length > 1 && ul) {
      // The other picked rows gather into the lifted one, the rest gliding into their gaps.
      const comp = new Set(d.ids.filter((id) => id !== d.id));
      d.order = d.order.filter((id) => !comp.has(id));
      glides([ul], () => ((d.moved = true), flushSync()), false, EASE_OUT);
      const li = rowOf(d.id);
      li?.getAnimations().forEach((a) => a.id === "glide" && a.cancel());
      const card = li?.querySelector<HTMLElement>(".row");
      if (li && card) d.off = Math.max(0, Math.min(card.offsetHeight - 12, d.py - li.getBoundingClientRect().top));
    } else {
      d.moved = true;
      flushSync();
    }
    place(d);
    requestAnimationFrame(frame);
  }
  function frame() {
    const d = drag;
    if (!d?.moved || !listEl) return;
    edgeScroll(listEl, d.py, d.h * 1.5);
    place(d);
    requestAnimationFrame(frame);
  }
  /** The lifted row is placed from its slot on screen each frame; crossing half a row it takes the next slot. */
  function place(d: Drag) {
    const li = rowOf(d.id);
    if (!li || !ul) return;
    d.dy = d.py - d.off - li.getBoundingClientRect().top;
    const i = d.order.indexOf(d.id);
    const steps = Math.max(-i, Math.min(d.order.length - 1 - i, Math.round(d.dy / d.h)));
    if (!steps) return;
    glides([ul], () => {
      const next = d.order.filter((id) => id !== d.id);
      next.splice(i + steps, 0, d.id);
      d.order = next;
      flushSync();
    }, false, EASE_OUT);
    li.getAnimations().forEach((a) => a.id === "glide" && a.cancel());
    d.dy = d.py - d.off - li.getBoundingClientRect().top;
  }
  function drop(keep: boolean) {
    const d = drag;
    if (!d?.moved) return void (drag = null);
    // The click that ends the drag plays nothing.
    dragged = true;
    requestAnimationFrame(() => setTimeout(() => (dragged = false)));
    const moving = new Set(d.ids);
    const rest = list.filter((x) => !moving.has(x.id));
    // Its slot among the rows it didn't carry, as a slot of the list as it is (`reorder`).
    const slot = Math.min(rest.length, Math.max(0, d.order.indexOf(d.id)));
    const to = slot < rest.length ? list.indexOf(rest[slot]) : list.length;
    // Where the lifted row is seen now: it settles from there into its slot (back to its own on a cancel).
    const was = rowOf(d.id)?.querySelector(".row")?.getBoundingClientRect().top;
    const done = () => {
      drag = null;
      if (keep) reorder(d.ids, to);
      if (keep && d.fromPicks) picks.clear();
      flushSync();
    };
    if (d.ids.length > 1 && ul) glides([ul], done, false, EASE_OUT);
    else done();
    const li = rowOf(d.id);
    const row = li?.querySelector(".row");
    if (!li || !row || was == null) return;
    for (const el of [li, row]) el.getAnimations().forEach((a) => a.id === "glide" && a.cancel());
    settle(row, was - li.getBoundingClientRect().top, EASE_OUT);
  }
  function pick(it: QueueItem) {
    if (dragged) return void (dragged = false);
    picks.clear();
    jumpTo(it.id);
  }

  // --- A row's menu ---------------------------------------------------------------------------------------------------

  let ctx = $state<HTMLDivElement>();
  let ctxItem = $state<QueueItem | null>(null);
  let ctxIds = $state<string[]>([]);
  let ctxAt = $state({ x: 0, y: 0 });
  let ctxRow: HTMLElement | null = null;
  function menuFor(e: MouseEvent, it: QueueItem) {
    e.preventDefault();
    if (!ctx || drag?.moved) return;
    ctxItem = it;
    ctxIds = picks.has(it.id) ? pickedIds() : [it.id];
    ctxRow?.removeAttribute("data-menu");
    ctxRow = e.currentTarget as HTMLElement;
    ctxRow.setAttribute("data-menu", "");
    if (!ctx.matches(":popover-open")) ctx.showPopover();
    flushSync();
    ctxAt = { x: Math.max(8, Math.min(e.clientX, innerWidth - ctx.offsetWidth - 8)), y: Math.max(8, Math.min(e.clientY, innerHeight - ctx.offsetHeight - 8)) };
    ctx.querySelector<HTMLElement>("button")?.focus();
  }
  const run = (f: () => unknown) => (ctx?.hidePopover(), f());
  // The row it was opened on stays lit while it is open (`data-menu`), as the sidebar's.
  const ctxClosed = (e: ToggleEvent) => e.newState === "closed" && ctxRow?.removeAttribute("data-menu");
  function ctxKey(e: KeyboardEvent) {
    if (!ctx || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
    const all = [...ctx.querySelectorAll<HTMLElement>("button:not(:disabled)")];
    const i = all.indexOf(document.activeElement as HTMLElement);
    all[(i + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length]?.focus();
    e.preventDefault();
  }
  /** Row currently pointed at or focused: its long title/artists glide (`Marquee` peek). */
  let pointed = $state<string | null>(null);
  const ctxSaved = $derived(ctxItem ? liked?.(ctxItem.track.uri) : undefined);
  const ctxArtist = $derived(ctxItem?.track.artists.find((a) => a.uri?.startsWith("spotify:artist:")));
</script>

{#snippet cover(t: Track)}
  <span class="art">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>
    {#if t.image}<img src={t.image} alt="" loading="lazy" />{/if}
  </span>
{/snippet}
{#snippet text(t: Track, glide = false, peek = false)}
  <span class="text">
    <span class="name"><Marquee on={glide} {peek}>{t.name}</Marquee></span>
    <span class="who"><Marquee on={glide} {peek}>{artistsOf(t)}</Marquee></span>
  </span>
{/snippet}

<div class="menu queue" class:free={!at} popover="manual" bind:this={panel} role="dialog" tabindex="-1" aria-label={L.queue.title}>
  <!-- Its name and tools on one row, where it plays from under them over the whole width (never cut short by the tools). -->
  <header class="head">
    <div class="head-top">
      <h2 class="t-group">{L.queue.title}</h2>
      <div class="tools">
      <button class="tool" aria-label={L.queue.reshuffle} data-tip={L.queue.reshuffle} disabled={list.length < 2} onclick={shuffleAgain}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5" /></svg>
      </button>
      {#if onSavePlaylist}
        <button class="tool" aria-label={L.queue.savePlaylist} data-tip={L.queue.savePlaylist} disabled={saving || (!playingTrack && !list.length)} onclick={save}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h12M3 12h12M3 18h8M18 14v8M14 18h8" /></svg>
        </button>
      {/if}
      <button class="tool clear" aria-label={L.queue.clear} data-tip={L.queue.clear} disabled={!list.length} onclick={clearNow}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V7M6.5 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h6a1.5 1.5 0 0 0 1.5-1.5L17.5 7" /></svg>
      </button>
      </div>
    </div>
    {#if !lowkey}
      <span class="from spotify"><span class="dot" class:live={playing} aria-hidden="true"></span>{L.queue.spotifyMode}</span>
    {:else if queue.current?.bucket === "autoplay"}
      <span class="from">{L.queue.autoplay} · {L.queue.autoplayHint}</span>
    {:else if queue.sourceName}
      {#if queue.sourceUri && onOpenSource}
        <button class="link from" onclick={() => (close(), onOpenSource?.(queue.sourceUri!, queue.sourceName!))}>{L.queue.playingFrom(queue.sourceName)}</button>
      {:else}
        <span class="from">{L.queue.playingFrom(queue.sourceName)}</span>
      {/if}
    {/if}
  </header>
  {#if savedName}
    <p class="status" role="status" in:enter={{ y: -4, collapse: true }} out:exit={{ y: -4, collapse: true }}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 12.5 10 17 18.5 7.5" /></svg>{L.queue.savedPlaylist(savedName)}
    </p>
  {/if}
  {#if undone}
    <p class="status undo-bar" role="status" in:enter={{ y: -4, collapse: true }} out:exit={{ y: -4, collapse: true }}>
      <span>{L.queue.cleared(undone.count)}</span>
      <button class="link undo" onclick={undoClear}>{L.queue.undo}</button>
    </p>
  {/if}
  <hr />

  <div class="body" class:up={more.up} class:down={more.down} bind:this={listEl} onscroll={scrolled} data-drop-scroll="queue" data-drop={LIST}>
    {#if !playingTrack && !list.length && songDrop.over !== LIST}
      <div class="empty">
        <p class="t-group">{L.queue.empty}</p>
        <p class="hint">{L.queue.emptyHint}</p>
      </div>
    {:else}
      {#if playingTrack}
        <p class="t-label sec">{L.queue.nowPlaying}</p>
        {#if lowkey && queue.restoredPaused}
          <button class="now-row hl" data-no-tip aria-label={L.common.playItem(playingTrack.name)} onclick={resumeRestored}
            onpointerenter={() => (pointed = "__now__")} onpointerleave={() => pointed === "__now__" && (pointed = null)}>
            {@render cover(playingTrack)}{@render text(playingTrack, queue.open && pointed === "__now__", true)}
            <span class="eq held" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
          </button>
        {:else}
          <div class="now-row" role="presentation" data-no-tip
            onpointerenter={() => (pointed = "__now__")} onpointerleave={() => pointed === "__now__" && (pointed = null)}>
            {@render cover(playingTrack)}{@render text(playingTrack, queue.open && (playing || pointed === "__now__"), !playing)}
            <span class="eq" class:held={!playing} aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
          </div>
        {/if}
      {/if}

      <p class="t-label sec">{L.queue.upNext}<span class="count">{list.length}</span></p>
      <ul class="rows" data-no-tip bind:this={ul} data-count={order.length}>
        <!-- Nothing up next from Spotify: a quiet note where the rows would be. -->
        {#if !order.length && over == null && !lowkey}<li class="note">{L.queue.spotifyEmpty}</li>{/if}
        {#if windowed && start}<li class="spacer" aria-hidden="true" style:height="{start * step}px"></li>{/if}
        {#each rows as it, i (it.id)}
          {@const idx = start + i}
          {@const lifted = !!drag?.moved && drag.id === it.id}
          {@const stack = lifted && drag!.ids.length > 1 ? drag!.ids.filter((id) => id !== it.id).map((id) => byId.get(id)).filter((x): x is QueueItem => !!x) : null}
          <!-- Every row is one --lib-row high (no heading inside, no enter/exit: they would fight the drag's glides). -->
          {#if over === idx}<li class="drop-slot" style:--slots={songDrop.count > 1 ? songDrop.count : undefined} aria-hidden="true"></li>{/if}
          <li data-k={it.id} data-q-idx={idx} style:--slots={lifted && drag!.ids.length > 1 ? drag!.ids.length : undefined}>
            <!-- svelte-ignore a11y_click_events_have_key_events (Enter plays it, below) -->
            <div class="row hl" role="button" tabindex="0"
              class:picked={picks.has(it.id) && !lifted} class:lifted class:multi={!!stack?.length} style:--dy={lifted ? `${drag!.dy}px` : undefined}
              onpointerenter={() => (pointed = it.id)} onpointerleave={() => pointed === it.id && (pointed = null)}
              onfocus={() => (pointed = it.id)} onblur={() => pointed === it.id && (pointed = null)}
              onpointerdown={(e) => grab(e, it)} onclick={() => pick(it)} onkeydown={(e) => e.key === "Enter" && (e.preventDefault(), pick(it))}
              oncontextmenu={(e) => menuFor(e, it)}>
              <span class="art-wrap">
                {@render cover(it.track)}
                <span class="pick-box" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5.5 12.5 10 17 18.5 7.5" /></svg></span>
              </span>
              {@render text(it.track, queue.open && pointed === it.id && !drag?.moved, true)}
              {#if lifted && drag!.ids.length > 1}<span class="badge drag-n" aria-hidden="true">{drag!.ids.length}</span>{/if}
              {#if it.bucket === "autoplay"}<span class="auto-tag">{L.queue.autoplay}</span>{/if}
              <button class="x" aria-label={L.queue.remove} data-tips data-tip={L.queue.remove} onclick={(e) => (e.stopPropagation(), reflow(() => remove([it.id])))}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17" /></svg>
              </button>
              {#if stack?.length}
                <span class="stack" aria-hidden="true">
                  {#each stack.slice(0, 3) as s (s.id)}
                    <span class="stack-row">
                      {@render cover(s.track)}
                      <span class="text">
                        <span class="name">{s.track.name}</span>
                        <span class="who">{artistsOf(s.track)}</span>
                      </span>
                    </span>
                  {/each}
                  {#if stack.length > 3}
                    <span class="stack-more">{L.library.more(stack.length - 3)}</span>
                  {/if}
                </span>
              {/if}
            </div>
          </li>
        {/each}
        <!-- The slot at the end (or the only one, with what a drop does when nothing is up next). -->
        {#if over != null && over >= order.length}<li class="drop-slot" style:--slots={songDrop.count > 1 ? songDrop.count : undefined} aria-hidden="true">{#if !order.length}{L.queue.dropHere}{/if}</li>{/if}
        {#if windowed && order.length - start - rows.length > 0}<li class="spacer" aria-hidden="true" style:height="{(order.length - start - rows.length) * step}px"></li>{/if}
      </ul>
    {/if}
  </div>

  <!-- A row's menu: at the pointer, its actions on the marked rows when it is one of them. -->
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div class="menu ctx" popover="manual" use:dismiss={() => null} bind:this={ctx} ontoggle={ctxClosed} role="menu" tabindex="-1" aria-label={ctxIds.length > 1 ? L.library.selected(ctxIds.length) : L.player.songActions} style:left="{ctxAt.x}px" style:top="{ctxAt.y}px" onkeydown={ctxKey}>
    {#if ctxItem}
      {@const it = ctxItem}
      {#if ctxIds.length > 1}<p class="t-label head">{L.library.selected(ctxIds.length)}</p><hr />{/if}
      <button role="menuitem" onclick={() => run(() => jumpTo(it.id))}>
        <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path class="fill" d="M7 4.5v15L19 12z" /></svg><span>{L.queue.playNow}</span>
      </button>
      <button role="menuitem" disabled={list[0]?.id === it.id && ctxIds.length === 1} onclick={() => run(() => reflow(() => moveToTop(ctxIds)))}>
        <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14M12 20V9M7 13l5-5 5 5" /></svg><span>{L.queue.moveToTop}</span>
      </button>
      <button role="menuitem" onclick={() => run(() => reflow(() => (remove(ctxIds), picks.clear())))}>
        <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17" /></svg><span>{L.queue.remove}</span>
      </button>
      {#if (ctxSaved !== undefined && setLiked) || (it.track.album_uri && onOpenAlbum) || (ctxArtist && onOpenArtist)}<hr />{/if}
      {#if ctxSaved !== undefined && setLiked}
        <button role="menuitem" class="act" class:liked={ctxSaved} onclick={() => run(() => (ctxSaved ? (addTo && ctxRow ? addTo(it.track.uri, ctxRow) : setLiked?.(it.track.uri, false)) : setLiked?.(it.track.uri, true)))}>
          <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" /></svg>
          <span>{ctxSaved ? (addTo ? L.common.saved : L.common.unlike) : L.common.like}</span>
        </button>
      {/if}
      {#if it.track.album_uri && onOpenAlbum}
        <button role="menuitem" onclick={() => run(() => (close(), onOpenAlbum?.(it.track.album_uri!, it.track.album, it.track.image)))}>
          <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><circle class="fill" cx="12" cy="12" r="2" /></svg><span>{L.player.open}</span>
        </button>
      {/if}
      {#if ctxArtist && onOpenArtist}
        <!-- Its artist, by name: a person's glyph says where it goes. -->
        <button role="menuitem" onclick={() => run(() => (close(), ctxArtist && onOpenArtist?.(ctxArtist.uri!, ctxArtist.name)))}>
          <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg><span>{ctxArtist.name}</span>
        </button>
      {/if}
    {/if}
  </div>
</div>

<style>
  /* The global .menu glass, above the Queue button (its right edge with it, flipped where the window ends), as wide as
     one and a half pickers; a header, then the rows scrolling under it. */
  .queue {
    position-anchor: --queue;
    bottom: calc(anchor(top) + var(--sp-2));
    right: calc(anchor(right) - var(--sp-2));
    position-try-fallbacks: flip-inline;
    width: min(calc(var(--pick-w) * 1.5), calc(100vw - 2 * var(--sp-3)));
    max-height: min(70vh, calc(14 * var(--lib-row)));
    overflow: hidden; /* the rows scroll (.body), not the popover */
    box-sizing: border-box;
    flex-direction: column;
    transform-origin: bottom right;
    outline: none;
  }
  .queue.free { inset: auto var(--gutter) var(--sp-7) auto; }
  .queue:popover-open { display: flex; }

  .head { flex: none; display: flex; flex-direction: column; gap: var(--sp-0); padding: var(--sp-2); }
  .head-top { display: flex; align-items: center; justify-content: space-between; gap: var(--sp-2); }
  .head-top h2 { min-width: 0; margin: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .from { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-size: var(--sub-fs); color: var(--fg-3); text-align: left; }
  .from.spotify { display: flex; align-items: center; gap: var(--sp-2); }
  /* Where it plays from: text, not a menu row (the global .menu rows skip .link), underlined while touched. */
  .head button.link { display: block; max-width: 100%; margin: 0; padding: 0; border: 0; border-radius: 0; background: none; font: inherit; font-size: var(--sub-fs); line-height: 1.3; transition: color var(--m-2) var(--ease); }
  .head button.link:is(:hover, :focus-visible) { color: var(--fg); text-decoration: underline; text-underline-offset: 2px; outline: none; }
  /* Spotify has the queue: a quiet dot (--now while it plays) before its line. */
  .from .dot { flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--fg-3); }
  .from .dot.live { background: var(--now); }
  .head .tools { flex: none; display: flex; align-items: center; gap: var(--sp-0); }
  .head .tool svg { flex: none; width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }
  /* The header's buttons: --ctl-h squares, quiet until touched (the menu's --lit); Clear tints --danger. */
  .queue .head button.tool { flex: none; width: var(--ctl-h); height: var(--ctl-h); margin: 0; padding: 0; justify-content: center; color: var(--fg-2); }
   .queue .head button.tool.clear:not(:disabled):is(:hover, :focus-visible) { color: var(--danger); }
  .queue .head button.tool.clear:not(:disabled):is(:hover, :focus-visible) svg { color: inherit; }
  .head button.tool:disabled { opacity: 0.4; }
  .status { flex: none; display: flex; align-items: center; gap: var(--sp-1); margin: 0; padding: 0 var(--sp-2) var(--sp-1); font-size: var(--sub-fs); color: var(--fg-2); }
  .undo-bar { justify-content: space-between; }
  .queue .undo-bar button.undo { flex: none; width: auto; margin: 0; padding: 0; border: 0; background: none; font: inherit; color: var(--accent); font-weight: 500; }
  .queue .undo-bar button.undo:is(:hover, :focus-visible) { text-decoration: underline; text-underline-offset: 2px; outline: none; }
  .status svg { flex: none; width: 13px; height: 13px; fill: none; stroke: var(--accent); stroke-width: 2.25; stroke-linecap: round; stroke-linejoin: round; }

  /* The rows scroll; an end with more beyond it fades over --sp-6. */
  .queue > hr { flex: none; margin-top: 0; margin-bottom: 0; }
  .body { flex: 1; min-height: 0; padding-bottom: var(--sp-1); max-height: min(55vh, calc(10 * var(--lib-row))); overflow-y: auto; overflow-x: clip; --fade-up: 0px; --fade-down: 0px;
    -webkit-mask: linear-gradient(transparent, #000 var(--fade-up), #000 calc(100% - var(--fade-down)), transparent);
    mask: linear-gradient(transparent, #000 var(--fade-up), #000 calc(100% - var(--fade-down)), transparent); }
  .body.up { --fade-up: var(--sp-6); }
  .body.down { --fade-down: var(--sp-6); }
  .sec { display: flex; align-items: baseline; gap: var(--sp-2); padding: var(--sp-2) var(--sp-2) var(--sp-1); }
  .count { font-weight: 500; font-variant-numeric: tabular-nums; }
  .empty { padding: var(--sp-6) var(--sp-4); text-align: center; }
  .empty .t-group { margin: 0 0 var(--sp-1); }
  .hint { margin: 0; font-size: var(--sub-fs); color: var(--fg-3); }

  /* Rows as the sidebar's: a cover and a name over its artists, --lib-row high, --sp-0 apart. */
  .rows { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--sp-0); min-height: var(--lib-row); }
  li { position: relative; flex: none; border-radius: var(--r-2); }
  .spacer { flex: none; }
  .row, .now-row { display: flex; align-items: center; gap: var(--sp-3); height: var(--lib-row); padding: 0 var(--sp-2); box-sizing: border-box; border-radius: var(--r-2); min-width: 0; }
  .queue .body button.now-row { width: 100%; height: var(--lib-row); gap: var(--sp-3); margin: 0; padding: 0 var(--sp-2); }
  .art-wrap { position: relative; flex: none; }
  .art { position: relative; flex: none; display: grid; place-items: center; width: var(--lib-art); height: var(--lib-art); overflow: hidden; border-radius: var(--r-1); background: color-mix(in srgb, var(--fg) 5%, transparent); color: color-mix(in srgb, var(--fg) 30%, transparent); outline: 0.5px solid color-mix(in srgb, var(--fg) 10%, transparent); outline-offset: -0.5px; }
  .art svg { width: 45%; height: 45%; fill: none; stroke: currentColor; stroke-width: 2; }
  .art img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: var(--sp-0); }
  .name, .who { min-width: 0; line-height: 1.3; }
  .name { font-size: var(--fs); color: var(--fg); }
  .who { font-size: var(--sub-fs); color: var(--fg-2); }
  .now-row .name { color: var(--now); font-weight: 600; }
  /* One of Spotify's picks (Autoplay): a quiet word at its end, so every row keeps one height; it lies in the ×'s place
     (ending --sp-2 short of its end), giving way to it while the row is touched. */
  .auto-tag { flex: none; margin-right: calc(var(--sp-2) - var(--ctl-h)); font-size: var(--micro-fs); color: var(--fg-3); transition: opacity var(--m-2) var(--ease); }

  /* Remove: a quiet cross at the row's end, showing while the row is touched. */
  .queue .row button.x { flex: none; width: var(--ctl-h); height: var(--ctl-h); margin: 0; padding: 0; justify-content: center; color: var(--fg-3); opacity: 0; transition: opacity var(--m-2) var(--ease), background var(--m-2) var(--ease); }
  .row .x svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }
  :global(html:not(.song-dragging, .row-dragging, .song-picking)) .row:not(.lifted):is(:hover, :focus-visible, :focus-within) .x { opacity: 1; transition-duration: var(--m-1); }
  :global(html:not(.song-dragging, .row-dragging, .song-picking)) .row:not(.lifted):is(:hover, :focus-visible, :focus-within) .auto-tag { opacity: 0; transition-duration: var(--m-1); }
  .row .badge { flex: none; }
  .row:global([data-menu]):not(.picked, .lifted) { background: var(--hover); box-shadow: var(--hover-edge); transition-duration: var(--m-1); }
  /* Nothing up next: a quiet line in the rows' place. */
  .note { display: flex; align-items: center; height: var(--lib-row); padding: 0 var(--sp-2); font-size: var(--sub-fs); color: var(--fg-3); }

  /* A row being dragged: lifted over the others (glass, --shadow), under the pointer; its slot a --active well. */
  .row.lifted { position: relative; z-index: 2; transform: translateY(var(--dy)); scale: 1.02; background: var(--glass-menu); -webkit-backdrop-filter: var(--glass-blur); backdrop-filter: var(--glass-blur); box-shadow: var(--shadow); transition: scale var(--m-2) var(--ease-out); }
  li:has(> .row.lifted) { z-index: 3; background: var(--active); }
  /* Several picked rows dragged together: stacked card + exact N-row reserved well so neighbours never jump on drop. */
  li:has(> .row.lifted.multi) { position: relative; height: calc(var(--slots, 1) * var(--lib-row) + (var(--slots, 1) - 1) * var(--sp-0)); }
  .row.lifted.multi {
    position: absolute; top: 0; left: 0; right: 0; height: auto;
    display: grid; grid-template-columns: auto minmax(0, 1fr) auto; grid-template-rows: var(--lib-row) auto;
    align-items: center; column-gap: var(--sp-3); row-gap: 0;
  }
  .row.lifted.multi :is(.auto-tag, .x) { display: none; }
  .drag-n { flex: none; margin-left: auto; }
  .stack { grid-column: 1 / -1; grid-row: 2; display: flex; flex-direction: column; gap: var(--sp-0); padding: var(--sp-0) 0 var(--sp-1); min-width: 0; }
  .stack-row { display: flex; align-items: center; gap: var(--sp-3); height: var(--lib-row); min-width: 0; }
  .stack-row :is(.name, .who) { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .stack-more { padding: var(--sp-1) 0 var(--sp-1) calc(var(--lib-art) + var(--sp-3)); color: var(--fg-3); font-size: var(--sub-fs); font-weight: 500; font-variant-numeric: tabular-nums; }
  .row.lifted .pick-box { opacity: 0 !important; }
  .row.hl { transition-property: background, box-shadow, scale; transition-timing-function: var(--ease-out); }
  :global(html.row-dragging) .row:not(.lifted):hover, :global(html.song-dragging) .row:hover { background: none; box-shadow: none; }
  @media (prefers-reduced-motion: reduce) { .row.lifted { scale: none; } }

  /* Songs dragged in from a track list: the rows part round a --active well reserving one slot per dragged song. */
  .drop-slot { display: flex; align-items: center; justify-content: center; height: calc(var(--slots, 1) * var(--lib-row) + (var(--slots, 1) - 1) * var(--sp-0)); background: var(--active); font-size: var(--sub-fs); color: var(--fg-3); pointer-events: none; }

  .ctx { position: fixed; position-anchor: none; inset: auto; min-width: 164px; transform-origin: top left; }
  .ctx button:disabled { opacity: 0.4; }
  .ctx .kind { flex: none; width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; color: var(--fg-3); }
  .ctx .kind .fill { fill: currentColor; stroke: none; }
  .ctx .act.liked .kind { fill: currentColor; color: var(--accent); }
  .ctx .head { display: block; margin: 0; padding: var(--sp-2) var(--sp-2) var(--sp-1); }
</style>
