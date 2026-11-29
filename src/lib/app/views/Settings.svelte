<script lang="ts" module>
  import { L } from "../i18n";
  import { LIGHT_PALS, DARK_PALS } from "../settings";
  export type Config = {
    soloist_key_set: boolean;
    soloist_key: string | null;
    logged_in: boolean;
    device_name: string;
    soloist_path: string;
    soloist_installed: boolean;
    account: string | null;
    /** Soloist's audio prefs the user set (plus Rust's defaults); see `PREF_KEYS` in soloist.rs. */
    prefs: Record<string, string>;
    /** This build's version (Cargo.toml, set by the release workflow). */
    version: string;
  };
  /** Spotify for Developers' own page for a Soloist API key (developer.spotify.com/documentation/soloist). */
  export const KEY_URL = "https://developer.spotify.com/dashboard/soloist";
  const PRIVACY_URL = "/?privacy";
  const TERMS_URL = "/?tos";
  /** The website and its mirrors, shown as their host names. */
  const SITES = ["https://lowkey.ctlx.app", "https://lowkey.whyno.love", "https://lowkeyctlx.vercel.app"];
  /** The public repo: releases, changelogs and the README. */
  const REPO = "https://github.com/whynoctlx/lowkey-build";
  export const SCALES = [75, 80, 90, 100, 110, 125, 150, 175, 200];
  /** Appearance › Typography: an installed font family ("" = the system's) and the base text size in px (every type
   *  token scales with it). */
  export const TEXT_PX = { min: 10, max: 16, def: 13 };
  export type TypeLook = { font: string; size: number };
  export const TYPE_LOOK: TypeLook = { font: "", size: TEXT_PX.def };
  /** Appearance › Colors › Increase contrast: how far the quiet greys move toward the text colour. */
  export const CONTRAST_ON = 30;
  // null = the built-in violet (Violet).
  export const ACCENTS: { name: string; color: string | null; swatch: string }[] = [
    { name: L.settings.accents.blue, color: "#2f7cf6", swatch: "#2f7cf6" },
    { name: L.settings.accents.teal, color: "#0fa3a3", swatch: "#0fa3a3" },
    { name: L.settings.accents.green, color: "#2fa84f", swatch: "#2fa84f" },
    { name: L.settings.accents.amber, color: "#e0a100", swatch: "#e0a100" },
    { name: L.settings.accents.orange, color: "#f2711c", swatch: "#f2711c" },
    { name: L.settings.accents.red, color: "#e5484d", swatch: "#e5484d" },
    { name: L.settings.accents.pink, color: "#e0427f", swatch: "#e0427f" },
    { name: L.settings.accents.violet, color: null, swatch: "#9b5de5" },
    { name: L.settings.accents.graphite, color: "#6e6e78", swatch: "#6e6e78" },
    // Catppuccin's (Latte's tones; dark mode mirrors them as every accent).
    { name: L.settings.accents.rosewater, color: "#dc8a78", swatch: "#dc8a78" },
    { name: L.settings.accents.lavender, color: "#7287fd", swatch: "#7287fd" },
  ];
</script>

<script lang="ts">
  const openUrl = (url: string) => {
    if (url.startsWith("/")) window.top ? (window.top.location.href = url) : (location.href = url);
    else window.open(url, "_blank", "noopener,noreferrer");
  };
  const revealItemInDir = (_path: string) => {};
  import { motion, setMotion, setBeatTap, setBeatLive, setBeatFocus, setVizFps, setVizFish, setEqFps, EQ_FPS, VIZ_FPS, LIVE_DEFAULT, enter, exit, MOTION_DEFAULT, MOTION_MAX } from "../actions/motion.svelte";
  import { PLAYER_LOOK, PLAYER_BUTTONS, SEEK_STEPS, VOL_STEPS, FLOAT_WIDTHS, type PlayerLook } from "./Player.svelte";
  import { ACTIONS, KEYS_DEFAULT, keys, setKey, type Action } from "../keys.svelte";
  import { combo, label as keyLabel, reserved } from "../utils/keys";
  import { DENSITIES, type Density, type LibSort } from "./Library.svelte";
  import Select from "../components/Select.svelte";
  import MultiSelect from "../components/MultiSelect.svelte";
  import { isPicked, shelvesOf, type HomeFeed, type Shelf } from "./Home.svelte";
  import { ignored, setIgnored, setIgnoredPick } from "../ignored.svelte";
  import { queue, setQueueSettings, clearHistory, undoClearHistory } from "../queue.svelte";
  import { HISTORY_DAYS_OPTIONS, QUEUE_DEFAULTS, type QueueSettings } from "../utils/queue";
  import { SITE_URL } from "../utils/link";

  export type Theme = "system" | "light" | "dark";

  let {
    cfg,
    paired,
    status,
    loginCode,
    loggingIn,
    scale,
    setScale,
    glass,
    setGlass,
    glassUi,
    setGlassUi,
    accent,
    setAccent,
    edge,
    setEdge,
    bars,
    setBars,
    explicit,
    setExplicit,
    theme,
    setTheme,
    contrast,
    setContrast,
    coverColor,
    tint,
    darkPal,
    setDarkPal,
    lightPal,
    setLightPal,
    vizSolid,
    setVizSolid,
    cover,
    setTint,
    playerLook,
    setPlayerLook,
    typeLook,
    setTypeLook,
    fonts,
    userName,
    avatar,
    premium,
    setCoverColor,
    libSort,
    setLibSort,
    libDensity,
    setLibDensity,
    feed,
    shelfPicks,
    setShelf,
    homeCols,
    homeHush,
    setHomeHush,
    homeAlign,
    setHomeAlign,
    floatLow,
    floatHigh,
    setHomeCols,
    libOwn,
    setLibOwn,
    libOpenNew,
    setLibOpenNew,
    libDot,
    setLibTag,
    libTag,
    setLibDot,
    libHolds,
    setLibHolds,
    openInLowkey,
    setOpenInLowkey,
    libShown,
    setLibShown,
    login,
    logout,
    saveKey,
    restart,
    setPrefs,
    update,
    checkUpdate,
    upToDate = false,
    installUpdate,
    close,
  }: {
    cfg: Config;
    /** Soloist's own auth_state: the device is paired with an account. */
    paired: boolean;
    status: string;
    loginCode: { code: string; url: string } | null;
    loggingIn: boolean;
    scale: number;
    setScale: (s: number) => void;
    glass: number;
    setGlass: (g: number) => void;
    /** Settings › Transparency › Glass layers (`glass-ui`): everything floating over the page. */
    glassUi: number;
    setGlassUi: (g: number) => void;
    accent: string | null;
    setAccent: (c: string | null) => void;
    edge: boolean;
    setEdge: (e: boolean) => void;
    bars: boolean;
    setBars: (b: boolean) => void;
    explicit: boolean;
    setExplicit: (on: boolean) => void;
    theme: Theme;
    setTheme: (t: Theme) => void;
    contrast: number;
    setContrast: (c: number) => void;
    darkPal: number;
    setDarkPal: (i: number) => void;
    lightPal: number;
    setLightPal: (i: number) => void;
    vizSolid: boolean;
    setVizSolid: (on: boolean) => void;
    coverColor: boolean;
    tint: number;
    /** The playing cover, shown on the Cover swatch. */
    cover?: string;
    setTint: (t: number) => void;
    playerLook: PlayerLook;
    setPlayerLook: (p: Partial<PlayerLook>) => void;
    typeLook: TypeLook;
    /** Installed font families (empty until listed). */
    fonts: string[];
    setTypeLook: (t: Partial<TypeLook>) => void;
    /** Spotify display name, empty until known (then the account id shows). */
    userName: string;
    /** Profile picture url, and whether the plan is Premium (null until known). */
    avatar?: string | null;
    premium?: boolean | null;
    setCoverColor: (on: boolean) => void;
    /** The sidebar's own settings, also in its filter menu and the toolbar (AGENTS.md "Settings"). */
    libSort: LibSort;
    setLibSort: (s: LibSort) => void;
    libDensity: Density;
    setLibDensity: (d: Density) => void;
    /** Home's settings, the feed also switched on Home itself. */
    /** Home's feed, for the shelves Home can show (null before it loads). */
    feed: HomeFeed | null;
    shelfPicks: Record<string, boolean>;
    setShelf: (shelf: Shelf, on: boolean) => void;
    /** Cards per row on Home, added to what the width fits (−3…+3). */
    homeCols: number;
    /** Home's cards show their names only while their shelf is pointed at. */
    homeHush: boolean;
    setHomeHush: (on: boolean) => void;
    /** Home centred, or at the left. */
    homeAlign: "center" | "left";
    setHomeAlign: (a: "center" | "left") => void;
    /** The floating player's narrowest fixed width, px. */
    floatLow: number;
    /** The widest it can float, px (the body less its gutters). */
    floatHigh: number;
    setHomeCols: (n: number) => void;
    /** Your playlists as their own sidebar section (the filter menu and Settings › Sidebar). */
    libOwn: boolean;
    setLibOwn: (on: boolean) => void;
    libOpenNew: boolean;
    setLibOpenNew: (on: boolean) => void;
    libDot: boolean;
    libTag: boolean;
    setLibTag: (on: boolean) => void;
    setLibDot: (on: boolean) => void;
    libHolds: boolean;
    setLibHolds: (on: boolean) => void;
    openInLowkey: boolean;
    setOpenInLowkey: (on: boolean) => void;
    libShown: boolean;
    setLibShown: (on: boolean) => void;
    login: () => void;
    logout: () => void;
    saveKey: (key: string) => Promise<void>;
    restart: (redownload: boolean) => void;
    setPrefs: (p: Record<string, string>) => void;
    /** A downloaded update's version, ready to install; empty when none. */
    update: string;
    /** Resolves to the newer version, or null when this is the latest; rejects with an error to show. */
    checkUpdate: () => Promise<string | null>;
    /** The last update check (at launch, or here) found nothing newer. */
    upToDate?: boolean;
    installUpdate: () => void;
    close?: () => void;
  } = $props();

  // svelte-ignore state_referenced_locally
  let key = $state(cfg.soloist_key ?? "");
  let busy = $state(false);
  let reveal = $state(false);
  let prefixCopied = $state(false);
  let prefixTimer: ReturnType<typeof setTimeout> | undefined;
  $effect(() => () => clearTimeout(prefixTimer));
  function copyPrefix() {
    navigator.clipboard?.writeText(`${SITE_URL}/?`).then(() => {
      prefixCopied = true;
      clearTimeout(prefixTimer);
      prefixTimer = setTimeout(() => (prefixCopied = false), 1400);
    }).catch(() => {});
  }

  /** Seven pages, switched in the sidebar; search reaches every row of all of them. */
  type Page = "general" | "look" | "visualizer" | "sidebar" | "home" | "player" | "ignored" | "queue" | "openInLowkey" | "about";
  const vibrancy = document.documentElement.classList.contains("vibrancy");
  /** The page lies on the glass (any window transparency): the visualizer's Solid background then matters. */
  const pageGlass = $derived(glass > 0);
  const MAC = document.documentElement.classList.contains("mac");
  /** The pages, switched in the sidebar; search reaches every row of all of them. */
  /** `group` starts a new group in the sidebar: a gap and its label. */
  // Each shortcut's glyph, the player's own where it has one (our markup, never Spotify's data).
  const SPEAKER = '<path d="M11 5 6 9H3v6h3l5 4z"/>';
  const QUEUE_ICON = '<path d="M4 6h16M4 12h10M4 18h7"/><path d="m15 13 5 3-5 3z"/>';
  const KEY_ICONS: Record<Action, string> = {
    play: '<path d="M4 5v14l8-7z"/><path d="M16 5v14M20 5v14"/>',
    prev: '<path d="M19 19 9 12l10-7z"/><path d="M5.5 18.5v-13"/>',
    next: '<path d="m5 5 10 7-10 7z"/><path d="M18.5 5.5v13"/>',
    back: '<path d="M12 3.5a9 9 0 1 1-6.36 2.64"/><path d="M9 3.5 12.4 1.5v4z" fill="currentColor"/>',
    fwd: '<path d="M12 3.5a9 9 0 1 0 6.36 2.64"/><path d="M15 3.5 11.6 1.5v4z" fill="currentColor"/>',
    volUp: SPEAKER + '<path d="M16 12h6M19 9v6"/>',
    volDown: SPEAKER + '<path d="M16 12h6"/>',
    mute: SPEAKER + '<path d="m16 9 5 5M21 9l-5 5"/>',
    shuffle: '<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
    repeat: '<path d="m17 2 4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3"/>',
    viz: '<path d="M5 19v-6M9.5 19V6M14 19v-9M18.5 19v-4"/>',
    queue: QUEUE_ICON,
  };
  const PAGES: { id: Page; name: string; icon: string; group?: string; beta?: boolean }[] = [
    { id: "general", name: L.settings.pages.general, icon: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>' },
    { id: "look", name: L.settings.pages.look, icon: '<path d="M12 3a9 9 0 1 0 0 18c1 0 1.6-.7 1.6-1.6 0-1.1-1-1.5-1-2.4 0-.8.7-1.5 1.5-1.5H16a5 5 0 0 0 5-5c0-4.1-4-7.5-9-7.5z"/><circle cx="7.5" cy="11.5" r="1"/><circle cx="10.5" cy="7.5" r="1"/><circle cx="15.5" cy="8" r="1"/>' },
    { id: "sidebar", name: L.settings.pages.sidebar, group: L.settings.layoutGroup, icon: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M9 4.5v15"/>' },
    { id: "home", name: L.settings.pages.home, icon: '<path d="M4 10.5 12 4l8 6.5M6.5 9v10.5h11V9"/>' },
    { id: "player", name: L.settings.pages.player, icon: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M10.5 9.2v5.6l4.5-2.8z"/>' },
    { id: "queue", name: L.settings.pages.queue, group: L.settings.ours, icon: QUEUE_ICON },
    { id: "visualizer", name: L.settings.pages.visualizer, beta: true, icon: '<path d="M5 10v4M9.5 6v12M14 8.5v7M18.5 11v2"/>' },
    { id: "ignored", name: L.settings.pages.ignored, icon: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>' },
    { id: "openInLowkey", name: L.settings.pages.openInLowkey, icon: '<path d="M14 4h6v6M20 4l-9 9M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>' },
    { id: "about", name: L.settings.pages.about, group: L.settings.appGroup, icon: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5v.01"/>' },
  ];
  const THEMES: { id: Theme; name: string }[] = [
    { id: "system", name: L.settings.themes.system },
    { id: "light", name: L.settings.themes.light },
    { id: "dark", name: L.settings.themes.dark },
  ];
  // A palette offers a light mode (left disc) and a dark one (right), each picked on its own: light from one, dark from
  // another (`lightPal`, `darkPal`: the index; classes in settings.ts). Vinyl a cream sleeve and pure black, Christmas
  // snow and pine, Catppuccin's flavours (Latte · Mocha, Mint · Frappé, Mauve · Macchiato). A card's press sets both, a disc's only its own.
  const PALETTES = L.settings.paletteColors.map((colors, i) => ({ light: LIGHT_PALS[i], dark: DARK_PALS[i], colors }));
  /** Every row: its page and the words search finds it by (beside the page's name). Glass rows exist only under vibrancy. */
  const ROWS: Record<string, [Page, string]> = {
    account: ["general", L.settings.find.account],
    connect: ["general", L.settings.find.connect],
    quality: ["general", L.settings.find.quality],
    downgrade: ["general", L.settings.find.downgrade],
    normalize: ["general", L.settings.find.normalize],
    cache: ["general", L.settings.find.cache],
    theme: ["look", L.settings.find.theme],
    accent: ["look", L.settings.find.accent],
    contrast: ["look", L.settings.find.contrast],
    ...(vibrancy && {
      glass: ["look", L.settings.find.glass] as [Page, string],
      glassUi: ["look", L.settings.find.glassUi] as [Page, string],
      vizSolid: ["visualizer", L.settings.find.vizSolid] as [Page, string],
      tint: ["look", L.settings.find.tint] as [Page, string],
    }),
    scale: ["look", L.settings.find.scale],
    font: ["look", L.settings.find.font],
    textSize: ["look", L.settings.find.textSize],
    edge: ["look", L.settings.find.edge],
    bars: ["look", L.settings.find.bars],
    explicit: ["general", L.settings.find.explicit],
    float: ["player", L.settings.find.float],
    align: ["player", L.settings.find.align],
    floatWidth: ["player", L.settings.find.floatWidth],
    size: ["player", L.settings.find.size],
    album: ["player", L.settings.find.album],
    buttons: ["player", L.settings.find.buttons],
    time: ["player", L.settings.find.time],
    seekStep: ["player", L.settings.find.seekStep],
    volStep: ["player", L.settings.find.volStep],
    keys: ["player", L.settings.find.keys],
    homeHush: ["home", L.settings.find.homeHush],
    homeAlign: ["home", L.settings.find.homeAlign],
    homeCols: ["home", L.settings.find.homeCols],
    shelves: ["home", L.settings.find.shelves],
    motion: ["look", L.settings.find.motion],
    beatTap: ["visualizer", L.settings.find.beatTap],
    beatLive: ["visualizer", L.settings.find.beatLive],
    beatFocus: ["visualizer", L.settings.find.beatFocus],
    vizFps: ["visualizer", L.settings.find.vizFps],
    vizFish: ["visualizer", L.settings.find.vizFish],
    eqFps: ["visualizer", L.settings.find.eqFps],
    sidebar: ["sidebar", L.settings.find.sidebar],
    sort: ["sidebar", L.settings.find.sort],
    density: ["sidebar", L.settings.find.density],
    tag: ["sidebar", L.settings.find.tag],
    own: ["sidebar", L.settings.find.own],
    openNew: ["sidebar", L.settings.find.openNew],
    dot: ["sidebar", L.settings.find.dot],
    holds: ["sidebar", L.settings.find.holds],
    status: ["general", L.settings.find.status],
    file: ["general", L.settings.find.file],
    key: ["general", L.settings.find.key],
    ignored: ["ignored", L.settings.find.ignored],
    ignoredPick: ["ignored", L.settings.find.ignoredPick],
    openInLowkey: ["openInLowkey", L.settings.find.openInLowkey],
    queueTrueShuffle: ["queue", L.settings.find.queueTrueShuffle],
    queueAutoplay: ["queue", L.settings.find.queueAutoplay],
    queuePersist: ["queue", L.settings.find.queuePersist],
    queueResume: ["queue", L.settings.find.queueResume],
    historyDays: ["queue", L.settings.find.historyDays],
    historyClear: ["queue", L.settings.find.historyClear],
    app: ["about", L.settings.find.app],
    update: ["about", L.settings.find.update],
    links: ["about", L.settings.find.links],
    credits: ["about", L.settings.find.credits],
  };

  // svelte-ignore state_referenced_locally
  let page = $state<Page>("general");
  let bodyEl = $state<HTMLElement>();
  let q = $state("");
  const MOD = MAC ? "⌘" : "Ctrl+";
  let findEl = $state<HTMLInputElement>();
  const fold = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const name = (p: Page) => PAGES.find((x) => x.id === p)!.name;
  /** The rows in view: the page's, or while searching, every match on any page. */
  const shown = $derived.by(() => {
    const t = fold(q.trim());
    const ids = Object.entries(ROWS).filter(([, [p, w]]) => (t ? fold(`${name(p)} ${w}`).includes(t) : p === page));
    return new Set(ids.map(([id]) => id));
  });
  const any = (...ids: string[]) => ids.some((id) => shown.has(id));
  const onPage = (p: Page) => Object.keys(ROWS).some((id) => ROWS[id][0] === p && shown.has(id));
  // Arrows move through the pages, like a native source list.
  function railKey(e: KeyboardEvent) {
    const d = ({ ArrowDown: 1, ArrowUp: -1 } as Record<string, number>)[e.key];
    if (!d) return;
    e.preventDefault();
    const n = PAGES[(PAGES.findIndex((p) => p.id === page) + d + PAGES.length) % PAGES.length];
    open(n.id);
    (e.currentTarget as HTMLElement).querySelector<HTMLElement>(`#page-${n.id}`)?.focus();
  }
  function open(p: Page) {
    page = p;
    q = "";
    bodyEl?.scrollTo({ top: 0 });
  }
  /** Pages that need the user: a dot on their segment. */
  const attention = $derived<Record<Page, boolean>>({
    general: !cfg.logged_in || !paired || !cfg.soloist_key_set || (!!status && status !== "running"),
    look: false,
    visualizer: false,
    sidebar: false,
    home: false,
    player: false,
    ignored: false,
    queue: false,
    openInLowkey: false,
    about: false,
  });

  /** Clear history asks on itself: the first press turns it into its question, the second clears; leaving it forgets. */
  type QueueSwitch = "trueShuffle" | "autoplay" | "persist" | "resumeOnLaunch";
  const setQ = (k: QueueSwitch, v: boolean) => setQueueSettings({ [k]: v } as Partial<QueueSettings>);
  const QUEUE_SWITCHES: [string, QueueSwitch, string, string, boolean?][] = [
    ["queueTrueShuffle", "trueShuffle", L.settings.queueTrueShuffle, L.settings.queueTrueShuffleHint],
    ["queueAutoplay", "autoplay", L.settings.queueAutoplay, L.settings.queueAutoplayHint],
    ["queuePersist", "persist", L.settings.queuePersist, L.settings.queuePersistHint],
    ["queueResume", "resumeOnLaunch", L.settings.queueResume, L.settings.queueResumeHint, true],
  ];

  /** Shortcuts: the action listening for its keys, and one refused a moment (Lowkey's own keys). */
  let listening = $state<Action | null>(null);
  let taken = $state<Action | null>(null);
  let takenTimer: ReturnType<typeof setTimeout> | undefined;
  const WORDS = L.settings.keyWords as Record<string, string>;
  const keyName = (c: string) => keyLabel(c, MAC, WORDS);
  // A press taken as keys doesn't also press the button on its release (Space clicks on keyup).
  let ate = false;
  function listen(a: Action, e: KeyboardEvent) {
    if (listening !== a) return;
    ate = true;
    e.preventDefault();
    e.stopPropagation();
    if (e.key === "Escape" && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey) return void (listening = null);
    if ((e.key === "Backspace" || e.key === "Delete") && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey) return (setKey(a, ""), void (listening = null));
    const c = combo(e, MAC);
    if (!c) return;
    listening = null;
    if (reserved(c, MAC)) return (clearTimeout(takenTimer), (taken = a), void (takenTimer = setTimeout(() => (taken = null), 1500)));
    setKey(a, c);
  }
  // The shortcuts by what they do: jumping and volume sit with their steps, the rest under Shortcuts.
  const JUMP_KEYS: Action[] = ["back", "fwd"], VOL_KEYS: Action[] = ["volUp", "volDown", "mute"];
  const PLAY_KEYS = ACTIONS.filter((a) => !JUMP_KEYS.includes(a) && !VOL_KEYS.includes(a));
  const keysChanged = $derived(ACTIONS.some((a) => keys.map[a] !== KEYS_DEFAULT[a]));
  const buttonsOn = $derived(PLAYER_BUTTONS.filter((b) => !playerLook.hide.includes(b)));
  const flipButton = (b: (typeof PLAYER_BUTTONS)[number]) =>
    setPlayerLook({ hide: playerLook.hide.includes(b) ? playerLook.hide.filter((x) => x !== b) : [...playerLook.hide, b] });

  /** Album in the player as one choice: hidden, the name, or the name and year. */
  const albumAt = $derived(!playerLook.album ? 0 : playerLook.year ? 2 : 1);
  /** Animations as Off, Normal or Slow (a speed saved between them counts as the nearer). */
  const motionAt = $derived(motion.ms === 0 ? 0 : motion.ms < (MOTION_DEFAULT + MOTION_MAX) / 2 ? MOTION_DEFAULT : MOTION_MAX);
  const accentName = $derived(ACCENTS.find((a) => a.color === accent)?.name ?? L.settings.accents.violet);
  // A colour swatch turns the cover colour off; the Cover swatch turns it on (the chosen colour stays as its fallback).
  const pick = (c: string | null) => (setCoverColor(false), setAccent(c));

  /** The version row's button: Check → Kontrolujem… → Up to date (checks again) or Update. */
  let updateError = $state("");
  let checking = $state(false);
  // "Up to date" straight away when the launch check found nothing; a click checks again.
  const latest = $derived(upToDate);
  async function check() {
    checking = true;
    updateError = "";
    try {
      await checkUpdate();
    } catch (e) {
      updateError = String(e);
    }
    checking = false;
  }

  // Unset prefs show Soloist's own default (bitrate measured in its log).
  const pref = (k: string, def: string) => cfg.prefs[k] ?? def;
  const on = (k: string, def: boolean) => pref(k, String(def)) === "true";
  // Soloist's bitrate enumeration is 1–5, in this order.
  const QUALITY = L.settings.qualities.map((q, i) => ({ value: String(i + 1), ...q }));

  /** Soloist's `-z` in MB; 0 is its default, no limit, at the slider's far end. */
  const CACHE = [
    { mb: "1024", name: "1 GB" },
    { mb: "2048", name: "2 GB" },
    { mb: "5120", name: "5 GB" },
    { mb: "10240", name: "10 GB" },
    { mb: "20480", name: "20 GB" },
    { mb: "0", name: L.settings.noLimit },
  ];
  // Stepped sliders whose choice applies once the slider rests, not while it moves: Quality and the cache restart
  // Soloist, and a new Scale resizes the slider under the pointer. The slider shows a local step (`…At`) till then.
  const timers: Record<string, ReturnType<typeof setTimeout>> = {};
  const rest = (k: string, commit: () => void, ms = 600) => (clearTimeout(timers[k]), (timers[k] = setTimeout(commit, ms)));
  /** A switch applies at once. Only a Soloist pref (`soloist`), which restarts Soloist, waits a moment, so flipping it
   *  again meanwhile applies only the last state instead of restarting twice. */
  const flip = (k: string, el: HTMLInputElement, apply: (on: boolean) => void, soloist = false) =>
    soloist ? rest(k, () => apply(el.checked), motion.ms) : apply(el.checked);

  let cacheAt = $state<number>();
  const cacheShown = $derived(cacheAt ?? Math.max(0, CACHE.findIndex((c) => c.mb === pref("cache_mb", "0"))));
  const cacheDone = () =>
    rest("cache", () => {
      const mb = CACHE[cacheShown].mb;
      cacheAt = undefined;
      if (mb !== pref("cache_mb", "0")) setPrefs({ cache_mb: mb });
    });

  const QUALITY_KEY = "audio.play_bitrate_non_metered_enumeration";
  let qualityAt = $state<number>();
  const qualityShown = $derived(qualityAt ?? Math.max(0, QUALITY.findIndex((q) => q.value === pref(QUALITY_KEY, "3"))));
  const qualityDone = () =>
    rest("quality", () => {
      const v = QUALITY[qualityShown].value;
      qualityAt = undefined;
      if (v !== pref(QUALITY_KEY, "3")) setPrefs({ "audio.play_bitrate_enumeration": v, [QUALITY_KEY]: v });
    });

  let scaleAt = $state<number>();
  const scaleShown = $derived(scaleAt ?? Math.max(0, SCALES.indexOf(scale)));
  const scaleDone = () =>
    rest("scale", () => {
      const v = SCALES[scaleShown];
      scaleAt = undefined;
      if (v !== scale) setScale(v);
    }, 300);

  const running = $derived(status === "running");
  const statusText = $derived(
    running ? L.settings.running : status === "expired" ? L.settings.expired : status || L.settings.stopped,
  );

  /** A saved key shows as one row; "Change" opens the field for a new one. */
  let editKey = $state(false);
  function cancelKey() {
    editKey = reveal = false;
  }
  async function submitKey(e: SubmitEvent) {
    e.preventDefault();
    busy = true;
    await saveKey(key.trim());
    busy = false;
    if (cfg.soloist_key === key.trim()) cancelKey();
  }

  // A dragged slider draws itself at the pointer (--d over the value's --f); the value snaps to its step, and the setting,
  // which restyles the whole app, applies at most once a frame.
  let frame = 0;
  let apply: (() => void) | null = null;
  function slide(el: HTMLInputElement, max: number, step: number, set: (v: number) => void) {
    const raw = +el.value;
    el.parentElement!.style.setProperty("--d", String(max ? raw / max : 0));
    const v = Math.round(raw / step) * step;
    apply = () => set(v);
    frame ||= requestAnimationFrame(() => ((frame = 0), apply?.(), (apply = null)));
  }
</script>

<!-- A row that opens a page in the browser: its name, one line, and the arrow out (the whole row is the button). -->
{#snippet out(title: string, hint: string, url: string)}
  <button class="row out" onclick={() => openUrl(url)}>
    <span class="label"><span class="title">{title}</span><span class="desc">{hint}</span></span>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" /></svg>
  </button>
{/snippet}


<svelte:window
  onkeydown={(e) => {
    // ⌘F / Ctrl+F finds in Settings while it's open, as it finds on Spotify behind it.
    if (e.code === "KeyF" && !e.shiftKey && !e.altKey && (MAC ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey)) (e.preventDefault(), findEl?.select());
  }}
/>

{#snippet range(id: string, value: number, max: number, step: number, set: (v: number) => void, text?: string, done?: () => void)}
  <!-- Drawn line, fill and knob that glide to the value (transform only); the native range on top, invisible, takes the input. -->
  <span class="range" style:--f={max ? value / max : 0}>
    <span class="r-track"><span class="r-fill"></span></span>
    <span class="r-rail" aria-hidden="true"><span class="r-knob"></span></span>
    <!-- step="any": the knob follows the pointer smoothly; the value snaps to `step` (on release the knob glides to it). -->
    <input
      {id} type="range" min="0" {max} step="any" {value} aria-valuetext={text ?? String(value)}
      oninput={(e) => slide(e.currentTarget, max, step, set)}
      onchange={(e) => (e.currentTarget.parentElement!.style.removeProperty("--d"), done?.())}
      onkeydown={(e) => {
        // Arrows move one step (the native range's "any" would move by a sliver).
        const d = ({ ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 } as Record<string, number>)[e.key];
        if (d) (e.preventDefault(), set(Math.max(0, Math.min(max, value + d * step))), done?.());
      }}
    />
  </span>
{/snippet}

<!-- A miniature of Lowkey as it is laid out now, in one theme: the sidebar on the glass (traffic lights, library
     search, Quick access with its accent-tinted rows, the library), the toolbar row (back/forward, Home, search with
     its keycap, Settings), the body panel with Home (greeting and date, shelves of tiles)
     and the player under it. Every proportion is in container units, so it scales with its card. -->
{#snippet mini(mode: string)}
  <span class="mini {mode}" aria-hidden="true">
    <span class="m-side">
      <span class="m-strip"><span class="m-lights"><i></i><i></i><i></i></span><i class="m-dot m-end"></i></span>
      <span class="m-libbar"><i class="m-search"></i><i class="m-dot"></i></span>
      <i class="m-label"></i>
      {#each { length: 3 } as _}
        <span class="m-row m-quick"><i class="m-art"></i><span class="m-text"><i></i></span></span>
      {/each}
      <i class="m-label"></i>
      {#each { length: 5 } as _}
        <span class="m-row"><i class="m-art"></i><span class="m-text"><i></i><i></i></span></span>
      {/each}
    </span>
    <span class="m-top">
      <i class="m-dot"></i><i class="m-dot"></i>
      <span class="m-crumb"><i class="m-home"></i><i class="m-word"></i></span>
      <span class="m-find"><i class="m-kbd"></i></span>
      <i class="m-dot"></i>
    </span>
    <span class="m-body">
      <span class="m-head">
        <span class="m-hello"><i class="m-title"></i><i class="m-date"></i></span>
      </span>
      {#each { length: 2 } as _}
        <i class="m-sec"></i>
        <span class="m-tiles">
          {#each { length: 6 } as _}<span class="m-tile"><i class="m-art"></i><i class="m-cap"></i></span>{/each}
        </span>
      {/each}
    </span>
    <span class="m-player">
      <span class="m-row"><i class="m-art"></i><span class="m-text"><i></i><i></i></span></span>
      <span class="m-ctl"><span class="m-tx"><i class="m-dot"></i><b></b><i class="m-dot"></i></span><i class="m-prog"></i></span>
      <i class="m-vol"></i>
    </span>
  </span>
{/snippet}

{#snippet toggle(id: string, key: string, def: boolean, title: string, desc?: string)}
  <div class="row">
    <div class="label">
      <span class="title"><label for={id}>{title}</label>{@render reset(on(key, def) !== def, () => setPrefs({ [key]: String(def) }))}</span>
      {#if desc}<label class="desc" for={id}>{desc}</label>{/if}
    </div>
    <input {id} class="switch" type="checkbox" role="switch" checked={on(key, def)} onchange={(e) => flip(key, e.currentTarget, (v) => v !== on(key, def) && setPrefs({ [key]: String(v) }), true)} />
  </div>
{/snippet}

<!-- Revert to default: a bare --fg-3 arrow right after a setting's name, only while it differs from the default. -->
<!-- Always there, hidden while at the default (`visibility`: no focus, no pointer), so showing it moves nothing. -->
<!-- A shortcut: its glyph and name, then its keycap; pressed, it listens for the next keys. -->
{#snippet keyRow(a: Action, desc?: string)}
  <div class="row">
    <div class="label">
      <span class="title"><svg class="kic" viewBox="0 0 24 24" aria-hidden="true">{@html KEY_ICONS[a]}</svg>{L.settings.keyNames[a]}{@render reset(keys.map[a] !== KEYS_DEFAULT[a], () => setKey(a, KEYS_DEFAULT[a]))}</span>
      {#if desc}<span class="desc">{desc}</span>{/if}
    </div>
    <button
      class="keycap" class:listening={listening === a} class:none={!keys.map[a] && listening !== a}
      aria-label={L.settings.keySet(L.settings.keyNames[a])}
      onclick={() => (listening = listening === a ? null : a)} onblur={() => listening === a && (listening = null)} onkeydown={(e) => listen(a, e)}
      onkeyup={(e) => ate && ((ate = false), e.preventDefault())}
    >{listening === a ? L.settings.keyPress : taken === a ? L.settings.keyTaken : keys.map[a] ? keyName(keys.map[a]) : L.settings.keyNone}</button>
  </div>
{/snippet}

{#snippet reset(changed: boolean, revert: () => void)}
  <button class="ic reset" class:on={changed} title={L.settings.revert} aria-label={L.settings.revert} onclick={revert}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /></svg>
  </button>
{/snippet}

<!-- Every choice in Settings is a Select (the options by their place; the picked one's setter runs). -->
{#snippet seg(label: string, opts: [string, boolean, () => void][])}
  <Select {label} value={Math.max(0, opts.findIndex((o) => o[1]))} onchange={(i) => opts[i][2]()} options={opts.map(([name], i) => ({ value: i, name }))} />
{/snippet}

<article class="settings" class:in-sheet={!!close}>
  <!-- The Settings sidebar shows no tooltips (`data-no-tip`, AGENTS.md › Design). -->
  <nav class="rail" aria-label={L.settings.pagesLabel} data-no-tip>
    <label class="find">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6" /><path d="m20 20-4.5-4.5" /></svg>
      <input
        type="search" placeholder={L.common.search} aria-label={L.settings.searchLabel} aria-keyshortcuts={MAC ? "Meta+F" : "Control+F"} title="{L.settings.searchLabel} ({MOD}F)" spellcheck="false"
        bind:this={findEl} bind:value={q}
        onkeydown={(e) => e.key === "Escape" && q && (e.stopPropagation(), e.preventDefault(), (q = ""))}
      />
      <!-- Filled, the shortcut's place holds a clear button: a bare --fg-3 cross (.ic), as in the toolbar's search. -->
      {#if q}
        <button class="clear ic" aria-label={L.common.clearSearch} title={L.common.clearSearch} onclick={(e) => { e.preventDefault(); q = ""; findEl?.focus(); }}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17" /></svg>
        </button>
      {:else}
        <kbd class="kbd" aria-hidden="true">{MOD}F</kbd>
      {/if}
    </label>
    <div class="pages" role="presentation" onkeydown={railKey}>
      {#each PAGES as p}
        {@const on = !q.trim() && page === p.id}
        {#if p.group !== undefined}<div class="pg-group t-label" role="presentation">{p.group}</div>{/if}
        <button
          class="pg hl" id="page-{p.id}" aria-current={on ? "page" : undefined} tabindex={page === p.id ? 0 : -1}
          title={p.name} onclick={() => open(p.id)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">{@html p.icon}</svg>
          <span class="pg-name">{p.name}</span>
          {#if p.beta}<span class="badge">{L.settings.betaBadge}</span>{/if}
          {#if attention[p.id]}<span class="dot" title={L.settings.attention}></span>{/if}
        </button>
      {/each}
    </div>
  </nav>

  <div class="pane">
    <header class="bar">
      <span class="path-nav"><span>{L.app.settings}</span><span class="slash" aria-hidden="true">/</span><strong>{q.trim() ? L.common.search : name(page)}</strong></span>
      {#if close}
        <button class="icon ic" aria-label={L.settings.closeLabel} title={L.common.closeEsc} onclick={close}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      {/if}
    </header>
    <div class="body" bind:this={bodyEl}>
      {#if !shown.size}<p class="none">{L.settings.nothing}</p>{/if}

      {#if onPage("general")}
      <section class="page" aria-label={L.settings.pages.general}>
        {#if q.trim()}<h2 class="t-section">{L.settings.pages.general}</h2>{/if}
        {#if any("account", "connect")}
        <div class="group" role="group" aria-label={L.settings.account}>
          <h3 class="t-group">{L.settings.account}</h3>
          <div class="card">
            {#if shown.has("account")}
            <div class="row">
              {#if cfg.logged_in && !loginCode}
                {#if avatar}<img class="avatar" src={avatar} alt="" />{:else}<span class="avatar" aria-hidden="true">{(userName || cfg.account || "?")[0].toUpperCase()}</span>{/if}
              {/if}
              <div class="label">
                {#if loginCode}
                  <span class="title">{L.settings.confirmInBrowser}</span>
                  <span class="desc">{L.settings.code} <strong class="code">{loginCode.code}</strong></span>
                {:else if cfg.logged_in}
                  <span class="title">{userName || cfg.account || L.settings.signedIn}</span>
                  <span class="desc">{premium == null ? L.settings.spotify : premium ? L.settings.premium : L.settings.free}</span>
                {:else}
                  <span class="title">{L.settings.signedOut}</span>
                  <span class="desc">{L.settings.signedOutHint}</span>
                {/if}
              </div>
              {#if loginCode}
                <button class="btn" onclick={() => openUrl(loginCode.url)}>{L.settings.openAgain}</button>
              {:else if cfg.logged_in}
                <button class="btn" onclick={logout}>{L.settings.signOut}</button>
              {:else}
                <button class="btn primary" disabled={loggingIn} onclick={login}>{L.settings.signIn}</button>
              {/if}
            </div>
            {/if}
            {#if shown.has("connect")}
            <div class="row">
              <span class="avatar device" class:ok={paired} aria-hidden="true">
                <svg viewBox="0 0 24 24"><rect x="6" y="3" width="12" height="18" rx="2.5" /><circle cx="12" cy="14" r="3" /><circle cx="12" cy="7.5" r="0.75" /></svg>
              </span>
              <div class="label">
                <span class="title">{L.settings.connect}</span>
                <span class="desc">
                  {paired ? L.settings.pairedAs(cfg.device_name) : L.settings.pairHint(cfg.device_name)}
                </span>
              </div>
              <span class="state" class:ok={paired}>
                {#if paired}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>{:else}<i></i>{/if}
                {paired ? L.settings.paired : L.settings.waiting}
              </span>
            </div>
            {/if}
          </div>
        </div>
        {/if}
        {#if any("quality", "downgrade", "normalize", "cache")}
        <div class="group" role="group" aria-label={L.settings.playback}>
          <h3 class="t-group">{L.settings.playback}</h3>
          <div class="card">
            {#if shown.has("quality")}
            <div class="row">
              <div class="label"><span class="title"><label for="quality">{L.settings.quality}</label>{@render reset(qualityShown !== QUALITY.findIndex((q) => q.value === "3"), () => ((qualityAt = undefined), setPrefs({ "audio.play_bitrate_enumeration": "3", [QUALITY_KEY]: "3" })))}</span></div>
              {@render range("quality", qualityShown, QUALITY.length - 1, 1, (v) => (qualityAt = v), QUALITY[qualityShown].name, qualityDone)}
              <span class="num">{QUALITY[qualityShown].short}</span>
            </div>
            {/if}
            {#if shown.has("downgrade")}{@render toggle("downgrade", "audio.allow_downgrade", true, L.settings.downgrade, L.settings.downgradeHint)}{/if}
            {#if shown.has("normalize")}{@render toggle("normalize", "audio.normalize_v2", false, L.settings.normalize, L.settings.normalizeHint)}{/if}
            {#if shown.has("cache")}
            <div class="row">
              <div class="label"><span class="title"><label for="cache">{L.settings.cache}</label>{@render reset(pref("cache_mb", "0") !== "0", () => ((cacheAt = undefined), setPrefs({ cache_mb: "0" })))}</span></div>
              {@render range("cache", cacheShown, CACHE.length - 1, 1, (v) => (cacheAt = v), CACHE[cacheShown].name, cacheDone)}
              <span class="num">{CACHE[cacheShown].name}</span>
            </div>
            {/if}
          </div>
          <p class="note">{L.settings.playbackNote}</p>
        </div>
        {/if}
        {#if shown.has("explicit")}
        <div class="group" role="group" aria-label={L.settings.content}>
          <h3 class="t-group">{L.settings.content}</h3>
          <div class="card">
            {#if shown.has("explicit")}
            <div class="row">
              <div class="label">
                <span class="title"><label for="explicit">{L.settings.explicit} <span class="explicit sample" aria-hidden="true">E</span></label>{@render reset(!explicit, () => setExplicit(true))}</span>
                <label class="desc" for="explicit">{L.settings.explicitHint}</label>
              </div>
              <input id="explicit" class="switch" type="checkbox" role="switch" checked={explicit} onchange={(e) => flip("explicit", e.currentTarget, (v) => v !== explicit && setExplicit(v))} />
            </div>
            {/if}
          </div>
        </div>
        {/if}

        {#if any("status", "file", "key")}
        <div class="group" role="group" aria-label="Soloist">
          <h3 class="t-group">Soloist</h3>
          <div class="card">
            {#if shown.has("status")}
            <div class="row">
              <div class="label">
                <span class="title"><i class="led" class:ok={running} class:bad={!running && !!status}></i>{statusText}</span>
                <span class="desc">{L.settings.soloistHint}</span>
              </div>
              <button class="btn" disabled={!cfg.soloist_key_set} onclick={() => restart(false)}>{L.settings.restart}</button>
            </div>
            {/if}
            {#if shown.has("file")}
            <div class="row">
              <div class="label">
                <span class="title">{L.settings.file}</span>
                {#if cfg.soloist_installed}<span class="path" title={cfg.soloist_path}>{cfg.soloist_path}</span>{:else}<span class="desc">{L.settings.fileHint}</span>{/if}
              </div>
              {#if cfg.soloist_installed}
                <button class="icon ic" aria-label={L.settings.reveal} title={L.settings.reveal} onclick={() => revealItemInDir(cfg.soloist_path)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" /></svg>
                </button>
              {/if}
              <button class="btn" disabled={!cfg.soloist_key_set} onclick={() => restart(true)}>{L.settings.redownload}</button>
            </div>
            {/if}
            {#if shown.has("key")}
            {#if cfg.soloist_key_set && !editKey}
              <div class="row">
                <div class="label">
                  <span class="title">{L.settings.apiKey}</span>
                  <span class="desc">{L.settings.apiKeyHint}</span>
                </div>
                <span class="masked" title={L.settings.savedKey}>••••{cfg.soloist_key?.slice(-4)}</span>
                <button class="btn" onclick={() => ((key = ""), (editKey = true))}>{L.settings.change}</button>
              </div>
            {:else}
              <form class="row stack" onsubmit={submitKey}>
                <label class="label" for="soloist-key">
                  <span class="title">{cfg.soloist_key_set ? L.settings.newApiKey : L.settings.apiKey}</span>
                  <span class="desc">
                    {L.settings.keyFrom}
                    <button type="button" class="link" onclick={() => openUrl(KEY_URL)}>{L.setup.getKey}</button>
                  </span>
                </label>
                <div class="key">
                  <span class="pw">
                    <!-- svelte-ignore a11y_autofocus -->
                    <input
                      id="soloist-key" type={reveal ? "text" : "password"} autocomplete="off" spellcheck="false" required bind:value={key}
                      placeholder={L.settings.pasteKey} autofocus={editKey}
                      onkeydown={(e) => e.key === "Escape" && cfg.soloist_key_set && (e.stopPropagation(), e.preventDefault(), cancelKey())}
                    />
                    <button
                      type="button" class="eye ic" aria-pressed={reveal} disabled={!key}
                      aria-label={reveal ? L.common.hide : L.common.show}
                      title={reveal ? L.common.hide : L.common.show}
                      onclick={() => (reveal = !reveal)}
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="2.75" />
                        {#if reveal}<path d="M4 4l16 16" />{/if}
                      </svg>
                    </button>
                  </span>
                  {#if cfg.soloist_key_set}<button type="button" class="btn" onclick={cancelKey}>{L.settings.cancel}</button>{/if}
                  <!-- Primary only once there is something to save; a disabled accent fill reads muddy. -->
                  <button class="btn" class:primary={!!key.trim()} type="submit" disabled={busy || !key.trim() || key.trim() === cfg.soloist_key}>{L.settings.save}</button>
                </div>
              </form>
            {/if}
            {/if}
          </div>
        </div>
        {/if}
      </section>
      {/if}

      {#if onPage("look")}
      <section class="page" aria-label={L.settings.pages.look}>
        {#if q.trim()}<h2 class="t-section">{L.settings.pages.look}</h2>{/if}
        {#if shown.has("theme")}
        <div class="group" role="group" aria-labelledby="theme-label">
          <div class="group-head">
            <!-- No reset: a color scheme is a pick, none of them the default to go back to. -->
            <h3 class="t-group" id="theme-label">{L.settings.theme}</h3>
          </div>
          <div class="themes" role="radiogroup" aria-labelledby="theme-label">
            {#each THEMES as t}
              <button class="theme" role="radio" aria-checked={theme === t.id} onclick={() => setTheme(t.id)}>
                <span class="shot">
                  {@render mini(t.id === "dark" ? `dark ${PALETTES[darkPal].dark}` : `light ${PALETTES[lightPal].light}`)}
                  {#if t.id === "system"}{@render mini(`dark ${PALETTES[darkPal].dark} half`)}{/if}
                </span>
                <span class="theme-name">{t.name}</span>
              </button>
            {/each}
          </div>
        </div>
        <div class="group" role="group" aria-labelledby="palette-label">
          <div class="group-head">
            <h3 class="t-group" id="palette-label">{L.settings.palette}</h3>
          </div>
          <div class="palettes">
            {#each PALETTES as p, i}
              <!-- The card sets both modes; keyboard users have the discs. -->
              <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
              <div class="palette" onclick={() => { if (lightPal !== i) setLightPal(i); if (darkPal !== i) setDarkPal(i); }}>
                <span class="discs">
                  <button class="pick" aria-pressed={lightPal === i} aria-label={L.settings.paletteLight(p.colors[0])} onclick={(e) => { e.stopPropagation(); if (lightPal !== i) setLightPal(i); }}><span class="disc light {p.light}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg></span>{p.colors[0]}</button>
                  <button class="pick" aria-pressed={darkPal === i} aria-label={L.settings.paletteDark(p.colors[1])} onclick={(e) => { e.stopPropagation(); if (darkPal !== i) setDarkPal(i); }}><span class="disc {p.dark}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg></span>{p.colors[1]}</button>
                </span>
              </div>
            {/each}
          </div>
        </div>
        {/if}
        {#if any("accent", "contrast", "tint")}
        <div class="group" role="group" aria-label={L.settings.colors}>
          <h3 class="t-group">{L.settings.colors}</h3>
          <div class="card">
            {#if shown.has("accent")}
            <div class="row">
              <div class="label" id="accent-label">
                <span class="title">{L.settings.accent} <span class="dim">{coverColor ? L.settings.byCover : accentName}</span>{@render reset(coverColor || accent !== null, () => pick(null))}</span>
              </div>
              <div class="swatches" role="radiogroup" aria-labelledby="accent-label">
                <button
                  class="swatch cover" role="radio" aria-checked={coverColor} aria-label={L.settings.byCover} title={L.settings.byCover}
                  style:background-image={cover ? `var(--sphere), url("${cover}")` : null} onclick={() => setCoverColor(true)}
                >{#if !cover}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>{/if}</button>
                <span class="divider" aria-hidden="true"></span>
                {#each ACCENTS as a}
                  <button
                    class="swatch" role="radio" aria-checked={!coverColor && accent === a.color} aria-label={a.name} title={a.name}
                    style:--c={a.swatch} onclick={() => pick(a.color)}
                  ></button>
                {/each}
              </div>
            </div>
            {/if}
            {#if shown.has("contrast")}
            <div class="row">
              <div class="label">
                <span class="title"><label for="contrast">{L.settings.contrast}</label>{@render reset(contrast !== 0, () => setContrast(0))}</span>
                <label class="desc" for="contrast">{L.settings.contrastHint}</label>
              </div>
              <input id="contrast" class="switch" type="checkbox" role="switch" checked={contrast > 0} onchange={(e) => flip("contrast", e.currentTarget, (v) => v !== contrast > 0 && setContrast(v ? CONTRAST_ON : 0))} />
            </div>
            {/if}
            {#if shown.has("tint")}
            <div class="row">
              <div class="label">
                <span class="title"><label for="tint">{L.settings.tint}</label>{@render reset(tint !== 30, () => setTint(30))}</span>
                <label class="desc" for="tint">{L.settings.tintHint}</label>
              </div>
              {@render range("tint", tint, 100, 5, setTint)}
              <span class="num">{tint} %</span>
            </div>
            {/if}
          </div>
        </div>
        {/if}
        {#if any("glass", "glassUi")}
        <!-- Transparency (only under vibrancy): the window's (sidebar, page) and the layers floating over the page (the rest). -->
        <div class="group" role="group" aria-label={L.settings.transparency}>
          <h3 class="t-group">{L.settings.transparency}</h3>
          <div class="card">
            {#each [["glass", L.settings.window, L.settings.transparencyHint, glass, setGlass], ["glassUi", L.settings.glassUi, L.settings.glassUiHint, glassUi, setGlassUi]] as const as [id, name, hint, g, set]}
            {#if shown.has(id)}
            <div class="row">
              <div class="label">
                <span class="title"><label for={id}>{name}</label>{@render reset(g !== 35, () => set(35))}</span>
                <label class="desc" for={id}>{hint}</label>
              </div>
              {@render range(id, g, 100, 5, set)}
              <span class="num">{g} %</span>
            </div>
            {/if}
            {/each}
          </div>
        </div>
        {/if}
        {#if any("scale", "motion", "edge", "bars")}
        <div class="group" role="group" aria-label={L.settings.interface}>
          <h3 class="t-group">{L.settings.interface}</h3>
          <div class="card">
            {#if shown.has("scale")}
            <div class="row">
              <div class="label">
                <span class="title"><label for="ui-scale">{L.settings.scale}</label>{@render reset(scale !== 100, () => ((scaleAt = undefined), setScale(100)))}</span>
                <label class="desc" for="ui-scale">{L.settings.scaleHint}</label>
              </div>
              {@render range("ui-scale", scaleShown, SCALES.length - 1, 1, (v) => (scaleAt = v), `${SCALES[scaleShown]} %`, scaleDone)}
              <span class="num">{SCALES[scaleShown]} %</span>
            </div>
            {/if}
            {#if shown.has("motion")}
            <div class="row">
              <div class="label">
                <span class="title"><label for="motion">{L.settings.animations}</label>{@render reset(motion.ms !== MOTION_DEFAULT, () => setMotion(MOTION_DEFAULT))}</span>
                <span class="desc">{L.settings.animationsHint}</span>
              </div>
              <Select id="motion" value={motionAt} onchange={setMotion} options={[{ value: 0, name: L.settings.off }, { value: MOTION_DEFAULT, name: L.settings.speeds.normal }, { value: MOTION_MAX, name: L.settings.speeds.slow }]} />
            </div>
            {/if}
            {#if shown.has("edge")}
            <div class="row">
              <div class="label">
                <span class="title"><label for="edge">{L.settings.edge}</label>{@render reset(edge, () => setEdge(false))}</span>
                <label class="desc" for="edge">{L.settings.edgeHint}</label>
              </div>
              <input id="edge" class="switch" type="checkbox" role="switch" checked={edge} onchange={(e) => flip("edge", e.currentTarget, (v) => v !== edge && setEdge(v))} />
            </div>
            {/if}
            {#if shown.has("bars")}
            <div class="row">
              <div class="label">
                <span class="title"><label for="bars">{L.settings.bars}</label>{@render reset(!bars, () => setBars(true))}</span>
                <label class="desc" for="bars">{L.settings.barsHint}</label>
              </div>
              <input id="bars" class="switch" type="checkbox" role="switch" checked={bars} onchange={(e) => flip("bars", e.currentTarget, (v) => v !== bars && setBars(v))} />
            </div>
            {/if}
          </div>
        </div>
        {/if}
        {#if any("font", "textSize")}
        <div class="group" role="group" aria-label={L.settings.typography}>
          <h3 class="t-group">{L.settings.typography}</h3>
          <div class="card">
            {#if shown.has("font")}
            <div class="row">
              <div class="label"><span class="title"><label for="font">{L.settings.font}</label>{@render reset(typeLook.font !== TYPE_LOOK.font, () => setTypeLook({ font: TYPE_LOOK.font }))}</span></div>
              <!-- A saved font that's gone stays listed, so the select still names what's set. -->
              <Select id="font" search value={typeLook.font} onchange={(font) => setTypeLook({ font })}
                options={[{ value: "", name: L.settings.systemFont }, ...[...new Set([...fonts, typeLook.font])].filter(Boolean).map((f) => ({ value: f, name: f }))]} />
            </div>
            {/if}
            {#if shown.has("textSize")}
            <div class="row">
              <div class="label">
                <span class="title"><label for="text-size">{L.settings.textSize}</label>{@render reset(typeLook.size !== TYPE_LOOK.size, () => setTypeLook({ size: TYPE_LOOK.size }))}</span>
                <label class="desc" for="text-size">{L.settings.textSizeHint(TEXT_PX.def)}</label>
              </div>
              {@render range("text-size", typeLook.size - TEXT_PX.min, TEXT_PX.max - TEXT_PX.min, 1, (v) => setTypeLook({ size: TEXT_PX.min + v }), `${typeLook.size} px`)}
              <span class="num">{typeLook.size} px</span>
            </div>
            {/if}
          </div>
        </div>
        {/if}
      </section>
      {/if}

      {#if onPage("sidebar")}
      <section class="page" aria-label={L.settings.pages.sidebar}>
        {#if q.trim()}<h2 class="t-section">{L.settings.pages.sidebar}</h2>{/if}
        {#if any("sidebar", "sort", "density", "tag")}
        <div class="group" role="group" aria-label={L.settings.sbView}>
          <h3 class="t-group">{L.settings.sbView}</h3>
          <div class="card">
            {#if shown.has("sidebar")}
            <div class="row">
              <div class="label">
                <span class="title"><label for="lib-shown">{L.settings.showSidebar}</label>{@render reset(!libShown, () => setLibShown(true))}</span>
                <label class="desc" for="lib-shown">{L.settings.sidebarHint}</label>
              </div>
              <input id="lib-shown" class="switch" type="checkbox" role="switch" checked={libShown} onchange={(e) => flip("lib-shown", e.currentTarget, (v) => v !== libShown && setLibShown(v))} />
            </div>
            {/if}
            {#if shown.has("sort")}
            <div class="row" class:dim={!libShown} inert={!libShown}>
              <div class="label"><span class="title"><label for="lib-sort">{L.settings.sortSidebar}</label>{@render reset(libSort !== "added", () => setLibSort("added"))}</span></div>
              <Select id="lib-sort" label={L.settings.sortSidebar} value={libSort} options={Object.entries(L.library.sort).map(([value, name]) => ({ value: value as LibSort, name }))} onchange={setLibSort} />
            </div>
            {/if}
            {#if shown.has("density")}
            <div class="row" class:dim={!libShown} inert={!libShown}>
              <div class="label"><span class="title">{L.settings.rowSpacing}{@render reset(libDensity !== "regular", () => setLibDensity("regular"))}</span></div>
              {@render seg(L.settings.rowSpacing, DENSITIES.map((d) => [L.library[d], libDensity === d, () => setLibDensity(d)]))}
            </div>
            {/if}
            {#if shown.has("tag")}
            <div class="row" class:dim={!libShown} inert={!libShown}>
              <div class="label">
                <span class="title"><label for="lib-tag">{L.library.kindTag}</label>{@render reset(!libTag, () => setLibTag(true))}</span>
                <label class="desc" for="lib-tag">{L.library.kindTagHint}</label>
              </div>
              <input id="lib-tag" class="switch" type="checkbox" role="switch" checked={libTag} onchange={(e) => flip("lib-tag", e.currentTarget, (v) => v !== libTag && setLibTag(v))} />
            </div>
            {/if}
          </div>
        </div>
        {/if}
        {#if shown.has("own")}
        <div class="group" role="group" aria-label={L.settings.sbSections}>
          <h3 class="t-group">{L.settings.sbSections}</h3>
          <div class="card">
            <div class="row" class:dim={!libShown} inert={!libShown}>
              <div class="label">
                <span class="title"><label for="lib-own">{L.settings.splitOwn}</label>{@render reset(!libOwn, () => setLibOwn(true))}</span>
                <label class="desc" for="lib-own">{L.settings.splitOwnHint}</label>
              </div>
              <input id="lib-own" class="switch" type="checkbox" role="switch" checked={libOwn} onchange={(e) => flip("lib-own", e.currentTarget, (v) => v !== libOwn && setLibOwn(v))} />
            </div>
          </div>
        </div>
        {/if}
        {#if any("openNew", "dot", "holds")}
        <div class="group" role="group" aria-label={L.settings.sbPlaylists}>
          <h3 class="t-group">{L.settings.sbPlaylists}</h3>
          <div class="card">
            {#if shown.has("openNew")}
            <div class="row" class:dim={!libShown} inert={!libShown}>
              <div class="label">
                <span class="title"><label for="lib-open-new">{L.library.openNew}</label>{@render reset(!libOpenNew, () => setLibOpenNew(true))}</span>
                <label class="desc" for="lib-open-new">{L.library.openNewHint}</label>
              </div>
              <input id="lib-open-new" class="switch" type="checkbox" role="switch" checked={libOpenNew} onchange={(e) => flip("lib-open-new", e.currentTarget, (v) => v !== libOpenNew && setLibOpenNew(v))} />
            </div>
            {/if}
            {#if shown.has("dot")}
            <div class="row" class:dim={!libShown} inert={!libShown}>
              <div class="label">
                <span class="title"><label for="lib-dot">{L.library.showDot}</label>{@render reset(!libDot, () => setLibDot(true))}</span>
                <label class="desc" for="lib-dot">{L.library.showDotHint}</label>
              </div>
              <input id="lib-dot" class="switch" type="checkbox" role="switch" checked={libDot} onchange={(e) => flip("lib-dot", e.currentTarget, (v) => v !== libDot && setLibDot(v))} />
            </div>
            {/if}
            {#if shown.has("holds")}
            <div class="row" class:dim={!libShown} inert={!libShown}>
              <div class="label">
                <span class="title"><label for="lib-holds">{L.library.showHolds}</label>{@render reset(!libHolds, () => setLibHolds(true))}</span>
                <label class="desc" for="lib-holds">{L.library.showHoldsHint}</label>
              </div>
              <input id="lib-holds" class="switch" type="checkbox" role="switch" checked={libHolds} onchange={(e) => flip("lib-holds", e.currentTarget, (v) => v !== libHolds && setLibHolds(v))} />
            </div>
            {/if}
          </div>
        </div>
        {/if}
      </section>
      {/if}

      {#if onPage("home")}
      <section class="page" aria-label={L.settings.pages.home}>
        {#if q.trim()}<h2 class="t-section">{L.settings.pages.home}</h2>{/if}
        {#if any("shelves")}
        <div class="group" role="group" aria-label={L.settings.shelves}>
          <h3 class="t-group">{L.settings.shelves}</h3>
          <div class="card">
            {#if shown.has("shelves")}
            {@const shelves = shelvesOf(feed)}
            {@const picked = shelves.filter((s) => isPicked(s, shelfPicks)).map((s) => s.key)}
            <div class="row">
              <div class="label">
                <span class="title"><label for="home-shelves">{L.settings.shelves}</label>{@render reset(picked.length < shelves.length, () => shelves.forEach((s) => setShelf(s, true)))}</span>
                <span class="desc">{L.settings.shelvesHint}</span>
              </div>
              {#if shelves.length}
                <MultiSelect id="home-shelves" checked={picked} summary={L.settings.shelvesOf(picked.length, shelves.length)} options={shelves.map((s) => ({ value: s.key, name: s.name }))} toggle={(k) => { const s = shelves.find((s) => s.key === k); if (s) setShelf(s, !isPicked(s, shelfPicks)); }} />
              {:else}
                <span class="desc">{L.settings.shelvesEmpty}</span>
              {/if}
            </div>
            {/if}
          </div>
        </div>
        {/if}
        {#if any("homeAlign", "homeCols", "homeHush")}
        <div class="group" role="group" aria-label={L.settings.homeCards}>
          <h3 class="t-group">{L.settings.homeCards}</h3>
          <div class="card">
            {#if shown.has("homeAlign")}
            <div class="row">
              <div class="label"><span class="title">{L.settings.homeAlign}{@render reset(homeAlign !== "center", () => setHomeAlign("center"))}</span></div>
              {@render seg(L.settings.homeAlign, (["center", "left"] as const).map((a) => [L.settings.homeAligns[a], homeAlign === a, () => setHomeAlign(a)] as [string, boolean, () => void]))}
            </div>
            {/if}
            {#if shown.has("homeCols")}
            <!-- Bigger cards to the right: fewer per row (homeCols is cards added to a row). -->
            {@const cols = L.settings.homeColsSizes[3 - homeCols]}
            <div class="row">
              <div class="label"><span class="title"><label for="home-cols">{L.settings.homeCols}</label>{@render reset(homeCols !== 0, () => setHomeCols(0))}</span></div>
              {@render range("home-cols", 3 - homeCols, 6, 1, (v) => setHomeCols(3 - v), cols)}
              <span class="num">{cols}</span>
            </div>
            {/if}
            {#if shown.has("homeHush")}
            <div class="row">
              <div class="label">
                <span class="title"><label for="home-hush">{L.settings.homeHush}</label>{@render reset(homeHush, () => setHomeHush(false))}</span>
                <label class="desc" for="home-hush">{L.settings.homeHushHint}</label>
              </div>
              <input id="home-hush" class="switch" type="checkbox" role="switch" checked={homeHush} onchange={(e) => flip("home-hush", e.currentTarget, (v) => v !== homeHush && setHomeHush(v))} />
            </div>
            {/if}
          </div>
        </div>
        {/if}
      </section>
      {/if}

      {#if onPage("player")}
      <section class="page" aria-label={L.settings.pages.player}>
        {#if q.trim()}<h2 class="t-section">{L.settings.pages.player}</h2>{/if}
        {#if any("float", "align", "floatWidth")}
        <div class="group" role="group" aria-labelledby="player-label">
          <div class="group-head">
            <h3 class="t-group" id="player-label">{L.settings.position}</h3>
            {#if shown.has("float")}{@render reset(playerLook.float !== PLAYER_LOOK.float, () => setPlayerLook({ float: PLAYER_LOOK.float }))}{/if}
          </div>
          <!-- Where the player sits, on the miniature's body alone: docked under it, or floating over it. -->
          {#if shown.has("float")}
          <div class="themes two" role="radiogroup" aria-labelledby="player-label">
            {#each ["dock", "float"] as const as m}
              <button class="theme" role="radio" aria-checked={(playerLook.float ? "float" : "dock") === m} onclick={() => setPlayerLook({ float: m === "float" })}>
                <span class="shot">{@render mini({ dock: "auto solo", float: "auto solo float" }[m])}</span>
                <span class="theme-name">{{ dock: L.settings.docked, float: L.settings.float }[m]}</span>
              </button>
            {/each}
          </div>
          {/if}
          {#if shown.has("align") || shown.has("floatWidth")}
          <!-- Floating's own: refine it, dimmed and out of reach while docked. -->
          <div class="card">
            {#if shown.has("align")}
            <div class="row" class:dim={!playerLook.float} inert={!playerLook.float}>
              <div class="label"><span class="title">{L.settings.align}{@render reset(playerLook.align !== PLAYER_LOOK.align, () => setPlayerLook({ align: PLAYER_LOOK.align }))}</span></div>
              {@render seg(L.settings.align, (["left", "center", "right"] as const).map((a) => [L.settings.aligns[a], playerLook.align === a, () => setPlayerLook({ align: a })] as [string, boolean, () => void]))}
            </div>
            {/if}
            {#if shown.has("floatWidth")}
            <!-- From the narrowest the buttons allow (Minimum) by 40 px to the body's whole width less its gutters (Maximum, 0). -->
            {@const lo = Math.max(FLOAT_WIDTHS[0], floatLow)}
            {@const n = Math.max(1, Math.ceil((floatHigh - lo) / 40))}
            {@const pxText = !playerLook.width ? L.settings.floatMax : playerLook.width <= lo ? L.settings.floatMin : L.settings.px(playerLook.width)}
            <div class="row" class:dim={!playerLook.float} inert={!playerLook.float}>
              <div class="label">
                <span class="title">{L.settings.floatWidth}{@render reset(playerLook.fit !== PLAYER_LOOK.fit, () => setPlayerLook({ fit: PLAYER_LOOK.fit }))}</span>
                <span class="desc">{L.settings.floatWidthHint}</span>
              </div>
              {@render seg(L.settings.floatWidth, (["auto", "fixed"] as const).map((f) => [L.settings.floatWidths[f], playerLook.fit === f, () => setPlayerLook({ fit: f })] as [string, boolean, () => void]))}
            </div>
            <div class="row sub" class:dim={!playerLook.float || playerLook.fit !== "fixed"} inert={!playerLook.float || playerLook.fit !== "fixed"}>
              <div class="label"><span class="title"><label for="float-width">{L.settings.floatPx}</label>{@render reset(playerLook.width !== PLAYER_LOOK.width, () => setPlayerLook({ width: PLAYER_LOOK.width }))}</span></div>
              {@render range("float-width", !playerLook.width ? n : Math.min(n - 1, Math.max(0, Math.round((playerLook.width - lo) / 40))), n, 1, (i) => setPlayerLook({ width: i === n ? 0 : lo + i * 40 }), pxText)}
              <span class="num">{pxText}</span>
            </div>
            {/if}
          </div>
          {/if}
        </div>
        {/if}
        <!-- What the bar shows: its size, which buttons, the album line, the time left. -->
        {#if any("size", "buttons", "album", "time")}
        <div class="group" role="group" aria-label={L.settings.look}>
          <h3 class="t-group">{L.settings.look}</h3>
          <div class="card">
            {#if shown.has("size")}
            <div class="row">
              <div class="label"><span class="title">{L.settings.size}{@render reset(playerLook.size !== PLAYER_LOOK.size, () => setPlayerLook({ size: PLAYER_LOOK.size }))}</span></div>
              {@render seg(L.settings.size, [
                [L.settings.small, playerLook.size === "small", () => setPlayerLook({ size: "small" })],
                [L.settings.normal, playerLook.size === "normal", () => setPlayerLook({ size: "normal" })],
                [L.settings.large, playerLook.size === "large", () => setPlayerLook({ size: "large" })],
              ])}
            </div>
            {/if}
            {#if shown.has("buttons")}
            <div class="row">
              <div class="label">
                <span class="title"><label for="player-buttons">{L.settings.buttons}</label>{@render reset(playerLook.hide.length > 0, () => setPlayerLook({ hide: [] }))}</span>
                <span class="desc">{L.settings.buttonsHint}</span>
              </div>
              <MultiSelect id="player-buttons" checked={buttonsOn} summary={L.settings.buttonsOf(buttonsOn.length, PLAYER_BUTTONS.length)} options={PLAYER_BUTTONS.map((b) => ({ value: b, name: L.settings.buttonNames[b] }))} toggle={flipButton} />
            </div>
            {/if}
            {#if shown.has("album")}
            <div class="row">
              <div class="label"><span class="title">{L.settings.album}{@render reset(playerLook.album !== PLAYER_LOOK.album || playerLook.year !== PLAYER_LOOK.year, () => setPlayerLook({ album: PLAYER_LOOK.album, year: PLAYER_LOOK.year }))}</span></div>
              {@render seg(L.settings.album, [
                [L.settings.hideAlbum, albumAt === 0, () => setPlayerLook({ album: false })],
                [L.settings.albumName, albumAt === 1, () => setPlayerLook({ album: true, year: false })],
                [L.settings.albumYear, albumAt === 2, () => setPlayerLook({ album: true, year: true })],
              ])}
            </div>
            {/if}
            {#if shown.has("time")}
            <div class="row">
              <div class="label">
                <span class="title"><label for="time-left">{L.settings.timeLeft}</label>{@render reset(playerLook.left !== PLAYER_LOOK.left, () => setPlayerLook({ left: PLAYER_LOOK.left }))}</span>
                <label class="desc" for="time-left">{L.settings.timeHint}</label>
              </div>
              <input id="time-left" class="switch" type="checkbox" role="switch" checked={playerLook.left} onchange={(e) => flip("time-left", e.currentTarget, (v) => v !== playerLook.left && setPlayerLook({ left: v }))} />
            </div>
            {/if}
          </div>
        </div>
        {/if}
        <!-- Jumping, then volume: each its step and the keys that use it, together. -->
        {#if any("seekStep", "keys")}
        <div class="group" role="group" aria-label={L.settings.jumpGroup}>
          <h3 class="t-group">{L.settings.jumpGroup}</h3>
          <div class="card">
            {#if shown.has("seekStep")}
            <div class="row">
              <div class="label">
                <span class="title"><label for="seek-step">{L.settings.step}</label>{@render reset(playerLook.seekStep !== PLAYER_LOOK.seekStep, () => setPlayerLook({ seekStep: PLAYER_LOOK.seekStep }))}</span>
                <label class="desc" for="seek-step">{L.settings.seekStepHint}</label>
              </div>
              {@render range("seek-step", playerLook.seekStep - SEEK_STEPS[0], SEEK_STEPS[1] - SEEK_STEPS[0], 1, (i) => setPlayerLook({ seekStep: SEEK_STEPS[0] + i }), L.settings.secs(playerLook.seekStep))}
              <span class="num">{L.settings.secs(playerLook.seekStep)}</span>
            </div>
            {/if}
            {#if shown.has("keys")}{#each JUMP_KEYS as a}{@render keyRow(a)}{/each}{/if}
          </div>
        </div>
        {/if}
        {#if any("volStep", "keys")}
        <div class="group" role="group" aria-label={L.settings.volGroup}>
          <h3 class="t-group">{L.settings.volGroup}</h3>
          <div class="card">
            {#if shown.has("volStep")}
            <div class="row">
              <div class="label">
                <span class="title"><label for="vol-step">{L.settings.step}</label>{@render reset(playerLook.volStep !== PLAYER_LOOK.volStep, () => setPlayerLook({ volStep: PLAYER_LOOK.volStep }))}</span>
                <label class="desc" for="vol-step">{L.settings.volStepHint}</label>
              </div>
              {@render range("vol-step", playerLook.volStep - VOL_STEPS[0], VOL_STEPS[1] - VOL_STEPS[0], 1, (i) => setPlayerLook({ volStep: VOL_STEPS[0] + i }), L.settings.pct(playerLook.volStep))}
              <span class="num">{L.settings.pct(playerLook.volStep)}</span>
            </div>
            {/if}
            {#if shown.has("keys")}{#each VOL_KEYS as a}{@render keyRow(a)}{/each}{/if}
          </div>
        </div>
        {/if}
        <!-- The rest of the keys; the jump and volume ones sit with their steps above. -->
        {#if shown.has("keys")}
        <div class="group" role="group" aria-labelledby="keys-label">
          <div class="group-head">
            <h3 class="t-group" id="keys-label">{L.settings.keys}</h3>
            {@render reset(keysChanged, () => ACTIONS.forEach((a) => setKey(a, KEYS_DEFAULT[a])))}
          </div>
          <!-- Info, not a shortcut to set: Option/Alt held shows every control's shortcut (tip.ts hint mode). -->
          <p class="note info">{L.settings.showKeys[0]}<span class="kbd">{MAC ? "⌥" : "Alt"}</span>{L.settings.showKeys[1]}</p>
          <div class="card">
            {#each PLAY_KEYS as a, i}{@render keyRow(a, i === 0 ? L.settings.keysHint : undefined)}{/each}
          </div>
        </div>
        {/if}
      </section>
      {/if}

      {#if onPage("queue")}
      <section class="page" aria-label={L.settings.pages.queue}>
        {#if q.trim()}<h2 class="t-section">{L.settings.pages.queue}</h2>{/if}
        {#if any("queueTrueShuffle", "queueAutoplay", "queuePersist", "queueResume")}
        <div class="group" role="group" aria-label={L.settings.queueGroup}>
          <h3 class="t-group">{L.settings.queueGroup}</h3>
          <div class="card">
            {#each QUEUE_SWITCHES as [row, k, title, hint, sub] (row)}
            {#if shown.has(row)}
            {@const off = !!sub && !queue.settings.persist}
            <div class="row" class:sub class:dim={off} inert={off}>
              <div class="label">
                <span class="title"><label for="q-{k}">{title}</label>{@render reset(queue.settings[k] !== QUEUE_DEFAULTS[k], () => setQ(k, QUEUE_DEFAULTS[k]))}</span>
                <label class="desc" for="q-{k}">{hint}</label>
              </div>
              <input id="q-{k}" class="switch" type="checkbox" role="switch" checked={queue.settings[k]} onchange={(e) => flip(`q-${k}`, e.currentTarget, (v) => v !== queue.settings[k] && setQ(k, v))} />
            </div>
            {/if}
            {/each}
          </div>
        </div>
        {/if}
        {#if any("historyDays", "historyClear")}
        <div class="group" role="group" aria-label={L.settings.historyGroup}>
          <h3 class="t-group">{L.settings.historyGroup}</h3>
          <div class="card">
            {#if shown.has("historyDays")}
            <div class="row">
              <div class="label">
                <span class="title"><label for="history-days">{L.settings.historyDays}</label>{@render reset(queue.settings.historyDays !== QUEUE_DEFAULTS.historyDays, () => setQueueSettings({ historyDays: QUEUE_DEFAULTS.historyDays }))}</span>
                <span class="desc">{queue.historyStats.count ? L.history.countAndSize(queue.historyStats.count, L.history.bytes(queue.historyStats.bytes)) : L.settings.historyDaysHint}</span>
              </div>
              <Select id="history-days" value={queue.settings.historyDays} options={HISTORY_DAYS_OPTIONS.map((n) => ({ value: n as number, name: L.settings.historyDaysOf(n) }))} onchange={(historyDays) => setQueueSettings({ historyDays })} />
            </div>
            {/if}
            {#if shown.has("historyClear")}
            <div class="row">
              <div class="label">
                <span class="title">{L.settings.historyClear}</span>
                <span class="desc" role="status">{queue.historyUndo ? L.history.cleared(queue.historyUndo) : L.settings.historyClearHint}</span>
              </div>
              {#if queue.historyUndo}
                <button class="btn" onclick={undoClearHistory}>{L.history.undo}</button>
              {:else}
                <button class="btn" disabled={!queue.historyStats.count} onclick={clearHistory}>{L.history.clear}</button>
              {/if}
            </div>
            {/if}
          </div>
        </div>
        {/if}
      </section>
      {/if}

      {#if onPage("visualizer")}
      <section class="page" aria-label={L.settings.pages.visualizer}>
        {#if q.trim()}<h2 class="t-section">{L.settings.pages.visualizer} <span class="badge">{L.settings.betaBadge}</span></h2>{/if}
        {#if any("beatTap", "beatFocus", "beatLive")}
        <div class="group" role="group" aria-label={L.settings.pages.general}>
          <h3 class="t-group">{L.settings.pages.general}</h3>
          <div class="card">
            {#if shown.has("beatTap")}
            <div class="row">
              <div class="label">
                <span class="title"><label for="beat-tap">{L.settings.beatTap}</label>{@render reset(motion.tap, () => setBeatTap(false))}</span>
                <label class="desc" for="beat-tap">{L.settings.beatTapHint}</label>
              </div>
              <input id="beat-tap" class="switch" type="checkbox" role="switch" checked={motion.tap} onchange={(e) => flip("beat-tap", e.currentTarget, (v) => v !== motion.tap && setBeatTap(v))} />
            </div>
            {/if}
            {#if shown.has("beatFocus")}
            <div class="row sub" class:dim={!motion.tap} inert={!motion.tap}>
              <div class="label">
                <span class="title"><label for="beat-focus">{L.settings.beatFocus}</label>{@render reset(!motion.focusOnly, () => setBeatFocus(true))}</span>
                <label class="desc" for="beat-focus">{L.settings.beatFocusHint}</label>
              </div>
              <input id="beat-focus" class="switch" type="checkbox" role="switch" checked={motion.focusOnly} onchange={(e) => flip("beat-focus", e.currentTarget, (v) => v !== motion.focusOnly && setBeatFocus(v))} />
            </div>
            {/if}
            {#if shown.has("beatLive")}
            <div class="row">
              <div class="label">
                <span class="title"><label for="beat-live">{L.settings.beatLive}</label>{@render reset(motion.live !== LIVE_DEFAULT, () => setBeatLive(LIVE_DEFAULT))}</span>
                <label class="desc" for="beat-live">{L.settings.beatLiveHint(LIVE_DEFAULT)}</label>
              </div>
              {@render range("beat-live", motion.live, 100, 5, setBeatLive, String(motion.live))}
              <span class="num">{motion.live}</span>
            </div>
            {/if}
          </div>
        </div>
        {/if}
        {#if any("vizFps", "vizFish", "vizSolid")}
        <div class="group" role="group" aria-label={L.settings.vizFull}>
          <h3 class="t-group">{L.settings.vizFull}</h3>
          <div class="card">
            {#if shown.has("vizFps")}
            <div class="row">
              <div class="label">
                <span class="title"><label for="viz-fps">{L.settings.vizFps}</label>{@render reset(motion.vizFps !== 60, () => setVizFps(60))}</span>
                <label class="desc" for="viz-fps">{L.settings.vizFpsHint}</label>
              </div>
              {@render range("viz-fps", VIZ_FPS.indexOf(motion.vizFps), VIZ_FPS.length - 1, 1, (i) => setVizFps(VIZ_FPS[i]), L.settings.fps(motion.vizFps))}
              <span class="num">{L.settings.fps(motion.vizFps)}</span>
            </div>
            {/if}
            {#if shown.has("vizFish")}
            <div class="row">
              <div class="label">
                <span class="title"><label for="viz-fish">{L.settings.vizFish}</label>{@render reset(!motion.vizFish, () => setVizFish(true))}</span>
                <label class="desc" for="viz-fish">{L.settings.vizFishHint}</label>
              </div>
              <input id="viz-fish" class="switch" type="checkbox" role="switch" checked={motion.vizFish} onchange={(e) => flip("viz-fish", e.currentTarget, (v) => v !== motion.vizFish && setVizFish(v))} />
            </div>
            {/if}
            {#if shown.has("vizSolid")}
            <div class="row" class:dim={!vibrancy || !pageGlass} inert={!vibrancy || !pageGlass}>
              <div class="label">
                <span class="title"><label for="viz-solid">{L.settings.vizSolid}</label>{@render reset(vizSolid, () => setVizSolid(false))}</span>
                <label class="desc" for="viz-solid">{L.settings.vizSolidHint}</label>
              </div>
              <input id="viz-solid" class="switch" type="checkbox" role="switch" checked={vizSolid} onchange={(e) => flip("viz-solid", e.currentTarget, (v) => v !== vizSolid && setVizSolid(v))} />
            </div>
            {/if}
          </div>
        </div>
        {/if}
        {#if any("eqFps")}
        <div class="group" role="group" aria-label={L.settings.vizMarker}>
          <h3 class="t-group">{L.settings.vizMarker}</h3>
          <div class="card">
            {#if shown.has("eqFps")}
            <div class="row">
              <div class="label">
                <span class="title">{L.settings.vizFps}{@render reset(motion.eqFps !== 60, () => setEqFps(60))}</span>
                <span class="desc">{L.settings.eqFpsHint}</span>
              </div>
              {@render seg(L.settings.eqFpsLabel, EQ_FPS.map((n) => [L.settings.fps(n), motion.eqFps === n, () => setEqFps(n)]))}
            </div>
            {/if}
          </div>
        </div>
        {/if}
      </section>
      {/if}

      {#if onPage("ignored")}
      <section class="page" aria-label={L.settings.pages.ignored}>
        {#if q.trim()}<h2 class="t-section">{L.settings.pages.ignored}</h2>{/if}
        {#if shown.has("ignoredPick")}
        <div class="group" role="group" aria-label={L.settings.playback}>
          <div class="card">
            <div class="row">
              <div class="label">
                <span class="title"><label for="ignored-pick">{L.settings.ignoredPick}</label>{@render reset(!ignored.pick, () => setIgnoredPick(true))}</span>
                <label class="desc" for="ignored-pick">{L.settings.ignoredPickHint}</label>
              </div>
              <input id="ignored-pick" class="switch" type="checkbox" role="switch" checked={ignored.pick} onchange={(e) => flip("ignored-pick", e.currentTarget, (v) => v !== ignored.pick && setIgnoredPick(v))} />
            </div>
          </div>
        </div>
        {/if}
        {#if shown.has("ignored")}
        <div class="group" role="group" aria-label={L.settings.ignoredArtists}>
          <h3 class="t-group">{L.settings.ignoredArtists}</h3>
          <div class="card">
            {#each Object.entries(ignored.by) as [uri, a] (uri)}
            <div class="row">
              {#if a.image}<img class="avatar" src={a.image} alt="" />{:else}<span class="avatar" aria-hidden="true">{(a.name || "?")[0].toUpperCase()}</span>{/if}
              <div class="label"><span class="title">{a.name}</span></div>
              {@render seg(L.settings.ignoredWhich(a.name), [
                [L.settings.ignoredOwn, !a.any, () => setIgnored(uri, { ...a, any: false })],
                [L.settings.ignoredAny, a.any, () => setIgnored(uri, { ...a, any: true })],
              ])}
              <button class="btn" aria-label={L.settings.unignoreLabel(a.name)} onclick={() => setIgnored(uri, null)}>{L.settings.unignore}</button>
            </div>
            {:else}
            <div class="row"><div class="label"><span class="desc">{L.settings.ignoredNone}</span></div></div>
            {/each}
          </div>
          <p class="note">{L.settings.ignoredNote}</p>
        </div>
        {/if}
      </section>
      {/if}

      {#if onPage("openInLowkey")}
      <section class="page" aria-label={L.settings.pages.openInLowkey}>
        {#if q.trim()}<h2 class="t-section">{L.settings.pages.openInLowkey}</h2>{/if}
        <div class="group" role="group" aria-label={L.settings.openInLowkeyGroup}>
          <div class="card">
            <div class="row">
              <div class="label">
                <span class="title"><label for="open-in-lowkey">{L.settings.openInLowkey}</label>{@render reset(openInLowkey, () => setOpenInLowkey(false))}</span>
                <label class="desc" for="open-in-lowkey">{L.settings.openInLowkeyHint}</label>
              </div>
              <input id="open-in-lowkey" class="switch" type="checkbox" role="switch" checked={openInLowkey} onchange={(e) => flip("open-in-lowkey", e.currentTarget, (v) => v !== openInLowkey && setOpenInLowkey(v))} />
            </div>
          </div>
        </div>
        {#if !q.trim()}
        <div class="group" role="group" aria-label={L.settings.openInLowkeyHow}>
          <h3 class="t-group">{L.settings.openInLowkeyHow}</h3>
          <div class="card">
            {#each L.settings.openInLowkeySteps as step, i (i)}
            <div class="row step-row">
              <span class="step-n" aria-hidden="true">{i + 1}</span>
              <div class="label">
                <span class="title">{step.title}</span>
                <span class="desc">{step.desc}</span>
                {#if i === 1}
                <div class="url-bar">
                  <span class="code url-ex"><span class="pfx">{L.settings.openInLowkeyPrefix}</span>{L.settings.openInLowkeySample}</span>
                  <button type="button" class="btn" onclick={copyPrefix}>{prefixCopied ? L.player.copied : L.settings.openInLowkeyCopy}</button>
                </div>
                {/if}
              </div>
            </div>
            {/each}
          </div>
        </div>
        {/if}
      </section>
      {/if}

      {#if onPage("about")}
      <section class="page" aria-label={L.settings.pages.about}>
        {#if q.trim()}<h2 class="t-section">{L.settings.pages.about}</h2>{/if}
        {#if shown.has("app")}
        <!-- No card: the app's mark without its tile (Lowkey.icon's layers, per theme as in icon.json), name, one line and the copyright, centred. -->
        <div class="about">
          <svg class="logo" viewBox="112 176 800 672" aria-hidden="true">
            <defs>
              <linearGradient id="ql-sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="sun-a" /><stop offset="1" class="sun-b" /></linearGradient>
              <mask id="ql-cut"><rect x="-200" y="-200" width="1424" height="1424" fill="#fff" /><g fill="#000"><rect y="486" width="1024" height="8" /><rect y="522" width="1024" height="12" /><rect y="558" width="1024" height="16" /></g></mask>
              <clipPath id="ql-up"><rect width="1024" height="586" /></clipPath>
            </defs>
            <g transform="translate(512 512) scale(1.25) translate(-512 -497)">
              <circle cx="512" cy="470" r="230" fill="url(#ql-sun)" mask="url(#ql-cut)" clip-path="url(#ql-up)" />
              <rect x="200" y="596" width="624" height="18" rx="9" fill="#5e6ad2" />
              <g class="refl">
                <rect x="330" y="644" width="364" height="14" rx="7" opacity=".6" /><rect x="380" y="682" width="264" height="12" rx="6" opacity=".42" />
                <rect x="430" y="716" width="164" height="10" rx="5" opacity=".28" /><rect x="470" y="746" width="84" height="8" rx="4" opacity=".16" />
              </g>
            </g>
          </svg>
          <!-- The name as in the sidebar (spaced capitals), the tagline, the promises as one quiet line. -->
          <h3 class="name"><span class="wordmark">lowkey</span></h3>
          <p class="desc">{L.settings.tagline}</p>
          <ul class="pillars">{#each L.settings.pillars as p}<li>{p}</li>{/each}</ul>
          <p class="fine">
            © 2026 <button class="link" onclick={() => openUrl("https://github.com/whynoctlx/")}>whynoctlx</button>.
            {L.settings.unofficial}
          </p>
          <p class="legal">
            <button class="link" onclick={() => openUrl(PRIVACY_URL)}>{L.settings.privacy}</button>
            <span class="sep" aria-hidden="true">·</span>
            <button class="link" onclick={() => openUrl(TERMS_URL)}>{L.settings.terms}</button>
          </p>
        </div>
        {/if}
        {#if shown.has("update")}
        <div class="group" role="group" aria-label={L.settings.updates}>
          <h3 class="t-group">{L.settings.updates}</h3>
          <div class="card">
            <div class="row">
              <!-- The versions large: this one, and with an update, an arrow to the new one and its accent "New" mark.
                   Under them one line: what happens next, or the check's error in --danger. -->
              <div class="label">
                <span class="vers">
                  <span class="now">{cfg.version || "—"}</span>
                  {#if update}
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                    <span class="next">{update}</span>
                    <span class="badge">{L.settings.newBadge}</span>
                  {/if}
                </span>
                <span class="desc" class:err={!!updateError}>
                  {updateError ||
                    (update ? (import.meta.env.DEV ? L.settings.devAvailable : L.settings.downloaded) : latest ? L.settings.latest : L.settings.auto)}
                </span>
              </div>
              {#if update}
                {#if !import.meta.env.DEV}<button class="btn primary" onclick={installUpdate}>{L.settings.restartUpdate}</button>{/if}
              {:else}
                <button class="btn" disabled={checking} onclick={check}>{checking ? L.settings.checking : latest ? L.settings.upToDate : L.settings.check}</button>
              {/if}
            </div>
          </div>
        </div>
        {/if}
        {#if shown.has("links")}
        <div class="group" role="group" aria-label={L.settings.links}>
          <h3 class="t-group">{L.settings.links}</h3>
          <div class="card">
            {#each SITES as url, i (url)}
              {@render out(i ? L.settings.mirror(i) : L.settings.website, new URL(url).host, url)}
            {/each}
            {@render out(L.settings.github, L.settings.githubHint, REPO)}
          </div>
        </div>
        <div class="group" role="group" aria-label={L.settings.inspired}>
          <h3 class="t-group">{L.settings.inspired}</h3>
          <div class="card">
            {#each L.settings.inspirations as p (p.url)}
              {@render out(p.name, p.what, p.url)}
            {/each}
          </div>
        </div>
        {/if}
        {#if shown.has("credits")}
        <div class="group" role="group" aria-label={L.settings.credits}>
          <h3 class="t-group">{L.settings.credits}</h3>
          <p class="group-hint">{L.settings.creditsHint}</p>
          <div class="card">
            {@render out(L.settings.soloist.name, L.settings.soloist.what, L.settings.soloist.url)}
            {#each L.settings.projects as p (p.name)}
              {@render out(p.name, `${p.what} · ${p.license}`, p.url)}
            {/each}
          </div>
        </div>
        {/if}
      </section>
      {/if}
    </div>
  </div>
</article>

<style>
  /* The pages in a sidebar beside the open one, built like the window: search and the page rows like the library's,
     the page under its title bar. During setup it fills the window (the sidebar on the glass, the page a rounded
     --panel in a frame); the dialog is the same, its pages on the sheet's see-through --glass-panel. */
  .settings { display: grid; grid-template-columns: auto minmax(0, 1fr); height: 100%; min-height: 0; container-type: inline-size; }
  .settings:not(.in-sheet) { position: fixed; inset: 0; background: var(--chrome); }

  .rail { display: flex; flex-direction: column; gap: var(--sp-2); width: 200px; padding: var(--sp-3) var(--sp-2); box-sizing: border-box; overflow-y: auto; }
  .settings:not(.in-sheet) .rail { padding-top: calc(var(--top-h) + var(--sp-2)); }
  /* Search is the library's: a borderless row (lens, placeholder, its ⌘F keycap, a clear cross once filled), --hover under the pointer, --active while typing. */
  .find { display: flex; align-items: center; gap: var(--sp-2); height: var(--ctl-h); padding: 0 var(--sp-2); border-radius: var(--r-2); color: var(--fg-3); transition: background var(--m-2) var(--ease), color var(--m-2) var(--ease); }
  .find:hover { background: var(--hover); }
  .find:focus-within { background: var(--active); color: var(--fg-2); }
  .find svg { width: 16px; height: 16px; flex: none; }
  .find .clear { flex: none; display: grid; place-items: center; width: calc(var(--ctl-h) - var(--sp-2)); height: calc(var(--ctl-h) - var(--sp-2)); margin-right: calc(var(--sp-1) * -1); padding: 0; border-radius: var(--r-1); color: var(--fg-3); }
  .find .clear svg { width: 12px; height: 12px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }
  .find input { flex: 1; min-width: 0; width: auto; font: inherit; color: var(--fg); height: 100%; padding: 0; border: none; box-shadow: none; background: none; outline: none; }
  .find input:focus { box-shadow: none; background: none; }
  .find input::-webkit-search-cancel-button { display: none; }
  .find .kbd { transition: opacity var(--m-2) var(--ease); }
  .find:focus-within .kbd, .find:has(input:not(:placeholder-shown)) .kbd { opacity: 0; }
  /* Rows like the library's: --fg-2 with a --fg-3 glyph, .hl under the pointer, the open page the selected-row --active
     fill with --fg text and glyph. While searching none is open. */
  .pages { display: flex; flex-direction: column; gap: var(--sp-0); }
  /* A group is parted by space alone (no hairline), its label, if any, over its rows. */
  .pg-group { padding: var(--sp-6) var(--sp-2) var(--sp-2); }
  /* General and Appearance lead without a label, as far under the search as a first label would stand. */
  .pages { padding-top: var(--sp-3); }
  .pg { position: relative; display: flex; align-items: center; gap: var(--sp-3); height: var(--row-h); padding: 0 var(--sp-2); border-radius: var(--r-2); text-align: left; color: var(--fg-2); font-weight: 500; }
  .pg svg { width: 16px; height: 16px; color: var(--fg-3); }
  .pg[aria-current], .pg[aria-current]:hover { background: var(--active); box-shadow: none; color: var(--fg); }
  .pg[aria-current] svg { color: var(--fg); }
  .pg-name { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .dot { flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--danger); }
  .none { margin: 0; color: var(--fg-3); }

  /* The page: a rounded panel in the frame, its title bar the path (Settings / page) and close. */
  .pane {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    min-width: 0;
    min-height: 0;
    margin: var(--sp-1) var(--sp-1) var(--sp-1) 0;
    border-radius: var(--r-3);
    /* The page background setting, as on the main window's body (--ground: tinted, glass, black). */
    background: var(--ground);
    box-shadow: 0 0 0 0.5px var(--border);
    overflow: hidden;
  }
  .bar { display: flex; align-items: center; justify-content: space-between; gap: var(--sp-3); height: calc(var(--ctl-h) + 2 * var(--sp-3)); padding: 0 var(--sp-3) 0 var(--gutter); box-sizing: border-box; }
  /* In the dialog the page sits in the glass like the app's body in the window: inset by the frame, rounded, no
     hairline (beside the dialog's edge it read as a second, glinting rim). Edge to edge it meets the dialog's top and
     right edges there, its top-right corner square, as the body does. */
  .settings.in-sheet .pane { box-shadow: none; }
  :global(html.edge) .settings.in-sheet .pane { margin: 0 0 var(--sp-1) 0; border-radius: var(--r-3) 0 var(--r-3) var(--r-3); }
  .settings:not(.in-sheet) .bar { height: calc(var(--top-h) - var(--sp-1)); }
  .path-nav { display: flex; align-items: center; gap: var(--sp-2); min-width: 0; color: var(--fg-2); white-space: nowrap; }
  .path-nav strong { font-weight: 600; color: var(--fg); }
  .slash { color: var(--fg-3); }
  .body { overflow-y: auto; padding: var(--sp-4) var(--gutter) var(--sp-7); }
  /* The scroll edges: content fades to clear under the bar (inside the top padding) and at the bottom (AGENTS.md). */
  .body {
    -webkit-mask: var(--bar-keep), linear-gradient(#000 calc(100% - var(--fade-end)), transparent);
    mask: var(--bar-keep), linear-gradient(#000 calc(100% - var(--fade-end)), transparent);
  }
  .body > * { max-width: 680px; margin-inline: auto; }

  /* A page: .t-group-titled cards one under another; while searching each page's matches sit under its .t-section name. */
  .page + .page { margin-top: var(--sp-7); }
  .page > .t-section { margin: 0 0 var(--sp-4); }
  form { margin: 0; }
  .row {
    display: flex;
    align-items: center;
    gap: var(--sp-3);
    min-height: var(--set-row);
    padding: var(--sp-3) 0;
    box-sizing: border-box;
  }
  .row { position: relative; }
  .row + .row::before { content: ""; position: absolute; top: 0; left: 0; right: 0; border-top: 1px solid var(--border); }
  .row.stack { flex-direction: column; align-items: stretch; }
  /* A sub-setting (.sub): part of the row above (it refines it; always shown, dimmed and out of reach while that one is off), so no hairline between
     them; it hangs under it, indented on a hairline rail down its own height. */
  .row.sub { padding: 0 0 var(--sp-3) var(--sp-4); }
  .row + .row.sub::before { top: 0; bottom: var(--sp-3); right: auto; border-top: none; border-left: 1px solid var(--border); }
  /* Sub-rows in a row share one rail: it runs on to the next. */
  .row + .row.sub:has(+ .row.sub)::before { bottom: 0; }
  /* A setting that does nothing now (the sidebar's, while it is hidden): dimmed and out of reach, still in place. */
  .row > * { transition: opacity var(--m-2) var(--ease); }
  .row.dim > * { opacity: 0.4; }
  .group + .group { margin-top: var(--sp-6); }
  .group > .t-group { margin: 0 0 var(--sp-2); }
  /* A note that holds for the whole card, under it. */
  .note { margin: var(--sp-2) 0 0; color: var(--fg-3); font-size: var(--meta-fs); }
  /* Info over a card (under its group title), not under it. */
  .note.info { margin: 0 0 var(--sp-2); }

  .label { display: flex; flex-direction: column; gap: var(--sp-0); min-width: 0; flex: 1; margin-right: var(--sp-5); }
  .title { font-weight: 500; color: var(--fg); }
  /* The mark a switch is about, shown beside its name (and kept while it is off). */
  .title .explicit { vertical-align: middle; margin-left: var(--sp-1); }
  .avatar { flex: none; display: grid; place-items: center; width: var(--lib-art); height: var(--lib-art); border-radius: 50%; background: var(--active); color: var(--fg-2); font-weight: 600; }
  img.avatar { object-fit: cover; background: var(--active); }
  /* Spotify Connect's mark, in the avatar's slot so both rows line up; accent once paired. */
  .avatar.device { border-radius: var(--r-2); color: var(--fg-3); }
  .avatar.device svg { width: 55%; height: 55%; fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }
  .avatar.device.ok { background: color-mix(in srgb, var(--accent) 14%, transparent); color: var(--accent); }
  .dim { margin-left: var(--sp-1); color: var(--fg-3); font-weight: 400; }
  .desc { color: var(--fg-3); font-size: var(--meta-fs); }
  /* Revert to default: a faint glyph (--fg-3 at half strength, --fg under the pointer via .ic) right after the name, on its line (one line high), not a control-sized button.
     The name is its own <label> so the button isn't inside one. */
  /* font: inherit, so 1lh is the name's own line and the line keeps its height. */
  .reset { display: inline-grid; vertical-align: top; place-items: center; width: 1lh; height: 1lh; margin-left: var(--sp-1); padding: 0; border: none; border-radius: var(--r-1); background: none; font: inherit; color: color-mix(in srgb, var(--fg-3) 55%, transparent); }
  .reset { opacity: 0; visibility: hidden; transition: opacity var(--m-2) var(--ease), visibility 0s linear var(--m-2), background var(--m-5) var(--ease), box-shadow var(--m-5) var(--ease), color var(--m-5) var(--ease); }
  .reset.on { opacity: 1; visibility: visible; transition-delay: 0s; }
  /* A shortcut row's glyph, before its name. */
  .kic { width: 16px; height: 16px; vertical-align: -3px; margin-right: var(--sp-3); fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; color: var(--fg-3); }
  .reset svg { width: 11px; height: 11px; fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }
  .group-head { display: flex; align-items: center; gap: var(--sp-1); margin: 0 0 var(--sp-2); }
  .group-head .t-group { margin: 0; }
  .group-head .reset { margin: 0; }
  /* A slider's value: a small badge beside it (--r-1, --small-fs in --fg-2, like the other badges). One width for every
     badge (the longest value, "Very high", fits), so it doesn't jump and every slider starts and ends in one line. */
  .num {
    flex: none;
    box-sizing: border-box;
    width: 10ch;
    margin-left: var(--sp-2);
    padding: var(--sp-1) 0;
    border-radius: var(--r-1);
    background: var(--hover);
    color: var(--fg-2);
    font-size: var(--small-fs);
    font-weight: 500;
    line-height: 1;
    text-align: center;
    font-variant-numeric: tabular-nums;
  }
  .path, .code {
    min-width: 0;
    font: var(--micro-fs)/1.4 ui-monospace, SFMono-Regular, Menlo, monospace;
    color: var(--fg-2);
    -webkit-user-select: text;
    user-select: text;
    cursor: text;
    overflow-wrap: anywhere;
  }
  /* A saved secret: dots and its last four characters, as a quiet value beside the action. */
  .masked { flex: none; color: var(--fg-3); font-variant-numeric: tabular-nums; letter-spacing: 0.04em; }
  /* About: the app's icon, name, one line and the copyright, centred above the groups. */
  .about { display: flex; flex-direction: column; align-items: center; gap: var(--sp-1); padding: var(--sp-6) 0 var(--sp-6); text-align: center; }
  .about .logo { width: calc(var(--thumb) * 1.6); height: auto; aspect-ratio: 800 / 672; margin-bottom: var(--sp-4); }
  /* The name: spaced capitals as the sidebar's, one colour, a step over the tagline. */
  .about .name { margin: 0 0 var(--sp-1); color: var(--fg); font-size: var(--name-fs); font-weight: 600; line-height: 1; }
  .about .name .wordmark { letter-spacing: 0.2em; text-transform: uppercase; margin-right: -0.2em; }
  /* The icon's own layer colours: *-light.svg in light, sun.svg / reflection.svg in dark. */
  .logo .sun-a { stop-color: #5e6ad2; }
  .logo .sun-b { stop-color: #2b2f5c; }
  .logo .refl { fill: #5e6ad2; }
  :global(html.dark) .logo .sun-a { stop-color: #e9e9ee; }
  :global(html.dark) .logo .sun-b { stop-color: #8d93c9; }
  :global(html.dark) .logo .refl { fill: #b9bde6; }
  .about p { margin: 0; }
  .about .desc { color: var(--fg-2); font-size: var(--sub-fs); }
  /* README's three promises under the tagline: one quiet line of words split by dots. */
  .pillars { display: flex; flex-wrap: wrap; justify-content: center; margin: var(--sp-0) 0 0; padding: 0; list-style: none; color: var(--fg-3); font-size: var(--meta-fs); }
  .pillars li + li::before { content: "·"; margin: 0 var(--sp-2); color: var(--fg-3); }
  .about .fine { margin-top: var(--sp-4); color: var(--fg-3); font-size: var(--small-fs); }
  /* The legal links under the copyright, split by a dot like the promises. */
  .legal { display: flex; justify-content: center; color: var(--fg-3); font-size: var(--small-fs); }
  .legal .sep { margin: 0 var(--sp-2); }
  /* A link row (Links, Open source): the whole row opens the page; the arrow out at its end, --fg-3 till pointed at. */
  /* It reaches the card's edges (out through its --sp-4 side padding), so the hover fills the row from hairline to
     border, with the card's inner corners at the top and bottom; its hairline stays inset as the other rows'. */
  .row.out { width: calc(100% + var(--sp-4) * 2); margin-inline: calc(var(--sp-4) * -1); padding-inline: var(--sp-4); font: inherit; color: inherit; text-align: left; border: none; background: none; transition: background var(--m-2) var(--ease); }
  .row.out + .row.out::before { left: var(--sp-4); right: var(--sp-4); }
  .row.out:first-child { border-top-left-radius: calc(var(--r-3) - 1px); border-top-right-radius: calc(var(--r-3) - 1px); }
  .row.out:last-child { border-bottom-left-radius: calc(var(--r-3) - 1px); border-bottom-right-radius: calc(var(--r-3) - 1px); }
  .row.out:hover { background: var(--hover); transition-duration: var(--m-1); }
  .row.out svg { flex: none; width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; color: var(--fg-3); }
  .row.out:hover svg { color: var(--fg-2); }
  .group-hint { margin: 0 0 var(--sp-2); color: var(--fg-3); font-size: var(--small-fs); }
  /* Updates: the version numbers in --name-fs, tabular, selectable; the new one in --accent with a small "New" mark. */
  .vers { display: flex; align-items: center; gap: var(--sp-2); font-size: var(--name-fs); font-weight: 600; font-variant-numeric: tabular-nums; user-select: text; }
  .vers .now { color: var(--fg); }
  .vers svg { width: 14px; height: 14px; fill: none; stroke: var(--fg-3); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .vers .next { color: var(--accent); }
  .desc.err { color: var(--danger); }
  .path { color: var(--fg-3); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  /* A status light before the title: accent running, danger stopped. */
  .led { display: inline-block; width: 6px; height: 6px; margin-right: var(--sp-2); vertical-align: 0.1em; border-radius: 50%; background: var(--fg-3); }
  .led.ok { background: var(--accent); }
  .led.bad { background: var(--danger); }
  /* The key field fills the row under its label, Save beside it. */
  .key { display: flex; gap: var(--sp-2); }
  .key .pw { flex: 1; }
  .row .key .pw input { flex: 1; width: auto; }
  strong.code { font-weight: 600; color: var(--fg); letter-spacing: 0.08em; }
  /* Tutorial steps (Open in Lowkey): numbered badge aligned to the step's title, example URL on a neutral well. */
  .step-row { align-items: flex-start; }
  .step-row .label { margin-right: 0; }
  .step-n {
    flex: none; display: grid; place-items: center;
    width: var(--ctl-h); height: var(--ctl-h);
    border-radius: var(--r-2);
    background: var(--hover); color: var(--fg-2);
    font-size: var(--small-fs); font-weight: 600; font-variant-numeric: tabular-nums;
  }
  .url-bar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sp-2); margin-top: var(--sp-2); }
  .url-ex {
    flex: 1; min-width: 0;
    display: block; min-height: var(--ctl-h);
    padding: var(--sp-2) var(--sp-3); box-sizing: border-box;
    border-radius: var(--r-2); background: var(--ctl); color: var(--fg-3);
  }
  .url-ex .pfx { color: var(--accent); font-weight: 600; }

  /* A status badge, like the slider's value badge (--r-1, --small-fs): waiting, a quiet --hover badge with a hollow
     --fg-3 ring; done, an accent tint with an accent check. */
  .state {
    flex: none; display: inline-flex; align-items: center; gap: var(--sp-1);
    padding: var(--sp-1) var(--sp-2); border-radius: var(--r-1);
    background: var(--hover); color: var(--fg-2);
    font-size: var(--small-fs); font-weight: 500; line-height: 1; white-space: nowrap;
  }
  .state i { width: 6px; height: 6px; border-radius: 50%; box-shadow: inset 0 0 0 1.5px var(--fg-3); }
  .state.ok { background: color-mix(in srgb, var(--accent) 14%, transparent); color: var(--accent); }
  .state svg { width: 12px; height: 12px; stroke-width: 2.25; }

  /* .btn is the global push button; :where keeps this reset as weak as a plain `button`. */
  button:where(:not(.btn)) { font: inherit; color: inherit; border: none; background: none; padding: 0; }
  .link { color: var(--accent); font-size: inherit; }
  .link:hover { text-decoration: underline; text-underline-offset: 2px; }

  .icon { flex: none; display: grid; place-items: center; width: var(--ctl-h); height: var(--ctl-h); border-radius: var(--r-2); color: var(--fg-3); }
  svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }


  /* An on/off switch: a --border-strong pill with a flat --knob disc. On, the accent fades in over the pill (::before,
     opacity) and the disc glides right; held down, the disc stretches toward where it will go. Transform and opacity
     only, sized from --ctl-h so Density and Scale reach it. Stretch and slide share one origin (the centre), so a
     release mid-stretch flows into the slide without a jump. */
  .switch {
    --sw-h: calc(var(--ctl-h) - 10px);
    --sw-w: calc(var(--sw-h) * 1.75);
    --sw-d: calc(var(--sw-h) - 4px);
    --sw-x: calc(var(--sw-w) - var(--sw-d) - 4px);
    --sw-s: calc(var(--sw-d) / 8);
    appearance: none;
    flex: none;
    position: relative;
    width: var(--sw-w);
    height: var(--sw-h);
    margin: 0;
    padding: 0;
    border-radius: calc(var(--sw-h) / 2);
    background: var(--border-strong);
  }
  .switch::before {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    background: var(--accent);
    opacity: 0;
    transition: opacity var(--m-4) var(--ease);
  }
  .switch::after {
    content: "";
    position: absolute;
    /* Centred by the box itself, not a pixel offset: under Scale the pill and the disc round apart and it sat low. */
    inset: 0 auto;
    left: 2px;
    margin: auto 0;
    width: var(--sw-d);
    height: var(--sw-d);
    border-radius: calc(var(--sw-d) / 2);
    background: var(--knob);
    transition: transform var(--m-4) var(--ease);
  }
  .switch:checked::before { opacity: 1; }
  .switch:checked::after { transform: translateX(var(--sw-x)); background: var(--knob-on); }
  /* Held: a quarter wider, grown from the side it rests on (half the growth as a shift, the scale about the centre). */
  .switch:active::after { transform: translateX(var(--sw-s)) scaleX(1.25); transition-duration: var(--m-3); }
  .switch:checked:active::after { transform: translateX(calc(var(--sw-x) - var(--sw-s))) scaleX(1.25); }
  .switch:focus { outline: none; }
  .switch:focus-visible { outline: 2px solid color-mix(in srgb, var(--accent) 60%, transparent); outline-offset: 2px; }

  .row input:not(.switch) {
    flex: none;
    font: inherit;
    height: var(--ctl-h);
    box-sizing: border-box;
    padding: 0 var(--sp-2);
    border-radius: var(--r-2);
    border: none;
    box-shadow: none;
    background: var(--ctl);
    color: var(--fg);
  }
  .row input:not(.switch) { width: 200px; }
  /* A password field with the eye inside its right edge. */
  .pw { position: relative; flex: none; display: inline-flex; }
  .row .pw input { padding-right: calc(var(--ctl-h) + var(--sp-1)); }
  .eye { position: absolute; right: 2px; top: 2px; display: grid; place-items: center; width: calc(var(--ctl-h) - 4px); height: calc(var(--ctl-h) - 4px); border-radius: var(--r-1); color: var(--fg-3); }
  .eye:disabled { opacity: 0.4; }
  .eye svg { width: 15px; height: 15px; }
  /* Slider: a thin line filled with the accent up to the value (--f, 0–1) and a ring knob that shows only on hover or
     focus (AGENTS.md › Quiet until touched). Fill and knob glide to a new value with transform alone. The invisible native
     range on top spans the row's height, so the line is easy to grab, and keeps keyboard and screen-reader input. */
  .range { position: relative; flex: none; display: grid; align-items: center; width: 160px; height: var(--ctl-h); --k: 14px; }
  .r-track { height: 4px; border-radius: 2px; background: var(--border-strong); overflow: hidden; }
  .r-fill { display: block; height: 100%; background: var(--accent); transform-origin: left; transform: scaleX(var(--d, var(--f))); }
  /* One width to the left, knob at its right end: it never overflows to the right (that scrolled the sheet sideways). */
  .r-rail { position: absolute; inset: 0 100% 0 -100%; pointer-events: none; transform: translateX(calc(var(--d, var(--f)) * 100%)); }
  /* A click or key glides to the value; while dragged they sit under the pointer, no transition. */
  .r-fill, .r-rail { transition: transform var(--m-3) var(--ease); will-change: transform; }
  .range:active .r-fill, .range:active .r-rail, .range:global(.held) .r-fill, .range:global(.held) .r-rail { transition: none; }
  .r-knob {
    position: absolute;
    top: 50%;
    left: 100%;
    width: var(--k);
    height: var(--k);
    margin: calc(var(--k) / -2) 0 0 calc(var(--k) / -2);
    border-radius: 50%;
    background: var(--panel);
    box-shadow: inset 0 0 0 2px var(--accent);
    opacity: 0;
    transform: scale(.5);
    transition: opacity var(--m-5) var(--ease), transform var(--m-5) var(--ease);
  }
  .row:hover .r-knob, .range:has(:focus-visible) .r-knob { opacity: 1; transform: none; transition-duration: var(--m-1), var(--m-3); }
  .range:active .r-knob, .range:global(.held) .r-knob { opacity: 1; transform: scale(1.2); }
  .range:has(:focus-visible) .r-knob { box-shadow: inset 0 0 0 2px var(--accent), 0 0 0 2px color-mix(in srgb, var(--accent) 35%, transparent); }
  /* Half a knob wider on each side with a knob-wide thumb: the thumb's centre runs exactly over the drawn line, and
     the whole drawn knob, half of which hangs past the line at either end, takes the pointer. */
  .row .range input { position: absolute; inset: 0 calc(var(--k) / -2); width: calc(100% + var(--k)); height: 100%; margin: 0; padding: 0; border: none; opacity: 0; appearance: none; background: none; }
  .row .range input::-webkit-slider-runnable-track { height: 100%; background: none; }
  .row .range input::-webkit-slider-thumb { appearance: none; width: var(--k); height: 100%; }
  .row input:not([type="range"], .switch):focus { outline: 2px solid color-mix(in srgb, var(--accent) 60%, transparent); outline-offset: 1px; }
  input::placeholder { color: var(--fg-3); }

  /* Theme cards: a miniature of the app in each theme (fixed light/dark colours, since they show the other theme too);
     System is split, light on the left and dark on the right. The chosen card gets an accent ring. */
  .themes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--sp-3); }
  /* Palettes: a card per pair, its light mode's disc on the left, its dark mode's on the right (flat, hairline edge);
     the chosen pair's discs take the accent ring, each with its mode's glyph on a badge. */
  .palettes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--sp-3); }
  .palette { display: flex; flex-direction: column; gap: var(--sp-3); padding: var(--sp-4); border-radius: var(--r-3); box-shadow: inset 0 0 0 1px var(--border); color: var(--fg-2); transition: color var(--m-2) var(--ease); }
  .palette { cursor: pointer; }
  .palette:hover { box-shadow: inset 0 0 0 1px var(--border-strong); }
  .discs { display: flex; justify-content: center; gap: var(--sp-4); }
  /* A sphere over its colour's name; the name lights with its pick. */
  .pick { display: flex; flex-direction: column; align-items: center; gap: var(--sp-2); padding: 0; border: none; background: none; color: var(--fg-2); font-size: var(--meta-fs); font-weight: 500; transition: color var(--m-2) var(--ease); }
  .pick[aria-pressed="true"] { color: var(--fg); }
  .pick:focus { outline: none; }
  /* Each disc a sphere of its mode's page colour (--c), lit as the visualizer's cover (--sphere). */
  .disc {
    --c: #141416; position: relative; display: block; width: calc(var(--ctl-h) * 1.75); aspect-ratio: 1; border-radius: 50%;
    background: var(--sphere), var(--c); outline: 2px solid transparent; outline-offset: 2px; transition: outline-color var(--m-2) var(--ease);
  }
  .disc.light { --c: #f4f4f5; box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.08); }
  .disc.light.paper { --c: #f2eadb; }
  .disc.black { --c: #000; }
  .disc.light.latte { --c: #eff1f5; }
  .disc.light.mint { --c: #f3faf6; }
  .disc.light.mauve { --c: #f9f6fd; }
  .disc.frappe { --c: #303446; }
  .disc.macchiato { --c: #24273a; }
  .disc.mocha { --c: #1e1e2e; }
  .disc.light.snow { --c: #fdf9f3; box-shadow: inset 0 0 0 2px #c0392b; }
  .disc.pine { --c: #0c1611; box-shadow: inset 0 0 0 2px #b8a06a; }
  .pick:hover .disc { outline-color: var(--border-strong); }
  .pick[aria-pressed="true"] .disc { outline-color: var(--accent); }
  .pick:focus-visible .disc { outline-color: color-mix(in srgb, var(--accent) 60%, transparent); }
  .disc svg { position: absolute; right: calc(-1 * var(--sp-1)); bottom: calc(-1 * var(--sp-1)); box-sizing: border-box; width: calc(var(--ctl-h) * 0.6); height: calc(var(--ctl-h) * 0.6); padding: var(--sp-0); border-radius: 50%; background: var(--panel); color: var(--fg); fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; opacity: 0; transition: opacity var(--m-2) var(--ease); }
  .pick[aria-pressed="true"] svg { opacity: 1; }
  .themes + .card { margin-top: var(--sp-3); }
  /* Docked or floating: the full width, each miniature only as tall as one row of cards (it is about the player). */
  .themes.two { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .two .shot { aspect-ratio: 20 / 9; }
  .theme { display: flex; flex-direction: column; gap: var(--sp-2); padding: var(--sp-2) var(--sp-2) var(--sp-1); border: none; border-radius: var(--r-3); background: none; box-shadow: inset 0 0 0 1px var(--border); color: var(--fg-3); transition: box-shadow var(--m-2) var(--ease), color var(--m-2) var(--ease); }
  .theme:hover { color: var(--fg-2); box-shadow: inset 0 0 0 1px var(--border-strong); }
  .theme[aria-checked="true"] { color: var(--fg); box-shadow: inset 0 0 0 2px var(--accent); }
  .theme:focus { outline: none; }
  .theme:focus-visible { outline: 2px solid color-mix(in srgb, var(--accent) 60%, transparent); outline-offset: 2px; }
  .theme-name { font-size: var(--meta-fs); font-weight: 500; text-align: center; }
  /* Sized in container units, so the miniature scales with its card. Covers get muted hues: they are the only colour. */
  .shot { position: relative; display: block; aspect-ratio: 16 / 10; border-radius: var(--r-2); overflow: hidden; container-type: inline-size; }
  .mini {
    --m-bg: #f4f4f5; --m-panel: #fff; --m-line: #e4e4e7; --m-edge: #e4e4e7; --m-fg: #111113; --m-well: #ececee;
    position: absolute; inset: 0; display: grid;
    grid-template-columns: 24cqw minmax(0, 1fr); grid-template-rows: 7cqw minmax(0, 1fr) 9cqw;
    background: var(--m-bg);
  }
  .mini.dark, :global(html.dark) .mini.auto { --m-bg: #0b0b0c; --m-panel: #141416; --m-line: #2c2c31; --m-edge: #232327; --m-fg: #ededef; --m-well: #1d1d20; }
  .mini.half { clip-path: inset(0 0 0 50%); }
  .mini.black { --m-panel: #000; }
  .mini.snow { --m-bg: #ecd0cc; --m-panel: #fdf9f3; --m-line: #eedad3; --m-edge: #eedad3; --m-fg: #10301f; --m-well: #f5e8e2; }
  .mini.pine { --m-bg: #060c09; --m-panel: #0c1611; --m-line: #26382d; --m-edge: #1a2820; --m-fg: #f3ead6; --m-well: #15211a; }
  .mini.latte { --m-bg: #e6e9ef; --m-panel: #eff1f5; --m-line: #ccd0da; --m-edge: #ccd0da; --m-fg: #4c4f69; --m-well: #e6e9ef; }
  .mini.mint { --m-bg: #d6ece0; --m-panel: #f3faf6; --m-line: #d3e6db; --m-edge: #d3e6db; --m-fg: #23402f; --m-well: #e4f2ea; }
  .mini.mauve { --m-bg: #e8def4; --m-panel: #f9f6fd; --m-line: #e3d9ef; --m-edge: #e3d9ef; --m-fg: #3d3352; --m-well: #efe8f7; }
  .mini.frappe { --m-bg: #292c3c; --m-panel: #303446; --m-line: #51576d; --m-edge: #414559; --m-fg: #c6d0f5; --m-well: #414559; }
  .mini.macchiato { --m-bg: #1e2030; --m-panel: #24273a; --m-line: #494d64; --m-edge: #363a4f; --m-fg: #cad3f5; --m-well: #363a4f; }
  .mini.mocha { --m-bg: #181825; --m-panel: #1e1e2e; --m-line: #45475a; --m-edge: #313244; --m-fg: #cdd6f4; --m-well: #313244; }
  .mini.paper { --m-bg: #e8e0d0; --m-panel: #f7f2e8; --m-line: #e2d9c8; --m-edge: #e2d9c8; --m-fg: #1f1a14; --m-well: #ede5d6; }
  .mini i, .mini b { display: block; flex: none; }
  .m-dot { width: 1.6cqw; height: 1.6cqw; border-radius: 50%; background: var(--m-line); }

  /* Sidebar: the traffic-light strip (the toolbar row's height), library search, section labels, rows. */
  .m-side { grid-row: 1 / -1; display: flex; flex-direction: column; gap: 1.3cqw; padding: 0 1.6cqw 0 2cqw; overflow: hidden; }
  .m-strip { flex: none; display: flex; align-items: center; height: 7cqw; }
  .m-end { margin-left: auto; }
  .m-lights { display: flex; gap: 0.8cqw; }
  :global(html:not(.mac)) .m-lights { visibility: hidden; }
  .m-lights i { width: 1.4cqw; height: 1.4cqw; border-radius: 50%; background: #ff5f57; }
  .m-lights i:nth-child(2) { background: #febc2e; }
  .m-lights i:nth-child(3) { background: #28c840; }
  .m-libbar { display: flex; align-items: center; gap: 1cqw; margin-bottom: 0.4cqw; }
  .m-search { flex: 1; height: 3cqw; border-radius: 0.8cqw; background: var(--m-well); }
  .m-label { width: 40%; height: 0.8cqw; margin-top: 0.6cqw; border-radius: 1cqw; background: var(--m-line); opacity: 0.8; }
  .m-row { display: flex; align-items: center; gap: 1.3cqw; min-width: 0; }
  .m-row .m-art { width: 3.8cqw; height: 3.8cqw; }
  .m-text { flex: 1; display: flex; flex-direction: column; gap: 0.7cqw; min-width: 0; }
  .m-text i { height: 0.8cqw; width: 80%; border-radius: 1cqw; background: var(--m-line); }
  .m-text i + i { width: 50%; opacity: 0.7; }
  .m-quick .m-text i { width: 60%; }

  /* Toolbar row on the glass: back, forward, the Home crumb, search with its keycap, Settings. */
  .m-top { display: flex; align-items: center; gap: 1cqw; padding: 0 2cqw 0 1cqw; }
  .m-crumb { display: flex; align-items: center; gap: 0.8cqw; margin-left: 0.8cqw; }
  .m-home { width: 1.8cqw; height: 1.8cqw; border-radius: 0.4cqw; background: var(--m-fg); opacity: 0.8; }
  .m-word { width: 6cqw; height: 1cqw; border-radius: 1cqw; background: var(--m-fg); opacity: 0.8; }
  .m-find { display: flex; align-items: center; justify-content: flex-end; width: 20cqw; height: 3.4cqw; margin-left: auto; padding: 0 0.8cqw; box-sizing: border-box; border-radius: 0.8cqw; box-shadow: inset 0 0 0 0.15cqw var(--m-line); }
  .m-kbd { width: 3cqw; height: 0.8cqw; border-radius: 1cqw; background: var(--m-line); }

  /* The body panel, inset in its frame: Home's head (greeting, date, the .seg), then shelves of tiles. */
  .m-body { display: flex; flex-direction: column; margin: 0 0.8cqw 0 0; padding: 3cqw 3cqw 0; border-radius: 1.6cqw; background: var(--m-panel); box-shadow: 0 0 0 0.5px var(--m-edge); overflow: hidden; }
  .m-head { display: flex; align-items: flex-end; justify-content: space-between; margin-bottom: 2.6cqw; }
  .m-hello { display: flex; flex-direction: column; gap: 1cqw; }
  .m-title { width: 20cqw; height: 2cqw; border-radius: 1cqw; background: var(--m-fg); opacity: 0.9; }
  .m-date { width: 11cqw; height: 0.9cqw; border-radius: 1cqw; background: var(--m-line); }
  .m-sec { width: 14cqw; height: 1.2cqw; margin-bottom: 1.4cqw; border-radius: 1cqw; background: var(--m-fg); opacity: 0.75; }
  .m-tiles { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 1.4cqw; margin-bottom: 2.4cqw; }
  .m-tile .m-art { aspect-ratio: 1; border-radius: 0.8cqw; }
  .m-cap { height: 0.8cqw; width: 70%; margin-top: 0.8cqw; border-radius: 1cqw; background: var(--m-line); }

  /* Flat and neutral: greys alone, no cover hues or accent; the player stands out by its contrast. */
  .m-art { border-radius: 0.6cqw; background: var(--m-line); }
  .m-player .m-art { background: color-mix(in srgb, var(--m-fg) 30%, var(--m-panel)); }

  /* The player row under the body: now playing, the transport over its line, volume. */
  .m-player { grid-column: 2; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 2cqw; padding: 0 2cqw 0 1cqw; }
  .m-player .m-art { width: 5.2cqw; height: 5.2cqw; }
  .m-ctl { display: flex; flex-direction: column; align-items: center; gap: 0.9cqw; }
  .m-tx { display: flex; align-items: center; gap: 1.6cqw; }
  .m-tx b { width: 3cqw; height: 3cqw; border-radius: 50%; background: var(--m-fg); }
  .m-prog { position: relative; width: 22cqw; height: 0.6cqw; border-radius: 1cqw; background: var(--m-line); overflow: hidden; }
  .m-prog::before { content: ""; position: absolute; inset: 0 60% 0 0; background: var(--m-fg); opacity: 0.6; }
  /* Floating: the body runs to the foot and the player floats over it, a centred glass pill with a shadow. */
  .mini.float .m-body { grid-row: 2 / 4; margin-bottom: 0.8cqw; }
  .mini.float .m-player {
    grid-row: 3; z-index: 1; justify-self: center; width: 62cqw; height: 6.4cqw; margin-bottom: 2.4cqw; align-self: end;
    padding: 0 2cqw 0 0.6cqw; box-sizing: border-box; border-radius: 1.4cqw;
    background: color-mix(in srgb, var(--m-panel) 85%, transparent); box-shadow: 0 0.6cqw 2cqw rgb(0 0 0 / 0.18), 0 0 0 0.5px var(--m-edge);
  }
  .mini.float .m-player .m-art { width: 5cqw; height: 5cqw; }
  /* Solo (Settings › Layout › Player): only the body and the player, larger, without the sidebar and toolbar. */
  .mini.solo { grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 1fr) 12cqw; padding: 3cqw 3cqw 0; }
  .mini.solo :is(.m-side, .m-top) { display: none; }
  .mini.solo .m-body { grid-column: 1; grid-row: 1; margin: 0; padding: 4cqw 4cqw 0; }
  .mini.solo .m-player { grid-column: 1; grid-row: 2; padding: 0 1cqw; }
  .mini.solo .m-player .m-art { width: 7cqw; height: 7cqw; }
  .mini.solo .m-prog { width: 30cqw; }
  .mini.solo.float .m-body { grid-row: 1 / 3; margin-bottom: 3cqw; }
  .mini.solo.float .m-player { grid-row: 2; width: 78cqw; height: 9.5cqw; margin-bottom: 5.5cqw; padding: 0 3cqw 0 1.2cqw; border-radius: 2cqw; }
  .m-vol { justify-self: end; width: 8cqw; height: 0.6cqw; border-radius: 1cqw; background: var(--m-line); }

  .swatches { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--sp-3); }
  .swatch {
    position: relative;
    width: 20px;
    height: 20px;
    padding: 0;
    border: none;
    border-radius: 50%;
    /* A sphere, as Themes' discs. */
    background: var(--sphere), var(--c);
    box-shadow: inset 0 0 0 0.5px rgb(0 0 0 / 0.15);
    transition: transform var(--m-2) var(--ease), box-shadow var(--m-2) var(--ease);
  }
  .swatch[aria-checked="true"] {
    box-shadow: inset 0 0 0 0.5px rgb(0 0 0 / 0.15), 0 0 0 2px var(--panel), 0 0 0 3.5px var(--c, var(--accent));
  }
  /* From cover: the playing cover itself as the swatch (a note on a well when nothing plays), set off by a hairline. */
  .swatch.cover { --c: var(--accent); display: grid; place-items: center; background: var(--sphere), var(--active); background-position: center; background-size: cover; color: var(--fg-3); }
  .swatch.cover svg { width: 12px; height: 12px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .divider { align-self: center; width: 1px; height: 16px; background: var(--border); }

  @media (prefers-reduced-motion: reduce) { .switch::after { transition: none; } .switch:active::after { transform: none; } .switch:checked:active::after { transform: translateX(var(--sw-x)); } }

  /* Narrow: search shrinks to its field, then rows wrap. */
  /* Narrow: the sidebar becomes a strip of page icons (no room for search), then rows wrap. */
  @container (max-width: 720px) {
    .rail { width: 56px; }
    .find { display: none; }
    .pg { justify-content: center; padding: 0; }
    .pg-name, .pg .badge { display: none; }
    .dot { position: absolute; top: var(--sp-1); right: var(--sp-1); }
  }
  @container (max-width: 560px) {
    .body { padding-inline: var(--sp-4); }
    .row:not(.stack) { flex-wrap: wrap; }
    .label { flex-basis: 100%; margin-right: 0; }
    input:not([type="range"], .switch), .pw { flex: 1; width: auto; }
    .pw input { flex: 1; }
  }
</style>
