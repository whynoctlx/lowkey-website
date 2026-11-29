<script lang="ts">
  import { L } from "../i18n";
  import { enter, exit, glide, motion, nudge } from "../actions/motion.svelte";
  import PlayIcon from "../components/PlayIcon.svelte";
  import type { Playback } from "./Player.svelte";
  import { fisheye } from "../utils/fisheye";
  import { wavePath } from "../utils/ring";
  import { WAVE_N, WAVE_REST, WAVE_BAR, vizStat } from "../actions/motion.svelte";

  let { playback, playing, key, seek, close, solid, setSolid, expanded, onToggleFull }: {
    playback: Playback;
    /** Playing as the app holds it. */
    playing: boolean;
    /** The transport, as the media keys drive it. */
    key: (k: "prev" | "next" | "toggle") => void;
    seek: (ms: number) => void;
    close: () => void;
    /** Opaque over the window glass (Settings › Visualizer › Solid background); its button shows only under the glass ground. */
    solid: boolean;
    setSolid: (on: boolean) => void;
    /** When embedded in the website preview, mirrors the host's fullscreen state and delegates toggling to it. */
    expanded?: boolean;
    onToggleFull?: () => void;
  } = $props();

  const item = $derived(playback.item);
  const d = $derived(item?.decorations);
  // The largest cover Soloist gives.
  const cover = $derived.by(() => {
    const c = d?.visual_identity?.cover ?? [];
    return (["xlarge", "large", "default"].map((k) => c.find((x) => x.size === k)).find(Boolean) ?? c[0])?.url;
  });
  const title = $derived(d?.identity?.name ?? "");
  const artists = $derived((d?.creators ?? []).map((c) => c.entity?.decorations?.identity?.name).filter(Boolean).join(", "));

  /** The cover bulged a little towards a sphere (with `.shade`'s light): an SVG displacement filter, its map drawn once. */
  const FISH = 0.1;
  const fishMap = (() => {
    const n = 256;
    const c = document.createElement("canvas");
    c.width = c.height = n;
    c.getContext("2d")?.putImageData(new ImageData(fisheye(n, FISH, 0.8) as Uint8ClampedArray<ArrayBuffer>, n, n), 0, 0);
    return c.toDataURL();
  })();

  /** The wave at rest, until `meter` (motion.svelte.ts) draws it from the sound's spectrum. Its box reaches the tallest
   *  point (1.5 of --viz-bar past the ball, in the ball's radii: 1 + 1.5 × 0.72). */
  const REST = wavePath(Array(WAVE_N).fill(1 + WAVE_BAR * WAVE_REST));
  const REACH = 1 + 1.5 * WAVE_BAR;
  // On embedded previews, use d.show() without focus so opening the visualizer never scrolls the parent page.
  const modal = (d: HTMLDialogElement) => {
    if (document.documentElement.classList.contains("embed")) {
      d.show();
    } else {
      d.showModal();
      d.focus({ preventScroll: true });
    }
  };

  // A song change slides the cover and names the way it went: back (from the left) within 3 s of previous, else on.
  let backAt = 0;
  const dir = () => (Date.now() - backAt < 3000 ? -1 : 1);
  const press = (k: "prev" | "next" | "toggle") => ((backAt = k === "prev" ? Date.now() : 0), key(k));

  // Progress, as the player's: the line runs on its own (`glide`, a linear run to the end in the time left) from each
  // report; the clock only drives the times, once a second while playing. A seek holds its value until the next report.
  const duration = $derived(d?.playback?.duration_ms ?? 0);
  let now = $state(Date.now());
  $effect(() => {
    if (!playing) return;
    now = Date.now();
    const t = setInterval(() => (now = Date.now()), 1000);
    return () => clearInterval(t);
  });
  const at = (t: number) => {
    const p = playback.position;
    return p ? Math.max(0, Math.min(duration, p.position_ms + (t - p.timestamp_ms) * p.speed)) : 0;
  };
  let seeking = $state<number | null>(null);
  let seekTimer: ReturnType<typeof setTimeout> | undefined;
  $effect(() => {
    void playback.position;
    seeking = null;
  });
  const shownPos = $derived(seeking ?? at(now));
  const runFrom = $derived(at(Date.now()));
  const runFor = $derived(!motion.reduce && playing && seeking === null && duration && playback.position?.speed ? (duration - runFrom) / playback.position.speed : 0);
  function seekTo(v: number) {
    seeking = Math.max(0, Math.min(duration, v));
    seek(seeking);
    clearTimeout(seekTimer);
    seekTimer = setTimeout(() => (seeking = null), 2000);
  }
  // As a video player: the controls (close, the sides' glyphs, the foot) and the pointer hide while the window isn't
  // focused, or 2.5 s after the last move or key, unless the pointer rests on a control; any move, key or focus brings
  // them back. Timers only on activity: nothing runs while still.
  let still = $state(false);
  let focused = $state(document.hasFocus());
  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  function wake(e?: Event) {
    still = false;
    clearTimeout(idleTimer);
    if (!(e?.target as Element | null)?.closest?.(".foot, .close")) idleTimer = setTimeout(() => (still = true), 2500);
  }
  $effect(() => {
    wake();
    return () => clearTimeout(idleTimer);
  });
  // While hidden, the first press only brings the controls back (also the press that focuses the window): it doesn't
  // skip, seek or pause.
  let focusAt = 0;
  let swallow = false;
  function first(e: PointerEvent) {
    swallow = still || !focused || Date.now() - focusAt < 300;
    if (swallow) e.preventDefault(), e.stopPropagation();
    wake(e);
  }
  const eat = (e: Event) => swallow && ((swallow = false), e.preventDefault(), e.stopPropagation());
  let nativeFull = $state(false);
  const full = $derived(expanded !== undefined ? expanded : nativeFull);
  $effect(() => {
    if (expanded !== undefined) return;
    const sync = () => (nativeFull = !!document.fullscreenElement);
    sync();
    document.addEventListener("fullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  });
  function toggleFull() {
    if (onToggleFull) return onToggleFull();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }
  const mmss = (ms: number) => {
    const s = Math.floor(ms / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  };
</script>

<!-- The whole window: the song's cover in a ring of bars; the cover itself plays and pauses (paused, it dims under a
     play glyph). The window's left and right sides, top to bottom, are previous and next, their glyphs at the foot
     either side of the song and its artists. Its close button or Esc closes it. -->
<svelte:window onfocus={() => ((focused = true), (focusAt = Date.now()), wake())} onblur={() => (focused = false)} />
<dialog
  class="viz" class:paused={!playing} class:idle={still || !focused} aria-label={L.player.visualizer} tabindex="-1" use:modal
  in:enter={{ y: 0, sheet: true }} out:exit={{ y: 0, sheet: true, f: 0.6 }}
  oncancel={(e) => (e.preventDefault(), close())}
  onpointermove={wake} onpointerdowncapture={first} onclickcapture={eat} onkeydown={wake}
>
  <!-- The frame rate as drawn (Settings › Visualizer › Full-window visualizer › Frame rate caps it); none at rest. -->
  {#if vizStat.fps}<span class="t-label fps">{L.settings.fps(vizStat.fps)}</span>{/if}
  <button class="ic close solid" aria-label={solid ? L.player.vizGlass : L.player.vizSolid} aria-pressed={solid} onclick={() => setSolid(!solid)}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><rect class:fill={solid} x="4" y="5" width="16" height="14" rx="2" /></svg>
  </button>
  <button class="ic close full" aria-label={full ? L.player.exitFullScreen : L.player.fullScreen} onclick={toggleFull}>
    {#if full}
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /></svg>
    {:else}
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>
    {/if}
  </button>
  <button class="ic close" aria-label={L.player.closeVisualizer} onclick={close}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
  </button>
  <button class="side prev" use:nudge={-1.5} aria-label={L.player.previous} onclick={() => press("prev")}>
    <span class="skip"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="fill" d="M19 19 9 12l10-7z" /><path d="M5.5 18.5v-13" /></svg></span>
  </button>
  <div class="disc">
    <!-- The wave: a faint --now fill, its outline a thin --now line. -->
    <svg class="ring" viewBox="{-REACH} {-REACH} {2 * REACH} {2 * REACH}" aria-hidden="true">
      <path class="wave edge" d={REST} vector-effect="non-scaling-stroke" />
    </svg>
    <button class="face" aria-label={playing ? L.common.pause : L.common.play} onclick={() => press("toggle")}>
      {#key item?.uri}
        <span class="art" in:enter={{ x: 24 * dir(), y: 0, scale: 0.96 }} out:exit={{ x: -24 * dir(), y: 0, scale: 0.96 }}>
          {#if cover}<img src={cover} alt="" class:vector={cover.endsWith(".svg")} />{:else}<span class="blank"></span>{/if}
        </span>
      {/key}
      <span class="shade" aria-hidden="true"></span>
      <svg class="defs" aria-hidden="true">
        <filter id="viz-fish" x="0" y="0" width="1" height="1" primitiveUnits="objectBoundingBox" color-interpolation-filters="sRGB">
          <feImage href={fishMap} x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="map" />
          <feDisplacementMap in="SourceGraphic" in2="map" scale={FISH} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <span class="glyph"><PlayIcon {playing} /></span>
    </button>
  </div>
  <div class="foot">
    {#key item?.uri}
      <div class="names" in:enter={{ x: 16 * dir(), y: 0 }} out:exit={{ x: -16 * dir(), y: 0 }}>
        <p class="t-page">{title}</p>
        <p class="t-label">{artists}</p>
      </div>
    {/key}
    <div class="prog">
      <span class="t-label time">{mmss(shownPos)}</span>
      <div class="line" style:--f={duration ? Math.min(1, shownPos / duration) : 0} use:glide={{ from: duration ? runFrom / duration : 0, ms: runFor }}>
        <div class="bed well" aria-hidden="true"></div>
        <div class="bed" aria-hidden="true"><div class="lit"></div></div>
        <input
          type="range" min="0" max={duration || 1} step="1000" aria-label={L.player.position} aria-valuetext={L.player.of(mmss(shownPos), mmss(duration))}
          value={shownPos} disabled={!duration}
          oninput={(e) => (seeking = +e.currentTarget.value)}
          onchange={(e) => seekTo(+e.currentTarget.value)}
        />
      </div>
      <span class="t-label time">{mmss(duration)}</span>
    </div>
  </div>
  <button class="side next" use:nudge={1.5} aria-label={L.player.next} onclick={() => press("next")}>
    <span class="skip"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="fill" d="m5 5 10 7-10 7z" /><path d="M18.5 5.5v13" /></svg></span>
  </button>
</dialog>

<style>
  /* Three columns (previous, the cover, next) over two rows; the cover spans both, so it sits at the window's very
     centre, and the foot (the names, the progress) lies over its lower part as an overlay. */
  .viz { position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: 0; border: none; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, calc(var(--viz-cover) * 1.6)) minmax(0, 1fr); grid-template-rows: minmax(0, 1fr) auto; }
  .viz:focus { outline: none; }
  .viz::backdrop { background: none; }
  .close { position: absolute; top: var(--sp-5); right: var(--sp-5); z-index: 1; }
  .close.full { right: calc(var(--sp-5) + var(--ctl-h) * 1.25 + var(--sp-0)); }
  .close.solid { right: calc(var(--sp-5) + 2 * (var(--ctl-h) * 1.25 + var(--sp-0))); display: none; }
  :global(html.vibrancy.ground-glass) .close.solid { display: grid; }
  /* Left of the buttons (two, three with the glass ground's), level with them. */
  .fps { position: absolute; top: var(--sp-5); right: calc(var(--sp-5) + 2 * (var(--ctl-h) * 1.25 + var(--sp-0)) + var(--sp-2)); z-index: 1; height: calc(var(--ctl-h) * 1.25); display: flex; align-items: center; font-variant-numeric: tabular-nums; }
  :global(html.vibrancy.ground-glass) .fps { right: calc(var(--sp-5) + 3 * (var(--ctl-h) * 1.25 + var(--sp-0)) + var(--sp-2)); }
  /* Each on its own layer (will-change): the wave's path changes with every level, and in a shared layer each
     repaint would run the cover's displacement filter again (on the CPU, the whole cover: a stutter at full screen);
     the disc's push is then a GPU scale, painting nothing. */
  .disc { grid-area: 1 / 2 / -1 / 3; place-self: center; position: relative; width: var(--viz-cover); aspect-ratio: 1; will-change: transform; }
  .face { position: absolute; inset: 0; padding: 0; border: none; border-radius: 50%; background: none; overflow: hidden; display: grid; place-items: center; will-change: transform; contain: layout style paint; }
  .art, .art img, .blank { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .art { transform: translateZ(0); backface-visibility: hidden; }
  .art img { filter: url(#viz-fish); }
  /* Fisheye off (Settings › Visualizer): a flat picture, neither bulged, shaded nor faded at its edge. */
  :global(html.viz-flat) .art img { filter: none; }
  /* Crisp vector art (the demo's own Lowkey sleeve) tears under the bulge; keep it flat. */
  .art img.vector { filter: none; }
  :global(html.viz-flat) .face { -webkit-mask-image: none; mask-image: none; }
  :global(html.viz-flat) .shade { display: none; }
  .defs { position: absolute; width: 0; height: 0; }
  .face::after, .shade { content: ""; position: absolute; inset: 0; }
  .glyph { position: relative; z-index: 1; width: 22%; aspect-ratio: 1; display: grid; }
  .glyph :global(svg) { width: 100%; height: 100%; }
  /* Room for the wave's tallest point (1.5 times --viz-bar past the ball): its viewBox, in the ball's radii. */
  .ring { position: absolute; left: calc(-1.5 * var(--viz-bar)); top: calc(-1.5 * var(--viz-bar)); width: calc(100% + 3 * var(--viz-bar)); height: calc(100% + 3 * var(--viz-bar)); pointer-events: none; overflow: visible; will-change: transform; }
  /* A side: its whole column, top to bottom, its glyph in the foot row (subgrid), level with the names, at the edge. */
  .side { grid-row: 1 / -1; display: grid; grid-template-rows: subgrid; padding: 0 var(--gutter); border: none; background: none; }
  .prev { grid-column: 1; justify-items: start; }
  .next { grid-column: 3; justify-items: end; }
  .skip { grid-row: 2; align-self: center; margin-bottom: var(--sp-7); width: calc(var(--ctl-h) * 1.5); height: calc(var(--ctl-h) * 1.5); display: grid; place-items: center; border-radius: var(--r-2); }
  .skip svg { width: 50%; height: 50%; fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }
  .skip svg .fill, .close svg .fill { fill: currentColor; }
  .close svg { width: 50%; height: 50%; fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }
  .close { width: calc(var(--ctl-h) * 1.25); height: calc(var(--ctl-h) * 1.25); display: grid; place-items: center; padding: 0; border: none; border-radius: var(--r-2); background: none; }
  /* The foot's middle: the names (a song change slides them, so they lie in one cell) over the progress. */
  .foot { grid-area: 2 / 2; position: relative; z-index: 1; margin-bottom: var(--sp-7); display: grid; gap: var(--sp-4); min-width: 0; }
  .names { grid-area: 1 / 1; display: flex; flex-direction: column; align-items: center; gap: var(--sp-0); text-align: center; min-width: 0; }
  /* Progress: the times either side of a thin line (a --now fill over a well) that the native range on top seeks. */
  .prog { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: var(--sp-3); }
  .time { font-variant-numeric: tabular-nums; }
  .line { position: relative; height: var(--ctl-h); }
  .bed { position: absolute; left: 0; right: 0; top: 50%; height: 3px; margin-top: -1.5px; border-radius: 1.5px; overflow: hidden; }
  .lit { position: absolute; inset: 0; transform: translateX(calc((var(--f) - 1) * 100%)); }
  .line input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; appearance: none; background: none; }
  .line input::-webkit-slider-thumb { appearance: none; width: 1px; height: 100%; border: none; }
  .names p { margin: 0; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
