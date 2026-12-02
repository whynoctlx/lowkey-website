<script lang="ts">
  import { AURORA } from "./aurora.ts";
  import { onMount } from "svelte";
  import * as demo from "#lib/app/demo.ts";

  let { dark = false }: { dark?: boolean } = $props();

  type EmbeddedApp = {
    start: { now: string; pins: string[]; libW: number };
    apply: (t: Record<string, unknown>) => void;
    setTheme: (t: "light" | "dark") => void;
    setActive: (on: boolean) => void;
    setLibWidth?: (w: number) => void;
    setGlass?: (g: number) => void;
    setGlassUi?: (g: number) => void;
    setVol: (v: number) => void;
    openPage: (uri: string) => void;
    openSettings: (on: boolean) => void;
    paste: (delayMs?: number, link?: string) => void;
    resetScroll: () => void;
    resetFolders?: () => void;
    settle?: () => void;
    act?: (a: string) => void;
    setPalette?: (p: number) => void;
    setOpenInLowkey?: (on: boolean) => void;
    resetQueue?: () => void;
    openLink?: (link: string) => void;
  };
  type Pt = { x: number; y: number };
  /** The host's pointer over the live window: glides to real controls inside it and really clicks them. */
  type Mouse = {
    move: (to: Pt, ms?: number) => Promise<void>;
    click: (el: Element | null | undefined, dx?: number) => Promise<boolean>;
    /** Held down from `from` to `to` (bowed up by `lift` px); `f` gets each frame's progress and exact point. */
    drag: (from: Pt, to: Pt, ms: number, f?: (k: number, p: Pt) => void, lift?: number) => Promise<void>;
    hide: () => void;
    /** Shows a key press for what the keyboard, not the mouse, does: a keycap by the pointer, or with `what` (what it
     *  does) a large one mid-window, held `ms`. */
    key: (label: string, what?: string, ms?: number) => Promise<void>;
  };
  /** What a scene gets: the app's API, its document, the pointer, and whether it still plays. */
  type Ctx = { a: EmbeddedApp; d: Document; w: Window; m: Mouse; alive: () => boolean };

  /** The progress bar's first guess at a scene's length; after one run it uses what the scene really took. */
  const DUR = 4000;
  /** How long a finished scene's result stays on screen before the next one. */
  const HOLD = 1200;
  const EMBED_GLASS = 64;
  /** Glass layers' starting value (App.svelte's glassUi). */
  const EMBED_GLASS_UI = 30;
  // A playlist outside every folder and not pinned: the Folders scene files it, then pins it.
  const loose = demo.lib.playlists.filter((p) => !p.folder).map((p) => p.uri);
  const pl0 = demo.lib.playlists[0];
  const album = demo.lib.albums[0];
  // Artists on the most (but not all) of the first playlist's songs: ignoring one dims a few rows, not the page.
  const ignoreArtists = (() => {
    const list = demo.itemData(pl0.uri).tracks;
    const n = new Map<string, number>();
    for (const t of list) for (const { uri } of t.artists) if (uri) n.set(uri, (n.get(uri) ?? 0) + 1);
    return [...n].filter(([, c]) => c < list.length).sort((a, b) => b[1] - a[1]).map(([u]) => u);
  })();

  // Scene time stands still while the section is off screen (see the inView effect), so a scene resumes where it paused.
  let frozenAt = 0;
  let frozenMs = 0;
  const clock = () => (frozenAt || performance.now()) - frozenMs;
  const wait = (ms: number) =>
    new Promise<void>((r) => {
      const end = clock() + ms;
      const tick = () => (clock() >= end ? r() : setTimeout(tick, Math.min(100, end - clock())));
      tick();
    });
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  /** Runs `f(0…1)` over `ms`, eased, while the scene still plays. */
  function tween(ms: number, f: (k: number) => void, alive: () => boolean) {
    return new Promise<void>((done) => {
      const t0 = clock();
      const step = () => {
        if (!alive()) return done();
        const k = Math.min(1, (clock() - t0) / ms);
        f(ease(k));
        if (k < 1) requestAnimationFrame(step);
        else done();
      };
      requestAnimationFrame(step);
    });
  }
  const mid = (el: Element, dx = 0.5): Pt => {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width * dx, y: r.top + r.height / 2 };
  };
  const byText = (d: Document, sel: string, text: string) =>
    [...d.querySelectorAll<HTMLElement>(sel)].find((el) => el.textContent?.trim() === text);
  /** Where a Settings slider's drawn knob sits at `v` (0…1): the drawn line's own span. */
  const at = (el: Element, v: number): Pt => mid(el, v);

  /** Drags the album's second song onto the first sidebar playlist that takes songs, with real pointer events
   *  (songdrag.svelte.ts lifts the card and drops it). With `picks`, first holds ⌥, presses the first and sweeps down to the last so they all
   *  pick up, then drags them all. */
  async function dragSong({ d, w, m, alive }: Ctx, picks: number[] = []) {
    const rows = d.querySelectorAll<HTMLElement>(".track.hl");
    const row = rows[picks.at(-1) ?? 1];
    const list = d.querySelector("[data-drop-scroll]")?.getBoundingClientRect();
    const to = [...d.querySelectorAll<HTMLElement>("[data-drop]")].find((el) => {
      const r = el.getBoundingClientRect();
      return list && r.top >= list.top && r.bottom <= list.bottom;
    });
    if (!row || !to) return;
    const ev = (type: string, p: Pt, altKey = false) => pev(w, type, p, altKey);
    if (picks.length) {
      const a = mid(rows[picks[0]], 0.3);
      const b = mid(row, 0.3);
      await m.move(a);
      if (!alive()) return;
      void m.key("⌥", "Hold Option, press and sweep", 2600);
      await wait(500);
      if (!alive()) return;
      rows[picks[0]].dispatchEvent(ev("pointerdown", a, true));
      await m.drag(a, b, 1100, (_, p) => d.dispatchEvent(ev("pointermove", p, true)));
      if (!alive()) return;
      d.dispatchEvent(ev("pointerup", b, true));
      await wait(700);
    }
    const from = mid(row, 0.3);
    const end = mid(to, 0.3);
    await m.move(from);
    if (!alive()) return;
    row.dispatchEvent(ev("pointerdown", from));
    await m.drag(from, end, 1400, (_, p) => d.dispatchEvent(ev("pointermove", p)), 40);
    if (alive()) d.dispatchEvent(ev("pointerup", end));
  }

  /** Settings › Appearance › Transparency, then the window slider up to solid and down to clear glass. */
  async function glass(c: Ctx) {
    const { a, d, m, alive } = c;
    if (!(await openSettingsAt(c, "Appearance"))) return;
    reveal(d.getElementById("glass"));
    await wait(600);
    const r = d.getElementById("glass")?.parentElement;
    if (!r || !alive()) return;
    // The value follows the pointer's own x, so the knob never lags or leads it; .held drops the knob's glide.
    const g = (p: Pt) => {
      const b = r.getBoundingClientRect();
      const v = Math.round(Math.max(0, Math.min(1, (p.x - b.left) / b.width)) * 100);
      a.setGlass?.(v);
      // Glass layers follow, from their own start: solid with the window at 100, clear with it at 0.
      a.setGlassUi?.(Math.round(v <= EMBED_GLASS ? (EMBED_GLASS_UI * v) / EMBED_GLASS : EMBED_GLASS_UI + ((100 - EMBED_GLASS_UI) * (v - EMBED_GLASS)) / (100 - EMBED_GLASS)));
    };
    await m.move(at(r, EMBED_GLASS / 100));
    r.classList.add("held");
    await m.drag(at(r, EMBED_GLASS / 100), at(r, 1), 1300, (_, p) => g(p));
    await wait(300);
    await m.drag(at(r, 1), at(r, 0.15), 1500, (_, p) => g(p));
    await wait(300);
    // Back to the room's glass and the sheet closed, so the next scene doesn't snap there.
    await m.drag(at(r, 0.15), at(r, EMBED_GLASS / 100), 700, (_, p) => g(p));
    r.classList.remove("held");
    if (alive()) await m.click(d.querySelector('[aria-label="Close settings"]'));
  }

  /** A pointer event of the frame's own window (the app checks `instanceof` there). */
  const pev = (w: Window, type: string, p: Pt, altKey = false) =>
    new (w as unknown as typeof globalThis).PointerEvent(type, { clientX: p.x, clientY: p.y, altKey, button: 0, buttons: type === "pointerup" ? 0 : 1, bubbles: true, pointerId: 1, isPrimary: true });
  /** Right-clicks `el` where the pointer is, as a row's menu opens. */
  const rightClick = (w: Window, el: Element, p: Pt) =>
    el.dispatchEvent(new (w as unknown as typeof globalThis).MouseEvent("contextmenu", { clientX: p.x, clientY: p.y, button: 2, bubbles: true, cancelable: true }));
  /** A menu row by the start of its label (a row also holds its glyph and key). */
  const menuRow = (d: Document, text: string) =>
    [...d.querySelectorAll<HTMLElement>(".menu:popover-open button")].find((el) => el.textContent?.trim().startsWith(text));
  /** Scrolls Settings' page (only it, never the website) so `el` sits near its top. */
  function reveal(el: Element | null | undefined) {
    const box = el?.closest<HTMLElement>(".body");
    if (!el || !box) return;
    box.scrollTo({ top: el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 24, behavior: "smooth" });
  }
  const openSettingsAt = async ({ d, m }: Ctx, page: string) => {
    if (!(await m.click(byText(d, "header button", "Settings")))) return false;
    await wait(450);
    if (!(await m.click(byText(d, ".settings button", page)))) return false;
    await wait(500);
    return true;
  };
  const queueBtn = (d: Document) => d.querySelector<HTMLElement>('footer button[aria-label="Queue"]');
  const upNext = (d: Document) => d.querySelectorAll<HTMLElement>(".menu.queue:popover-open li[data-q-idx] .row");

  /** Right-click › Play next on a song further down, then the Queue button: it waits on top of Up next. */
  async function queueScene(c: Ctx) {
    const { a, d, w, m, alive } = c;
    a.resetQueue?.();
    await wait(300);
    const row = d.querySelectorAll<HTMLElement>("main .track.hl")[5];
    if (!row || !alive()) return;
    const p = mid(row, 0.35);
    await m.move(p);
    if (!alive()) return;
    rightClick(w, row, p);
    await wait(500);
    if (!(await m.click(menuRow(d, "Play next")))) return;
    await wait(500);
    if (!(await m.click(queueBtn(d)))) return;
    await wait(600);
    // Points at the song just added, on top of Up next.
    const added = upNext(d)[0];
    if (added && alive()) await m.move(mid(added, 0.3), 700);
    await wait(900);
    if (alive()) await m.click(queueBtn(d));
  }

  /** Drags a song down onto the player's Queue button: the queue springs open, and the song drops in at the top. */
  async function dragToQueue({ a, d, w, m, alive }: Ctx) {
    a.resetQueue?.();
    await wait(300);
    const row = d.querySelectorAll<HTMLElement>("main .track.hl")[3];
    const btn = d.querySelector<HTMLElement>('[data-drop="lowkey:queue"]');
    if (!row || !btn || !alive()) return;
    const from = mid(row, 0.3);
    const over = mid(btn);
    await m.move(from);
    if (!alive()) return;
    row.dispatchEvent(pev(w, "pointerdown", from));
    await m.drag(from, over, 1300, (_, p) => d.dispatchEvent(pev(w, "pointermove", p)), 30);
    await wait(500);
    const first = d.querySelector('[data-drop="lowkey:queue-list"] li[data-q-idx]');
    const to = first ? { x: mid(first).x, y: first.getBoundingClientRect().top + 6 } : over;
    await m.drag(over, to, 800, (_, p) => d.dispatchEvent(pev(w, "pointermove", p)));
    await wait(450);
    d.dispatchEvent(pev(w, "pointerup", to));
    await wait(1500);
    if (alive()) await m.click(queueBtn(d));
  }

  /** Settings › Appearance: the pointer picks a few theme cards and flips light and dark, the whole sheet (and the app
   *  under it) recolouring with each press; then back to the default. */
  async function themes(c: Ctx) {
    const { d, m, alive } = c;
    if (!(await openSettingsAt(c, "Appearance"))) return;
    // Just enough scroll for the cards' last row (and its names) to sit clear of the sheet's bottom.
    const pals = d.querySelector(".settings .palettes");
    const box = pals?.closest<HTMLElement>(".body");
    if (pals && box) {
      const over = pals.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom + 24;
      if (over > 0) box.scrollBy({ top: over, behavior: "smooth" });
      await wait(450);
    }
    const card = (i: number) => d.querySelectorAll(".settings .palette")[i];
    const mode = (name: string) => byText(d, ".settings .theme-name", name)?.closest("button");
    const other = dark ? "Light" : "Dark";
    const own = dark ? "Dark" : "Light";
    const steps: (() => Element | null | undefined)[] = [
      () => card(2), () => mode(other), () => card(3), () => mode(own), () => card(4), () => mode(other), () => card(5),
      () => mode(own), () => card(0),
    ];
    for (const el of steps) {
      if (!(await m.click(el()))) return;
      await wait(900);
    }
    if (alive()) await m.click(d.querySelector('[aria-label="Close settings"]'));
  }

  /** Settings › Open in Lowkey on; then a Spotify link opened on the web lands here: its album opens and plays. */
  async function openIn(c: Ctx) {
    const { a, d, m, alive } = c;
    if (!(await openSettingsAt(c, "Open in Lowkey"))) return;
    if (!(await m.click(d.getElementById("open-in-lowkey")))) return;
    await wait(1200);
    if (!(await m.click(d.querySelector('[aria-label="Close settings"]')))) return;
    await wait(300);
    m.hide();
    void m.key("open.spotify.com/album/…", "A Spotify link, opened in Lowkey", 2400);
    await wait(800);
    if (alive()) a.openLink?.("spotify:album:4eLPsYPBmXABThSJ821sqY");
    await wait(1400);
  }

  /** Drags the library's edge wide, then in until it snaps to covers, then back: the width follows the pointer live
   *  and Home's tiles regrid after each release (pauses let that glide show). */
  async function foldSidebar({ a, d, m, alive }: Ctx) {
    const sep = d.querySelector('[role=separator][aria-label="Library width"]');
    const side = d.querySelector("aside");
    if (!sep || !side) return;
    const left = side.getBoundingClientRect().left;
    const p = mid(sep);
    const wide = { x: left + 430, y: p.y }; // near LIB_MAX: a column fewer
    const fold = { x: left + 76, y: p.y }; // LIB_MINI: rests right on the folded edge
    const w = (q: Pt) => a.setLibWidth?.(q.x - left);
    await m.move(p);
    await m.drag(p, wide, 1000, (_, q) => w(q));
    await wait(1200);
    if (!alive()) return;
    await m.drag(wide, fold, 1200, (_, q) => w(q));
    await wait(1400);
    if (!alive()) return;
    await m.drag(fold, p, 900, (_, q) => w(q));
  }

  /** Player shortcuts, no pointer: each key large mid-window with what it does, as the player below reacts. */
  async function shortcuts({ a, m, alive }: Ctx) {
    m.hide();
    const steps = [["Space", "play", "Play / Pause"], ["→", "fwd", "Forward 5 seconds"], ["↓", "volDown", "Volume down"], ["M", "mute", "Mute"]];
    for (const [label, act, what] of steps) {
      if (!alive()) return;
      a.act?.(act);
      await m.key(label, what, 2200);
      await wait(250);
    }
  }

  /** Right-click a playlist › Move to folder › Rotation, then pins it from its row: the library glides to show both. */
  async function folders({ a, d, w, m, alive }: Ctx) {
    const list = d.querySelector<HTMLElement>("[data-drop-scroll]");
    const row = (u: string) => d.querySelector<HTMLElement>(`aside [data-open="${u}"]`);
    const uri = loose.find((u) => !a.start.pins.includes(u) && row(u));
    if (!list || !uri) return;
    // Its row just above the list's bottom edge; Rotation sits above it.
    const off = row(uri)!.getBoundingClientRect().bottom - list.getBoundingClientRect().bottom + 16;
    if (off > 0) list.scrollBy({ top: off, behavior: "smooth" });
    await wait(off > 0 ? 600 : 0);
    const el = row(uri);
    if (!el || !alive()) return;
    const p = mid(el, 0.4);
    await m.move(p);
    if (!alive()) return;
    el.dispatchEvent(new (w as unknown as typeof globalThis).MouseEvent("contextmenu", { clientX: p.x, clientY: p.y, button: 2, bubbles: true, cancelable: true }));
    await wait(450);
    if (!(await m.click(d.querySelector(".menu.ctx:popover-open .has-sub")))) return;
    await wait(400);
    if (!(await m.click(byText(d, ".sub-menu button", "Rotation")))) return;
    await wait(1100);
    if (!(await m.click(row(uri)?.querySelector(".pin")))) return;
    await wait(300);
    if (!alive()) return;
    m.hide();
    list.scrollTo({ top: 0, behavior: "smooth" });
  }

  /** Types into Search: results fill in as the letters land. */
  async function searchAll({ d, w, m, alive }: Ctx) {
    const box = d.querySelector<HTMLInputElement>('input[aria-label="Search or paste a link"]');
    if (!(await m.click(box)) || !box) return;
    await wait(250);
    const q = "Kendrick";
    for (let i = 1; i <= q.length; i++) {
      if (!alive()) return;
      box.value = q.slice(0, i);
      box.dispatchEvent(new (w as unknown as typeof globalThis).Event("input", { bubbles: true }));
      await wait(110);
    }
    m.hide();
  }

  /** Picks an artist in the sidebar, ignores them, then opens the playlist from the sidebar to show its dimmed rows. */
  async function ignore({ d, m, alive }: Ctx) {
    const artist = ignoreArtists.map((u) => d.querySelector(`aside [data-open="${u}"]`)).find(Boolean);
    if (!(await m.click(artist))) return;
    await wait(700);
    if (!(await m.click(d.querySelector('main button[aria-label^="Ignore"]')))) return;
    await wait(700);
    if (alive()) await m.click(d.querySelector(`aside [data-open="${pl0.uri}"]`));
  }

  const FEATURES: { id: string; label: string; lead: string; rest: string; kbd?: string; art: string; dur?: number; hold?: number; from?: Record<string, unknown>; scene: (c: Ctx) => unknown }[] = [
    {
      id: "visualizer",
      label: "Visualizer",
      lead: "Full-window visualizer",
      rest: "that reacts live to the beat.",
      kbd: "⌘⇧V",
      art: AURORA.violet,
      dur: 4400,
      hold: 2500,
      scene: async ({ d, m }) => {
        // Like the app's own idle pointer: it fades where it clicked once the visualizer is up.
        if (await m.click(d.querySelector('button[aria-label="Visualizer"]'))) await wait(700);
        m.hide();
      },
    },
    {
      id: "queue",
      label: "Queue",
      lead: "A queue of your own:",
      rest: "Play next from any song, see what plays after.",
      kbd: "Q",
      art: AURORA.ocean,
      dur: 5000,
      hold: 500,
      from: { page: album.uri },
      scene: queueScene,
    },
    {
      id: "drag-queue",
      label: "Drag to queue",
      lead: "Drag a song to the player,",
      rest: "the queue springs open to take it.",
      art: AURORA.violet,
      dur: 5500,
      from: { page: album.uri },
      scene: dragToQueue,
    },
    {
      id: "drag",
      label: "Drag & drop",
      lead: "Drag songs onto playlists,",
      rest: "straight from any album or search.",
      art: AURORA.teal,
      dur: 3600,
      from: { page: album.uri },
      scene: (c) => dragSong(c),
    },
    {
      id: "multi",
      label: "Multi-drag",
      lead: "Hold ⌥ and sweep a few songs,",
      rest: "then drag them onto a playlist at once.",
      art: AURORA.dusk,
      dur: 6500,
      from: { page: album.uri },
      scene: (c) => dragSong(c, [0, 1, 2]),
    },
    {
      id: "themes",
      label: "Themes",
      lead: "Six themes, each light and dark:",
      rest: "Christmas, Catppuccin, Mint, Mauve and more.",
      art: AURORA.sunset,
      dur: 10500,
      scene: themes,
    },
    {
      id: "glass",
      label: "Glass",
      lead: "Real window glass,",
      rest: "for the window, and for what floats over it.",
      art: AURORA.rose,
      dur: 9000,
      scene: glass,
    },
    {
      id: "keys",
      label: "Shortcuts",
      lead: "A key for everything,",
      rest: "anywhere in the window, and yours to remap.",
      art: AURORA.violet,
      dur: 10500,
      scene: shortcuts,
    },
    {
      id: "sidebar",
      label: "Sidebar",
      lead: "Folds to covers only,",
      rest: "with real folders and [Tag] pills.",
      art: AURORA.ocean,
      dur: 8000,
      from: { page: "home" },
      scene: foldSidebar,
    },
    {
      id: "folders",
      label: "Folders",
      lead: "Your Spotify folders,",
      rest: "pins on top. Right-click to file anything.",
      art: AURORA.teal,
      dur: 5000,
      scene: folders,
    },
    {
      id: "search",
      label: "Search",
      lead: "Search as you type:",
      rest: "songs, artists, albums and playlists at once.",
      kbd: "⌘F",
      art: AURORA.rose,
      dur: 2800,
      hold: 2200,
      scene: searchAll,
    },
    {
      id: "paste",
      label: "Paste a link",
      lead: "Paste any Spotify link",
      rest: "and it opens right in Search.",
      kbd: "⌘V",
      art: AURORA.lime,
      dur: 3400,
      scene: async ({ a, d, m }) => {
        if (!(await m.click(d.querySelector('input[aria-label="Search or paste a link"]')))) return;
        await wait(250);
        // Opens "23" (demo.ts LINKED), an album with a link to paste.
        a.paste(500, "https://open.spotify.com/album/3Gq2Y1PZ9bVvTuAaMt2Bw1");
        await m.key("⌘V");
      },
    },
    {
      id: "open-in",
      label: "Open in Lowkey",
      lead: "Spotify links open in Lowkey,",
      rest: "straight from the browser, not in Spotify.",
      art: AURORA.teal,
      dur: 7500,
      hold: 1800,
      scene: openIn,
    },
    {
      id: "ignore",
      label: "Ignore artists",
      lead: "Skip an artist for good,",
      rest: "their tracks or features too.",
      art: AURORA.lime,
      dur: 4900,
      scene: ignore,
    },
  ];
  const ARTS = [...new Set(FEATURES.map((f) => f.art))];


  let secEl: HTMLElement | undefined = $state();
  let tabsEl: HTMLElement | undefined = $state();
  let frame: HTMLIFrameElement | undefined = $state();
  let app: EmbeddedApp | undefined = $state();
  let mountFrame = $state(false);
  let inView = $state(false);
  let reduce = $state(false);
  let active = $state(0);
  /** Bumped on every pick: restarts the progress bar and ends the previous scene's steps. */
  let run = $state(0);
  const took: Record<number, number> = $state({});
  /** Where the pointer last was: kept while it fades out, so it never jumps away as it goes. */
  let pointer = $state<Pt | null>(null);
  let shown = $state(false);
  let pressed = $state(false);
  let keycap = $state<{ label: string; what?: string; ms: number; n: number } | null>(null);

  function play(i: number) {
    shown = false;
    pressed = false;
    keycap = null;
    const a = app;
    const w = frame?.contentWindow;
    if (!a || !w) return;
    // Out of the visualizer, the next page swaps in behind it first and its own exit then reveals it.
    const closing = !!FEATURES[i].from?.page && w.document.documentElement.classList.contains("viz-open");
    // Every scene starts calm (the first song, nothing open or ignored) on the page the last one left, unless it
    // needs its own: no jump home between scenes.
    a.apply({ viz: closing, settings: false, ignore: [], float: true, now: a.start.now, pins: a.start.pins, playing: true, ...FEATURES[i].from });
    if (closing) requestAnimationFrame(() => a.apply({ viz: false }));
    // A scene cut short (another tab picked) leaves nothing behind: no drag in flight, no held slider, the sidebar at
    // its own width (not where a cut drag left it).
    a.settle?.();
    a.setLibWidth?.(a.start.libW);
    a.resetFolders?.();
    // A menu the last scene left open (save, right-click) closes with it.
    for (const el of w.document.querySelectorAll<HTMLElement>(":popover-open")) el.hidePopover();
    a.setGlass?.(EMBED_GLASS);
    a.setGlassUi?.(EMBED_GLASS_UI);
    a.setVol(64);
    a.setTheme(dark ? "dark" : "light");
    a.setPalette?.(0);
    a.setOpenInLowkey?.(false);
    a.resetScroll();
    const mine = run;
    const alive = () => run === mine;
    const d = w.document;
    // The pointer rests low on the right between moves, where it hides nothing.
    let p: Pt = { x: d.documentElement.clientWidth * 0.7, y: d.documentElement.clientHeight * 0.78 };
    const show = (q: Pt) => alive() && ((pointer = p = q), (shown = true));
    const m: Mouse = {
      move: (to, ms = 650) => {
        const from = shown && pointer ? pointer : p;
        return tween(ms, (k) => show({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k }), alive);
      },
      async click(el, dx = 0.5) {
        if (!el || !alive()) return false;
        await m.move(mid(el, dx));
        if (!alive()) return false;
        // Press and the app's reaction land on the same frame.
        pressed = true;
        (el as HTMLElement).click();
        await wait(120);
        pressed = false;
        return alive();
      },
      async drag(from, to, ms, f, lift = 0) {
        pressed = true;
        await tween(ms, (k) => {
          const q = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k - Math.sin(k * Math.PI) * lift };
          show(q);
          f?.(k, q);
        }, alive);
        pressed = false;
      },
      hide: () => alive() && (shown = false),
      async key(label, what, ms = 900) {
        if (!alive()) return;
        const n = (keycap?.n ?? 0) + 1;
        keycap = { label, what, ms, n };
        await wait(ms);
        // A newer key press keeps its own cap.
        if (alive() && keycap?.n === n) keycap = null;
      },
    };
    // The next scene starts as soon as this one is done and its result had a moment on screen; no dead air.
    const t0 = clock();
    setTimeout(async () => {
      if (!alive()) return;
      await FEATURES[i].scene({ a, d, w, m, alive });
      await wait(FEATURES[i].hold ?? HOLD);
      if (!alive()) return;
      took[i] = clock() - t0;
      advance(mine);
    }, closing ? 650 : 350);
  }

  /** Moves on, but only while the section is on screen. */
  function advance(mine: number) {
    if (run !== mine) return;
    if (paused) return void setTimeout(() => advance(mine), 300);
    pick(active + 1);
  }

  function pick(i: number) {
    active = (i + FEATURES.length) % FEATURES.length;
    // More tabs than fit: the row slides the picked one to its middle (horizontally only, never the page).
    const t = tabsEl?.children[active] as HTMLElement | undefined;
    if (tabsEl && t) tabsEl.scrollTo({ left: t.offsetLeft - (tabsEl.clientWidth - t.offsetWidth) / 2, behavior: "smooth" });
    run++;
    play(active);
  }

  let poll: ReturnType<typeof setTimeout> | undefined;
  function connect() {
    if (app) return;
    try {
      const w = frame?.contentWindow as (Window & { lk?: EmbeddedApp }) | null;
      if (w?.lk) {
        app = w.lk;
        app.setTheme(dark ? "dark" : "light");
        app.setActive(inView);
        play(active);
        return;
      }
    } catch {}
    poll = setTimeout(connect, 120);
  }

  $effect(() => {
    app?.setTheme(dark ? "dark" : "light");
  });
  $effect(() => {
    app?.setActive(inView);
  });
  $effect(() => {
    if (!inView) frozenAt ||= performance.now();
    else if (frozenAt) (frozenMs += performance.now() - frozenAt), (frozenAt = 0);
  });

  const paused = $derived(!inView || reduce || !app);

  onMount(() => {
    reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!secEl || typeof IntersectionObserver === "undefined") {
      mountFrame = inView = true;
      return;
    }
    const pre = new IntersectionObserver(
      ([e]) => e.isIntersecting && ((mountFrame = true), pre.disconnect()),
      { rootMargin: "400px 0px" },
    );
    const vis = new IntersectionObserver(([e]) => (inView = e.isIntersecting), { threshold: 0.25 });
    pre.observe(secEl);
    vis.observe(secEl);
    return () => {
      clearTimeout(poll);
      run++;
      pre.disconnect();
      vis.disconnect();
    };
  });
</script>

<section class="features-sec" id="features" bind:this={secEl} aria-labelledby="features-title">
  <div class="wrap">
    <header class="head">
      <h2 id="features-title">Built in, so nothing gets in the way.</h2>
      <p class="sub">The real app, running right here.</p>
    </header>

    <div class="tabs" role="tablist" aria-label="Features" bind:this={tabsEl}>
      {#each FEATURES as f, i (f.id)}
        <button
          type="button"
          role="tab"
          class="tab"
          class:on={active === i}
          aria-selected={active === i}
          aria-controls="feature-stage"
          onclick={() => pick(i)}
        >
          {f.label}
          {#if active === i}
            {#key run}
              <i
                class="bar"
                aria-hidden="true"
                style:animation-duration="{took[i] ?? FEATURES[i].dur ?? DUR}ms"
                style:animation-play-state={paused ? "paused" : "running"}
              ></i>
            {/key}
          {/if}
        </button>
      {/each}
    </div>

    <div
      class="stage"
      id="feature-stage"
      role="tabpanel"
      aria-label={FEATURES[active].label}
    >
      {#each ARTS as src (src)}
        <div class="art" class:on={FEATURES[active].art === src} style:background={src} aria-hidden="true"></div>
      {/each}

      <div class="win" class:ready={!!app}>
        <div class="win-glass" class:dark aria-hidden="true"></div>
        {#if mountFrame}
          <iframe bind:this={frame} src="/demo?embed" title="Lowkey feature preview" tabindex="-1" onload={connect}></iframe>
        {/if}
        <svg
          class="cursor"
          class:on={shown}
          class:down={pressed}
          style:translate={pointer ? `${pointer.x}px ${pointer.y}px` : undefined}
          viewBox="0 0 20 20"
          aria-hidden="true"
        ><path class="edge" d="M3 3 19 9.2 11.4 11.4 9.2 19z" /><path d="M3 3 19 9.2 11.4 11.4 9.2 19z" /></svg>
        {#if keycap?.what}
          {#key keycap.n}
            <div class="hud" style:animation-duration="{keycap.ms}ms" style:animation-play-state={inView ? "running" : "paused"} aria-hidden="true"><kbd>{keycap.label}</kbd>{keycap.what}</div>
          {/key}
        {:else if keycap && pointer}
          {#key keycap.n}
            <kbd class="keycap" style:animation-play-state={inView ? "running" : "paused"} style:translate="{pointer.x + 12}px {pointer.y + 12}px" aria-hidden="true">{keycap.label}</kbd>
          {/key}
        {/if}
      </div>
    </div>

    {#key active}
      <p class="cap">
        <strong>{FEATURES[active].lead}</strong>
        {FEATURES[active].rest}{#if FEATURES[active].kbd}&nbsp;<kbd>{FEATURES[active].kbd}</kbd>{/if}
      </p>
    {/key}
  </div>
</section>

<style>
  .features-sec {
    padding: clamp(32px, 6vh, 118px) var(--gut) clamp(24px, 4vh, 96px);
  }
  .wrap {
    max-width: calc(var(--page) + 240px);
    margin: 0 auto;
  }

  .head {
    text-align: center;
  }
  h2 {
    margin: 0;
    font-size: clamp(26px, 3vw, 40px);
    font-weight: 650;
    line-height: 1.14;
    letter-spacing: -0.028em;
    color: var(--fg);
    text-wrap: balance;
  }
  .sub {
    margin: 8px 0 0;
    font-size: 15.5px;
    color: var(--fg-3);
    letter-spacing: -0.005em;
  }

  /* ——— Tabs: pills like the hero's; the active one fills, quietly, as its scene plays ——— */
  .tabs {
    margin: clamp(22px, 3vh, 30px) auto 0;
    width: fit-content;
    max-width: 100%;
    display: flex;
    gap: 2px;
    padding: 6px 24px;
    position: relative;
    box-sizing: border-box;
    /* Cut-off pills fade at the edges instead of ending hard. */
    mask-image: linear-gradient(90deg, transparent, #000 24px, #000 calc(100% - 24px), transparent);
    overflow-x: auto;
    scrollbar-width: none;
  }
  .tabs::-webkit-scrollbar {
    display: none;
  }
  .tab {
    position: relative;
    flex: none;
    overflow: hidden;
    height: 30px;
    padding: 0 13px;
    border: 0;
    border-radius: var(--radius-pill);
    background: transparent;
    color: var(--fg-3);
    font: 500 13px/1 var(--font);
    letter-spacing: -0.006em;
    white-space: nowrap;
    cursor: pointer;
    transition: background 0.16s ease, color 0.16s ease, box-shadow 0.16s ease;
  }
  .tab:hover {
    color: var(--fg);
    background: var(--hover);
  }
  .tab.on {
    color: var(--fg);
    background: var(--panel);
    box-shadow: var(--card-shadow-sm);
  }
  .tab:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }
  /* The scene's progress: a faint wash behind the label, left to right. */
  .bar {
    position: absolute;
    inset: 0;
    z-index: -1;
    background: color-mix(in srgb, var(--fg) 7%, transparent);
    transform-origin: left;
    animation: fill linear both;
  }
  .tab.on {
    isolation: isolate;
  }
  @keyframes fill {
    from { transform: scaleX(0); }
    to { transform: scaleX(1); }
  }

  /* ——— Stage: the painting behind one real, live app window ——— */
  .stage {
    position: relative;
    margin-top: 14px;
    height: min(clamp(460px, 52vw, 760px), max(340px, calc(100svh / var(--zoom, 1) - 250px)));
    border-radius: var(--radius-card);
    overflow: hidden;
    background: linear-gradient(160deg, #c6d8e6 0%, #9ab6b8 60%, #7f9a83 100%);
  }
  .art {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    opacity: 0;
    transform: scale(1.06);
    transition: opacity 0.8s ease, transform 1.6s var(--e);
  }
  .art.on {
    opacity: 1;
    transform: none;
  }

  .win {
    position: absolute;
    inset: clamp(28px, 4vw, 52px) clamp(20px, 5vw, 72px) 0;
    border-radius: 13px 13px 0 0;
    overflow: hidden;
    box-shadow: 0 -8px 40px -10px rgb(0 0 0 / 0.32);
    opacity: 0;
    transform: translateY(14px);
    transition: opacity 0.45s var(--e), transform 0.6s var(--e);
  }
  .win.ready {
    opacity: 1;
    transform: none;
  }
  /* Only the blur: the tint is the app's own (Settings › Transparency), so the glass scene can show through. */
  .win-glass {
    position: absolute;
    inset: 0;
    /* backdrop-filter escapes the parent's rounded overflow clip in Chromium: round it itself. */
    border-radius: inherit;
    background: rgb(255 255 255 / 0.12);
    -webkit-backdrop-filter: blur(28px) saturate(1.6);
    backdrop-filter: blur(28px) saturate(1.6);
  }
  .win-glass.dark {
    background: rgb(14 14 20 / 0.2);
  }
  /* The page's zoom moved from the frame into a scale: WebKit zooms a frame's content with its zoomed parent but lays it
     out unzoomed, cropping the app. One frame px still equals one .win px, so the cursor's coordinates hold. */
  iframe {
    zoom: calc(1 / var(--zoom, 1));
    position: relative;
    display: block;
    width: calc(100% / var(--zoom, 1));
    height: calc(100% / var(--zoom, 1));
    transform: scale(var(--zoom, 1));
    transform-origin: 0 0;
    border: 0;
    background: transparent;
    /* A preview, not a toy: the hero window is the one to click around in. */
    pointer-events: none;
  }
  /* A rounded arrowhead, its tip on the point, as macOS draws it: black with a solid white rim and a soft shadow, so
     it reads on dark glass and bright art alike. It glides, shrinks when it presses, and fades out where it stops. */
  .cursor {
    position: absolute;
    top: 0;
    left: 0;
    z-index: 3;
    width: 24px;
    height: 24px;
    margin: -3.6px 0 0 -3.6px; /* the tip (3, 3 of 20) at 24px */
    overflow: visible;
    fill: #111;
    stroke: #111;
    stroke-width: 1.5;
    stroke-linejoin: round;
    filter: drop-shadow(0 2px 3px rgb(0 0 0 / 0.35));
    transform-origin: 3.6px 3.6px;
    pointer-events: none;
    opacity: 0;
    transform: scale(0.6);
    transition: opacity 0.3s ease, transform 0.3s cubic-bezier(0.32, 0.72, 0, 1);
  }
  .cursor .edge {
    fill: #fff;
    stroke: #fff;
    stroke-width: 4.5;
  }
  .cursor.on {
    opacity: 1;
    transform: scale(1);
  }
  .cursor.on.down {
    transform: scale(0.75);
    transition-duration: 0.3s, 0.1s;
  }
  /* A shortcut mid-window: one quiet pill, its key as a light keycap beside what it does. */
  .hud {
    position: absolute;
    top: 50%;
    left: 50%;
    z-index: 3;
    translate: -50% -50%;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 20px 8px 8px;
    border-radius: 999px;
    background: rgb(18 18 22 / 0.62);
    -webkit-backdrop-filter: blur(20px) saturate(1.6);
    backdrop-filter: blur(20px) saturate(1.6);
    box-shadow: 0 0 0 0.5px rgb(255 255 255 / 0.14), 0 12px 32px rgb(0 0 0 / 0.3);
    color: #fff;
    font: 500 15px/1 var(--font-sans, system-ui);
    letter-spacing: -0.01em;
    white-space: nowrap;
    pointer-events: none;
    animation: hud ease forwards;
  }
  .hud kbd {
    min-width: 34px;
    padding: 8px 12px;
    border-radius: 999px;
    background: #fff;
    color: #111;
    font: 600 14px/1 var(--font-sans, system-ui);
    text-align: center;
  }
  @keyframes hud {
    0% { opacity: 0; transform: translateY(6px); }
    12%, 85% { opacity: 1; transform: none; }
    100% { opacity: 0; transform: translateY(-4px); }
  }
  .keycap {
    position: absolute;
    top: 0;
    left: 0;
    z-index: 3;
    padding: 3px 7px;
    border-radius: 6px;
    background: rgb(17 17 17 / 0.85);
    color: #fff;
    font: 600 11px/1 var(--font-sans, system-ui);
    pointer-events: none;
    animation: cap 0.9s ease forwards;
  }
  @keyframes cap {
    0% { opacity: 0; scale: 0.9; }
    15%, 75% { opacity: 1; scale: 1; }
    100% { opacity: 0; }
  }
  .cap {
    margin: 16px auto 0;
    max-width: 60ch;
    text-align: center;
    font-size: 16px;
    line-height: 1.5;
    color: var(--fg-2);
    animation: rise 0.45s var(--e) both;
  }
  .cap strong {
    font-weight: 600;
    color: var(--fg);
  }
  @keyframes rise {
    from { opacity: 0; transform: translateY(4px); }
  }
  kbd {
    font: inherit;
    font-size: 11px;
    font-weight: 550;
    padding: 1px 6px;
    border-radius: 5px;
    background: var(--surface);
    color: var(--fg-3);
    box-shadow: 0 0 0 0.5px var(--border-strong);
  }

  @media (max-width: 680px) {
    .stage {
      height: 420px;
    }
    .win {
      inset: 20px 12px 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .art,
    .win {
      transition: none;
    }
    .cap {
      animation: none;
    }
  }
</style>
