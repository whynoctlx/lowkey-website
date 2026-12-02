<script lang="ts">
  import { AURORA } from "./aurora.ts";
  import { onMount, tick } from "svelte";
  import { fade } from "svelte/transition";
  import * as demo from "#lib/app/demo.ts";
  import Mark from "#lib/app/components/Mark.svelte";

  let {
    dark = false,
    expanded = $bindable(false),
    onToggleTheme,
  }: {
    dark?: boolean;
    expanded?: boolean;
    onToggleTheme?: () => void;
  } = $props();

  type EmbeddedApp = {
    setTheme: (t: "system" | "light" | "dark") => void;
    setPalette: (p: "studio" | "vinyl") => void;
    setActive: (on: boolean) => void;
    setExpanded?: (on: boolean, scale?: number) => void;
    setOnToggleFull?: (fn: (() => void) | undefined) => void;
    setOnScale?: (fn: ((s: number) => void) | undefined) => void;
    openSettings: (on: boolean) => void;
    openViz: (on: boolean) => void;
    goHome: () => void;
    openPage: (uri: string) => void;
    openQueue: (on: boolean) => void;
  };

  const featuredPlaylist = demo.lib.playlists[0];
  const featuredArtist = demo.lib.artists[0];
  const SCENES = [
    { id: "home", label: "Home" },
    { id: "viz", label: "Visualizer" },
    { id: "playlist", label: "Playlist" },
    { id: "artist", label: "Artist" },
    { id: "queue", label: "Queue" },
    { id: "history", label: "History" },
    { id: "settings", label: "Settings" },
  ] as const;

  let frame: HTMLIFrameElement | undefined = $state();
  let app: EmbeddedApp | undefined = $state();
  let ready = $state(false);
  let interactive = $state(false);
  let inView = $state(true);
  let scene = $state<(typeof SCENES)[number]["id"]>("home");
  let slot: HTMLElement | undefined = $state();
  let wrap: HTMLElement | undefined = $state();
  let slotHeight = $state(0);
  let frameScale = $state(100);
  let vpH = $state(0);
  // The app never lays out shorter than 480px; on a short hero slide shrink it to fit instead of cropping the player.
  const frameZoom = $derived((frameScale / 100) * (expanded || !vpH ? 1 : Math.min(1, vpH / 480)));
  let frameWin: Window | null = null;
  let clearSlotRaf = 0;

  function defaultFsScale() {
    if (typeof window === "undefined") return 80;
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (w < 1120 || h < 660) return 75;
    if (w < 1760 || h < 920) return 80;
    if (w < 2300 || h < 1200) return 90;
    return 100;
  }

  /** Still fixed while it shrinks back into its slot. */
  let closing = $state(false);
  let morphing: Animation[] = [];
  /** The shell's height on the page, which it shrinks back to. */
  let shellH = 0;
  /** Grows the fixed shell from `rect` (its place on the page) to the whole window, or back to it. The shell keeps its
   *  full-screen layout the whole time and is only scaled and clipped (GPU, no relayout of the app per frame). */
  function morph(rect: DOMRect, opening: boolean) {
    morphing.forEach((a) => a.cancel());
    if (!wrap) return Promise.resolve();
    // getBoundingClientRect is in zoomed pixels (.page's zoom); the shell's transform and clip are in its own.
    const z = (wrap as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom || 1;
    const k = rect.width / innerWidth;
    const cut = innerHeight / z - rect.height / z / k;
    const small = {
      transform: `translate(${rect.left / z}px, ${rect.top / z}px) scale(${k})`,
      clipPath: `inset(0 0 ${Math.max(0, cut)}px 0 round ${20 / k}px)`,
    };
    const full = { transform: "translate(0px, 0px) scale(1)", clipPath: "inset(0 0 0px 0 round 0px)" };
    morphing = [wrap.animate(opening ? [small, full] : [full, small], { duration: 520, easing: "cubic-bezier(0.32, 0.72, 0, 1)", fill: "forwards" })];
    const done = () => morphing.forEach((a) => a.cancel());
    return morphing[0].finished.then(done, () => {});
  }

  async function setExpandedState(next: boolean) {
    cancelAnimationFrame(clearSlotRaf);
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (next) {
      if (expanded) return;
      const from = wrap?.getBoundingClientRect();
      shellH = from?.height ?? 0;
      if (slot) slotHeight = Math.ceil(slot.getBoundingClientRect().height);
      closing = false;
      expanded = true;
      interactive = true;
      if (from && !still) {
        await tick();
        morph(from, true);
      }
    } else {
      if (!expanded) return;
      const r = slot?.getBoundingClientRect();
      const to = r && new DOMRect(r.x, r.y, r.width, shellH || r.height);
      expanded = false;
      interactive = false;
      if (to && !still) {
        closing = true;
        await morph(to, false);
        if (expanded) return;
        closing = false;
      }
      clearSlotRaf = requestAnimationFrame(() => (slotHeight = 0));
    }
  }

  function exitPreview() {
    setExpandedState(false);
  }

  function toggleExpanded() {
    setExpandedState(!expanded);
  }

  function handleEsc(e: KeyboardEvent) {
    if (e.key === "Escape" && (expanded || interactive)) {
      e.preventDefault();
      e.stopPropagation();
      exitPreview();
    }
  }

  let pollTimer: ReturnType<typeof setTimeout> | undefined;
  function connectApp() {
    if (app) return;
    try {
      const w = frame?.contentWindow as (Window & { lk?: EmbeddedApp }) | null;
      if (w?.lk) {
        app = w.lk;
        frameWin = w;
        w.addEventListener("keydown", handleEsc, true);
        app.setTheme(dark ? "dark" : "light");
        app.setPalette("studio");
        app.setActive(inView || expanded);
        app.setOnToggleFull?.(toggleExpanded);
        app.setOnScale?.((s) => {
          frameScale = s;
        });
        app.setExpanded?.(expanded, frameScale);
        ready = true;
        return;
      }
    } catch {}
    pollTimer = setTimeout(connectApp, 100);
  }

  $effect(() => {
    const d = dark;
    app?.setTheme(d ? "dark" : "light");
  });

  $effect(() => {
    const visible = inView || expanded;
    app?.setActive(visible);
    if (!visible && interactive) interactive = false;
  });

  $effect(() => {
    document.documentElement.classList.toggle("preview-expanded", expanded);
  });

  $effect(() => {
    const fs = expanded;
    const nextScale = fs ? defaultFsScale() : 100;
    frameScale = nextScale;
    app?.setExpanded?.(fs, nextScale);
  });

  $effect(() => {
    document.documentElement.classList.toggle("preview-interactive", interactive);
  });

  function pickScene(id: (typeof SCENES)[number]["id"]) {
    scene = id;
    if (!app) return;
    if (id === "home") app.goHome();
    else if (id === "viz") app.openViz(true);
    else if (id === "playlist" && featuredPlaylist) app.openPage(featuredPlaylist.uri);
    else if (id === "artist" && featuredArtist) app.openPage(featuredArtist.uri);
    else if (id === "queue") app.openQueue(true);
    else if (id === "history") app.openPage("lowkey:recent");
    else if (id === "settings") app.openSettings(true);
  }

  onMount(() => {
    connectApp();
    const safety = setTimeout(() => (ready = true), 1600);

    const onDocDown = (e: PointerEvent) => {
      if (expanded) return;
      if (interactive && wrap && !wrap.contains(e.target as Node)) exitPreview();
    };
    window.addEventListener("keydown", handleEsc, true);
    window.addEventListener("pointerdown", onDocDown);

    let io: IntersectionObserver | undefined;
    if (slot && typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver(
        ([e]) => {
          inView = e.isIntersecting;
        },
        { threshold: 0.02 },
      );
      io.observe(slot);
    }

    return () => {
      clearTimeout(pollTimer);
      clearTimeout(safety);
      cancelAnimationFrame(clearSlotRaf);
      io?.disconnect();
      document.documentElement.classList.remove("preview-expanded", "preview-interactive");
      window.removeEventListener("keydown", handleEsc, true);
      window.removeEventListener("pointerdown", onDocDown);
      try {
        app?.setOnToggleFull?.(undefined);
        app?.setOnScale?.(undefined);
        frameWin?.removeEventListener("keydown", handleEsc, true);
      } catch {}
    };
  });
</script>

<div class="preview-slot" bind:this={slot} style:min-height={slotHeight ? `${slotHeight}px` : undefined}>
  {#if expanded}
    <button
      type="button"
      class="fs-scrim"
      aria-label="Exit fullscreen preview"
      onpointerdown={(e) => e.stopPropagation()}
      onclick={(e) => {
        e.stopPropagation();
        exitPreview();
      }}
    ></button>
  {/if}

  <div class="preview-shell" class:expanded={expanded || closing} bind:this={wrap}>
    <!-- Painterly Impressionist canvas backdrop framing the live native window -->
    <div class="canvas-frame">
      <div class="canvas-art" style:background={AURORA.violet} aria-hidden="true"></div>

      <div class="bezel" class:live={interactive}>
        <div class="viewport" class:ready bind:clientHeight={vpH}>
          <div class="glass-bg" aria-hidden="true"></div>
          <iframe
            bind:this={frame}
            src="/demo?embed"
            title="Lowkey interactive preview"
            class:interactive
            style:--z={frameZoom}
            onload={connectApp}
          ></iframe>

          {#if !ready}
            <div class="loading" aria-hidden="true" out:fade={{ duration: 320 }}>
              <span class="pulse-mark">
                <Mark />
              </span>
              <span class="load-bar"></span>
            </div>
          {:else if !interactive}
            <button
              type="button"
              class="guard"
              aria-label="Interact with the live Lowkey preview"
              onclick={() => (interactive = true)}
            >
              <span class="guard-pill">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3.5v15.4l4.1-3.8 2.6 5.9 2.7-1.2-2.6-5.7h5.6z" /></svg>
                <span>Click to try Lowkey live</span>
              </span>
            </button>
          {/if}
        </div>
      </div>
    </div>

    <!-- Whisper-quiet minimal control strip -->
    <div class="dock-bar" role="toolbar" aria-label="Interactive preview controls">
      {#if interactive}
        <button type="button" class="pill done-btn" onclick={exitPreview}>
          {expanded ? "Exit · Esc" : "Done · Esc"}
        </button>
        <span class="sep" aria-hidden="true"></span>
      {/if}

      <div class="group" role="group" aria-label="App views">
        {#each SCENES as s (s.id)}
          <button
            type="button"
            class="pill"
            class:active={scene === s.id}
            onclick={() => pickScene(s.id)}
          >{s.label}</button>
        {/each}
      </div>

      <span class="sep" aria-hidden="true"></span>

      <div class="group">
        {#if onToggleTheme}
          <button
            type="button"
            class="pill icon-only"
            onclick={onToggleTheme}
            aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
            title={dark ? "Light mode" : "Dark mode"}
          >
            {#if dark}
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 3v2M12 19v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M3 12h2M19 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
              </svg>
            {:else}
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" />
              </svg>
            {/if}
          </button>
        {/if}

        <button type="button" class="pill expand" class:active={expanded} onclick={toggleExpanded}>
          <span>{expanded ? "Exit full screen" : "Full screen"}</span>
          {#if expanded}
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /></svg>
          {:else}
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>
          {/if}
        </button>
      </div>
    </div>
  </div>
</div>

<style>
  .preview-slot {
    width: 100%;
    max-width: calc(var(--page) + 240px);
    margin: clamp(20px, 3.5vh, 52px) auto 0;
  }

  .fs-scrim {
    position: fixed;
    inset: 0;
    z-index: 90;
    border: 0;
    padding: 0;
    background: rgb(10 11 16 / 0.72);
    contain: strict;
    cursor: pointer;
    animation: fs-fade 0.16s ease-out both;
  }
  @keyframes fs-fade {
    from { opacity: 0; }
  }

  .preview-shell {
    position: relative;
    width: 100%;
    z-index: 2;
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  /* Lush painterly frame echoing the Monet garden artwork canvas */
  .canvas-frame {
    position: relative;
    width: 100%;
    padding: clamp(18px, min(3.6vw, 3.5vh), 44px);
    border-radius: clamp(16px, 2vw, 22px);
    overflow: hidden;
    background:
      radial-gradient(60% 50% at 30% 25%, #8ab4a6, transparent 70%),
      radial-gradient(60% 50% at 75% 75%, #5f7f63, transparent 70%),
      linear-gradient(160deg, #67877c 0%, #4b6d60 100%);
    box-shadow:
      0 0 0 0.5px rgb(0 0 0 / 0.08),
      0 20px 56px -28px rgb(0 0 0 / 0.22);
  }
  :global(html.dark) .canvas-frame {
    box-shadow:
      0 0 0 0.5px rgb(255 255 255 / 0.1),
      0 26px 68px -28px rgb(0 0 0 / 0.72);
  }

  .canvas-art {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    pointer-events: none;
    user-select: none;
    transform: scale(1.01);
  }

  .bezel {
    position: relative;
    z-index: 1;
    border-radius: 13px;
    box-shadow: var(--window);
  }

  .viewport {
    position: relative;
    width: 100%;
    height: clamp(260px, calc(100svh / var(--zoom, 1) - 530px), 780px);
    border-radius: 13px;
    overflow: hidden;
  }

  .glass-bg {
    position: absolute;
    inset: 0;
    z-index: 0;
    pointer-events: none;
    contain: strict;
    transform: translateZ(0);
    background: rgb(255 255 255 / 0.12);
    /* backdrop-filter escapes the parent's rounded overflow clip in Chromium: round it itself. */
    border-radius: inherit;
    -webkit-backdrop-filter: blur(26px) saturate(1.7);
    backdrop-filter: blur(26px) saturate(1.7);
  }
  :global(html.dark) .glass-bg {
    background: rgb(14 14 20 / 0.2);
    -webkit-backdrop-filter: blur(28px) saturate(1.65);
    backdrop-filter: blur(28px) saturate(1.65);
  }

  /* The page's zoom is cancelled on the frame and folded into its scale instead: WebKit zooms a frame's content with
     its zoomed parent but lays it out unzoomed, so the app came out 10% too big and cropped (and flickered). */
  .viewport iframe {
    --k: calc(var(--z, 1) * var(--zoom, 1));
    zoom: calc(1 / var(--zoom, 1));
    position: absolute;
    top: 0;
    left: 0;
    z-index: 1;
    isolation: isolate;
    display: block;
    width: calc(100% / var(--k));
    height: calc(100% / var(--k));
    transform: scale(var(--k));
    transform-origin: 0 0;
    border: 0;
    background: transparent;
    pointer-events: none;
    opacity: 0;
    scale: 0.985;
    filter: blur(10px);
    transition: opacity 0.6s var(--e), scale 0.9s var(--e), filter 0.7s var(--e);
  }
  .viewport iframe.interactive {
    pointer-events: auto;
  }
  .viewport.ready iframe {
    opacity: 1;
    scale: 1;
    filter: none;
  }

  .guard {
    position: absolute;
    inset: 0;
    z-index: 3;
    border: 0;
    padding: 16px;
    background: transparent;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background 0.22s ease;
  }
  .guard:hover,
  .guard:focus-visible {
    background: rgb(0 0 0 / 0.08);
  }
  .guard-pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 11px 20px;
    border-radius: var(--radius-pill);
    font: 500 13.5px/1 var(--font);
    letter-spacing: -0.01em;
    color: var(--cta-fg);
    background: var(--cta-bg);
    box-shadow: 0 12px 30px -8px rgb(0 0 0 / 0.35);
    opacity: 0;
    transform: translateY(4px) scale(0.97);
    transition: opacity 0.2s ease, transform 0.24s var(--e);
  }
  .guard-pill svg {
    width: 14px;
    height: 14px;
    fill: currentColor;
  }
  .guard:hover .guard-pill,
  .guard:focus-visible .guard-pill {
    opacity: 1;
    transform: none;
  }

  .loading {
    position: absolute;
    inset: 0;
    z-index: 2;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 14px;
  }
  /* A short sweep under the mark while the live app boots. */
  .load-bar {
    position: relative;
    width: 72px;
    height: 2px;
    border-radius: 2px;
    overflow: hidden;
    background: rgb(255 255 255 / 0.14);
  }
  .load-bar::after {
    content: "";
    position: absolute;
    inset: 0;
    width: 40%;
    border-radius: inherit;
    background: rgb(255 255 255 / 0.75);
    animation: sweep 1.1s var(--glide) infinite;
  }
  @keyframes sweep {
    from { translate: -100% 0; }
    to { translate: 250% 0; }
  }
  .pulse-mark {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    color: rgb(255 255 255 / 0.8);
    animation: pulse 1.6s ease-in-out infinite;
  }
  .pulse-mark :global(svg) {
    width: 24px;
    height: 24px;
  }
  @keyframes pulse {
    50% { opacity: 0.35; }
  }

  /* Quiet hairline control strip below the canvas */
  .dock-bar {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 4px 8px;
    margin-top: 14px;
    padding: 4px;
    border-radius: var(--radius-pill);
    background: var(--surface);
    box-shadow: 0 0 0 0.5px var(--border);
  }

  .group {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 2px;
  }
  .sep {
    width: 1px;
    height: 14px;
    background: var(--border-strong);
  }

  .pill {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    height: 28px;
    padding: 0 11px;
    border: 0;
    border-radius: var(--radius-pill);
    background: transparent;
    color: var(--fg-2);
    font: 500 12.5px/1 var(--font);
    letter-spacing: -0.006em;
    cursor: pointer;
    transition: background 0.16s ease, color 0.16s ease, box-shadow 0.16s ease;
  }
  .pill.icon-only {
    width: 28px;
    padding: 0;
  }
  .pill:hover {
    color: var(--fg);
    background: var(--hover);
  }
  .pill.active {
    color: var(--fg);
    background: var(--panel);
    box-shadow: var(--card-shadow-sm);
  }
  .pill.done-btn {
    color: var(--cta-fg);
    background: var(--cta-bg);
    font-weight: 550;
  }
  .pill.done-btn:hover {
    background: var(--cta-bg-hover);
    color: var(--cta-fg);
  }
  .pill svg {
    width: 13.5px;
    height: 13.5px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.9;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  /* Fullscreen expanded mode */
  /* Full screen: the painting fills the window and the app sits on it as on the page, a band of painting around it. */
  .preview-shell.expanded {
    --fs-pad: clamp(20px, 3.6vw, 72px);
    position: fixed;
    inset: 0;
    z-index: 100;
    width: auto;
    height: auto;
    max-width: none;
    margin: 0;
    display: flex;
    flex-direction: column;
    contain: layout style;
    transform-origin: 0 0;
  }
  .preview-shell.expanded .canvas-frame {
    flex: 1;
    min-height: 0;
    padding: var(--fs-pad) var(--fs-pad) max(var(--fs-pad), 64px);
    display: flex;
    flex-direction: column;
    border-radius: 0;
  }
  .preview-shell.expanded .bezel,
  .preview-shell.expanded .bezel.live {
    flex: 1;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  .preview-shell.expanded .viewport {
    flex: 1;
    min-height: 0;
    height: auto;
  }
  .preview-shell.expanded .dock-bar {
    position: absolute;
    left: 50%;
    bottom: 14px;
    z-index: 2;
    transform: translateX(-50%);
    width: max-content;
    max-width: calc(100% - 28px);
    margin: 0;
    background: var(--panel);
    box-shadow: var(--ring-pill);
  }

  @media (max-width: 680px) {
    .canvas-frame {
      padding: 12px;
      border-radius: 16px;
    }
    .viewport {
      height: 400px;
    }
    .sep {
      display: none;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .pulse-mark, .load-bar::after { animation: none; }
    .viewport iframe { scale: 1; filter: none; }
  }
</style>
