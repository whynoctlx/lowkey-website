<script lang="ts" module>
  export type LibItem = { uri: string; name: string; image?: string | null; sub?: string; count?: number; /** Songs can be added (own or collaborative playlist). */ editable?: boolean; /** The user's own playlist. */ own?: boolean; /** An album card's artist uris, its own first (Home). */ artists?: string[]; /** A playlist's Spotify folder (innermost; its name the whole path). */ folder?: { id: string; name: string }; /** When a playlist last changed (ms). */ changed?: number };
  export type Lib = {
    /** `uris`: the liked songs (missing in a cache from an older build). */
    liked: { uri: string; count: number; uris?: string[] };
    playlists: LibItem[];
    albums: LibItem[];
    artists: LibItem[];
    /** Every Spotify folder in Spotify's order, empty ones too (missing in a cache from an older build). */
    folders?: Folder[];
  };
  /** A Spotify folder: `name` its whole path ("A / B"), `leaf` its own name. */
  export type Folder = { id: string; name: string; leaf: string };
  /** A change to the folders (Rust `FolderEdit`): a playlist's uri or a folder's id moves to folder `to` or out. */
  export type FolderEdit = { op: "create"; name: string; parent?: string } | { op: "rename"; id: string; name: string } | { op: "delete"; id: string } | { op: "move"; item: string; to?: string; before?: string; after?: string } | { op: "movemany"; items: string[]; to?: string };
  /** The sidebar's order (Sort by): Spotify's own (newest saved first), last played here, by name, by creator, or as
   *  dragged (custom; dragging a row of Playlists, Albums or Artists picks it). */
  export type LibSort = "added" | "played" | "name" | "creator" | "custom";
  export type Density = "compact" | "regular" | "spacious";
  export const DENSITIES: Density[] = ["compact", "regular", "spacious"];
  export type Row = LibItem & { kind: "playlists" | "albums" | "artists" | "liked" | "recent" | "home"; line: string };

</script>

<script lang="ts">
  import { L } from "../i18n";
  import { tagged } from "../utils/tags";
  import { remember } from "../settings";
  import { EASE_OUT, enter, exit, flips, glides, reorders, settle } from "../actions/motion.svelte";
  import { dismiss } from "../actions/menu";
  import { edits } from "../actions/edits";
  import { edgeScroll, flyToQueue, onSongDrop, songDrop } from "../actions/songdrag.svelte";
  import { flushSync, tick, untrack } from "svelte";
  import { SvelteSet } from "svelte/reactivity";
  import PlayIcon from "../components/PlayIcon.svelte";
  import Marquee from "../components/Marquee.svelte";
  let {
    lib,
    error,
    current,
    holds = [],
    playing = false,
    selected,
    open,
    reload,
    login,
    mini = false,
    recent,
    home,
    homeOn = false,
    pins = [],
    setPins,
    sort = "added",
    setSort,
    playedAt = {},
    play,
    onPlayNext,
    onAddToQueue,
    remove,
    density = "regular",
    setDensity,
    splitOwn = true,
    setSplitOwn,
    orders = {},
    setOrders,
    kbd = "",
    fresh,
    tags = true,
    addSong,
    create,
    editFolder,
    rename,
  }: {
    lib: Lib | null;
    error: string;
    /** Uri of the playing context, highlighted in the list. */
    current?: string;
    /** Uris of the rows marked as playing (the page picks one tier: playlists, artists, Liked songs, the source). */
    holds?: string[];
    /** Whether that context is playing (the equaliser bounces) or paused (it holds still). */
    playing?: boolean;
    /** Uri of the item open on the main screen. */
    selected?: string;
    open: (row: Row) => void;
    reload: () => void;
    login: () => void;
    /** Icon-only view: covers without text, search or filters. */
    mini?: boolean;
    /** Recently played as one playlist row, under Liked songs in Quick access (none until a track played). */
    recent?: Row;
    /** Home, the first row of Quick access. */
    home: () => void;
    /** Home is the open view. */
    homeOn?: boolean;
    /** Pinned items' uris, in their order: a section of their own under Quick access. */
    pins?: string[];
    setPins: (uris: string[]) => void;
    sort?: LibSort;
    setSort: (s: LibSort) => void;
    /** When each item last played here (ms), for the Recently played order. */
    playedAt?: Record<string, number>;
    /** Plays an item, or pauses / resumes it when it is the one playing. */
    play: (uri: string) => void;
    /** Queues one or more sidebar items right after the playing song. */
    onPlayNext?: (rows: Row[]) => void;
    /** Adds one or more sidebar items to the end of the queue. */
    onAddToQueue?: (rows: Row[]) => void;
    /** Takes one or more items out of the library (unfollows artists or playlists, removes albums). */
    remove: (r: Row | Row[]) => void;
    /** The sidebar's own density (AGENTS.md "Density"): compact rows are one line each, spacious ones larger. */
    density?: Density;
    setDensity: (d: Density) => void;
    /** Your playlists as their own section under Pinned, reordered by dragging; off, they stay among Playlists. */
    splitOwn?: boolean;
    setSplitOwn: (on: boolean) => void;
    /** Each section's dragged order (uris, by section key). Quick access and Your playlists always keep theirs;
     *  Playlists, Albums and Artists under the Custom sort. */
    orders?: Record<string, string[]>;
    setOrders: (orders: Record<string, string[]>) => void;
    /** The search field's shortcut, shown at its right end. */
    kbd?: string;
    /** Playlists changed since last opened here: a dot at the row's left. */
    fresh?: Set<string>;
    /** A name's [...], (...) and <...> parts as .tags (Settings › Sidebar › Brackets as tags, `utils/tags.ts`). */
    tags?: boolean;
    /** Songs dropped on a playlist (or Liked songs) row. */
    addSong?: (row: Row, songs: string[]) => void;
    /** Makes a playlist of this name (the + button), in `folder` if given; resolves to its uri. */
    create?: (name: string, folder?: string) => Promise<string | undefined>;
    /** Makes, renames, deletes or moves into a Spotify folder; resolves once the library shows it. */
    editFolder?: (edit: FolderEdit) => Promise<unknown>;
    /** Renames one of the user's own playlists on Spotify. */
    rename?: (uri: string, name: string) => Promise<unknown>;
  } = $props();

  const MAC = document.documentElement.classList.contains("mac");
  type Filter = "playlists" | "albums" | "artists";
  const filters: [Filter, string][] = [
    ["playlists", L.library.playlists],
    ["albums", L.library.albums],
    ["artists", L.library.artists],
  ];
  let filter = $state<Filter | null>(null);
  /** Uri of the row under the pointer (or focused): its long name glides to its end. */
  let pointed = $state<string | undefined>();
  let query = $state("");
  // Folded sections (by key), remembered on this machine; a search or the icon-only view shows every section open.
  const FOLDED = "lib-folded";
  let folded = $state<string[]>((() => { try { return JSON.parse(localStorage.getItem(FOLDED) ?? "[]"); } catch { return []; } })());
  function fold(f: string, all = false) {
    if (all) {
      const keys = sections.filter((s) => s.f !== "quick" && s.f !== "pinned").map((s) => s.f);
      folded = folded.includes(f) ? folded.filter((x) => !keys.includes(x)) : [...new Set([...folded, ...keys])];
    } else {
      folded = folded.includes(f) ? folded.filter((x) => x !== f) : [...folded, f];
    }
    remember(FOLDED, JSON.stringify(folded));
  }
  const shut = (f: string) => f !== "pinned" && !mini && !query.trim() && folded.includes(f);
  let menu: HTMLElement;
  let filterBtn: HTMLElement;
  let searchEl = $state<HTMLInputElement>();
  /** The sidebar's search shortcut (⇧⌘F / Ctrl+Shift+F) lands here. */
  export const focusSearch = () => searchEl?.select();

  // Under the name, the kind and its detail, as Spotify: "Playlist · 42 songs", "Album · Daft Punk", "Artist".
  const meta = (r: Row) => r.line;

  const rows = $derived.by((): Row[] => {
    if (!lib) return [];
    const all: Row[] = [
      ...lib.playlists.map((p) => ({ ...p, kind: "playlists" as const, line: p.count == null ? L.kind.playlist : `${L.kind.playlist} · ${L.common.songs(p.count)}` })),
      ...lib.albums.map((a) => ({ ...a, kind: "albums" as const, line: `${L.kind.album} · ${a.sub ?? ""}` })),
      ...lib.artists.map((a) => ({ ...a, kind: "artists" as const, line: L.kind.artist })),
    ];
    const q = query.trim().toLocaleLowerCase(L.locale);
    // The search finds a row by its name, or by the section it sits in: its folder's path, its kind (Albums…),
    // Made by you / Made by others, Pinned; so typing a folder or a category shows all of it.
    const has = (t?: string) => !!t && t.toLocaleLowerCase(L.locale).includes(q);
    const kinds = new Map(filters);
    const found = (r: Row) =>
      has(r.name) || has(r.folder?.name) || has(kinds.get(r.kind as Filter)) || (splitOwn && has(r.own ? L.library.yours : L.library.saved)) || (pins.includes(r.uri) && has(L.library.pinned));
    return all.filter((r) => (!filter || r.kind === filter) && (!q || found(r)));
  });
  // Quick access: Home, Liked songs and Recently played; always there, whatever the filter. The search
  // narrows it too.
  const quick = $derived.by((): Row[] => {
    if (!lib) return [];
    const q = query.trim().toLocaleLowerCase(L.locale);
    const liked: Row[] = lib.liked.count ? [{ uri: lib.liked.uri, name: L.library.likedSongs, kind: "liked", line: `${L.kind.playlist} · ${L.common.songs(lib.liked.count)}` }] : [];
    const start: Row = { uri: "lowkey:home", name: L.app.home, kind: "home", line: "" };
    const quickHit = L.library.quick.toLocaleLowerCase(L.locale).includes(q);
    return [start, ...liked, ...(recent ? [recent] : [])].filter((r) => !q || quickHit || r.name.toLocaleLowerCase(L.locale).includes(q));
  });
  const available = $derived(filters.filter(([f]) => (lib?.[f].length ?? 0) > 0));
  // Sections like ChatGPT's "Projekty"/"Nedávne", each under its label; a filter leaves Quick access and its own kind.
  /** Items picked in the sidebar via Option/Alt-click, in pick order, for batch drag or right-click actions. */
  const picks = new SvelteSet<string>();
  const clearPicks = () => untrack(() => picks.size) && picks.clear();
  $effect(() => {
    if (!picks.size) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || drag?.moved || editing) return;
      e.preventDefault();
      e.stopPropagation();
      picks.clear();
    };
    const onOut = (e: PointerEvent) => {
      if (e.button !== 0 || e.altKey || drag?.moved) return;
      const el = e.target as Element | null;
      if (!el || el.closest(".lib .row, .menu, .lib .fold, .lib header")) return;
      picks.clear();
    };
    addEventListener("keydown", onKey, true);
    addEventListener("pointerdown", onOut, true);
    return () => {
      removeEventListener("keydown", onKey, true);
      removeEventListener("pointerdown", onOut, true);
    };
  });
  let drag = $state<{ f: string; uri: string; uris: string[]; fromPicks: boolean; y: number; off: number; px: number; py: number; dy: number; moved: boolean; out?: boolean; into?: number; dir?: string; at?: number; h: number; order: string[] } | null>(null);
  // Sort by: a stable sort, so ties (never played, the same creator) keep Spotify's order.
  const sorted = $derived.by(() => {
    const by: Record<LibSort, ((a: Row, b: Row) => number) | null> = {
      added: null,
      played: (a, b) => (playedAt[b.uri] ?? 0) - (playedAt[a.uri] ?? 0),
      name: (a, b) => a.name.localeCompare(b.name, L.locale, { sensitivity: "base" }),
      custom: null,
      creator: (a, b) => (a.sub ?? "").localeCompare(b.sub ?? "", L.locale, { sensitivity: "base" }) || a.name.localeCompare(b.name, L.locale, { sensitivity: "base" }),
    };
    return by[sort] ? [...rows].sort(by[sort]!) : rows;
  });
  // Other picked rows gathered into the lifted row while a multi-row drag runs: hidden from their sections so the
  // batch drags as one card (with its count badge) and never trips over its own rows.
  const along = $derived(drag?.moved && drag.uris.length > 1 ? new Set(drag.uris.filter((u) => u !== drag!.uri)) : null);
  // Pinned: in the order the user set (a drag shows its own until it drops), whatever the sort; the filter and the
  // search narrow it as any section.
  // A dragged row has one slot only: a pinned one dragged out shows in its own section (`place`), any other dragged
  // over Pinned shows there, the rows where it left closing up and those where it goes making room.
  const order = $derived.by(() => {
    const base =
      drag?.f === "pinned"
        ? (drag.out ? drag.order.filter((u) => u !== drag!.uri) : drag.order)
        : drag?.into != null
          ? (() => {
              const clean = along ? pins.filter((u) => !along.has(u)) : pins;
              const at = Math.min(clean.length, drag!.into!);
              return [...clean.slice(0, at), drag!.uri, ...clean.slice(at)];
            })()
          : pins;
    return along ? base.filter((u) => !along.has(u)) : base;
  });
  const byUri = $derived(new Map(rows.map((r) => [r.uri, r])));
  // A playlist dragged into another folder (or out of its own) shows there at once, at `at`, the rows there making
  // room and those it left closing up; dropped, it stays there (`moving`) till Spotify's answer moves it for real.
  let moving = $state<{ uris: Set<string>; dir: string } | null>(null);
  // A folded folder has no slot to show: the row stays lifted where it is, the folder lit as the target.
  const shift = $derived(drag?.dir != null && !(drag.dir && shut(`folder:${drag.dir}`)) ? { uris: new Set([drag.uri]), dir: drag.dir } : moving);
  // The section a playlist moved into (`dir`) shows in, where it can take a slot: its folder; out of folders, Your
  // playlists, or its kind's section (dropped there under another sort, every kind keeps the order it shows, now as Custom).
  const goal = (uri: string, dir: string | undefined) =>
    dir ? `folder:${dir}` : dir === "" ? (splitOwn && byUri.get(uri)?.own ? "own" : byUri.get(uri)?.kind) : undefined;
  // A row's own section outside Pinned: its folder's, or as `goal`.
  const homeSec = (uri: string) => goal(uri, byUri.get(uri)?.folder?.id ?? "");
  // The section whose slot `at` the dragged row takes: the one it moved into, or a pinned one dragged out, its own.
  // While a row or a folder is dragged no other row shows hover: the pointer only passes over them (as a dragged song).
  $effect(() => void document.documentElement.classList.toggle("row-dragging", !!drag?.moved || !!secDrag?.moved));
  const allPlaylists = (uris: string[]) => uris.every((u) => byUri.get(u)?.kind === "playlists");
  // A section the dragged row (or picked batch) can go into; every other dims while the drag runs.
  const takesRow = (d: NonNullable<typeof drag>, f: string) =>
    f === d.f ||
    (d.f !== "quick" &&
      (f === "pinned" ||
        (d.uris.length === 1 && (f === homeSec(d.uri) || f === goal(d.uri, ""))) ||
        (d.uris.length > 1 && allPlaylists(d.uris) && (f === "own" || f === "playlists") && d.uris.some((u) => !!byUri.get(u)?.folder)) ||
        (!!editFolder && f.startsWith("folder:") && allPlaylists(d.uris))));
  const slot = (d: NonNullable<typeof drag>) => (d.dir != null ? goal(d.uri, d.dir) : d.f === "pinned" && d.out ? homeSec(d.uri) : undefined);
  const folderOf = (r: Row) => (shift?.uris.has(r.uri) ? (shift.dir ? { id: shift.dir } : undefined) : r.folder);
  const pinned = $derived(order.map((u) => byUri.get(u)).filter((r): r is Row => !!r));
  // A section in its dragged order (a drag shows its own until it drops): ones not in it yet first (new ones are
  // Spotify's newest), in the sort.
  // Unranked (a kind's section under another sort): only the dragged row's slot.
  const arrange = (f: string, list: Row[], ranked = true) => {
    const rank = new Map((drag?.f === f ? drag.order : ranked ? (orders[f] ?? []) : []).map((u, i) => [u, i]));
    const out = [...list.filter((r) => !rank.has(r.uri)), ...list.filter((r) => rank.has(r.uri)).sort((a, b) => rank.get(a.uri)! - rank.get(b.uri)!)];
    const i = drag && drag.at != null && f === slot(drag) ? out.findIndex((r) => r.uri === drag!.uri) : -1;
    if (i >= 0) out.splice(drag!.at!, 0, ...out.splice(i, 1));
    return out;
  };
  // Your playlists (unpinned): always as dragged. A playlist in a Spotify folder shows only in its folder's section.
  const own = $derived(splitOwn ? arrange("own", sorted.filter((r) => r.own && !folderOf(r) && !order.includes(r.uri) && !along?.has(r.uri))) : []);
  // Each Spotify folder a section of its own, in Spotify's order, under its path; always as dragged, as Your playlists.
  const folders = $derived.by(() => {
    const by = new Map<string, { f: string; label: string; rows: Row[]; dir?: Folder }>();
    for (const d of lib?.folders ?? []) by.set(d.id, { f: `folder:${d.id}`, label: d.name, rows: [], dir: d });
    for (const p of lib?.playlists ?? []) if (p.folder && !by.has(p.folder.id)) by.set(p.folder.id, { f: `folder:${p.folder.id}`, label: p.folder.name, rows: [] });
    for (const r of sorted) { if (along?.has(r.uri)) continue; const d = folderOf(r); if (d && !order.includes(r.uri)) by.get(d.id)?.rows.push(r); }
    // A folder being dragged (or just dropped, till Spotify answers) shows in its new place.
    const rank = new Map((secDrag?.order ?? secOrder ?? []).map((id, i) => [`folder:${id}`, i]));
    const list = [...by.values()].map((s) => ({ ...s, rows: arrange(s.f, s.rows) }));
    return rank.size ? list.sort((a, b) => (rank.get(a.f) ?? Infinity) - (rank.get(b.f) ?? Infinity)) : list;
  });
  const KINDS = new Set<string>(filters.map(([f]) => f));
  const sections = $derived(
    [
      { f: "quick", label: L.library.quick, rows: arrange("quick", quick) },
      { f: "pinned", label: L.library.pinned, rows: pinned },
      // Spotify's folders right under Pinned, in Spotify's order; Lowkey's own sections after them.
      ...folders,
      { f: "own", label: L.library.yours, rows: own },
      ...filters.map(([f, label]) => ({ f: f as string, label: splitOwn && f === "playlists" && own.length ? L.library.saved : label, rows: arrange(f, sorted.filter((r) => r.kind === f && !folderOf(r) && !order.includes(r.uri) && !along?.has(r.uri) && !(splitOwn && r.own)), sort === "custom") })),
    ].filter((s) => s.rows.length || (s.f === "pinned" && drag?.f === "pinned") || ("dir" in s && !!s.dir && !filter && !query.trim())),
  );

  const pinnable = (r: Row) => r.kind === "playlists" || r.kind === "albums" || r.kind === "artists";
  const playable = (r: Row) => pinnable(r) || r.kind === "liked" || r.kind === "recent";
  const asSongs = (rows: Row[]) => rows.map((r) => ({ uri: r.uri, name: r.name, artists: [{ name: r.line }], image: r.image }));
  function queueRows(rows: Row[], where: "next" | "end") {
    const anchor = ctxFrom;
    closeMenus();
    flyToQueue(asSongs(rows), anchor);
    if (where === "next") onPlayNext?.(rows);
    else onAddToQueue?.(rows);
    if (ctxMany.length > 1) clearPicks();
  }
  // Whatever changes the library or the pins (a pin, an unpin, a save, a removal, a reload) glides: a row moves into
  // (or out of) Pinned and the rest make way, a new row fades in, a removed one folds away (`leaving`), instead of the
  // list jumping. A filter, search or sort doesn't (they aren't read here).
  let listEl = $state<HTMLElement>();
  let leaving = $state(false);
  const present = $derived(new Set(sections.flatMap((s) => s.rows.map((r) => r.uri))));
  $effect.pre(() => {
    void [lib?.playlists, lib?.folders, lib?.albums, lib?.artists, pins, splitOwn];
    const play = untrack(() => flips(listEl, EASE_OUT));
    if (!play) return;
    leaving = true;
    tick().then(() => (play(), (leaving = false)));
  });
  // A big library (over WHOLE items) draws only the rows near the view in each section (and OVER on each side), its
  // padding standing in for the rest, as the long track lists do. Quick access always draws whole, and so does a
  // section being dragged (its rows glide out of the way). Rows of a section are one height (measured). Updated on
  // scroll and resize, never on a timer.
  const WHOLE = 300;
  const OVER = 20;
  const windowed = $derived(present.size > WHOLE);
  let step = $state(0);
  let wins = $state<Record<string, [number, number]>>({});
  function span(f: string, n: number): [number, number] {
    if (!windowed || f === "quick" || drag?.f === f || (drag && f === slot(drag)) || (drag?.out && sections.find((s) => s.f === f)?.rows.some((r) => r.uri === drag!.uri))) return [0, n];
    const [a, b] = wins[f] ?? [0, 60];
    return [Math.min(a, n), Math.min(b, n)];
  }
  function measure() {
    if (!listEl || !windowed) return;
    const view = listEl.getBoundingClientRect();
    const next: Record<string, [number, number]> = {};
    for (const ul of listEl.querySelectorAll<HTMLElement>("ul[data-sec]")) {
      const f = ul.dataset.sec!;
      const n = sections.find((s) => s.f === f)?.rows.length ?? 0;
      const li = ul.querySelector<HTMLElement>("li");
      if (li && f !== "quick") step = li.offsetHeight + (parseFloat(getComputedStyle(ul).rowGap) || 0);
      if (!step) continue;
      const top = ul.getBoundingClientRect().top - view.top;
      const a = Math.max(0, Math.min(n, Math.floor(-top / step) - OVER));
      next[f] = [a, Math.max(a, Math.min(n, Math.ceil((view.height - top) / step) + OVER))];
    }
    if (JSON.stringify(next) !== JSON.stringify(wins)) wins = next;
  }
  $effect(() => {
    void [sections, mini, density];
    const el = listEl;
    if (!windowed || !el) return;
    let raf = 0;
    const go = () => (cancelAnimationFrame(raf), (raf = requestAnimationFrame(measure)));
    tick().then(() => untrack(measure));
    el.addEventListener("scroll", go, { passive: true });
    const ro = new ResizeObserver(go);
    ro.observe(el);
    return () => (cancelAnimationFrame(raf), el.removeEventListener("scroll", go), ro.disconnect());
  });
  // A song dragged from a track list (`songDrag`) over a playlist the user can add to (or Liked songs): that row
  // lifts; let go, the song goes in.
  const takes = (r: Row) => !!addSong && (r.kind === "liked" || (r.kind === "playlists" && !!r.editable));
  $effect(() => {
    onSongDrop((uri, songs) => {
      const r = sections.flatMap((s) => s.rows).find((x) => x.uri === uri);
      if (r && takes(r)) addSong!(r, songs);
    });
    return () => onSongDrop(null);
  });

  // New (the + beside the search): a menu of what to make, Playlist or Folder, as Spotify's; either asks its name.
  const togglePin = (r: Row) => setPins(pins.includes(r.uri) ? pins.filter((u) => u !== r.uri) : [...pins, r.uri]);

  // The row's own menu (right-click, or the keyboard's menu key), at the pointer, kept inside the window: Play (Pause
  // on the playing item), Pin / Unpin, then what takes it out of the library: Unfollow for an artist or someone
  // else's playlist, Remove from library for an album or the user's own playlist.
  let ctx: HTMLElement;
  let ctxRow = $state<Row | null>(null);
  let ctxMany = $state<Row[]>([]);
  /** A folder's own menu (right-click on its section's label), as Spotify's: Create playlist, Create folder, Rename,
   *  Move to folder, Delete. */
  let ctxDir = $state<Folder | null>(null);
  let ctxPt = { x: 0, y: 0 };
  let ctxAt = $state({ x: 0, y: 0 });
  let ctxFrom: HTMLElement | null = null;
  // While its menu is open the row it was opened on stays lit (`data-menu`), as in a native sidebar. Closed with the
  // pointer, the menu hands focus back to that row (popover focus restore); drop it there, keep it after Esc.
  function ctxClosed(e: ToggleEvent) {
    if (e.newState !== "closed") return;
    ctxFrom?.removeAttribute("data-menu");
    sure = null;
    closeSub();
    // Not a name opened for editing from the menu (Rename): the toggle comes after it has taken focus.
    const at = document.activeElement as HTMLElement | null;
    if (document.documentElement.classList.contains("pointer") && !at?.matches(".inline-edit")) at?.blur();
  }
  function menuFor(e: MouseEvent, r: Row) {
    if (!playable(r)) return;
    if (pinnable(r) && picks.has(r.uri) && picks.size > 1) {
      const list = [...picks].map((u) => byUri.get(u)).filter((x): x is Row => !!x);
      ctxMany = list.length > 1 ? list : [];
      ctxRow = list.length > 1 ? null : r;
    } else {
      clearPicks();
      ctxMany = [];
      ctxRow = r;
    }
    ctxDir = null;
    ctxSec = false;
    showCtx(e);
  }
  /** A section label's menu: Rename and Delete, on a Spotify folder; on one of Lowkey's own sections (Made by you,
   *  Albums, …) the same two, dimmed and out of reach, as they are the app's. */
  let ctxSec = $state(false);
  function menuSec(e: MouseEvent, f: string, d?: Folder) {
    if (!editFolder || f === "quick" || f === "pinned") return;
    ctxRow = null;
    ctxMany = [];
    ctxDir = d ?? null;
    ctxSec = !d;
    showCtx(e);
  }
  /** Off any item (a row or folder's menu took the event already): the sidebar's own menu; a field keeps its own. */
  function menuAll(e: MouseEvent) {
    if (e.defaultPrevented || !create || !lib || (e.target as Element).closest("input")) return;
    ctxRow = ctxDir = null;
    ctxMany = [];
    ctxSec = false;
    showCtx(e, null);
  }
  // Kept inside the window.
  function fit() {
    ctxAt = { x: Math.min(ctxPt.x, innerWidth - ctx.offsetWidth - 8), y: Math.min(ctxPt.y, innerHeight - ctx.offsetHeight - 8) };
    ctx.querySelector<HTMLElement>("button")?.focus();
  }

  function closeMenus() {
    if (ctx.matches(":popover-open")) ctx.hidePopover();
  }
  /** A menu item that destroys (Delete folder, Remove / Unfollow) asks first on itself: the first press turns it into
   *  its question, the second does it; closing the menu forgets it. */
  let sure = $state<string | null>(null);
  function confirm(key: string, run: () => unknown) {
    if (sure !== key) return void (sure = key);
    closeMenus();
    run();
  }
  /** Move to folder's submenu: opens beside its item on hover (or →, Enter), the other side if the window ends. */
  let sub = $state<HTMLElement>();
  let moveBtn = $state<HTMLElement>();
  let subAt = $state({ x: 0, y: 0 });
  let subOpen = $state(false);
  function openSub(focus = false) {
    if (!sub || !moveBtn) return;
    if (!sub.matches(":popover-open")) sub.showPopover();
    const x = ctxAt.x + ctx.offsetWidth - 4;
    subAt = {
      x: x + sub.offsetWidth > innerWidth - 8 ? ctxAt.x - sub.offsetWidth + 4 : x,
      y: Math.max(8, Math.min(ctxAt.y + moveBtn.offsetTop - 4, innerHeight - sub.offsetHeight - 8)),
    };
    if (focus) sub.querySelector<HTMLElement>("button")?.focus();
  }
  function closeSub() {
    if (sub?.matches(":popover-open")) sub.hidePopover();
  }
  /** The name being edited in place: a row's uri, or a folder's section (`folder:<id>`). */
  let editing = $state<string | null>(null);
  /** As Spotify: the + makes the item at once, under a default name, and opens that name for editing in its row. */
  async function edit(key: string | undefined) {
    if (!key || mini) return;
    editing = key;
    await tick();
    listEl?.querySelector(`[data-k="${CSS.escape(key)}"], [data-f="${CSS.escape(key)}"] h3`)?.scrollIntoView({ block: "nearest" });
  }
  async function addPlaylist() {
    closeMenus();
    const n = (lib?.playlists.filter((p) => p.own).length ?? 0) + 1;
    edit(await create!(L.library.defaultPlaylist(n)).catch(() => undefined));
  }
  async function addFolder() {
    closeMenus();
    const id = await newFolder(L.library.newFolder).catch(() => undefined);
    edit(id && `folder:${id}`);
  }
  function renameFrom(key: string) {
    closeMenus();
    edit(key);
  }
  /** Makes a folder (in `parent`) and resolves with its id: the one the library didn't have before. */
  async function newFolder(name: string, parent?: string) {
    const had = new Set((lib?.folders ?? []).map((d) => d.id));
    await editFolder!({ op: "create", name, parent });
    return lib?.folders?.find((d) => !had.has(d.id))?.id;
  }
  /** Opens the menu at the pointer; `from` (the row or label it is on) stays lit while it is open. */
  function showCtx(e: MouseEvent, from: HTMLElement | null = e.currentTarget as HTMLElement) {
    e.preventDefault();
    ctxFrom?.removeAttribute("data-menu");
    ctxFrom = from;
    ctxFrom?.setAttribute("data-menu", "");
    sure = null;
    closeSub();
    const box = (ctxFrom ?? (e.currentTarget as HTMLElement)).getBoundingClientRect();
    ctxPt = e.clientX || e.clientY ? { x: e.clientX, y: e.clientY } : { x: box.left + 8, y: box.top + 8 };
    flushSync();
    ctx.showPopover();
    fit();
  }

  // A Spotify folder reorders by dragging its label, among the folders only (they stay between Pinned and Lowkey's own
  // sections): past 4 px the section lifts and follows the pointer, the folders it crosses glide out of its way (with
  // its subfolders, which go along), and on release Spotify moves it beside its new neighbour (before the next folder,
  // or after the last), at that one's level.
  let secDrag = $state<{ id: string; y: number; py: number; off: number; dy: number; moved: boolean; order: string[]; from: string } | null>(null);
  let secOrder = $state<string[] | null>(null);
  const secOf = (id: string) => listEl?.querySelector<HTMLElement>(`section[data-f="folder:${CSS.escape(id)}"]`);
  function grabSec(e: PointerEvent, d: Folder | undefined) {
    if (!d || !editFolder || e.button !== 0 || e.altKey || mini || filter || query.trim()) return;
    const order = folders.map((s) => s.f.slice(7));
    if (order.length < 2) return;
    const el = secOf(d.id)!;
    secDrag = { id: d.id, y: e.clientY, py: e.clientY, off: e.clientY - el.getBoundingClientRect().top, dy: 0, moved: false, order, from: order.join() };
    const move = (ev: PointerEvent) => {
      const g = secDrag;
      if (!g) return;
      g.py = ev.clientY;
      if (g.moved || Math.abs(ev.clientY - g.y) < 4) return;
      getSelection()?.removeAllRanges();
      g.moved = true;
      requestAnimationFrame(secFrame);
    };
    const end = (ev: PointerEvent) => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", end);
      removeEventListener("pointercancel", end);
      dropSec(ev.type === "pointerup");
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", end);
    addEventListener("pointercancel", end);
  }
  function secFrame() {
    const g = secDrag;
    if (!g?.moved || !listEl) return;
    edgeScroll(listEl, g.py, 48);
    const el = secOf(g.id);
    if (el) {
      // The slot: before the first other folder whose middle is under the pointer's section top, else last.
      const kids = (id: string) => (lib?.folders ?? []).filter((f) => f.name.startsWith(`${lib!.folders!.find((x) => x.id === id)!.name} / `)).map((f) => f.id);
      const group = [g.id, ...kids(g.id)];
      const rest = g.order.filter((id) => !group.includes(id));
      const top = g.py - g.off;
      let i = rest.findIndex((id) => { const b = secOf(id)?.getBoundingClientRect(); return !!b && top < b.top + b.height / 2; });
      if (i < 0) i = rest.length;
      const next = [...rest.slice(0, i), ...group, ...rest.slice(i)];
      if (next.join() !== g.order.join()) {
        glides([listEl], () => ((g.order = next), flushSync()), false, EASE_OUT);
        el.getAnimations().forEach((a) => a.id === "glide" && a.cancel());
      }
      // Its slot is where it stands less the lift it shows now.
      g.dy = g.py - g.off - (el.getBoundingClientRect().top - g.dy);
    }
    requestAnimationFrame(secFrame);
  }
  async function dropSec(keep: boolean) {
    const g = secDrag;
    secDrag = null;
    if (!g?.moved) return;
    dragged = true;
    requestAnimationFrame(() => setTimeout(() => (dragged = false)));
    const el = secOf(g.id);
    if (el) settle(el, g.dy, EASE_OUT);
    if (!keep || g.order.join() === g.from) return;
    // Its neighbour among the top-most of what follows it: the next folder that isn't its own subfolder, else the last.
    const i = g.order.indexOf(g.id);
    const name = lib?.folders?.find((f) => f.id === g.id)?.name ?? "";
    const after = g.order.slice(i + 1).find((id) => !lib?.folders?.find((f) => f.id === id)?.name.startsWith(`${name} / `));
    const prev = g.order.slice(0, i).reverse()[0];
    secOrder = g.order;
    try {
      await editFolder!(after ? { op: "move", item: g.id, before: after } : { op: "move", item: g.id, after: prev });
    } catch {
      // The page shows the error; the folders go back to Spotify's order.
    }
    secOrder = null;
  }

  // Every row reorders by dragging, within its section (only with every row shown: no filter, no search). Past 4 px the row lifts and
  // follows the pointer; each row it crosses glides out of its way (motion `glides`), and it settles into its slot on
  // release. The click that ends a drag opens nothing.
  let dragged = false;
  // Listened on the window, not with pointer capture: the keyed list moves the row's element as it reorders, and a
  // moved element loses its capture (the drag would stop following, or never drop).
  function grab(e: PointerEvent, r: Row, f: string) {
    if (e.button !== 0 || e.ctrlKey || e.metaKey) return;
    const pick = e.altKey && pinnable(r);
    if (pick) {
      e.preventDefault();
      const mode = picks.has(r.uri) ? "del" : "add";
      const apply = (uri: string) => (mode === "add" ? picks.add(uri) : picks.delete(uri));
      apply(r.uri);
      const x0 = e.clientX, y0 = e.clientY;
      let px = x0, py = y0, moved = false, raf = 0;
      const paintAt = (x: number, y: number) => {
        const uri = document.elementFromPoint(x, y)?.closest<HTMLElement>(".lib li[data-k]")?.dataset.k;
        const item = uri ? byUri.get(uri) : undefined;
        if (item && pinnable(item)) apply(uri!);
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
    const list = sections.find((s) => s.f === f)?.rows ?? [];
    // A lone row still drags: into Pinned, out of it, into a folder or out of its own.
    if (filter || query.trim() || (list.length < 2 && f === "quick")) return;
    const li = (e.currentTarget as HTMLElement).parentElement!;
    const fromPicks = picks.has(r.uri) && picks.size > 1;
    const uris = fromPicks ? [...picks].filter((u) => byUri.has(u)) : [r.uri];
    // A step is a row and the gap under it.
    drag = { uri: r.uri, uris: uris.length ? uris : [r.uri], fromPicks, y: e.clientY, off: e.clientY - li.getBoundingClientRect().top, px: e.clientX, py: e.clientY, dy: 0, moved: false, h: li.offsetHeight + parseFloat(getComputedStyle(li.parentElement!).rowGap || "0"), order: list.map((p) => p.uri), f };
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
  const rowOf = (uri: string) => listEl?.querySelector<HTMLElement>(`li[data-k="${CSS.escape(uri)}"]`);
  /** How many rows from a multi-row drag will land in `secF`: reserves that exact number of slots in its well. */
  function dragSlots(d: NonNullable<typeof drag>, secF: string) {
    if (d.uris.length <= 1) return 1;
    if (d.dir != null || d.into != null) return d.uris.length;
    if (d.f === "pinned" && d.out) return Math.max(1, d.uris.filter((u) => homeSec(u) === secF).length);
    return Math.max(1, d.uris.filter((u) => (d.f === "pinned" ? pins.includes(u) : !pins.includes(u) && homeSec(u) === d.f)).length);
  }
  // Past 4 px the drag runs a frame loop (only while dragging): near the list's top or bottom edge it scrolls, faster
  // the closer; the lifted row is placed from its slot's position on screen each frame, so a scroll, a reorder or the
  // pin target opening above never takes it off the pointer.
  function move(e: PointerEvent) {
    const d = drag;
    if (!d) return;
    d.px = e.clientX;
    d.py = e.clientY;
    if (d.moved || Math.abs(e.clientY - d.y) < 4) return;
    getSelection()?.removeAllRanges();
    if (!d.fromPicks) clearPicks();
    if (d.uris.length > 1 && listEl) {
      const comp = new Set(d.uris.filter((u) => u !== d.uri));
      d.order = d.order.filter((u) => !comp.has(u));
      // Gather the other picked rows into the lifted row, gliding the remaining rows smoothly into the gap.
      glides([...listEl.querySelectorAll<HTMLElement>("ul[data-sec]")], () => ((d.moved = true), flushSync()), false, EASE_OUT);
      const li = rowOf(d.uri);
      li?.getAnimations().forEach((a) => a.id === "glide" && a.cancel());
      const card = li?.querySelector<HTMLElement>(".row");
      if (li && card) d.off = Math.max(0, Math.min(card.offsetHeight - 12, d.py - li.getBoundingClientRect().top));
      place(d);
    } else {
      d.moved = true;
    }
    requestAnimationFrame(frame);
  }
  function frame() {
    const d = drag;
    if (!d?.moved || !listEl) return;
    edgeScroll(listEl, d.py, d.h * 1.5);
    place(d);
    requestAnimationFrame(frame);
  }
  function place(d: NonNullable<typeof drag>) {
    // A pinned row dragged half a row past Pinned's top or bottom is taken out: it moves at once to where it would go
    // in its own section (the rows there glide apart), and dropped there it's unpinned; back over Pinned, it returns.
    const regroup = (change: () => void) => {
      // Moves only: a section that grows or shrinks by the row isn't stretched.
      glides([...listEl!.querySelectorAll<HTMLElement>("ul[data-sec]")], () => (change(), flushSync()), false, EASE_OUT);
      rowOf(d.uri)?.getAnimations().forEach((a) => a.id === "glide" && a.cancel());
    };
    const r = listEl?.querySelector('ul[data-sec="pinned"]')?.getBoundingClientRect();
    if (d.f === "pinned" && listEl) {
      const out = !r || d.py < r.top - d.h / 2 || d.py > r.bottom + d.h / 2;
      if (out !== !!d.out) regroup(() => ((d.out = out), out || (d.dir = d.at = undefined)));
    } else if (d.f !== "quick" && listEl) {
      // Any other row dragged over Pinned (with none pinned, the row's room under Quick access) shows there at once,
      // in the slot under it; dropped there it's pinned. Half a row past Pinned, it goes back.
      const q = listEl.querySelector('ul[data-sec="quick"]')?.getBoundingClientRect();
      const band = r ?? (q && { top: q.bottom, bottom: q.bottom + d.h });
      const m = d.into != null ? d.h / 2 : 0;
      const nPins = along ? pins.filter((u) => !along.has(u)).length : pins.length;
      const at = band && d.py >= band.top - m && d.py <= band.bottom + m ? Math.max(0, Math.min(nPins, Math.round((d.py - d.off - band.top) / d.h))) : undefined;
      // Pinned wins over a folder it was shown in on the way.
      if (at !== d.into) regroup(() => ((d.into = at), at != null && (d.dir = d.at = undefined)));
    }
    // Out of Pinned (or its own section), a row takes the slot under it: a pinned one in its own section; a playlist
    // over another folder's section moves into it (`dir`, its id); one from a folder over a section outside folders
    // goes out ("", to Your playlists or Playlists). Its own section keeps reordering it. The section it went into holds
    // it till the pointer is half a row past it, as Pinned does.
    if (listEl && d.into == null && (d.f !== "pinned" || d.out)) {
      const base = d.f === "pinned" ? homeSec(d.uri) : d.f;
      let dir: string | undefined;
      if (editFolder && base && allPlaylists(d.uris)) {
        const secs = [...listEl.querySelectorAll<HTMLElement>("section[data-f]")];
        const hit = (el: HTMLElement, m: number) => { const b = el.getBoundingClientRect(); return d.py >= b.top - m && d.py < b.bottom + m; };
        const g = goal(d.uri, d.dir);
        const held = g ? secs.find((el) => el.dataset.f === g && hit(el, d.h / 2)) : undefined;
        // An empty folder is only its label: it takes the pointer half a row beyond it too, before its neighbours.
        const empty = secs.find((el) => el.dataset.f!.startsWith("folder:") && !el.querySelector("li") && hit(el, d.h / 2));
        const f = held?.dataset.f ?? empty?.dataset.f ?? secs.find((el) => hit(el, 0))?.dataset.f;
        const anyInFolder = base.startsWith("folder:") || d.uris.some((u) => !!byUri.get(u)?.folder);
        dir = !f || f === "pinned" ? undefined : f.startsWith("folder:") ? (f === base && d.uris.every((u) => homeSec(u) === f) ? undefined : f.slice(7)) : anyInFolder && (f === "own" || KINDS.has(f)) ? "" : undefined;
      }
      const to = dir != null ? goal(d.uri, dir) : d.f === "pinned" ? base : undefined;
      let at: number | undefined;
      if (to) {
        const band = listEl.querySelector(`ul[data-sec="${CSS.escape(to)}"]`)?.getBoundingClientRect();
        const n = (sections.find((s) => s.f === to)?.rows ?? []).filter((r) => r.uri !== d.uri).length;
        at = band ? Math.max(0, Math.min(n, Math.round((d.py - d.off - band.top) / d.h))) : 0;
      }
      if (dir !== d.dir || at !== d.at) regroup(() => ((d.dir = dir), (d.at = at)));
    }
    const li = rowOf(d.uri);
    if (!li) return;
    d.dy = d.py - d.off - li.getBoundingClientRect().top;
    if (d.out || d.into != null || d.dir != null) return;
    const i = d.order.indexOf(d.uri);
    const steps = Math.max(-i, Math.min(d.order.length - 1 - i, Math.round(d.dy / d.h)));
    if (!steps) return;
    glides([li.parentElement!], () => {
      const next = d.order.filter((u) => u !== d.uri);
      next.splice(i + steps, 0, d.uri);
      d.order = next;
      flushSync();
    }, false, EASE_OUT);
    // The lifted row is under the pointer already: it doesn't glide, it only takes its new slot as its origin.
    li.getAnimations().forEach((a) => a.id === "glide" && a.cancel());
    d.dy = d.py - d.off - li.getBoundingClientRect().top;
  }
  // Moved from the menu, a pinned playlist leaves Pinned too, as one dragged into a folder: else nothing would show the move.
  function moveTo(r: Row, to?: string) {
    if (pins.includes(r.uri)) setPins(pins.filter((u) => u !== r.uri));
    editFolder?.({ op: "move", item: r.uri, to }).catch(() => {});
  }
  function moveMany(list: Row[], to?: string) {
    const uris = list.map((r) => r.uri);
    const dropSet = new Set(uris);
    if (pins.some((u) => dropSet.has(u))) setPins(pins.filter((u) => !dropSet.has(u)));
    const m = (moving = { uris: dropSet, dir: to ?? "" });
    editFolder?.({ op: "movemany", items: uris, to }).catch(() => {}).finally(() => moving === m && (moving = null));
    clearPicks();
  }
  /** Inserts a dragged multi-pick block in its picked order at the slot where the lead row landed. */
  function expandOrder(base: string[], lead: string, uris: string[]) {
    const set = new Set(uris);
    const i = base.indexOf(lead);
    const rest = base.filter((u) => !set.has(u));
    const at = i < 0 ? 0 : base.slice(0, i).filter((u) => !set.has(u)).length;
    rest.splice(at, 0, ...uris);
    return rest;
  }
  function drop(keep: boolean) {
    const d = drag;
    // Where it shows in the section it went into, kept as that section's order (a kind's: every kind's, now as Custom).
    const to = d && slot(d);
    const shown = Object.fromEntries(
      sections
        .filter((s) => s.f === to || (to && KINDS.has(to) && sort !== "custom" && KINDS.has(s.f)))
        .map((s) => {
          const list = s.rows.map((r) => r.uri);
          return [s.f, d && d.uris.length > 1 && s.f === to ? expandOrder(list, d.uri, d.uris) : list];
        }),
    );
    const keepShown = () => to && (setOrders({ ...orders, ...shown }), KINDS.has(to) && sort !== "custom" && setSort("custom"));
    const unpack = (change: () => void) => {
      if (d?.moved && d.uris.length > 1 && listEl) {
        glides([...listEl.querySelectorAll<HTMLElement>("ul[data-sec]")], () => (change(), flushSync()), false, EASE_OUT);
        rowOf(d.uri)?.getAnimations().forEach((a) => a.id === "glide" && a.cancel());
      } else {
        change();
      }
    };
    if (!d?.moved) return void (drag = null);
    // The click that follows the release opens nothing (cleared on the next frame if no click comes).
    dragged = true;
    requestAnimationFrame(() => setTimeout(() => (dragged = false)));
    if (!keep) return void unpack(() => (drag = null));
    if (d.dir != null) {
      // They stay where they were dropped (`moving`) till Spotify's answer moves them for real; failing, they go back.
      const dropSet = new Set(d.uris);
      const m = { uris: dropSet, dir: d.dir };
      unpack(() => {
        moving = m;
        drag = null;
        keepShown();
        if (pins.some((u) => dropSet.has(u))) setPins(pins.filter((u) => !dropSet.has(u)));
        if (d.fromPicks) clearPicks();
      });
      const op: FolderEdit = d.uris.length > 1 ? { op: "movemany", items: d.uris, to: d.dir || undefined } : { op: "move", item: d.uri, to: d.dir || undefined };
      editFolder?.(op).catch(() => {}).finally(() => moving === m && (moving = null));
      const row = rowOf(d.uri)?.firstElementChild;
      return void (row && settle(row, d.dy, EASE_OUT));
    }
    if (d.into != null) {
      const dropSet = new Set(d.uris);
      const rest = pins.filter((u) => !dropSet.has(u));
      const at = Math.min(rest.length, d.into);
      unpack(() => {
        drag = null;
        setPins([...rest.slice(0, at), ...d.uris, ...rest.slice(at)]);
        if (d.fromPicks) clearPicks();
      });
      const row = rowOf(d.uri)?.firstElementChild;
      return void (row && settle(row, d.dy, EASE_OUT));
    }
    if (d.f === "pinned" && d.out) {
      const dropSet = new Set(d.uris);
      unpack(() => {
        drag = null;
        setPins(pins.filter((u) => !dropSet.has(u)));
        keepShown();
        if (d.fromPicks) clearPicks();
      });
      const row = rowOf(d.uri)?.firstElementChild;
      return void (row && settle(row, d.dy, EASE_OUT));
    }
    const inSec = d.uris.filter((u) => (d.f === "pinned" ? pins.includes(u) : !pins.includes(u) && homeSec(u) === d.f));
    const nextOrder = inSec.length > 1 ? expandOrder(d.order, d.uri, inSec) : d.order;
    unpack(() => {
      drag = null;
      if (d.f === "pinned") setPins(nextOrder);
      else {
        // A kind's section dragged under another sort: every kind keeps the order it shows, now as Custom.
        const next = { ...orders, [d.f]: nextOrder };
        if (KINDS.has(d.f) && sort !== "custom") {
          for (const s of sections) if (KINDS.has(s.f) && s.f !== d.f) next[s.f] = s.rows.map((r) => r.uri);
          setSort("custom");
        }
        setOrders(next);
      }
      if (d.fromPicks) clearPicks();
    });
    const row = rowOf(d.uri)?.firstElementChild;
    if (row) settle(row, d.dy, EASE_OUT);
  }
  const segments = $derived<[Filter | null, string][]>([[null, L.library.all], ...available]);
  // How many items each choice shows.
  const counts = $derived.by(() => {
    const n = (f: Filter) => lib?.[f].length ?? 0;
    return { all: n("playlists") + n("albums") + n("artists"), playlists: n("playlists"), albums: n("albums"), artists: n("artists") };
  });
  const FOLDER = "M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z";
  const FOLDER_ADD = `M12 10v6M9 13h6${FOLDER}`;
  const PENCIL = "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4";
  const TRASH = "M5 7h14M10 4h4M7 7l1 13h8l1-13";
  const OUT = "M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11";
  // One drawn glyph per kind, in the toolbar icons' stroke.
  const glyphs = {
    all: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
    playlists: "M4 6h11M4 11h11M4 16h7M19 5v10.5M19 15.5a2.5 2.5 0 1 1-2.5-2.5 2.5 2.5 0 0 1 2.5 2.5z",
    albums: "M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM12 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4z",
    artists: "M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4.5 20a7.5 7.5 0 0 1 15 0",
  };
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions (the keyboard reaches the same items from a row's menu and the + button) -->
<aside class="lib" class:mini class:compact={density === "compact"} class:spacious={density === "spacious"} aria-label={L.library.label} oncontextmenu={menuAll}>
  <div class="panel">
    <!-- One field, as the toolbar's search: the lens, the library search, its shortcut, and the filter menu at its end. -->
    <header>
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (the field itself takes the keyboard) -->
      <div class="search" onclick={(e) => e.target === e.currentTarget && searchEl?.focus()}>
        <svg class="lens" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6" /><path d="m20 20-4.5-4.5" /></svg>
        <input type="search" placeholder={L.library.search} aria-label={L.library.searchLabel} title="{L.library.searchLabel} ({kbd})" data-alt-tip={L.library.searchLabel} data-key={kbd || undefined} bind:this={searchEl} bind:value={query} disabled={!lib} onkeydown={(e) => e.key === "Escape" && (query ? (query = "") : searchEl?.blur())} />
        {#if kbd}<kbd class="kbd" aria-hidden="true">{kbd}</kbd>{/if}
        <button class="icon filter ic" class:on={filter} aria-label={L.library.filterLabel} title={L.library.filter} data-alt-tip={L.library.filter} popovertarget="lib-menu" disabled={!lib} bind:this={filterBtn}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M7 12h10M10 17h4" /></svg>
        </button>
      </div>
    </header>
    <div id="lib-menu" class="menu" popover="manual" use:dismiss={() => filterBtn} bind:this={menu} role="menu" aria-label={L.library.filterLabel}>
      {#if available.length > 1}<p class="t-label head">{L.library.show}</p>{/if}
      {#each available.length > 1 ? segments : [] as [f, label] (f ?? "all")}
        <button class="hl" role="menuitemradio" aria-checked={filter === f} onclick={() => { filter = f; menu.hidePopover(); }}>
          <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d={glyphs[f ?? "all"]} /></svg>
          <span class="label">{label}</span>
          <span class="n">{counts[f ?? "all"]}</span>
          <svg class="check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        </button>
      {/each}
      {#if available.length > 1}<hr />{/if}
      <p class="t-label head">{L.library.sortBy}</p>
      {#each Object.entries(L.library.sort) as [k, label] (k)}
        <button class="hl" role="menuitemradio" aria-checked={sort === k} onclick={() => { setSort(k as LibSort); menu.hidePopover(); }}>
          <span class="label">{label}</span>
          <svg class="check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        </button>
      {/each}
      <hr />
      <p class="t-label head">{L.library.density}</p>
      {#each DENSITIES as d (d)}
        {@const label = L.library[d]}
        <button class="hl" role="menuitemradio" aria-checked={density === d} onclick={() => { setDensity(d); menu.hidePopover(); }}>
          <span class="label">{label}</span>
          <svg class="check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        </button>
      {/each}
      <hr />
      <button class="hl" role="menuitemcheckbox" aria-checked={splitOwn} onclick={() => { menu.hidePopover(); setSplitOwn(!splitOwn); }}>
        <span class="label">{L.library.splitOwn}</span>
        <svg class="check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
      </button>
    </div>
    <!-- A row's own menu (right-click), at the pointer as a native one, in groups: Play; Rename, Move to folder (a
         submenu), Pin; Unfollow / Remove from library, per kind; a folder's: Rename; Delete. Under it the sidebar's own: Create
         playlist, Create folder (alone off an item). Delete and Remove ask on themselves (`sure`). -->
    <div class="menu ctx" popover="manual" use:dismiss={() => ctxFrom} bind:this={ctx} ontoggle={ctxClosed} role="menu" tabindex="-1" aria-label={ctxMany.length > 1 ? L.library.selected(ctxMany.length) : (ctxRow?.name ?? ctxDir?.leaf)} style:left="{ctxAt.x}px" style:top="{ctxAt.y}px"
      onpointerover={(e) => !sub?.contains(e.target as Node) && !moveBtn?.contains(e.target as Node) && closeSub()}>
      {#if ctxDir || ctxSec}
        {@const d = ctxDir}
        <button class="hl" role="menuitem" disabled={!d} onclick={() => d && renameFrom(`folder:${d.id}`)}>
          <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d={PENCIL} /></svg>
          <span class="label">{L.library.rename}</span>
        </button>
        <hr />
        <button class="hl confirm" class:sure={sure === "delete"} role="menuitem" disabled={!d} onclick={() => d && confirm("delete", () => editFolder!({ op: "delete", id: d.id }))}>
          <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d={TRASH} /></svg>
          <span class="label swap"><span>{L.library.deleteFolder}</span><span>{L.library.sureDelete}</span></span>
        </button>
      {:else if ctxMany.length > 1}
        {@const allPl = ctxMany.every((x) => x.kind === "playlists")}
        {@const allPinned = ctxMany.every((x) => pins.includes(x.uri))}
        {@const targets = allPl ? (lib?.folders ?? []).filter((f) => ctxMany.some((x) => x.folder?.id !== f.id)) : []}
        {@const anyIn = allPl && ctxMany.some((x) => !!x.folder)}
        <p class="t-label head">{L.library.selected(ctxMany.length)}</p>
        <hr />
        {#if onPlayNext || onAddToQueue}
          {#if onPlayNext}
            <button class="hl" role="menuitem" onclick={() => queueRows(ctxMany, "next")}>
              <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M4 12h9M4 17h6" /><path class="fill" d="m16 13 5 3.5-5 3.5z" /></svg>
              <span class="label">{L.queue.playNext}</span>
            </button>
          {/if}
          {#if onAddToQueue}
            <button class="hl" role="menuitem" onclick={() => queueRows(ctxMany, "end")}>
              <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h11M4 12h11M4 17h7" /><path d="M18 14v6M15 17h6" /></svg>
              <span class="label">{L.queue.addToQueue}</span>
            </button>
          {/if}
          <hr />
        {/if}
        {#if allPl && editFolder && (targets.length || anyIn)}
          <button class="hl has-sub" role="menuitem" aria-haspopup="menu" aria-expanded={subOpen} bind:this={moveBtn}
            onpointerenter={() => openSub()} onclick={() => openSub(true)}
            onkeydown={(e) => e.key === "ArrowRight" && (e.preventDefault(), openSub(true))}>
            <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d={FOLDER} /></svg>
            <span class="label">{L.library.moveTo}</span>
            <svg class="kind sub-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
          </button>
          <div class="menu ctx sub-menu" popover="manual" role="menu" tabindex="-1" aria-label={L.library.moveTo} bind:this={sub} ontoggle={(e) => (subOpen = e.newState === "open")}
            style:left="{subAt.x}px" style:top="{subAt.y}px"
            onkeydown={(e) => e.key === "ArrowLeft" && (e.preventDefault(), closeSub(), moveBtn?.focus())}>
            {#each targets as f (f.id)}
              <button class="hl" role="menuitem" onclick={() => { closeMenus(); moveMany(ctxMany, f.id); }}>
                <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d={FOLDER} /></svg>
                <span class="label">{f.name}</span>
              </button>
            {/each}
            {#if anyIn}
              {#if targets.length}<hr />{/if}
              <button class="hl" role="menuitem" onclick={() => { closeMenus(); moveMany(ctxMany); }}>
                <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d={OUT} /></svg>
                <span class="label">{L.library.outOfFolder}</span>
              </button>
            {/if}
          </div>
        {/if}
        <button class="hl" role="menuitem" onclick={() => {
          closeMenus();
          const uris = ctxMany.map((x) => x.uri);
          const set = new Set(uris);
          setPins(allPinned ? pins.filter((u) => !set.has(u)) : [...pins, ...uris.filter((u) => !pins.includes(u))]);
          clearPicks();
        }}>
          <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d={allPinned ? "M4 4l16 16M9 4h6l-1 6 4 4H6l4-4zM12 14v6" : "M9 4h6l-1 6 4 4H6l4-4zM12 14v6"} /></svg>
          <span class="label">{allPinned ? L.library.unpin : L.library.pin}</span>
        </button>
        <hr />
        <button class="hl confirm" class:sure={sure === "remove"} role="menuitem" onclick={() => confirm("remove", () => { remove(ctxMany); clearPicks(); })}>
          <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" /><path d="M8.5 12h7" /></svg>
          <span class="label swap"><span>{ctxMany.every((x) => x.kind === "artists" || (x.kind === "playlists" && !x.editable)) ? L.item.unfollow : L.item.unsave}</span><span>{L.library.sureRemove}</span></span>
        </button>
      {:else if ctxRow}
        {@const r = ctxRow}
        {@const on = pins.includes(r.uri)}
        {@const live = r.uri === current && playing}
        <button class="hl" role="menuitem" onclick={() => { ctx.hidePopover(); play(r.uri); }}>
          <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d={live ? "M8 5v14M16 5v14" : "M7 5.5v13l11-6.5z"} /></svg>
          <span class="label">{live ? L.common.pause : L.common.play}</span>
        </button>
        {#if onPlayNext}
          <button class="hl" role="menuitem" onclick={() => queueRows([r], "next")}>
            <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M4 12h9M4 17h6" /><path class="fill" d="m16 13 5 3.5-5 3.5z" /></svg>
            <span class="label">{L.queue.playNext}</span>
          </button>
        {/if}
        {#if onAddToQueue}
          <button class="hl" role="menuitem" onclick={() => queueRows([r], "end")}>
            <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h11M4 12h11M4 17h7" /><path d="M18 14v6M15 17h6" /></svg>
            <span class="label">{L.queue.addToQueue}</span>
          </button>
        {/if}
        {#if pinnable(r)}
        <hr />
        {#if r.kind === "playlists" && r.own && rename}
          <button class="hl" role="menuitem" onclick={() => renameFrom(r.uri)}>
            <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d={PENCIL} /></svg>
            <span class="label">{L.library.rename}</span>
          </button>
        {/if}
        {@const targets = (lib?.folders ?? []).filter((f) => f.id !== r.folder?.id)}
        {#if r.kind === "playlists" && editFolder && (targets.length || r.folder)}
          <button class="hl has-sub" role="menuitem" aria-haspopup="menu" aria-expanded={subOpen} bind:this={moveBtn}
            onpointerenter={() => openSub()} onclick={() => openSub(true)}
            onkeydown={(e) => e.key === "ArrowRight" && (e.preventDefault(), openSub(true))}>
            <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d={FOLDER} /></svg>
            <span class="label">{L.library.moveTo}</span>
            <svg class="kind sub-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
          </button>
          <!-- Its folders, as a native submenu: a menu of its own beside the item (inside this one, so a press in it
               is no press outside). -->
          <div class="menu ctx sub-menu" popover="manual" role="menu" tabindex="-1" aria-label={L.library.moveTo} bind:this={sub} ontoggle={(e) => (subOpen = e.newState === "open")}
            style:left="{subAt.x}px" style:top="{subAt.y}px"
            onkeydown={(e) => e.key === "ArrowLeft" && (e.preventDefault(), closeSub(), moveBtn?.focus())}>
            {#each targets as f (f.id)}
              <button class="hl" role="menuitem" onclick={() => { closeMenus(); moveTo(r, f.id); }}>
                <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d={FOLDER} /></svg>
                <span class="label">{f.name}</span>
              </button>
            {/each}
            {#if r.folder}
              {#if targets.length}<hr />{/if}
              <button class="hl" role="menuitem" onclick={() => { closeMenus(); moveTo(r); }}>
                <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d={OUT} /></svg>
                <span class="label">{L.library.outOfFolder}</span>
              </button>
            {/if}
          </div>
        {/if}
        <button class="hl" role="menuitem" onclick={() => { ctx.hidePopover(); togglePin(r); }}>
          <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d={on ? "M4 4l16 16M9 4h6l-1 6 4 4H6l4-4zM12 14v6" : "M9 4h6l-1 6 4 4H6l4-4zM12 14v6"} /></svg>
          <span class="label">{on ? L.library.unpin : L.library.pin}</span>
        </button>
        <hr />
        <button class="hl confirm" class:sure={sure === "remove"} role="menuitem" onclick={() => confirm("remove", () => remove(r))}>
          {#if r.kind === "artists"}
            <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM3 20a7 7 0 0 1 12.5-4.3M16 18h6" /></svg>
          {:else}
            <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" /><path d="M8.5 12h7" /></svg>
          {/if}
          <span class="label swap"><span>{r.kind === "artists" || r.kind === "playlists" && !r.editable ? L.item.unfollow : L.item.unsave}</span><span>{L.library.sureRemove}</span></span>
        </button>
        {/if}
      {/if}
      {#if create && !ctxDir && !ctxSec && ctxMany.length <= 1}
        {#if ctxRow}<hr />{/if}
        <button class="hl" role="menuitem" onclick={addPlaylist}>
          <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d={glyphs.playlists} /></svg>
          <span class="label">{L.library.createPlaylist}</span>
        </button>
        {#if editFolder}
          <button class="hl" role="menuitem" onclick={addFolder}>
            <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d={FOLDER_ADD} /></svg>
            <span class="label">{L.library.createFolder}</span>
          </button>
        {/if}
      {/if}
    </div>

    {#if lib}
      <div class="list" data-drop-scroll bind:this={listEl} in:enter={{ y: 4, ease: "out" }} out:exit={{ ease: "out" }}>
        {#each sections as sec (sec.f)}
          <section aria-label={sec.label} data-f={sec.f} class:closed={drag?.moved && !takesRow(drag, sec.f)} class:lifted-sec={secDrag?.moved && sec.f === `folder:${secDrag.id}`} style:--dy={secDrag?.moved && sec.f === `folder:${secDrag.id}` ? `${secDrag.dy}px` : undefined} class:target={drag?.moved && !!drag.dir && sec.f === `folder:${drag.dir}`} class:quick={sec.f === "quick"} class:pins={sec.f === "pinned"}>
            <!-- Quick access (Home, Liked songs, Recently played) stands free at the top, without a label; so does
                 Pinned, which never folds (each row shows its pin), save its rule in the icon-only view. -->
            {#if sec.f !== "quick" && (sec.f !== "pinned" || mini)}
              <h3 class="t-label" data-k="h:{sec.f}">
                {#if editing === sec.f && "dir" in sec && sec.dir}
                  {@const d = sec.dir}
                  <input class="inline-edit sec-edit" aria-label={L.library.rename} maxlength="200" spellcheck="false"
                    use:edits={{ name: d.leaf, save: (n) => editFolder!({ op: "rename", id: d.id, name: n }), done: () => (editing = null) }} />
                {:else}
                <button class="fold" aria-expanded={!shut(sec.f)} data-alt-tip={shut(sec.f) ? L.library.unfoldAll : L.library.foldAll} data-key={L.common.altClick(MAC)} onclick={(e) => (dragged ? (dragged = false) : fold(sec.f, e.altKey))} onpointerdown={(e) => grabSec(e, "dir" in sec ? sec.dir : undefined)} oncontextmenu={(e) => menuSec(e, sec.f, "dir" in sec ? sec.dir : undefined)}>{sec.label}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg></button>
                {/if}
              </h3>
            {/if}
            {#if !shut(sec.f)}
            {@const [a, b] = span(sec.f, sec.rows.length)}
            <ul data-sec={sec.f} style:padding-top={a ? `${a * step}px` : undefined} style:padding-bottom={b < sec.rows.length ? `${(sec.rows.length - b) * step}px` : undefined} in:enter={{ y: 0, collapse: true, ease: "out" }} out:exit={{ y: 0, collapse: true, ease: "out" }}>
              {#each a || b < sec.rows.length ? sec.rows.slice(a, b) : sec.rows as r (r.uri)}
                {@const on = holds.includes(r.uri)}
                {@const sel = r.kind === "home" ? homeOn : r.uri === selected}
                {@const lifted = !!drag?.moved && drag.uri === r.uri}
                {@const slots = lifted ? dragSlots(drag!, sec.f) : 1}
                {@const stack = lifted && drag!.uris.length > 1 ? drag!.uris.filter((u) => u !== r.uri).map((u) => byUri.get(u)).filter((x): x is Row => !!x) : null}
                <!-- Only a row gone from the list folds away; one that moved to another section is already there. -->
                <li data-k={r.uri} style:--slots={lifted && slots > 1 ? slots : undefined} out:exit={{ y: 0, collapse: true, ease: "out", f: leaving && !present.has(r.uri) ? 1 : 0 }}>
                  <!-- Renamed, the row is a div (a field can't sit in a button), its name line the field itself. -->
                  <svelte:element this={editing === r.uri ? "div" : "button"} role={editing === r.uri ? "group" : undefined}
                    class="row hl" class:renaming={editing === r.uri} class:playing={on} class:selected={sel} class:picked={picks.has(r.uri) && !(drag?.moved && drag.uri === r.uri)} class:drop={songDrop.over === r.uri} data-drop={takes(r) ? r.uri : undefined}
                    class:lifted={drag?.moved && drag.uri === r.uri} class:multi={!!stack?.length} class:unpin={drag?.moved && drag.uri === r.uri && (drag.out || drag.dir === "")} style:--dy={drag?.moved && drag.uri === r.uri ? `${drag.dy}px` : undefined}
                    aria-current={sel ? "page" : undefined} onclick={() => (editing === r.uri ? undefined : dragged ? (dragged = false) : (clearPicks(), r.kind === "home" ? home() : open(r)))} title={r.name}
                    oncontextmenu={(e: MouseEvent) => menuFor(e, r)}
                    onpointerdown={(e: PointerEvent) => editing !== r.uri && grab(e, r, sec.f)}
                    data-open={r.kind === "home" ? undefined : r.uri}
                    onpointerenter={() => (pointed = r.uri)} onpointerleave={() => (pointed = undefined)}
                    onfocusin={() => (pointed = r.uri)} onfocusout={() => (pointed = undefined)}
                  >
                    {#if fresh?.has(r.uri) && !sel}<span class="fresh" title={L.library.changed}></span>{/if}
                    {#if r.kind === "home"}
                      <span class="art liked" aria-hidden="true">
                        <svg viewBox="0 0 24 24"><path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" /></svg>
                      </span>
                    {:else if r.kind === "liked"}
                      <span class="art liked" aria-hidden="true">
                        <svg viewBox="0 0 24 24"><path class="fill" d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" /></svg>
                      </span>
                    {:else if r.kind === "recent"}
                      <span class="art liked" aria-hidden="true">
                        <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" /><path d="M12 8v4l2.5 2" /></svg>
                      </span>
                    {:else}
                      <!-- The span keeps the grey placeholder while the image fades in over it. Hovered, the cover shows
                           the raised accent play/pause disc (as on tiles); a click there plays or pauses instead of opening. -->
                      <span class="art" class:veil={pinnable(r)} class:empty={!r.image} class:round={r.kind === "artists"}>
                        {#if r.image}<img src={r.image} alt="" width="48" height="48" loading="lazy" />
                        {:else}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>{/if}
                        {#if pinnable(r)}
                          {@const live = r.uri === current && playing}
                          <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (the keyboard plays from the row's menu) -->
                          <span class="cue" class:live title={live ? L.common.pause : L.common.playItem(r.name)} onclick={(e) => { if (dragged || e.altKey) return; e.stopPropagation(); clearPicks(); play(r.uri); }}><PlayIcon playing={live} /></span>
                          <span class="pick-box" aria-hidden="true">
                            <svg viewBox="0 0 24 24"><path d="M5.5 12.5 10 17 18.5 7.5" /></svg>
                          </span>
                        {/if}
                      </span>
                    {/if}
                    <span class="text">
                      <!-- The playing row glides while it plays (hover holds it); any other glides while pointed at. -->
                      <span class="name">{#if editing === r.uri}<input class="inline-edit" aria-label={L.library.rename} maxlength="200" spellcheck="false"
                        use:edits={{ name: r.name, save: (n) => rename!(r.uri, n), done: () => (editing = null) }} />{:else}<Marquee on={on ? playing : pointed === r.uri} peek={!on}>{#if tags}{#each tagged(r.name) as p, i}{#if i}{" "}{/if}{#if p.tag}<span class="tag">{p.text}</span>{:else}{p.text}{/if}{/each}{:else}{r.name}{/if}</Marquee>{/if}</span>
                      {#if meta(r)}<span class="line">{meta(r)}</span>{/if}
                    </span>
                    {#if drag?.moved && drag.uri === r.uri && drag.uris.length > 1}
                      <span class="badge drag-n" aria-hidden="true">{drag.uris.length}</span>
                    {/if}
                    {#if pinnable(r)}
                      {@const isPinned = pins.includes(r.uri)}
                      <!-- Pin / Unpin under the pointer too, not only in the row's menu (where the keyboard reaches it). -->
                      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
                      <span
                        class="pin" class:pinned={isPinned} title={isPinned ? L.library.unpin : L.library.pin}
                        onpointerdown={(e) => !e.altKey && e.stopPropagation()}
                        onclick={(e) => { if (dragged || e.altKey) return; e.stopPropagation(); togglePin(r); }}
                      >
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path class:fill={isPinned} d="M9 4h6l-1 6 4 4H6l4-4z" /><path d="M12 14v6" /></svg>
                      </span>
                    {/if}
                    {#if on}
                      <span class="eq" class:held={!playing} aria-label={playing ? L.common.playing : L.common.paused}><i></i><i></i><i></i><i></i><i></i></span>
                    {/if}
                    {#if stack?.length}
                      <span class="stack" aria-hidden="true">
                        {#each stack.slice(0, 3) as s (s.uri)}
                          <span class="stack-row">
                            <span class="art" class:empty={!s.image} class:round={s.kind === "artists"}>
                              {#if s.image}<img class="ready" src={s.image} alt="" width="48" height="48" decoding="sync" />
                              {:else}<svg viewBox="0 0 24 24"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>{/if}
                            </span>
                            <span class="text">
                              <span class="name">{s.name}</span>
                              {#if meta(s)}<span class="line">{meta(s)}</span>{/if}
                            </span>
                          </span>
                        {/each}
                        {#if stack.length > 3}
                          <span class="stack-more">{L.library.more(stack.length - 3)}</span>
                        {/if}
                      </span>
                    {/if}
                  </svelte:element>
                </li>
              {/each}
            </ul>
            {/if}
          </section>
        {:else}
          <p class="note">{query ? L.common.notFound : L.library.empty}</p>
        {/each}
      </div>
    {:else if error}
      <div class="note">
        <p>{error}</p>
        {#if error === L.rust.notSignedIn || error.startsWith(L.rust.signInExpired)}
          <p>{L.library.signInHint}</p>
          <button class="primary" onclick={login}>{L.library.signIn}</button>
        {:else}
          <button class="primary" onclick={reload}>{L.common.retry}</button>
        {/if}
      </div>
    {:else}
      <ul class="list" aria-busy="true" aria-label={L.library.loading} in:enter={{ y: 0, ease: "out" }} out:exit={{ y: 0, ease: "out" }}>
        {#each Array(10) as _}
          <li class="row skeleton"><span class="art"></span><span class="bar"></span></li>
        {/each}
      </ul>
    {/if}
  </div>
</aside>

<style>
  .lib { display: flex; flex-direction: column; min-height: 0; container-type: inline-size; }

  .panel { display: flex; flex-direction: column; min-height: 0; }
  header { display: flex; align-items: center; gap: var(--sp-0); padding: 0 var(--sp-2) var(--sp-2); }

  /* The global .menu, positioned cleanly under the filter button via placeMenu(). */
  .menu { position: fixed; width: max-content; min-width: 208px; transform-origin: top left; }
  /* Rows like Select's (AGENTS.md): kind glyph, name, count in --fg-3, and an accent check at the right on the chosen
     one; no fill but the hover. */
  .menu .kind { flex: none; width: 16px; height: 16px; color: var(--fg-3); }
  .menu .confirm .kind { color: inherit; }
  .menu .head { margin: 0; padding: var(--sp-2) var(--sp-2) var(--sp-1); }
  /* 1px scaled to half, not 0.5px: a 0.5px box at a fractional offset (row heights times the UI scale) can round away. */
  .menu hr { height: 1px; margin: var(--sp-1) calc(var(--sp-1) * -1); border: 0; background: var(--border); transform: scaleY(0.5); }
  /* The row menu opens at the pointer (left/top set from it). */
  .menu .kind { fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }
  .menu .kind .fill { fill: currentColor; stroke: none; }
  /* New playlist: the menu anchored under the + button, its name field over Create (full width). */
  /* A choice of the + menu: a glyph in a --ctl well, its name over a quiet line (--fg-3), as a two-line row. */
  /* A song dragged over a playlist it can go in: the row lifts as a row being dragged does (glass, hairline, --shadow). */
  .row.drop { z-index: 1; scale: 1.02; background: var(--glass-menu); -webkit-backdrop-filter: var(--glass-blur); backdrop-filter: var(--glass-blur); box-shadow: var(--shadow); transition: scale var(--m-2) var(--ease-out); }
  @media (prefers-reduced-motion: reduce) { .row.drop { scale: none; } }
  /* While a song is dragged the pointer is no hover: rows scrolling under a still pointer keep WebKit's :hover, so the
     sidebar shows only where the song would go (.drop) and what is open. */
  :global(html:is(.song-dragging, .row-dragging)) .row:not(.drop, .selected, .lifted):hover { background: none; }
  :global(html:is(.song-dragging, .row-dragging)) .row:not(.drop, .lifted):hover { box-shadow: none; }
  /* Changed since last opened here: a small accent dot in the row's left padding. */
  .fresh { position: absolute; left: calc(var(--sp-2) / 2 - 3px); top: 50%; translate: 0 -50%; width: 6px; height: 6px; border-radius: 50%; background: var(--accent); pointer-events: none; }
  .mini .fresh { left: 0; top: var(--sp-1); translate: none; }
  /* An item out of reach (Rename and Delete on Lowkey's own sections): dimmed, no hover. */
  .has-sub .sub-arrow { margin-left: auto; color: var(--fg-3); }
  .menu.ctx button:disabled { opacity: 0.4; pointer-events: none; }
  .menu.ctx { position: fixed; position-anchor: none; inset: auto; width: auto; min-width: 140px; transform-origin: top left; }
  /* A row being dragged: lifted over the others (a floating layer: glass, --shadow), under the pointer. */
  section:has(.row.lifted) { position: relative; z-index: 3; }
  .row.lifted { position: relative; z-index: 2; transform: translateY(var(--dy)); scale: 1.02; background: var(--glass-menu); -webkit-backdrop-filter: var(--glass-blur); backdrop-filter: var(--glass-blur); box-shadow: var(--shadow); transition: scale var(--m-2) var(--ease-out); }
  /* Several picked rows dragged together: the lifted card shows the stacked rows (up to 4 + "+N more") and its slot well
     reserves the exact number of slots (`--slots`) so neighbours part cleanly and never jump on drop. */
  li:has(> .row.lifted.multi) { position: relative; height: calc(var(--slots, 1) * var(--lib-row) + (var(--slots, 1) - 1) * var(--sp-0)); }
  .row.lifted.multi {
    position: absolute; top: 0; left: 0; right: 0; height: auto;
    display: grid; grid-template-columns: auto minmax(0, 1fr) auto; grid-template-rows: var(--lib-row) auto;
    align-items: center; column-gap: var(--sp-3); row-gap: 0;
  }
  .row.lifted.multi .fresh { top: calc(var(--lib-row) / 2); }
  .stack { grid-column: 1 / -1; grid-row: 2; display: flex; flex-direction: column; gap: var(--sp-0); padding: var(--sp-0) 0 var(--sp-1); min-width: 0; }
  .stack-row { display: flex; align-items: center; gap: var(--sp-3); height: var(--lib-row); min-width: 0; }
  .stack-more { padding: var(--sp-1) 0 var(--sp-1) calc(var(--lib-art) + var(--sp-3)); color: var(--fg-3); font-size: var(--sub-fs); font-weight: 500; font-variant-numeric: tabular-nums; }
  /* Its slot, where it settles on release: a quiet well under it. It grows back to size as it lands. */
  li:has(> .row.lifted) { border-radius: var(--r-2); background: var(--active); }
  /* .hl's transition, scale added (its durations repeat over it): the lift grows in, the landing shrinks back. */
  .row { transition-property: background, box-shadow, scale; }
  /* The sidebar's ease-out over .hl's in-out, hover and press included. */
  .row.hl { transition-timing-function: var(--ease-out); }
  @media (prefers-reduced-motion: reduce) { .row.lifted { scale: none; } }
  /* A folder being dragged by its label: the whole section lifted over the others (glass, hairline, --shadow), under
     the pointer. */
  /* The gap over its label (h3's top padding) stays outside the lifted box, as a margin: same height, the card hugs the label. */
  .lifted-sec { margin-top: calc(var(--sp-5) - var(--sp-1)); }
  .lifted-sec > h3 { padding-top: var(--sp-1); }
  .lifted-sec { position: relative; z-index: 2; transform: translateY(var(--dy)); border-radius: var(--r-2); background: var(--glass-panel); -webkit-backdrop-filter: var(--glass-blur); backdrop-filter: var(--glass-blur); box-shadow: 0 0 0 0.5px var(--border-strong), var(--shadow); }
  /* A folder a playlist is dragged over: its label --accent, its rows on --hover, so the drop reads as a move into it. */
  .target > h3 .fold { color: var(--accent); }
  .target > ul { background: var(--hover); border-radius: var(--r-2); }
  /* A pinned row dragged out of Pinned (or a playlist out of its folder): dimmed, its pin off, so the drop reads as an unpin. */
  .row.lifted.unpin { opacity: 0.7; }
  .drag-n { flex: none; margin-left: auto; }
  .row.lifted:has(.drag-n) :is(.pin, .eq) { opacity: 0 !important; }
  /* A lifted row shows its clean cover art (with the count badge when dragging several), not the pick checkbox veil. */
  .row.lifted .pick-box, .row.lifted .art::after { opacity: 0 !important; }
  /* Where the dragged row (or a dragged song) can't go: the section, label and rows, dimmed (as an ignored item). */
  section { transition: opacity var(--m-2) var(--ease-out); }
  .closed, :global(html.song-dragging) section:not(:has([data-drop])), :global(html.song-dragging) section:has([data-drop]) li:not(:has([data-drop])) { opacity: 0.4; }
  .row.lifted.unpin .pin.pinned { color: var(--fg-3); }
  .row.lifted.unpin .pin.pinned svg .fill { fill: none; }
  /* A label never wraps or runs under the check: the menu grows to its longest row. */
  .menu .label { flex: 1; min-width: 0; white-space: nowrap; }
  .menu .n { color: var(--fg-3); font-size: var(--meta-fs); font-variant-numeric: tabular-nums; }
  .menu .check { flex: none; width: 14px; height: 14px; color: var(--accent); stroke-width: 2.25; visibility: hidden; }
  .menu [aria-checked="true"] .check { visibility: visible; }

  button { font: inherit; color: inherit; border: none; background: none; padding: 0; }
  .icon { display: grid; place-items: center; width: var(--ctl-h); height: var(--ctl-h); border-radius: var(--r-2); color: var(--fg-3); }
  .icon.on { color: var(--accent); }
  .icon:disabled { opacity: 0.4; }

  svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }
  svg .fill { fill: currentColor; stroke: none; }

  /* Search: one field on the sidebar's glass, no border and no ground of its own: quiet at rest (--fg-3), the hover
     surface when pointed at, --active when focused. The filter button sits inside its right end, a step smaller. */
  .search {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: var(--sp-2);
    height: var(--ctl-h);
    padding: 0 var(--sp-0) 0 var(--sp-2);
    border-radius: var(--r-2);
    color: var(--fg-3);
    transition: background var(--m-5) var(--ease-out), color var(--m-5) var(--ease-out);
  }
  .search:hover { background: var(--hover); transition-duration: var(--m-1); }
  .search:focus-within { color: var(--fg-2); background: var(--active); transition-duration: var(--m-2); }
  .search .lens { width: 14px; height: 14px; flex: none; stroke-width: 2; }
  .search .filter { flex: none; width: calc(var(--ctl-h) - var(--sp-1)); height: calc(var(--ctl-h) - var(--sp-1)); border-radius: var(--r-1); }
  .search input { flex: 1; min-width: 0; height: 100%; border: none; background: none; color: var(--fg); font: inherit; font-size: var(--fs); padding: 0; outline: none; }
  .search input::placeholder { color: var(--fg-3); }
  .search input::-webkit-search-cancel-button { display: none; }
  /* Its shortcut rests at the right end, as the toolbar search's, and fades out once the field is focused or filled. */
  .search .kbd { transition: opacity var(--m-3) var(--ease-out); }
  .search:is(:focus-within, :has(input:not(:placeholder-shown))) .kbd { opacity: 0; }
  @container (max-width: 240px) { .search .kbd { display: none; } }

  .list { list-style: none; margin: 0; padding: 0 var(--sp-2) var(--sp-4); overflow-y: auto; flex: 1; min-height: 0; }
  /* The scroll edges: rows fade to clear over --sp-3 at the top (inside the first heading's padding) and --sp-6 at
     the bottom, like the body's (AGENTS.md). */
  .list {
    padding-bottom: var(--sp-6);
    -webkit-mask: var(--bar-keep), linear-gradient(transparent, #000 var(--sp-3), #000 calc(100% - var(--sp-6)), transparent);
    mask: var(--bar-keep), linear-gradient(transparent, #000 var(--sp-3), #000 calc(100% - var(--sp-6)), transparent);
  }
  ul { list-style: none; margin: 0; padding: 0; }
  /* Rows of a list stand --sp-0 apart (AGENTS.md › Spacing). */
  .list ul { display: flex; flex-direction: column; gap: var(--sp-0); }
  /* Sections stand --sp-5 apart (the density's step: --sp-5 swaps with .compact/.spacious). */
  h3 { padding: var(--sp-5) var(--sp-2) var(--sp-1); }
  /* A name edited in place (.inline-edit): the row's own name line, the row showing as picked; a folder's in its label's place. */
  .row.renaming { background: var(--active); }
  .row.renaming .name .inline-edit { display: block; width: 100%; }
  .row.renaming .eq { visibility: hidden; }
  /* A folder's name is edited as its label stands: same type, same place, nothing moving. */
  .sec-edit { display: block; width: 100%; }
  /* A section's label folds it: quiet until touched, the chevron shown when pointed at or folded (turned to the side). */
  .fold { display: flex; align-items: center; gap: var(--sp-1); width: 100%; transition: color var(--m-2) var(--ease-out); }
  .fold:is(:hover, :focus-visible) { color: var(--fg-2); }
  .fold svg { width: 12px; height: 12px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; opacity: 0; transition: opacity var(--m-2) var(--ease-out), transform var(--m-3) var(--ease-out); }
  .fold:is(:hover, :focus-visible) svg, .fold[aria-expanded="false"] svg { opacity: 1; }
  .fold[aria-expanded="false"] svg { transform: rotate(-90deg); }
  .mini .fold { display: none; }
  /* Quick access has no label, but keeps the room a label's top padding gave it under the search. */
  .quick { padding-top: var(--sp-4); }
  .mini .quick { padding-top: 0; }
  /* Pinned has no label either: only the room a label's top padding gave it. */
  .lib:not(.mini) .pins { padding-top: var(--sp-5); }
  /* Quick access is the app's own navigation, not library items: a bare glyph in the cover column (so names line up
     with the rows below), the name alone, rows --row-h tall. --fg-2 at rest, --fg when open; the playing one is --now
     as any row. The icon-only view keeps its covers. */
  .lib:not(.mini) .quick .row { height: var(--row-h); }
  .lib:not(.mini) .quick .art { height: auto; background: none; outline: none; color: var(--fg-2); transition: color var(--m-5) var(--ease-out); }
  .lib:not(.mini) .quick .art svg { width: 18px; height: 18px; }
  .lib:not(.mini) .quick .line { display: none; }
  .lib:not(.mini) .quick .name { font-size: var(--name-fs); color: var(--fg-2); transition: color var(--m-5) var(--ease-out); }
  .lib:not(.mini) .quick .row:hover :is(.art, .name) { transition-duration: var(--m-1); }
  .lib:not(.mini) .quick .row.selected :is(.art, .name), :global(html:not(.song-dragging, .row-dragging)) .lib:not(.mini) .quick .row:hover :is(.art, .name) { color: var(--fg); }
  .lib:not(.mini) .quick .playing .name { color: var(--now); }

  .row { display: flex; align-items: center; gap: var(--sp-3); width: 100%; height: var(--lib-row); padding: 0 var(--sp-2); border-radius: var(--r-2); text-align: left; }
  .row.selected:not(.picked, .lifted), button.row.selected:not(.picked, .lifted):hover { background: var(--active); }
  .row:global([data-menu]):not(.selected, .picked, .lifted) { background: var(--hover); box-shadow: var(--hover-edge); transition-duration: var(--m-1); }

  /* Art with the tiles' hairline, so dark and white covers both keep an edge on the glass. */
  .art > img { width: 100%; height: 100%; border-radius: inherit; object-fit: cover; }
  .art { overflow: hidden; width: var(--lib-art); height: var(--lib-art); border-radius: var(--r-2); object-fit: cover; flex: none; background: var(--active); display: grid; place-items: center; color: var(--fg-3); outline: 0.5px solid color-mix(in srgb, var(--fg) 10%, transparent); outline-offset: -0.5px; transition: background var(--m-5) var(--ease-out), color var(--m-5) var(--ease-out); }
  .art.round { border-radius: 50%; }
  /* The cover's play: the raised accent disc with an --on-accent glyph, centred on the art (the one cover play, as on
     tiles; AGENTS.md "Design" 8). Arrives with hover, leaves slower. */
  .art { position: relative; }
  .cue { position: absolute; inset: 0; margin: auto; width: 60%; height: 60%; border-radius: 50%; display: grid; place-items: center; background: var(--raised); box-shadow: var(--raised-edge); color: var(--on-accent); opacity: 0; transition: opacity var(--m-5) var(--ease-out); }
  .cue :global(svg.pp) { width: 50%; height: 50%; }
  :global(html:not(.song-dragging, .row-dragging, .song-picking)) .row:not(.lifted, .picked):is(:hover, :focus-visible) .cue { opacity: 1; transition-duration: var(--m-1); }
  .art > svg { width: 36%; height: 36%; }
  /* No cover: a faint well with a small note, so placeholders recede behind real art. */
  .art.empty { background: color-mix(in srgb, var(--fg) 5%, transparent); color: color-mix(in srgb, var(--fg) 30%, transparent); }
  .liked { background: color-mix(in srgb, var(--accent) 18%, transparent); color: var(--accent); }

  .text { display: flex; flex-direction: column; gap: var(--sp-0); flex: 1; min-width: 0; }
  .name, .line { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .name { font-size: var(--name-fs); font-weight: 500; color: var(--fg); line-height: 1.3; }
  .line { font-size: var(--sub-fs); color: var(--fg-3); line-height: 1.3; font-variant-numeric: tabular-nums; }
  /* Compact rows are one line, like the ChatGPT list. */
  .compact .line { display: none; }
  .playing .name { color: var(--now); font-weight: 600; }

  .note { margin: 0; padding: var(--sp-3) var(--sp-2); color: var(--fg-2); }
  .note p { margin: 0 0 var(--sp-3); }
  .primary { padding: var(--sp-1) var(--sp-3); border-radius: var(--r-2); background: var(--accent); color: var(--on-accent); font-weight: 500; }
  .primary:hover { filter: brightness(1.08); }

  .skeleton .art, .skeleton .bar { background: var(--active); }
  .skeleton .bar { height: 9px; border-radius: var(--r-1); width: 60%; }
  .skeleton:nth-child(3n) .bar { width: 42%; }

  /* Icon-only view. */
  .mini header { display: none; }
  /* Pin / Unpin: a bare --fg-2 glyph at the row's end, only under the pointer or focus (quiet until touched); --fg
     when pointed at itself; pinned, it is on: filled --accent (outline and fill, so it keeps its size). */
  /* It lies over the row's end, so names use the whole width at rest; under the pointer the text fades out beneath it. */
  .row { position: relative; }
  .pin { position: absolute; right: var(--sp-1); top: 50%; translate: 0 -50%; display: grid; place-items: center; width: calc(var(--ctl-h) - var(--sp-1)); height: calc(var(--ctl-h) - var(--sp-1)); border-radius: var(--r-1); color: var(--fg-2); opacity: 0; transition: opacity var(--m-5) var(--ease-out), color var(--m-5) var(--ease-out), background var(--m-5) var(--ease-out); }
  .pin svg { width: 16px; height: 16px; }
  .pin.pinned, .pin.pinned:hover { color: var(--accent); }
  .pin.pinned svg .fill { stroke: currentColor; }
  :global(html:not(.song-dragging, .row-dragging, .song-picking)) .row:not(.lifted):is(:hover, :focus-visible) .pin { opacity: 1; transition-duration: var(--m-1); }
  /* A pinned row shows its pin always (there is no Pinned label), unless it plays: then the eq holds the spot till hover. */
  .row:not(.playing) .pin.pinned { opacity: 1; }
  /* The playing marker stands in the pin's very spot (its box, centred), the name fading out beneath it as under a pin;
     pointed at, it gives the spot to the pin. */
  .row .eq { transition-timing-function: var(--ease-out); position: absolute; right: var(--sp-1); top: 50%; translate: 0 -50%; width: calc(var(--ctl-h) - var(--sp-1)); justify-content: center; }
  :global(html:not(.song-dragging, .row-dragging, .song-picking)) .row:not(.lifted):has(.pin):is(:hover, :focus-visible) .eq { opacity: 0; transition-duration: var(--m-1); }
  :global(html:not(.song-dragging, .row-dragging, .song-picking)) .row:not(.lifted):has(.pin):is(:hover, :focus-visible) .text, .row:not(.playing):has(.pin.pinned) .text, .row.playing .text { -webkit-mask: linear-gradient(to left, transparent var(--ctl-h), #000 calc(var(--ctl-h) + var(--sp-4))); mask: linear-gradient(to left, transparent var(--ctl-h), #000 calc(var(--ctl-h) + var(--sp-4))); }
  .pin:hover { color: var(--fg); background: var(--hover); }
  .pin:active { background: var(--press); }
  .mini .pin, .mini .text, .mini .eq, .mini .skeleton .bar { display: none; }
  /* Covers are centred under the traffic lights (x 20pt, 3 × 14pt + 2 × 6pt: centre ≈ 48pt measured, window points). */
  .mini { --mini-x: calc(48px / var(--zoom, 1) - 22px); }
  :global(html:not(.mac)) .mini { --mini-x: 20px; }
  .mini h3 { width: 32px; height: 0; padding: 0; margin: var(--sp-2); border-top: 1px solid var(--border); font-size: 0; }
  .mini section:first-child h3 { display: none; }
  .mini .list { padding: var(--sp-3) 0 var(--sp-6) var(--mini-x); scrollbar-width: none; }
  .mini .row { width: 44px; height: auto; padding: var(--sp-1) 0; }
  .mini .art { width: 44px; height: 44px; border-radius: var(--r-2); }
  .mini .art.round { border-radius: 50%; }
  /* Collapsed rows have no fill: hover, selection and playing are rings around the cover. */
  .mini button.row:is(:hover, :active, :has(:focus-visible)), .mini .row.selected, .mini button.row.selected:hover { background: none; box-shadow: none; }
  .mini .art { outline: 2px solid transparent; outline-offset: 2px; transition: outline-color var(--m-2) var(--ease-out), filter var(--m-2) var(--ease-out), background var(--m-5) var(--ease-out), color var(--m-5) var(--ease-out); }
  .mini button.row:is(:hover, :global([data-menu])) .art { outline-color: var(--border-strong); filter: brightness(1.06); }
  .mini .row.selected .art { outline-color: var(--fg-3); }
  .mini .row.picked .art, .mini button.row.picked:hover .art { outline-color: var(--accent); }
  .mini .drag-n { position: absolute; top: 0; right: 0; z-index: 2; }
  .mini li:has(> .row.lifted.multi) { height: calc(var(--slots, 1) * (44px + 2 * var(--sp-1)) + (var(--slots, 1) - 1) * var(--sp-0)); }
  .mini .row.lifted.multi { width: 44px; grid-template-columns: 44px; grid-template-rows: 44px auto; padding: var(--sp-1) 0; }
  .mini .stack { padding: var(--sp-1) 0 0; gap: var(--sp-1); }
  .mini .stack-row { height: 44px; }
  .mini .stack-more { display: none; }
  .mini .playing .art, .mini button.row.playing:hover .art { outline-color: var(--now); }
  .mini .row:focus-visible { outline: none; }
  .mini .row:focus-visible .art { outline-color: color-mix(in srgb, var(--accent) 60%, transparent); }
  .mini .note { display: none; }
</style>
