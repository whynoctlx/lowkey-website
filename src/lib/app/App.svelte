<!-- Pure 1:1 Lowkey desktop app shell on local demo data (no Spotify network calls, no audio output). -->
<script lang="ts">
  import "./app.css";
  import { flushSync, onMount, tick, untrack } from "svelte";
  import { SvelteMap } from "svelte/reactivity";
  import { L } from "./i18n";
  import { remember, LIGHT_PALS, DARK_PALS } from "./settings";
  import { ignored, setIgnored } from "./ignored.svelte";
  import { isIgnored } from "./utils/ignored";
  import { holdTiles, retile } from "./actions/tiles";
  import { tips } from "./actions/tip";
  import { dismiss } from "./actions/menu";
  import { shortLink, spotifyUri } from "./utils/link";
  import { coverTint } from "./utils/tint";
  import { enter, exit, fitFloat, floatMin, initMotion, meter, motion, slide } from "./actions/motion.svelte";
  import { actionOf, type Action } from "./keys.svelte";
  import { clearSongPicks, onQueueDrop, onQueuePeek, songDrop } from "./actions/songdrag.svelte";
  import Queue from "./components/Queue.svelte";
  import {
    queue, initQueueHost, hydratePreview, playTracks, next as queueNext, prev as queuePrev, setShuffle as setQueueShuffle,
    setRepeat as setQueueRepeat, smartEnqueue, enqueueAt, onSoloist as queueOnSoloist, enrichCurrentHistory, clearHistory, shownQueue, beforeSeek,
  } from "./queue.svelte";
  import { blocked, combo } from "./utils/keys";
  import Player, { type Entity, type Playback, type PlayerLook, PLAYER_LOOK } from "./views/Player.svelte";
  import Library, { type Density, type FolderEdit, type Lib, type LibItem, type LibSort, type Row } from "./views/Library.svelte";
  import Playlist, { type Track, type Info } from "./views/Playlist.svelte";
  import Search, { type Results } from "./views/Search.svelte";
  import Home, { type Shelf } from "./views/Home.svelte";
  import Visualizer from "./views/Visualizer.svelte";
  import Settings, { type Config, type Theme, type TypeLook, TYPE_LOOK } from "./views/Settings.svelte";
  import AddTo from "./components/AddTo.svelte";
  import Mark from "./components/Mark.svelte";
  import * as demo from "./demo";

  const EMBED = typeof document !== "undefined" && document.documentElement.classList.contains("embed");
  const MAC = typeof document !== "undefined" ? document.documentElement.dataset.os !== "win" : true;
  const MOD = MAC ? "⌘" : "Ctrl+";

  // Demo config mirroring a configured macOS Lowkey app
  const cfg: Config = {
    soloist_key_set: true,
    soloist_key: "sk_demo_••••••••",
    logged_in: true,
    device_name: "Lowkey",
    soloist_path: "/Users/you/Library/Application Support/Lowkey/soloist",
    soloist_installed: true,
    account: "demo",
    prefs: { bitrate: "320", normalisation: "true", gapless: "true" },
    version: "0.7",
  };

  let mounted = $state(false);
  let win = $state<HTMLElement>();
  let winW = $state(1120);
  let stageEl = $state<HTMLElement>();
  let sideEl = $state<HTMLElement>();
  let mainEl = $state<HTMLElement>();
  let dock = $state<HTMLElement>();
  let player = $state<Player>();
  let libView = $state<{ focusSearch: () => void }>();
  let picker = $state<AddTo>();
  let searchEl = $state<HTMLInputElement>();

  // Appearance & layout state (1:1 with real Lowkey)
  let settingsOpen = $state(false);
  let vizOpen = $state(false);
  let scale = $state(100);
  let glass = $state(EMBED ? 64 : 35);
  let glassUi = $state(30);
  let accent = $state<string | null>(null);
  let edge = $state(false);
  let bars = $state(true);
  let explicit = $state(true);
  let theme = $state<Theme>("system");
  let contrast = $state(0);
  let coverColor = $state(false);
  let tint = $state(EMBED ? 0 : 30);
  let darkPal = $state(0);
  let lightPal = $state(0);
  let vizSolid = $state(false);
  let openInLowkey = $state(false);
  let shelfPicks = $state<Record<string, boolean>>({});
  let homeCols = $state(0);
  let homeHush = $state(false);
  let homeAlign = $state<"center" | "left">("center");
  let playerLook = $state<PlayerLook>({ ...PLAYER_LOOK, float: true });
  let typeLook = $state<TypeLook>({ ...TYPE_LOOK });
  const fonts = ["SF Pro", "Inter", "Helvetica Neue", "Georgia", "JetBrains Mono"];

  // Sidebar state
  const LIB_MINI = 76;
  const LIB_MIN = 184;
  const LIB_MAX = 440;
  const EMBED_LIB_W = 198;
  const FS_LIB_W = 288;
  let libWidth = $state(EMBED ? EMBED_LIB_W : 244);
  let wideWidth = EMBED ? EMBED_LIB_W : 244;
  let savedEmbedLibW = EMBED_LIB_W;
  let libHidden = $state(false);
  let libGlide = $state(false);
  let libFade = $state(false);
  const narrow = $derived(winW < (EMBED ? 580 : 720));
  const width = $derived(narrow && libWidth > LIB_MINI ? LIB_MINI : libWidth);
  let embedActive = $state(true);
  let isExpanded = $state(false);
  let embedToggleFull = $state<(() => void) | undefined>(undefined);
  let embedOnScale: ((s: number) => void) | undefined;
  let expandRaf = 0;
  const libMini = $derived(width === LIB_MINI);
  let libSort = $state<LibSort>("added");
  let libDensity = $state<Density>("regular");
  let libOwn = $state(true);
  let libOpenNew = $state(true);
  let libDot = $state(true);
  let libTag = $state(true);
  let libHolds = $state(true);
  let orders = $state<Record<string, string[]>>({});
  let fresh = $state<Set<string>>(new Set([demo.lib.playlists[1]?.uri].filter(Boolean)));

  // Library & tracks state
  let lib = $state<Lib>(structuredClone(demo.lib));
  let pins = $state<string[]>([
    demo.lib.playlists[0].uri,
    ...["Luca Brassi10x", "Redzed", "Unaverage Gang"].map(demo.artistUri),
  ]);
  let playedAt = $state<Record<string, number>>({});
  const likedSet = $derived(new Set(lib.liked.uris ?? []));
  const editable = $derived(lib.playlists.filter((p) => p.editable));
  const members = new SvelteMap<string, Set<string>>(
    demo.lib.playlists.map((p) => [p.uri, new Set(demo.itemData(p.uri).tracks.map((t) => t.uri))]),
  );

  // Setters mirroring real Lowkey +page.svelte
  const scheme = typeof matchMedia === "undefined" ? undefined : matchMedia("(prefers-color-scheme: dark)");
  function applyScheme(t: Theme) {
    const isDark = t === "system" ? !!scheme?.matches : t === "dark";
    document.documentElement.classList.toggle("dark", isDark);
  }
  function setTheme(t: Theme) {
    theme = t;
    remember("theme", t === "system" ? null : t);
    applyScheme(t);
  }
  function setDarkPal(i: number) {
    darkPal = i;
    for (const c of DARK_PALS) if (c) document.documentElement.classList.toggle(c, c === DARK_PALS[i]);
  }
  function setLightPal(i: number) {
    lightPal = i;
    for (const c of LIGHT_PALS) if (c) document.documentElement.classList.toggle(c, c === LIGHT_PALS[i]);
  }
  function setVizSolid(on: boolean) {
    vizSolid = on;
    document.documentElement.classList.toggle("viz-solid", on);
    remember("viz-solid", on ? "on" : "off");
  }
  function setAccent(c: string | null) {
    accent = c;
    remember("accent", c);
    const st = document.documentElement.style;
    if (!c) {
      st.removeProperty("--accent-base");
      st.removeProperty("--on-accent-l");
      return;
    }
    const [r, g, b] = [1, 3, 5].map((i) => {
      const v = parseInt(c.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    st.setProperty("--accent-base", c);
    st.setProperty("--on-accent-l", 1.05 / (l + 0.05) >= (l + 0.05) / 0.0597 ? "#fff" : "#18181b");
  }
  function setCoverColor(on: boolean) {
    coverColor = on;
    document.documentElement.classList.toggle("by-cover", on);
    remember("cover-color", on ? "on" : "off");
    syncCoverTint();
  }
  function setTint(v: number) {
    tint = v;
    document.documentElement.style.setProperty("--tint-k", String(v / 50));
    document.documentElement.classList.toggle("no-wash", v === 0);
    remember("tint", String(v));
  }
  function setContrast(v: number) {
    contrast = v;
    document.documentElement.style.setProperty("--contrast", `${v}%`);
    remember("contrast", String(v));
  }
  function setGlass(g: number) {
    glass = g;
    document.documentElement.style.setProperty("--glass-tint", `${100 - g}%`);
    document.documentElement.classList.toggle("ground-glass", g > 0);
  }
  function setGlassUi(g: number) {
    glassUi = g;
    document.documentElement.style.setProperty("--glass-tint-ui", `${100 - g}%`);
  }
  function setEdge(on: boolean) {
    edge = on;
    document.documentElement.classList.toggle("edge", on);
  }
  function setBars(on: boolean) {
    bars = on;
    document.documentElement.classList.toggle("no-bars", !on);
  }
  function setExplicit(on: boolean) {
    explicit = on;
    document.documentElement.classList.toggle("no-explicit", !on);
  }
  function setPlayerLook(p: Partial<PlayerLook>) {
    playerLook = { ...playerLook, ...p };
    const cl = document.documentElement.classList;
    cl.toggle("player-float", playerLook.float);
    cl.toggle("player-left", playerLook.float && playerLook.align === "left");
    cl.toggle("player-right", playerLook.float && playerLook.align === "right");
    cl.toggle("player-small", playerLook.size === "small");
    cl.toggle("player-large", playerLook.size === "large");
    tick().then(() => fitDock());
  }
  function setTypeLook(t: Partial<TypeLook>) {
    typeLook = { ...typeLook, ...t };
    const st = document.documentElement.style;
    if (typeLook.font) st.setProperty("--font-user", `"${typeLook.font}",`);
    else st.removeProperty("--font-user");
    st.setProperty("--type-k", String(typeLook.size / 13));
  }
  function setScale(s: number) {
    scale = s;
    if (EMBED && embedOnScale) {
      embedOnScale(s);
      cancelAnimationFrame(expandRaf);
      expandRaf = requestAnimationFrame(() => {
        expandRaf = requestAnimationFrame(() => {
          retile();
          fitDock(true);
        });
      });
      return;
    }
    document.documentElement.style.setProperty("--zoom", String(s / 100));
  }
  function setShelf(sh: Shelf, on: boolean) {
    const { [sh.key]: _, ...rest } = shelfPicks;
    shelfPicks = on ? rest : { ...rest, [sh.key]: false };
  }

  // Sidebar collapse glide
  let glideRun = 0;
  function glideLib(change: () => void) {
    const stage = stageEl;
    const main = mainEl;
    if (!motion.ms || motion.reduce || !stage || !main) return change();
    const run = ++glideRun;
    const was = libHidden;
    const parts = [
      ...(stage.parentElement!.querySelector(".top")?.children ?? []),
      ...(stage.parentElement!.querySelector(".dock footer")?.children ?? []),
    ] as HTMLElement[];
    const mid = (el: HTMLElement) => ((r) => r.left + r.width / 2)(el.getBoundingClientRect());
    const r = stage.getBoundingClientRect();
    const from = parts.map(mid);
    holdTiles(true);
    flushSync(() => {
      libGlide = true;
      change();
      libFade = was !== libHidden;
    });
    const appRect = stage.parentElement!.getBoundingClientRect();
    const to = stage.getBoundingClientRect();
    Object.assign(stage.style, {
      position: "absolute",
      gridArea: "auto",
      margin: "0",
      left: `${to.left - appRect.left}px`,
      top: `${to.top - appRect.top}px`,
      width: `${Math.max(to.width, r.width)}px`,
      height: `${to.height}px`,
    });
    main.style.width = `${to.width}px`;
    const moves: [HTMLElement, number][] = [
      [stage, r.left - to.left],
      ...parts.map((el, i) => [el, from[i] - mid(el)] as [HTMLElement, number]),
    ];
    slide(moves, libFade && sideEl ? { el: sideEl, dir: libHidden ? -1 : 1 } : null, () => {
      if (run !== glideRun) return;
      for (const k of ["position", "grid-area", "margin", "left", "top", "width", "height"]) stage.style.removeProperty(k);
      main.style.removeProperty("width");
      sideEl?.getAnimations().forEach((a) => a.cancel());
      libGlide = libFade = false;
      holdTiles(false);
    });
  }
  const setLibHidden = (h: boolean) => h !== libHidden && glideLib(() => (libHidden = h));
  function setLibWidth(w: number) {
    libWidth = w < (LIB_MINI + LIB_MIN) / 2 ? LIB_MINI : Math.round(Math.min(LIB_MAX, Math.max(LIB_MIN, w)));
    if (libWidth !== LIB_MINI) wideWidth = libWidth;
  }
  function dragLib(e: PointerEvent) {
    const el = e.currentTarget as HTMLElement;
    el.setPointerCapture(e.pointerId);
    const left = win!.getBoundingClientRect().left;
    const move = (m: PointerEvent) => setLibWidth(m.clientX - left);
    holdTiles(true);
    const end = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", end);
      el.removeEventListener("pointercancel", end);
      holdTiles(false);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  }

  // Library mutations
  const libKind = (r: Row) => (r.kind === "playlists" || r.kind === "albums" || r.kind === "artists" ? r.kind : null);
  const inLib = (r: Row) => (libKind(r) ? lib[libKind(r)!].some((i) => i.uri === r.uri) : undefined);
  function setSaved(r: Row, on: boolean) {
    const k = libKind(r);
    if (!k) return;
    const { kind: _, line: __, ...item } = r;
    item.image ??= info.image ?? null;
    lib[k] = on ? [item, ...lib[k].filter((i) => i.uri !== r.uri)] : lib[k].filter((i) => i.uri !== r.uri);
  }
  function setLiked(uri: string | string[], on: boolean) {
    const todo = [...new Set(Array.isArray(uri) ? uri : [uri])].filter((u) => likedSet.has(u) !== on);
    if (!todo.length) return;
    const drop = new Set(todo);
    const rest = (lib.liked.uris ?? []).filter((u) => !drop.has(u));
    lib.liked = { ...lib.liked, uris: on ? [...todo, ...rest] : rest, count: Math.max(0, lib.liked.count + (on ? todo.length : -todo.length)) };
  }
  function removeMany(rows: Row[]) {
    for (const r of rows) setSaved(r, false);
  }
  const addTo = (uri: string, el: HTMLElement) => picker?.open(uri, el);
  const inPlaylist = (playlist: string, track: string) => members.get(playlist)?.has(track);
  function setInPlaylist(p: LibItem, track: string | string[], on: boolean) {
    const next = new Set(members.get(p.uri));
    for (const u of Array.isArray(track) ? track : [track]) on ? next.add(u) : next.delete(u);
    members.set(p.uri, next);
    const item = lib.playlists.find((i) => i.uri === p.uri);
    if (item?.count != null) item.count = next.size;
  }
  function addSong(row: Row, songs: string[]) {
    if (!songs.length) return;
    if (row.uri === lib.liked.uri) return void setLiked(songs, true);
    const p = lib.playlists.find((i) => i.uri === row.uri);
    if (p) setInPlaylist(p, songs, true);
  }
  async function createPlaylist(name?: string, folderId?: string) {
    const n = lib.playlists.filter((p) => p.own).length + 1;
    const uri = `spotify:playlist:demo-new-${Date.now()}`;
    const f = folderId ? lib.folders?.find((d) => d.id === folderId) : undefined;
    const item: LibItem = {
      uri,
      name: name?.trim() || `My playlist #${n}`,
      count: 0,
      editable: true,
      own: true,
      ...(f ? { folder: { id: f.id, name: f.name } } : {}),
    };
    lib.playlists = [item, ...lib.playlists];
    members.set(uri, new Set());
    if (libOpenNew) open({ ...item, kind: "playlists", line: L.kind.playlist }, true);
    return uri;
  }
  async function createPlaylistWith(songs: Track[]) {
    const uri = await createPlaylist();
    const item = lib.playlists.find((p) => p.uri === uri);
    if (item && songs.length) setInPlaylist(item, songs.map((s) => s.uri), true);
  }
  async function renamePlaylist(uri: string, name: string) {
    const item = lib.playlists.find((p) => p.uri === uri);
    if (item) item.name = name;
    if (selected?.uri === uri) selected = { ...selected, name };
  }
  async function describePlaylist(uri: string, description: string) {
    const item = lib.playlists.find((p) => p.uri === uri);
    if (item) item.sub = description;
  }
  async function editFolder(edit: FolderEdit) {
    const folders = [...(lib.folders ?? [])];
    if (edit.op === "create") {
      const parent = edit.parent ? folders.find((f) => f.id === edit.parent) : undefined;
      const leaf = edit.name.trim() || "New folder";
      const id = `folder-${Date.now().toString(36)}`;
      folders.push({ id, leaf, name: parent ? `${parent.name} / ${leaf}` : leaf });
      lib.folders = folders;
      return;
    }
    if (edit.op === "rename") {
      const target = folders.find((f) => f.id === edit.id);
      if (!target) return;
      const oldName = target.name;
      const leaf = edit.name.trim() || target.leaf;
      const prefix = oldName.includes(" / ") ? oldName.slice(0, oldName.lastIndexOf(" / ") + 3) : "";
      const nextName = `${prefix}${leaf}`;
      lib.folders = folders.map((f) => {
        if (f.id === edit.id) return { ...f, leaf, name: nextName };
        if (f.name.startsWith(`${oldName} / `)) return { ...f, name: `${nextName}${f.name.slice(oldName.length)}` };
        return f;
      });
      lib.playlists = lib.playlists.map((p) => {
        if (!p.folder) return p;
        if (p.folder.id === edit.id) return { ...p, folder: { id: edit.id, name: nextName } };
        if (p.folder.name.startsWith(`${oldName} / `)) return { ...p, folder: { ...p.folder, name: `${nextName}${p.folder.name.slice(oldName.length)}` } };
        return p;
      });
      return;
    }
    if (edit.op === "delete") {
      const target = folders.find((f) => f.id === edit.id);
      if (!target) return;
      const drop = new Set(folders.filter((f) => f.id === edit.id || f.name.startsWith(`${target.name} / `)).map((f) => f.id));
      lib.folders = folders.filter((f) => !drop.has(f.id));
      lib.playlists = lib.playlists.map((p) => (p.folder && drop.has(p.folder.id) ? { ...p, folder: undefined } : p));
      return;
    }
    if (edit.op === "move") {
      if (edit.item.startsWith("spotify:playlist:")) {
        const dest = edit.to ? folders.find((f) => f.id === edit.to) : undefined;
        lib.playlists = lib.playlists.map((p) =>
          p.uri === edit.item ? { ...p, folder: dest ? { id: dest.id, name: dest.name } : undefined } : p,
        );
        return;
      }
      const moving = folders.find((f) => f.id === edit.item);
      if (!moving) return;
      const block = folders.filter((f) => f.id === moving.id || f.name.startsWith(`${moving.name} / `));
      const ids = new Set(block.map((f) => f.id));
      const rest = folders.filter((f) => !ids.has(f.id));
      if (edit.before) {
        const idx = rest.findIndex((f) => f.id === edit.before);
        rest.splice(idx >= 0 ? idx : rest.length, 0, ...block);
      } else if (edit.after) {
        const idx = rest.findIndex((f) => f.id === edit.after);
        rest.splice(idx >= 0 ? idx + 1 : rest.length, 0, ...block);
      } else {
        rest.push(...block);
      }
      lib.folders = rest;
    }
  }

  // Navigation & views
  const RECENT = "lowkey:recent";
  const historyTracks = $derived(queue.history.map((r) => ({ ...r.track, added_at: r.played_at })));
  let selected = $state<Row | null>(null);
  let searchOpen = $state(false);
  let homeOpen = $state(true);
  let query = $state("");
  let results = $state<Results | null>(null);
  let linking = $state("");
  let linkError = $state("");
  const LINK = "https://open.spotify.com/album/4eLPsYPBmXABThSJ821sqY";

  const loadedTracks = (uri: string) => {
    if (uri === demo.LIKED) return [...(lib.liked.uris ?? [])].map((u) => demo.tracks.get(u)!).filter(Boolean);
    const t = demo.itemData(uri).tracks;
    const m = members.get(uri);
    return m
      ? [...t.filter((x) => m.has(x.uri)), ...[...m].filter((u) => !t.some((x) => x.uri === u)).map((u) => demo.tracks.get(u)!)]
      : t;
  };
  const tracks = $derived(selected ? (selected.uri === RECENT ? historyTracks : loadedTracks(selected.uri)) : null);
  const info = $derived(selected && selected.uri !== RECENT ? demo.itemData(selected.uri).info : {});

  type View = { row: Row | null; search?: boolean; home?: boolean; root?: boolean; q?: string };
  let back = $state<View[]>([]);
  let fwd = $state<View[]>([]);
  let root = $state(false);
  const snap = (): View => ({ row: selected, search: searchOpen, home: homeOpen, root, q: searchOpen ? query.trim() : undefined });
  function show(v: View) {
    root = !!v.root;
    searchOpen = !!v.search;
    homeOpen = !!v.home;
    if (v.row?.uri !== selected?.uri) mainEl?.scrollTo(0, 0);
    selected = v.row;
    if (v.row && fresh.has(v.row.uri)) {
      const next = new Set(fresh);
      next.delete(v.row.uri);
      fresh = next;
    }
  }
  function navigate(v: View) {
    back = [...back, snap()];
    fwd = [];
    show(v);
  }
  function step(from: View[], to: View[]): [View[], View[]] {
    const v = from.at(-1)!;
    const next: [View[], View[]] = [from.slice(0, -1), [...to, snap()]];
    show(v);
    return next;
  }
  const goBack = () => back.length && ([back, fwd] = step(back, fwd));
  const goFwd = () => fwd.length && ([fwd, back] = step(fwd, back));
  function goBackBy(k: number) {
    const target = back.at(-k)!;
    fwd = [...fwd, snap(), ...back.slice(back.length - k + 1).reverse()];
    back = back.slice(0, -k);
    show(target);
  }
  const open = (row: Row, fromSidebar = false) =>
    (row.uri !== selected?.uri || searchOpen || homeOpen) && navigate({ row, root: fromSidebar });
  const goHome = () => {
    if (homeOpen && !searchOpen) return mainEl?.scrollTo({ top: 0, behavior: "smooth" });
    navigate({ row: selected, home: true });
  };
  const page = $derived(searchOpen ? "search" : homeOpen ? "home" : (selected?.uri ?? ""));
  $effect(() => {
    void [page, searchOpen ? query : ""];
    untrack(clearSongPicks);
  });

  // Breadcrumbs (matching real app)
  type Crumb = { key: string; name: string; go?: () => void };
  const crumbOf = (v: View, i: number): Crumb | null =>
    v.home
      ? null
      : v.search
        ? { key: `s:${i}`, name: v.q ? `${L.common.search}: ${v.q}` : L.common.search }
        : v.row
          ? { key: `${v.row.uri}:${i}`, name: v.row.name }
          : null;
  const crumbs = $derived.by((): Crumb[] => {
    const cur = crumbOf(snap(), back.length);
    if (!cur) return [];
    const trail: Crumb[] = [];
    if (!root) {
      let from = back.length;
      while (from > 0 && !back[from - 1].home) {
        from--;
        if (back[from].root) break;
      }
      for (let i = from; i < back.length; i++) {
        const c = crumbOf(back[i], i);
        if (c) trail.push({ ...c, go: () => goBackBy(back.length - i) });
      }
    }
    return [...trail, cur];
  });
  const folded = $derived(crumbs.length > 3 ? crumbs.slice(1, -2) : []);
  const shownCrumbs = $derived(crumbs.length > 3 ? [crumbs[0], ...crumbs.slice(-2)] : crumbs);
  let foldBtn = $state<HTMLButtonElement>();
  let foldMenu = $state<HTMLElement>();

  // Search & Spotify link pasting
  let linkTimer: ReturnType<typeof setTimeout> | undefined;
  function runSearch(delayMs = 420) {
    clearTimeout(linkTimer);
    linkError = "";
    const q = query.trim();
    if (!q) {
      linking = "";
      results = null;
      if (!searchOpen) return;
      const prev = back.at(-1);
      if (prev && !prev.search) (back = back.slice(0, -1)), show(prev);
      else show({ row: selected, home: !selected });
      return;
    }
    const link = spotifyUri(q) ?? shortLink(q);
    if (link) {
      linking = q;
      const found = demo.linkRow(link) ?? demo.linkRow("spotify:album:4eLPsYPBmXABThSJ821sqY")!;
      linkTimer = setTimeout(() => {
        if (query.trim() !== q) return;
        linking = "";
        query = "";
        searchEl?.blur();
        open(found);
      }, delayMs);
      return;
    }
    if (!searchOpen) navigate({ row: selected, search: true });
    results = demo.search(q);
  }
  const onSearch = () => runSearch(420);

  // Simulated playback: Lowkey's own queue (queue.svelte.ts) drives a pretend Soloist that "plays" the one song sent
  // (no audio), tells the queue as Soloist would (track_changed, playback_changed, position_sync), and ends on time.
  const initTrack = [...demo.tracks.values()][0];
  const toEntity = (t: Track): Entity => ({
    uri: t.uri,
    decorations: {
      identity: { name: t.name },
      visual_identity: { cover: t.image ? [{ url: t.image, size: "large" }] : [] },
      creators: t.artists.map((a) => ({ entity: { uri: a.uri ?? "", decorations: { identity: { name: a.name } } } })),
      playback: { duration_ms: t.duration_ms },
    },
  });
  let playback = $state<Playback>({
    status: "paused",
    item: toEntity(initTrack),
    position: { position_ms: 48000, timestamp_ms: Date.now(), speed: 0 },
    volume: 74,
    options: { shuffle: false, repeat: "off" },
    available_actions: { seek: true, skip_next: true, skip_prev: true, shuffle: true, set_repeat: true },
  });
  const playing = $derived(playback.status === "playing");
  const nowTrack = $derived(demo.tracks.get(playback.item?.uri ?? "") ?? null);
  const playerCover = $derived(nowTrack?.image ?? null);
  // Lowkey's queue knows what it plays from (Autoplay has no source).
  const source = $derived(queue.current?.bucket === "autoplay" ? undefined : (queue.sourceUri ?? undefined));

  function syncCoverTint() {
    const url = playerCover;
    const html = document.documentElement;
    if (!url) return html.classList.remove("tinted");
    coverTint(url).then((t) => {
      if (url !== playerCover) return;
      if (!t) return html.classList.remove("tinted");
      html.style.setProperty("--now-h", String(t[0]));
      html.style.setProperty("--now-s", `${t[1]}%`);
      html.classList.toggle("tinted", coverColor);
    });
  }
  $effect(() => {
    void playerCover;
    void coverColor;
    syncCoverTint();
  });

  const holding = $derived.by(() => {
    const t = playback.item?.uri;
    if (!t) return source ? [source] : [];
    if (!libHolds) return source ? [source] : [];
    const by = new Set((playback.item?.decorations?.creators ?? []).map((c) => c.entity?.uri));
    const tiers = [
      lib.playlists.filter((p) => p.uri === source || members.get(p.uri)?.has(t)).map((p) => p.uri),
      lib.artists.filter((a) => a.uri === source || by.has(a.uri)).map((a) => a.uri),
      source === lib.liked.uri || likedSet.has(t) ? [lib.liked.uri] : [],
    ];
    const tier = tiers.find((u) => u.length) ?? (source ? [source] : []);
    return source && tier.includes(source) ? [source] : tier;
  });

  let endTimer: ReturnType<typeof setTimeout> | undefined;
  function setPos(ms: number, playNow = playing) {
    const dur = playback.item?.decorations?.playback?.duration_ms ?? 180000;
    const clamped = Math.max(0, Math.min(dur, ms));
    const was = playback.status;
    playback = {
      ...playback,
      status: playNow ? "playing" : "paused",
      position: { position_ms: clamped, timestamp_ms: Date.now(), speed: playNow ? 1 : 0 },
    };
    clearTimeout(endTimer);
    if (playNow && dur > clamped) endTimer = setTimeout(() => queueNext(false), dur - clamped);
    if (was !== playback.status) queueOnSoloist({ type: "playback_changed", status: playback.status });
    queueOnSoloist({ type: "position_sync", position: playback.position });
  }
  const posNow = () => {
    const p = playback.position;
    return p ? p.position_ms + (Date.now() - p.timestamp_ms) * p.speed : 0;
  };
  /** Soloist's `play { uri }`: that one song, from its start. */
  function start(uri: string) {
    const t = demo.tracks.get(uri);
    if (!t) return;
    playback = { ...playback, status: "playing", item: toEntity(t), position: { position_ms: 0, timestamp_ms: Date.now(), speed: 1 } };
    queueOnSoloist({ type: "track_changed", item: playback.item });
    setPos(0, true);
  }
  function send(command: string, extra: Record<string, any> = {}) {
    switch (command) {
      case "play": return extra.uri ? start(extra.uri) : setPos(posNow(), true);
      case "pause": return setPos(posNow(), false);
      // The queue already moved on (its look-ahead): Soloist plays what is now current.
      case "skip_next": return queue.current && start(queue.current.track.uri);
      case "skip_prev": return setPos(0, true);
      case "seek": return setPos(extra.position_ms);
      case "set_volume": return void (playback = { ...playback, volume: extra.volume });
    }
  }
  function playerSend(command: string, extra?: Record<string, unknown>) {
    if (command === "seek" && typeof extra?.position_ms === "number") beforeSeek(extra.position_ms);
    return send(command, extra);
  }
  initQueueHost({
    send,
    hold: () => {},
    getPlayback: () => playback,
    getNowTrack: () => nowTrack,
    getAccount: () => cfg.account,
    fetchItem: async (uri) => ({ tracks: listOf(uri), name: nameOf(uri) }),
    onError: () => {},
  });
  hydratePreview(cfg.account!);
  queue.history = demo.history();

  const nameOf = (uri: string): string | null =>
    uri === RECENT ? L.history.title : uri === lib.liked.uri ? L.library.likedSongs : rowOf(uri).name || null;
  const listOf = (uri: string): Track[] =>
    uri === RECENT ? [...new Map(historyTracks.map((t) => [t.uri, t])).values()] : uri === demo.LIKED || members.has(uri) ? loadedTracks(uri) : demo.queueOf(uri);
  const shuffle = $derived(queue.shuffle);
  const repeat = $derived(queue.repeat);
  const REPEATS_NEXT = { off: "context", context: "track", track: "off" } as const;
  const cycleRepeat = () => setQueueRepeat(REPEATS_NEXT[repeat]);
  const onPlayToggle = () => send(playing ? "pause" : "play");
  const onNext = () => queueNext(true);
  const onPrev = () => queuePrev();
  /** Plays an item (playlist, album, artist, liked, History) or, `uri` a song, that song alone (`from`: where it was picked). */
  function play(uri: string, from?: string, explicitList?: Track[]) {
    if (uri.startsWith("spotify:track:")) {
      const t = demo.tracks.get(uri);
      if (t) playTracks([t], { sourceUri: from ?? null, sourceName: from ? nameOf(from) : null, startUri: uri, shuffle });
      return;
    }
    const list = explicitList ?? listOf(uri);
    if (list.length) playTracks(list, { sourceUri: uri, sourceName: nameOf(uri), shuffle });
  }
  const playContext = (uri: string) => (uri !== source ? play(uri) : onPlayToggle());
  // A track row on the track already loaded pauses or resumes it instead of starting it over.
  function playTrack(uri: string, from?: string, explicitList?: Track[]) {
    if (uri === playback.item?.uri) return onPlayToggle();
    if (!from || from.startsWith("spotify:track:")) return play(uri, from);
    playTracks(explicitList ?? listOf(from), { sourceUri: from, sourceName: nameOf(from), startUri: uri, shuffle });
  }
  /** Adds sidebar items (playlist, album, artist, Liked, History) to the queue. */
  const enqueueRows = (rows: Row[], where: "next" | "end") => smartEnqueue(rows.flatMap((r) => listOf(r.uri)), where);
  /** What plays and up next, as a new playlist (the queue's Save as playlist); its name once made. */
  async function saveQueueAsPlaylist() {
    const uris = shownQueue().map((t) => t.uri);
    if (!uris.length) return undefined;
    const name = L.queue.playlistName(new Date().toLocaleDateString(L.locale, { day: "numeric", month: "short" }));
    const uri = `spotify:playlist:demo-new-${Date.now()}`;
    members.set(uri, new Set(uris));
    lib.playlists = [{ uri, name, count: uris.length, image: null, editable: true, own: true }, ...lib.playlists];
    return name;
  }
  const likedOf = (uri: string) => (uri.startsWith("spotify:track:") ? likedSet.has(uri) : undefined);
  const openArtist = (uri: string, name: string) => open({ ...lib.artists.find((a) => a.uri === uri), uri, name, kind: "artists", line: L.kind.artist });
  /** A queue's source opened: the row the sidebar would open. */
  function openSource(uri: string, name: string) {
    if (uri === RECENT) return open({ uri, name, kind: "recent", line: L.kind.playlist });
    open({ ...rowOf(uri), name });
  }
  let queueEl = $state<ReturnType<typeof Queue>>();
  /** Option/Alt held: `.pick-box` checkboxes on track rows (html.song-picking). */
  let altHeld = $state(false);
  const picking = $derived(!settingsOpen && !vizOpen && altHeld && !songDrop.dragging);
  $effect(() => void document.documentElement.classList.toggle("song-picking", picking));

  // The playing song's details go into its history row; the item it plays from moves up in the sidebar's Recently played order.
  let lastPlayed = "";
  $effect(() => {
    const t = nowTrack;
    if (t) untrack(() => enrichCurrentHistory(t));
    if (!t || !playing || lastPlayed === t.uri) return;
    lastPlayed = t.uri;
    const from = untrack(() => source);
    if (from && from !== RECENT) playedAt = { ...untrack(() => playedAt), [from]: Date.now() };
  });

  // Synthetic live audio spectrum — runs ONLY when playing AND visible on screen (zero CPU/GPU when off-screen!)
  $effect(() => {
    if (!playing || !embedActive || motion.reduce || (!vizOpen && !motion.tap)) {
      meter(null);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tickSpec = (now: number) => {
      const s = (now - t0) / 1000;
      // Organic rhythmic beat (~122 BPM) + flowing harmonic bands
      const beatPhase = (s * 2.04) % 1;
      const kick = Math.exp(-beatPhase * 6.5) * 0.82 + Math.exp(-(((s * 2.04 + 0.5) % 1) * 7.5)) * 0.45;
      const levels = new Array<number>(37);
      // 5 equalizer bands
      levels[0] = Math.min(1, 0.22 + kick * 0.72);
      levels[1] = Math.min(1, 0.18 + kick * 0.5 + Math.sin(s * 5.2) * 0.16 + 0.14);
      levels[2] = Math.min(1, 0.2 + Math.sin(s * 7.1 + 1.1) * 0.22 + kick * 0.28 + 0.14);
      levels[3] = Math.min(1, 0.18 + Math.cos(s * 8.4 + 0.4) * 0.2 + 0.16);
      levels[4] = Math.min(1, 0.14 + Math.sin(s * 11.3 + 2.2) * 0.18 + 0.14);
      // 32 spectrum bands (bass -> highs)
      for (let i = 0; i < 32; i++) {
        const f = i / 31;
        const bassWeight = Math.max(0, 1 - f * 2.6);
        const midWave = (Math.sin(s * (4.1 + i * 0.35) + i * 0.6) * 0.5 + 0.5) * (0.42 - f * 0.18);
        const shimmer = (Math.cos(s * (8.5 + i * 0.45) - i * 0.4) * 0.5 + 0.5) * 0.22;
        levels[5 + i] = Math.min(1, Math.max(0.06, bassWeight * kick * 0.85 + midWave + shimmer * (0.5 + f * 0.5)));
      }
      meter(levels);
      raf = requestAnimationFrame(tickSpec);
    };
    raf = requestAnimationFrame(tickSpec);
    return () => {
      cancelAnimationFrame(raf);
      meter(null);
    };
  });

  // Floating player auto-width fitting
  let floatLow = $state(440);
  let floatHigh = $state(860);
  const fitDock = (instant = false) => {
    const bar = dock?.firstElementChild as HTMLElement | null;
    if (!dock || !bar) return;
    floatLow = floatMin(dock, bar, motion.tap);
    floatHigh = Math.max(floatLow, (stageEl?.clientWidth ?? winW) - 64);
    fitFloat(dock, bar, playerLook.float && playerLook.fit === "auto", instant);
  };
  $effect(() => {
    void [lib.liked.uris, dock, winW, playerLook.float, playerLook.fit, playerLook.width, playerLook.size, playback.item?.uri];
    tick().then(() => fitDock(false));
  });
  $effect(() => {
    document.documentElement.classList.toggle("viz-open", vizOpen);
  });

  // Safe dialog mounting: non-modal show() on EMBED so parent page NEVER scrolls!
  const modal = (d: HTMLDialogElement) => {
    if (EMBED) d.show();
    else (d.showModal(), d.focus({ preventScroll: true }));
  };

  // External controller for website previews (/demo?embed)
  const rowOf = (uri: string): Row => {
    if (uri === lib.liked.uri) return { uri, name: L.library.likedSongs, kind: "liked", line: "" };
    if (uri === RECENT) return { uri, name: L.history.title, kind: "recent", line: L.kind.playlist };
    for (const k of ["playlists", "albums", "artists"] as const) {
      const i = lib[k].find((x) => x.uri === uri);
      if (i) return { ...i, kind: k, line: "" };
    }
    const t = [...demo.tracks.values()].find((x) => x.album_uri === uri);
    return { uri, name: t?.album ?? "", image: t?.image ?? null, kind: "albums", line: "" };
  };

  type Look = {
    page?: string;
    now?: string;
    playing?: boolean;
    pins?: string[];
    ignore?: string[];
    settings?: boolean;
    viz?: boolean;
    theme?: Theme;
    accent?: string | null;
    darkPal?: number;
    lightPal?: number;
    queue?: boolean;
    float?: boolean;
    homeHush?: boolean;
    tint?: number;
    coverColor?: boolean;
  };

  const lk = {
    start: untrack(() => ({ now: playback.item!.uri, pins: [...pins], libW: EMBED_LIB_W })),
    /** Ends what a cut-short showcase scene left mid-way: a song drag in flight (it flies back), ⌥-picked songs, the
     *  Transparency slider held by its knob. */
    settle() {
      dispatchEvent(new PointerEvent("pointercancel"));
      clearSongPicks();
      document.getElementById("glass")?.parentElement?.classList.remove("held");
    },
    paste(delayMs = 950, link = LINK) {
      query = link;
      runSearch(delayMs);
    },
    setTheme,
    /** A Themes card: its light and dark mode both (0 Studio, 1 Vinyl, 2 Christmas, 3 Catppuccin, 4 Mint·Frappé, 5 Mauve·Macchiato). */
    setPalette(pal: "studio" | "vinyl" | number) {
      const i = pal === "vinyl" ? 1 : pal === "studio" ? 0 : pal;
      setLightPal(i);
      setDarkPal(i);
    },
    /** Settings › Extras › Open in Lowkey. */
    setOpenInLowkey: (on: boolean) => (openInLowkey = on),
    /** The queue popover, at the player's Queue button. */
    openQueue(on: boolean) {
      settingsOpen = false;
      vizOpen = false;
      if (on !== queue.open) player?.act("queue");
    },
    /** A fresh queue: the playing song's album from that song (what a scene about the queue starts from). */
    resetQueue() {
      const t = nowTrack ?? initTrack;
      if (t.album_uri) playTracks(listOf(t.album_uri), { sourceUri: t.album_uri, sourceName: t.album ?? null, startUri: t.uri, shuffle: false });
    },
    /** A Spotify link handed over by the website (Open in Lowkey): its album opens and the song plays. */
    openLink(link: string) {
      settingsOpen = false;
      vizOpen = false;
      const row = demo.linkRow(link);
      if (!row) return;
      open(row, true);
      const first = loadedTracks(row.uri)[0];
      if (first) playTrack(first.uri, row.uri);
    },
    setGlass,
    setGlassUi,
    /** A live library-edge drag to `w` px (the features showcase moves it under its pointer). */
    setLibWidth,
    setActive(on: boolean) {
      embedActive = on;
      document.documentElement.classList.toggle("paused", !on);
    },
    setExpanded(on: boolean, nextScale?: number) {
      const prev = isExpanded;
      isExpanded = on;
      if (on && !prev) {
        savedEmbedLibW = libWidth;
        if (libWidth !== LIB_MINI && libWidth < FS_LIB_W) {
          libWidth = FS_LIB_W;
          wideWidth = FS_LIB_W;
        }
      } else if (!on && prev) {
        if (libWidth !== LIB_MINI) {
          libWidth = savedEmbedLibW;
          wideWidth = savedEmbedLibW === LIB_MINI ? EMBED_LIB_W : savedEmbedLibW;
        }
      }
      if (nextScale !== undefined) {
        scale = nextScale;
        embedOnScale?.(nextScale);
      }
      const html = document.documentElement;
      html.classList.add("flipping");
      html.classList.toggle("fs", on);
      holdTiles(true);
      cancelAnimationFrame(expandRaf);
      expandRaf = requestAnimationFrame(() => {
        expandRaf = requestAnimationFrame(() => {
          retile();
          fitDock(true);
          holdTiles(false);
          expandRaf = requestAnimationFrame(() => html.classList.remove("flipping"));
        });
      });
    },
    setOnToggleFull(fn: (() => void) | undefined) {
      embedToggleFull = fn;
    },
    setOnScale(fn: ((s: number) => void) | undefined) {
      embedOnScale = fn;
    },
    resetFolders() {
      lib.folders = (demo.lib.folders ?? []).map((f) => ({ ...f }));
      const orig = new Map(demo.lib.playlists.map((p) => [p.uri, p]));
      lib.playlists = lib.playlists.map((p) => {
        const o = orig.get(p.uri);
        return {
          ...p,
          ...(o ? { name: o.name } : {}),
          folder: o?.folder ? { ...o.folder } : undefined,
        };
      });
      if (selected) {
        const o = orig.get(selected.uri);
        if (o && selected.name !== o.name) selected = { ...selected, name: o.name };
      }
    },
    setVol(v: number) {
      playback = { ...playback, volume: Math.round(Math.max(0, Math.min(100, v))) };
    },
    resetScroll() {
      mainEl?.scrollTo(0, 0);
      sideEl?.querySelector<HTMLElement>(".list")?.scrollTo(0, 0);
    },
    openSettings(on: boolean) {
      queueEl?.close();
      vizOpen = false;
      settingsOpen = on;
    },
    openViz(on: boolean) {
      queueEl?.close();
      settingsOpen = false;
      if (on && !playing) setPos(posNow(), true);
      vizOpen = on;
    },
    goHome() {
      queueEl?.close();
      settingsOpen = false;
      vizOpen = false;
      goHome();
    },
    openPage(uri: string) {
      queueEl?.close();
      settingsOpen = false;
      vizOpen = false;
      open(rowOf(uri), true);
    },
    /** A player shortcut's action, as its key would run it (the embed takes no keys of its own). */
    act(a: Action) {
      if (a === "viz") vizOpen = !vizOpen;
      else player?.act(a);
    },
    apply(t: Look) {
      clearTimeout(linkTimer);
      if (t.settings !== undefined) settingsOpen = t.settings;
      if (t.viz !== undefined) vizOpen = t.viz;
      if (t.page !== undefined) {
        linking = "";
        query = "";
      }
      if (t.page === "home") goHome();
      else if (t.page) open(rowOf(t.page), true);
      if (t.now && playback.item?.uri !== t.now) playTrack(t.now, demo.tracks.get(t.now)?.album_uri);
      if (t.playing !== undefined && playing !== t.playing) send(t.playing ? "play" : "pause");
      if (t.pins && pins.join() !== t.pins.join()) pins = t.pins;
      if (t.ignore) {
        for (const u of Object.keys(ignored.by)) if (!t.ignore.includes(u)) setIgnored(u, null);
        for (const u of t.ignore) if (!ignored.by[u]) setIgnored(u, { name: rowOf(u).name, image: rowOf(u).image ?? null, any: false });
      }
      if (t.theme !== undefined) setTheme(t.theme);
      if (t.accent !== undefined) setAccent(t.accent);
      if (t.darkPal !== undefined) setDarkPal(t.darkPal);
      if (t.queue !== undefined) lk.openQueue(t.queue);
      if (t.lightPal !== undefined) setLightPal(t.lightPal);
      if (t.float !== undefined) setPlayerLook({ float: t.float });
      if (t.homeHush !== undefined) homeHush = t.homeHush;
      if (t.tint !== undefined) setTint(t.tint);
      if (t.coverColor !== undefined) setCoverColor(t.coverColor);
    },
  };

  function handleKey(e: KeyboardEvent) {
    if (EMBED) return;
    if (!settingsOpen) {
      const c = combo(e, MAC);
      const el = e.target as Element | null;
      const at = el?.closest("input:not([type=range]), textarea, [contenteditable]")
        ? "text"
        : el?.closest("input[type=range], [role=slider], [role=separator]")
          ? "slider"
          : el?.closest("button, a, [role=button]")
            ? "button"
            : null;
      if (c && !blocked(c, at)) {
        const a = actionOf(c);
        if (a) {
          e.preventDefault();
          if (a === "viz") vizOpen = !vizOpen;
          else player?.act(a as Exclude<Action, "viz">);
          return;
        }
      }
    }
    if (!(MAC ? e.metaKey : e.ctrlKey)) return;
    if (e.key === ",") { e.preventDefault(); settingsOpen = !settingsOpen; }
    if (e.code === "KeyF" && e.shiftKey) { e.preventDefault(); libView?.focusSearch(); }
    if (e.key === "f") { e.preventDefault(); searchEl?.select(); }
    if (e.key === "[") goBack();
    if (e.key === "]") goFwd();
  }

  $effect(() => {
    void [mounted, page, vizOpen, settingsOpen];
    if (!mounted) return;
    tick().then(() => {
      win?.querySelectorAll("img").forEach((i) => {
        if (i.complete && i.naturalWidth) i.classList.add("ready");
      });
    });
  });

  onMount(() => {
    const html = document.documentElement;
    html.classList.add("demo-app", "vibrancy", "player-float");
    if (MAC) html.classList.add("mac");
    initMotion();
    motion.tap = true; // Enable the live visualizer button in the demo by default
    setTint(tint);
    setGlass(glass);
    setGlassUi(glassUi);
    setPlayerLook(playerLook);
    onQueueDrop((songs, at) => enqueueAt(songs as Track[], at));
    onQueuePeek((on, at) => (on ? queueEl?.openForDrag(at) : queueEl?.closeIfAutoOpened()));
    // The demo opens on an album, paused partway into its first song.
    if (!queue.current) {
      playTracks(demo.queueOf(initTrack.uri), { sourceUri: initTrack.album_uri ?? null, sourceName: initTrack.album ?? null, startUri: initTrack.uri, shuffle: false });
      setPos(48000, false);
    }

    const shown = (e: Event) => e.target instanceof HTMLImageElement && e.target.classList.add("ready");
    document.addEventListener("load", shown, true);
    const down = (e: PointerEvent) => (html.classList.add("pointer"), html.classList.toggle("alt-press", e.button !== 0 || (MAC && e.ctrlKey)));
    const key = (e: KeyboardEvent) => {
      if (e.key === "Alt" && !e.ctrlKey && !e.metaKey && !document.activeElement?.matches("input, textarea, [contenteditable]")) altHeld = true;
      else if (e.metaKey || e.ctrlKey) altHeld = false;
      if (!["Shift", "Control", "Alt", "Meta", " "].includes(e.key)) html.classList.remove("pointer");
    };
    const keyUp = (e: KeyboardEvent) => (e.key === "Alt" || !e.altKey) && (altHeld = false);
    const blur = () => (altHeld = false);
    addEventListener("pointerdown", down, true);
    addEventListener("keydown", key, true);
    addEventListener("keyup", keyUp, true);
    addEventListener("blur", blur);

    const untip = EMBED ? () => {} : tips();
    mounted = true;
    if (EMBED) (window as unknown as { lk?: typeof lk }).lk = lk;

    const ro = new ResizeObserver(([e]) => (winW = e.contentRect.width));
    if (win) ro.observe(win);

    return () => {
      untip();
      ro.disconnect();
      cancelAnimationFrame(expandRaf);
      clearTimeout(endTimer);
      meter(null);
      document.removeEventListener("load", shown, true);
      removeEventListener("pointerdown", down, true);
      removeEventListener("keydown", key, true);
      removeEventListener("keyup", keyUp, true);
      removeEventListener("blur", blur);
      onQueueDrop(null);
      onQueuePeek(null);
      html.classList.remove("demo-app", "vibrancy", "mac", "player-float", "ground-glass", "tinted", "by-cover", "viz-open", "flipping", "song-picking", ...LIGHT_PALS.filter(Boolean), ...DARK_PALS.filter(Boolean));
    };
  });
</script>

<!-- Subtle desktop wallpaper on standalone /demo; omitted in ?embed so the website's own horizon shines through the glass -->
{#if !EMBED}
  <div class="wall" aria-hidden="true"><i></i><i></i><i></i><b></b><b></b></div>
{/if}

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
  class="window"
  bind:this={win}
  role="application"
  aria-label="Lowkey"
  onkeydown={handleKey}
>
  <span class="lights" aria-hidden="true"><i></i><i></i><i></i></span>

  {#if mounted}
    {#if vizOpen && playback.item}
      <Visualizer
        {playback}
        {playing}
        key={(k) => (k === "toggle" ? onPlayToggle() : k === "next" ? onNext() : onPrev())}
        seek={(ms) => playerSend("seek", { position_ms: ms })}
        close={() => (vizOpen = false)}
        solid={vizSolid}
        setSolid={setVizSolid}
        expanded={EMBED ? isExpanded : undefined}
        onToggleFull={EMBED ? embedToggleFull : undefined}
      />
    {/if}

    {#if settingsOpen}
      <dialog
        class="sheet glass"
        aria-label={L.app.settings}
        tabindex="-1"
        use:modal
        in:enter={{ y: 8, sheet: true }}
        out:exit={{ y: 8, sheet: true, f: 0.6 }}
        oncancel={(e) => (e.preventDefault(), (settingsOpen = false))}
        onclick={(e) => e.target === e.currentTarget && (settingsOpen = false)}
      >
        <Settings
          {cfg}
          paired={true}
          status="running"
          loginCode={null}
          loggingIn={false}
          {scale}
          {setScale}
          {glass}
          {setGlass}
          {glassUi}
          {setGlassUi}
          {accent}
          {setAccent}
          {edge}
          {setEdge}
          {bars}
          {setBars}
          {explicit}
          {setExplicit}
          {openInLowkey}
          setOpenInLowkey={(on) => (openInLowkey = on)}
          {libOpenNew}
          setLibOpenNew={(on) => (libOpenNew = on)}
          {libDot}
          setLibDot={(on) => (libDot = on)}
          {libTag}
          setLibTag={(on) => (libTag = on)}
          {libHolds}
          setLibHolds={(on) => (libHolds = on)}
          {theme}
          {setTheme}
          {contrast}
          {setContrast}
          {coverColor}
          {setCoverColor}
          {tint}
          {setTint}
          {darkPal}
          {setDarkPal}
          {lightPal}
          {setLightPal}
          {vizSolid}
          {setVizSolid}
          {playerLook}
          {setPlayerLook}
          {typeLook}
          {setTypeLook}
          {fonts}
          cover={playerCover ?? undefined}
          userName="You"
          avatar={null}
          premium={true}
          {libSort}
          setLibSort={(s) => (libSort = s)}
          {libDensity}
          setLibDensity={(d) => (libDensity = d)}
          feed={demo.feed}
          {shelfPicks}
          {setShelf}
          {homeCols}
          setHomeCols={(c) => (homeCols = c)}
          {homeHush}
          setHomeHush={(on) => (homeHush = on)}
          {homeAlign}
          setHomeAlign={(a) => (homeAlign = a)}
          {floatLow}
          {floatHigh}
          {libOwn}
          setLibOwn={(on) => (libOwn = on)}
          libShown={!libHidden}
          setLibShown={(on) => setLibHidden(!on)}
          login={() => {}}
          logout={() => {}}
          saveKey={async () => {}}
          restart={() => {}}
          setPrefs={() => {}}
          update=""
          upToDate={true}
          checkUpdate={async () => null}
          installUpdate={() => {}}
          close={() => (settingsOpen = false)}
        />
      </dialog>
    {/if}

    <div
      class="app with-lib"
      class:mini={libMini}
      class:no-lib={libHidden}
      class:gliding={libGlide}
      class:fading={libFade}
      style="--lib-w: {libHidden ? 0 : width}px; --lib-hold: {width}px"
    >
      <header class="top">
        <div class="cap nav">
          <div class="history">
            <button
              class="ic side-toggle"
              aria-label={libHidden ? L.app.showLibrary : libMini ? L.app.expandLibrary : L.app.hideLibrary}
              title={libHidden ? L.app.showLibrary : libMini ? L.app.expandLibrary : L.app.hideLibrary}
              onclick={() => (libHidden ? setLibHidden(false) : libMini ? glideLib(() => setLibWidth(narrow ? LIB_MINI : wideWidth)) : setLibHidden(true))}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2.5" /><path d="M9.5 5v14" /></svg>
            </button>
            {#if !libMini || libHidden}
              <button class="ic" aria-label={L.app.back} title="{L.app.back} ({MOD}[)" disabled={!back.length} onclick={goBack}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
              </button>
              <button class="ic" aria-label={L.app.forward} title="{L.app.forward} ({MOD}])" disabled={!fwd.length} onclick={goFwd}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
              </button>
            {/if}
          </div>
          <nav class="crumbs" aria-label={L.app.location}>
            <button class="home ic" class:on={!crumbs.length} aria-current={crumbs.length ? undefined : "page"} title={L.app.home} onclick={goHome}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" /></svg>
              {#if !crumbs.length}<span>{L.app.home}</span>{/if}
            </button>
            {#each shownCrumbs as c, i (c.key)}
              {#if i === 1 && folded.length}
                <span class="step fold">
                  <span class="sep" aria-hidden="true">/</span>
                  <button class="ic" aria-label={L.app.morePath} popovertarget="crumb-fold" bind:this={foldBtn}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="12" r="1.25" /><circle cx="12" cy="12" r="1.25" /><circle cx="18" cy="12" r="1.25" /></svg>
                  </button>
                </span>
              {/if}
              <span class="step">
                <span class="sep" aria-hidden="true">/</span>
                {#if c.go}
                  <button class="crumb ic" onclick={c.go}>{c.name}</button>
                {:else}
                  <span class="crumb" aria-current="page">{c.name}</span>
                {/if}
              </span>
            {/each}
          </nav>
        </div>

        <div class="cap tools">
          <label class="find" class:linking={!!linking}>
            <span class="lens" aria-hidden="true">
              {#if linking}
                <svg class="spin" viewBox="0 0 24 24"><path d="M12 5a7 7 0 1 1-7 7" /></svg>
              {:else}
                <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6" /><path d="m20 20-4.5-4.5" /></svg>
              {/if}
            </span>
            <input
              type="search"
              aria-busy={!!linking}
              placeholder={L.app.searchSpotify}
              aria-label={L.app.searchSpotify}
              title="{L.common.search} ({MOD}F)"
              spellcheck="false"
              bind:this={searchEl}
              bind:value={query}
              oninput={onSearch}
              onfocus={() => query && !searchOpen && onSearch()}
              onkeydown={(e) => e.key === "Escape" && (query ? ((query = ""), onSearch()) : searchEl?.blur())}
            />
            {#if query}
              <button class="clear ic" aria-label={L.common.clearSearch} onclick={(e) => { e.preventDefault(); query = ""; onSearch(); searchEl?.focus(); }}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17" /></svg>
              </button>
            {:else}
              <kbd class="kbd" aria-hidden="true">{MOD}F</kbd>
            {/if}
          </label>
          <button
            class="gear ic"
            class:on={settingsOpen}
            aria-pressed={settingsOpen}
            onclick={() => (settingsOpen = !settingsOpen)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
            </svg>{L.app.settings}
          </button>
        </div>
      </header>

      <div id="crumb-fold" class="menu" popover="manual" use:dismiss={() => foldBtn} bind:this={foldMenu} role="menu" aria-label={L.app.morePath}>
        {#each folded as c (c.key)}
          <button role="menuitem" onclick={() => { foldMenu?.hidePopover(); c.go?.(); }}>{c.name}</button>
        {/each}
      </div>

      {#if !libHidden}
        <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
        <div
          class="resizer"
          role="separator"
          aria-orientation="vertical"
          aria-label={L.app.libraryWidth}
          aria-valuemin={LIB_MINI}
          aria-valuemax={LIB_MAX}
          aria-valuenow={width}
          tabindex="0"
          data-no-tip
          onpointerdown={dragLib}
          ondblclick={() => setLibWidth(isExpanded ? FS_LIB_W : EMBED ? EMBED_LIB_W : 252)}
          onkeydown={(e) => {
            if (e.key === "ArrowLeft") setLibWidth(libWidth <= LIB_MIN ? LIB_MINI : libWidth - 16);
            if (e.key === "ArrowRight") setLibWidth(libWidth === LIB_MINI ? LIB_MIN : libWidth + 16);
          }}
        ></div>

        <div class="side" data-no-tip bind:this={sideEl}>
          <nav class="strip" aria-label={L.app.navigation}>
            {#if !libMini}
              <span class="logo">
                <Mark class="mark" />
                <span class="wordmark">lowkey</span>
                <span class="ver">{cfg.version}</span>
              </span>
            {/if}
          </nav>
          <Library
            bind:this={libView}
            kbd={MAC ? "⇧⌘F" : "Ctrl+Shift+F"}
            mini={libMini}
            {lib}
            error=""
            current={source}
            holds={holding}
            {playing}
            selected={searchOpen || homeOpen ? undefined : selected?.uri}
            recent={queue.settings.historyDays >= 0 ? { uri: RECENT, name: L.history.title, kind: "recent", line: historyTracks.length ? `${L.kind.playlist} · ${L.common.songs(historyTracks.length)}` : L.kind.playlist } : undefined}
            open={(r) => open(r, true)}
            home={goHome}
            homeOn={homeOpen && !searchOpen}
            reload={() => {}}
            login={() => {}}
            {pins}
            setPins={(p) => (pins = p)}
            sort={libSort}
            setSort={(s) => (libSort = s)}
            {playedAt}
            play={playContext}
            onPlayNext={(rows) => enqueueRows(rows, "next")}
            onAddToQueue={(rows) => enqueueRows(rows, "end")}
            density={libDensity}
            setDensity={(d) => (libDensity = d)}
            splitOwn={libOwn}
            setSplitOwn={(on) => (libOwn = on)}
            {orders}
            setOrders={(o) => (orders = o)}
            remove={(r) => {
              const list = Array.isArray(r) ? r : [r];
              removeMany(list);
              const drop = new Set(list.map((x) => x.uri));
              pins = pins.filter((u) => !drop.has(u));
            }}
            fresh={libDot ? fresh : undefined}
            tags={libTag}
            {addSong}
            create={createPlaylist}
            {editFolder}
            rename={renamePlaylist}
          />
        </div>
      {/if}

      <div class="stage" bind:this={stageEl}>
        <main bind:this={mainEl}>
          {#key page}
            <div class="page" in:enter={{ y: 8 }} out:exit>
              {#if untrack(() => page) === "search"}
                <Search
                  query={query.trim()}
                  {results}
                  error={linkError}
                  {open}
                  {playTrack}
                  play={playContext}
                  current={source}
                  playingTrack={playback.item?.uri}
                  {playing}
                  onPlayNext={(t) => smartEnqueue(t, "next")}
                  onAddToQueue={(t) => smartEnqueue(t, "end")}
                  liked={likedSet}
                  {setLiked}
                  playlists={editable}
                  {inPlaylist}
                  {setInPlaylist}
                  {createPlaylistWith}
                />
              {:else if untrack(() => page) === "home"}
                <Home
                  feed={demo.feed}
                  picks={shelfPicks}
                  {setShelf}
                  hush={homeHush}
                  left={homeAlign === "left"}
                  cols={homeCols}
                  error=""
                  retry={() => {}}
                  {open}
                  play={playContext}
                  current={source}
                  {playing}
                />
              {:else if untrack(() => selected)}
                {@const own = untrack(() => selected)!}
                <Playlist
                  item={own}
                  cols={homeCols}
                  tracks={untrack(() => tracks)}
                  info={untrack(() => info)}
                  error=""
                  playingTrack={playback.item?.uri}
                  playingContext={source}
                  {playing}
                  playContext={(list) => play(own.uri, undefined, list)}
                  playTrack={(uri, list) => playTrack(uri, own.uri, list)}
                  pause={() => send("pause")}
                  retry={() => {}}
                  {open}
                  play={playContext}
                  {shuffle}
                  setShuffle={setQueueShuffle}
                  saved={inLib(own)}
                  setSaved={(on) => setSaved(own, on)}
                  liked={likedSet}
                  {setLiked}
                  {addTo}
                  findArtist={async (name) => {
                    const r = demo.search(name).artists;
                    return r.find((a) => a.name.toLowerCase() === name.toLowerCase()) ?? r[0];
                  }}
                  rename={lib.playlists.find((p) => p.uri === own.uri)?.own ? (n) => renamePlaylist(own.uri, n) : undefined}
                  describe={lib.playlists.find((p) => p.uri === own.uri)?.own ? (d) => describePlaylist(own.uri, d) : undefined}
                  playlists={editable}
                  {inPlaylist}
                  {setInPlaylist}
                  {createPlaylistWith}
                  onPlayNext={(t) => smartEnqueue(t, "next")}
                  onAddToQueue={(t) => smartEnqueue(t, "end")}
                  onClearHistory={own.uri === RECENT ? clearHistory : undefined}
                />
              {/if}
            </div>
          {/key}
        </main>
      </div>

      <div class="dock" bind:this={dock}>
        <Player
          bind:this={player}
          {playback}
          {playing}
          track={nowTrack}
          look={playerLook}
          fit={fitDock}
          send={playerSend}
          {open}
          viz={motion.tap ? () => (vizOpen = true) : undefined}
          liked={likedOf}
          {setLiked}
          {addTo}
          {openArtist}
          queueOpen={queue.open}
          toggleQueue={(at) => queueEl?.toggle(at)}
          shuffleState={shuffle}
          repeatState={repeat}
          onToggleShuffle={() => setQueueShuffle(!shuffle)}
          onCycleRepeat={cycleRepeat}
          {onNext}
          {onPrev}
          {onPlayToggle}
          hasQueue={!!queue.current || !!queue.upcoming.length}
        />
      </div>
      <Queue
        bind:this={queueEl}
        {playing}
        now={nowTrack}
        onOpenSource={openSource}
        onOpenAlbum={(uri, name, image) => open({ uri, name, image, kind: "albums", line: L.kind.album })}
        onOpenArtist={openArtist}
        onSavePlaylist={saveQueueAsPlaylist}
        liked={likedOf}
        {setLiked}
        {addTo}
      />

      <AddTo bind:this={picker} playlists={editable} has={inPlaylist} set={setInPlaylist} liked={(u) => likedSet.has(u)} {setLiked} />
    </div>
  {/if}
</div>

<style>
  .wall {
    position: fixed;
    inset: 0;
    overflow: hidden;
    --mix: 40%;
    --h1: oklch(from var(--accent) 0.8 0.1 calc(h - 70));
    --h2: oklch(from var(--accent) 0.84 0.09 h);
    --h3: oklch(from var(--accent) 0.9 0.07 calc(h + 70));
    background:
      radial-gradient(120% 80% at 80% 110%, color-mix(in oklab, var(--h3) 45%, transparent), transparent 60%),
      linear-gradient(165deg, oklch(from var(--accent) 0.88 0.06 calc(h - 40)), oklch(from var(--accent) 0.93 0.04 h) 55%, oklch(from var(--accent) 0.9 0.07 calc(h + 60)));
  }
  :global(html.dark) .wall {
    --mix: 62%;
    --h1: oklch(from var(--accent) 0.42 0.2 calc(h - 70));
    --h2: oklch(from var(--accent) 0.48 0.2 h);
    --h3: oklch(from var(--accent) 0.55 0.17 calc(h + 70));
    background:
      radial-gradient(120% 80% at 80% 110%, color-mix(in oklab, var(--h3) 40%, transparent), transparent 60%),
      linear-gradient(165deg, oklch(from var(--accent) 0.16 0.06 calc(h - 40)), oklch(from var(--accent) 0.12 0.04 h) 55%, oklch(from var(--accent) 0.18 0.07 calc(h + 60)));
  }
  .wall i {
    position: absolute;
    width: 75vmax;
    height: 75vmax;
    border-radius: 50%;
    background: radial-gradient(closest-side, color-mix(in oklab, var(--c) var(--mix), transparent), transparent);
    animation: drift var(--t) ease-in-out infinite alternate;
    will-change: transform;
  }
  .wall i:nth-child(1) { --c: var(--h2); --t: 48s; left: -25vmax; top: -30vmax; }
  .wall i:nth-child(2) { --c: var(--h1); --t: 56s; right: -30vmax; top: -10vmax; animation-delay: -18s; }
  .wall i:nth-child(3) { --c: var(--h3); --t: 64s; left: 10vw; bottom: -40vmax; animation-delay: -33s; }
  .wall b {
    position: absolute;
    left: -35vmax;
    width: 170vmax;
    height: 46vmax;
    border-radius: 50%;
    background: linear-gradient(90deg, var(--h1), var(--h2) 45%, var(--h3));
    opacity: 0.5;
    filter: blur(6vmax);
    animation: sway 40s ease-in-out infinite alternate;
    will-change: transform;
  }
  .wall b:nth-of-type(1) { top: 30vh; transform: rotate(-14deg); }
  .wall b:nth-of-type(2) { top: 62vh; opacity: 0.4; background: linear-gradient(90deg, var(--h3), var(--h1) 55%, var(--h2)); animation-delay: -20s; animation-duration: 52s; }
  :global(html.dark) .wall b { opacity: 0.6; }
  :global(html.dark) .wall b:nth-of-type(2) { opacity: 0.45; }
  @keyframes drift {
    0% { transform: translate(0, 0) scale(1); }
    50% { transform: translate(14vw, 10vh) scale(1.12); }
    100% { transform: translate(-8vw, 16vh) scale(0.94); }
  }
  @keyframes sway {
    0% { transform: rotate(-14deg) translateY(0); }
    100% { transform: rotate(-6deg) translateY(-6vh); }
  }
  @media (prefers-reduced-motion: reduce) { .wall i, .wall b { animation: none; } }
  :global(html.viz-open) .wall i,
  :global(html.viz-open) .wall b { animation-play-state: paused; }
  :global(html:fullscreen) .wall { display: none; }
  :global(html:fullscreen) .window {
    width: 100%;
    height: 100vh;
    margin: 0;
    border-radius: 0;
    box-shadow: none;
    background: var(--panel);
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }

  .window {
    position: relative;
    flex: 1 0 480px;
    width: calc(100% - 2 * var(--desk));
    height: calc(100vh - 2 * var(--desk));
    margin: var(--desk) auto;
    border-radius: 12px;
    background: var(--chrome);
    -webkit-backdrop-filter: blur(60px) saturate(1.8);
    backdrop-filter: blur(60px) saturate(1.8);
    box-shadow: 0 0 0 0.5px rgb(0 0 0 / 0.2), 0 30px 80px -20px rgb(0 0 0 / 0.4), 0 10px 24px -12px rgb(0 0 0 / 0.2);
    overflow: hidden;
    text-align: left;
  }
  :global(:root) { --desk: clamp(10px, 2vw, 24px); }
  :global(html.embed) .window {
    width: 100%;
    height: 100vh;
    margin: 0;
    border-radius: 0;
    box-shadow: none;
    /* Settings › Transparency (--chrome) still rules; the host page's own glass does the blur. */
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
  :global(html.dark) .window {
    box-shadow: inset 0 0 0 0.5px rgb(255 255 255 / 0.14), 0 0 0 0.5px rgb(0 0 0 / 0.8), 0 30px 80px -20px rgb(0 0 0 / 0.8);
  }
  .lights { position: absolute; z-index: 5; top: calc(var(--top-h) / 2 - 5.5px); left: 15px; display: flex; gap: 7px; pointer-events: none; }
  .lights i { width: 11px; height: 11px; border-radius: 50%; background: #ff5f57; box-shadow: inset 0 0 0 0.5px rgb(0 0 0 / 0.15); }
  .lights i:nth-child(2) { background: #febc2e; }
  .lights i:nth-child(3) { background: #28c840; }

  /* 1:1 Lowkey shell layout (from Lowkey src/routes/+page.svelte) */
  .app.with-lib {
    display: grid;
    grid-template-columns: var(--lib-w) minmax(0, 1fr);
    grid-template-rows: var(--top-h) minmax(0, 1fr) var(--bar-h);
    --frame: var(--sp-1);
    --body-r: var(--r-3);
    background: color-mix(in srgb, var(--wash) 5%, transparent);
    transition: background var(--m-7) var(--ease);
    position: relative;
    padding: 0;
    height: 100%;
    min-height: 0;
    box-sizing: border-box;
  }
  :global(html.edge) .app.with-lib { --frame: 0px; }
  :global(html.edge) .with-lib .stage { border-radius: var(--body-r) 0 var(--body-r) var(--body-r); }
  .with-lib .stage {
    position: relative;
    min-height: 0;
    background: var(--ground);
    margin: var(--frame) var(--frame) 0 0;
    border-radius: var(--body-r);
    container-type: inline-size;
  }
  .with-lib .stage::before {
    content: "";
    position: absolute;
    inset: 0 0 auto;
    z-index: 1;
    height: var(--top-h);
    border-radius: inherit;
    pointer-events: none;
    background: linear-gradient(color-mix(in srgb, var(--ground) 80%, transparent), transparent calc(var(--top-h) / 3));
  }
  .with-lib .stage::after {
    content: "";
    position: absolute;
    inset: 0;
    z-index: 3;
    border: 0.5px solid var(--border);
    border-radius: inherit;
    pointer-events: none;
  }
  .page { position: relative; }
  .with-lib main {
    position: relative;
    height: 100%;
    overflow-y: auto;
    border-radius: inherit;
    padding: var(--top-h) 0 var(--sp-7);
    -webkit-mask: var(--bar-keep), var(--edge-fade);
    -webkit-mask-composite: source-over;
    mask: var(--bar-keep), var(--edge-fade);
    mask-composite: add;
    --edge-fade: linear-gradient(#000 calc(100% - var(--fade-end)), transparent);
    box-sizing: border-box;
    container-type: inline-size;
  }
  .top {
    grid-column: 2;
    grid-row: 1;
    position: relative;
    z-index: 2;
    display: flex;
    align-items: center;
    gap: var(--sp-2);
    padding: 0 calc(12px / var(--zoom, 1) + var(--frame)) 0 var(--sp-3);
    min-width: 0;
    container-type: inline-size;
  }
  .top .cap {
    display: flex;
    align-items: center;
    gap: var(--sp-0);
    min-width: 0;
    height: calc(var(--ctl-h) + var(--sp-1));
    padding: 0 var(--sp-0);
    box-sizing: border-box;
    border-radius: var(--r-3);
    background: var(--glass-toolbar);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
  }
  .top .nav { flex: 0 1 auto; margin-right: auto; }
  .top .nav .history .side-toggle { margin-right: var(--sp-2); }
  .top .nav .crumbs { flex: 0 1 auto; margin-left: var(--sp-2); }
  .top .tools { flex: none; }
  .top .tools .find { position: relative; background: none; box-shadow: none; padding-left: var(--sp-3); margin-right: var(--sp-2); }
  .top .tools .find::after { content: ""; position: absolute; top: 30%; bottom: 30%; right: calc(var(--sp-1) * -1); width: 1px; background: var(--border); transform: scaleX(0.5); }
  .top .tools .find .kbd { background: none; padding: 0; color: var(--fg-3); }
  .top .tools .gear {
    display: inline-flex;
    align-items: center;
    gap: var(--sp-2);
    width: auto;
    height: calc(var(--ctl-h) + var(--sp-1) - 2 * var(--sp-0));
    padding: 0 var(--sp-3) 0 var(--sp-2);
    border-radius: calc(var(--r-3) - var(--sp-0));
    font: inherit;
    font-size: var(--fs);
    font-weight: 500;
  }
  .top .tools .gear svg { width: 15px; height: 15px; }
  .top .cap button:not(.clear) { color: var(--fg); }
  .top .cap .clear:hover { color: var(--fg); }
  .top .cap :is(.sep, .find) { color: var(--fg-2); }
  .top .cap .find input::placeholder { color: var(--fg-2); }
  .top .tools .find:hover { background: var(--hover); }
  .top .tools .find:focus-within, .top .tools .find.linking { background: var(--ctl); box-shadow: none; color: var(--fg); }
  .history { display: flex; align-items: center; gap: var(--sp-0); flex: none; }
  .top button {
    display: grid;
    place-items: center;
    width: 28px;
    height: 26px;
    border: none;
    border-radius: var(--r-2);
    background: none;
    color: var(--fg-2);
    padding: 0;
  }
  .top button:disabled { opacity: 0.35; }
  .top button.on { color: var(--fg); background: var(--active); }
  .crumbs { position: relative; flex: 1; min-width: 0; display: flex; align-items: center; gap: var(--sp-0); }
  .step { display: flex; align-items: center; gap: var(--sp-0); min-width: 0; flex: 0 1 auto; }
  .step:has(.crumb.ic) { flex-shrink: 999; }
  .top .crumbs button { width: auto; display: flex; gap: var(--sp-2); padding: 0 var(--sp-2); font: inherit; font-weight: 500; white-space: nowrap; flex: none; }
  .top .crumbs .home:not(:has(span)) { width: var(--ctl-h); padding: 0; justify-content: center; }
  .top .crumbs .crumb.ic { flex: 0 1 auto; min-width: 3ch; max-width: 22ch; display: block; overflow: hidden; text-overflow: ellipsis; }
  .top .home.on { background: none; color: var(--fg); font-weight: 600; }
  .top .home.on svg { fill: currentColor; }
  .top .sep { flex: none; color: var(--fg-3); font-weight: 400; }
  .crumb[aria-current] { min-width: 0; padding: 0 var(--sp-2); font-weight: 600; color: var(--fg); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  @container (max-width: 560px) { .top .crumbs .home span { display: none; } }
  .step.fold { flex: none; }
  .top .crumbs .fold button { width: var(--ctl-h); padding: 0; justify-content: center; }
  .top .crumbs .fold svg { fill: currentColor; stroke: none; }
  #crumb-fold { position: fixed; max-width: 22rem; transform-origin: top left; }
  #crumb-fold button { display: block; overflow: hidden; text-overflow: ellipsis; }
  .find {
    flex: none;
    width: 230px;
    display: flex;
    align-items: center;
    gap: var(--sp-2);
    height: var(--ctl-h);
    padding: 0 var(--sp-1) 0 var(--sp-2);
    box-sizing: border-box;
    border-radius: var(--r-2);
    color: var(--fg-3);
    transition: background var(--m-5) var(--ease), color var(--m-5) var(--ease);
  }
  .find .kbd { transition: opacity var(--m-3) var(--ease); }
  .find:is(:focus-within, :has(input:not(:placeholder-shown))) .kbd { opacity: 0; }
  .lens { flex: none; display: grid; place-items: center; }
  @keyframes spin { to { transform: rotate(1turn); } }
  .lens .spin { animation: spin var(--m-7) linear infinite; }
  .lens svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }
  .find input { flex: 1; min-width: 0; border: none; background: none; color: var(--fg); font: inherit; font-size: var(--fs); outline: none; padding: 0; }
  .find input::-webkit-search-cancel-button { display: none; }
  .find .clear { flex: none; display: grid; place-items: center; width: calc(var(--ctl-h) - var(--sp-2)); height: calc(var(--ctl-h) - var(--sp-2)); padding: 0; border-radius: var(--r-1); color: var(--fg-3); }
  .find .clear svg { width: 12px; height: 12px; }
  @container (max-width: 560px) { .find { width: 150px; } .find .kbd { display: none; } }
  @container (max-width: 380px) { .find { width: 115px; } }
  .top svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }

  .side { grid-column: 1; grid-row: 1 / -1; display: flex; flex-direction: column; min-height: 0; container-type: inline-size; }
  .strip { flex: none; display: flex; align-items: center; gap: var(--sp-0); height: var(--top-h); padding: 0 var(--sp-3) 0 74px; overflow: hidden; }
  .logo { display: flex; align-items: center; gap: var(--sp-2); min-width: 0; color: var(--fg-2); line-height: 1; white-space: nowrap; pointer-events: none; }
  .logo :global(.mark) { flex: none; width: 16px; height: 16px; }
  .logo :global(.wordmark) { font-size: var(--micro-fs); font-weight: 600; letter-spacing: 0.16em; text-transform: uppercase; }
  .logo .ver { color: var(--fg-3); font-size: var(--micro-fs); font-variant-numeric: tabular-nums; }
  .side > :global(.lib) { flex: 1; }
  .with-lib .stage { grid-column: 2; grid-row: 1 / 3; }
  .no-lib:not(.gliding) .side { display: none; }
  .gliding .side { overflow: hidden; }
  .app.gliding { overflow: hidden; }
  .fading .side { position: absolute; grid-area: auto; inset: 0 auto 0 0; width: var(--lib-hold); overflow: visible; }
  .gliding .resizer { display: none; }
  .with-lib.no-lib .stage { margin-left: var(--frame); }
  .no-lib .dock { margin-left: var(--frame); }
  .no-lib .top { padding-left: calc(12px / var(--zoom, 1)); padding-right: calc(12px / var(--zoom, 1)); }
  .no-lib .top .nav { padding-left: calc(62px / var(--zoom, 1) + var(--sp-3)); }

  .dock { grid-column: 2; grid-row: 3; min-width: 0; margin-right: var(--frame); container-type: inline-size; }
  :global(html.player-float) .with-lib .stage { grid-row: 1 / 4; margin-bottom: var(--frame); }
  :global(html.player-float.edge) .with-lib .stage { border-radius: var(--body-r) 0 0 var(--body-r); }
  :global(html.player-float) .with-lib main { padding-bottom: calc(var(--player-cover) + 2 * var(--sp-2) + var(--sp-3) + var(--sp-7)); }
  :global(html.player-float) .dock {
    grid-row: 2 / 4;
    align-self: end;
    justify-self: center;
    z-index: 4;
    height: calc(var(--player-cover) + 2 * var(--sp-2));
    box-sizing: border-box;
    max-width: calc(100% - 2 * var(--gutter));
    display: flex;
    justify-content: center;
    margin: 0 0 calc(var(--frame) + var(--sp-3));
    border-radius: var(--r-3);
    background: var(--glass-player);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    box-shadow: var(--shadow);
  }
  :global(html.player-float) .resizer { bottom: 0; }
  :global(html.player-float.player-left) .dock { justify-self: start; margin-left: var(--gutter); }
  :global(html.player-float.player-right) .dock { justify-self: end; margin-right: calc(var(--frame) + var(--gutter)); }

  .resizer {
    position: absolute;
    top: var(--top-h);
    bottom: var(--bar-h);
    left: calc(var(--lib-w) - 6px);
    width: 12px;
    z-index: 2;
    cursor: col-resize;
  }
  .resizer::after {
    content: "";
    position: absolute;
    top: 50%;
    left: 0;
    width: 4px;
    height: 36px;
    margin-top: -18px;
    border-radius: 2px;
    background: var(--fg-3);
    opacity: 0;
    transform: scaleY(0.7);
    transition: opacity var(--m-3) var(--ease), transform var(--m-3) var(--ease), background var(--m-2) var(--ease);
  }
  .resizer:hover::after, .resizer:focus-visible::after { opacity: 0.55; transform: none; }
  .resizer:active::after { opacity: 1; background: var(--fg-2); transform: scaleY(1.5); }
  .resizer:focus-visible { outline: none; }
</style>
