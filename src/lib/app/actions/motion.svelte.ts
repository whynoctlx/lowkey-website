import { remember } from "../settings";
import { ring, wavePath } from "../utils/ring";
// The animation engine (AGENTS.md "Motion"). Every animation in the app goes through here:
// - CSS uses the time tokens --m-1 … --m-7, all derived from --motion (this file sets it), never literal ms.
// - Elements that appear or disappear use `in:enter` and `out:exit` together: a start and an end, always.
// The speed is one setting in ms (Settings › Appearance › Interface, localStorage `motion`), 0 turns motion off.
import { cubicInOut, cubicOut } from "svelte/easing";
/** --ease (+page.svelte) for the Web Animations API: ease-in-out, the same curve as `cubicInOut`. */
export const EASE = "cubic-bezier(0.65, 0, 0.35, 1)";
/** --ease-out (+page.svelte): the sidebar's smooth ease-out, the same curve as `cubicOut`. */
export const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";

export const MOTION_DEFAULT = 200;
export const MOTION_MAX = 400;

/** `reduce` follows the system's Reduce Motion live, so a switch while the app runs applies at once. */
/** `tap`: the playing marker pulses on the sound's bass (Settings › Visualizer › Live visualizer, `beat-tap`, off). */
export const LIVE_DEFAULT = 50;
/** `live`: how lively its bars are, 0 (calm) to 100 (Settings › Visualizer › Liveliness, `beat-live`). */
/** `focusOnly`: the tap stops while the window isn't focused (Settings › Visualizer › Only while focused, `beat-focus`, on). */
/** `vizFps`: how often the visualizer redraws, a second (Settings › Visualizer › Full-window visualizer › Frame rate, `viz-fps`); over
 *  60 it draws between the ~60 levels a second, eased from one to the next (as the display allows). */
export const VIZ_FPS = [30, 60, 90, 120, 175, 240];
export const motion = $state({ ms: MOTION_DEFAULT, reduce: false, tap: false, live: LIVE_DEFAULT, focusOnly: true, vizFps: 60, vizFish: true, eqFps: 60 });
/** `eqFps`: how often the playing marker's bars move, a second (Settings › Visualizer › Playing marker › Frame rate,
 *  `eq-fps`, 30 or 60). */
export const EQ_FPS = [30, 60];
/** `vizFish`: the visualizer's cover a sphere, bulged and shaded (Settings › Visualizer › Full-window visualizer › Fisheye, `viz-fish`,
 *  on); off (`html.viz-flat`), a flat picture. */

const reduced = () => motion.reduce;

export function setMotion(ms: number) {
  motion.ms = Math.max(0, Math.min(MOTION_MAX, Math.round(ms)));
  document.documentElement.style.setProperty("--motion", `${motion.ms}ms`);
  remember("motion", String(motion.ms));
}

export function initMotion() {
  const mq = matchMedia("(prefers-reduced-motion: reduce)");
  motion.reduce = mq.matches;
  mq.addEventListener("change", (e) => (motion.reduce = e.matches));
  let ms = MOTION_DEFAULT;
  try {
    const v = localStorage.getItem("motion");
    if (v !== null && Number.isFinite(+v)) ms = +v;
  } catch {}
  setMotion(ms);
  try {
    motion.tap = localStorage.getItem("beat-tap") === "1";
    motion.focusOnly = localStorage.getItem("beat-focus") !== "0";
    const f = Number(localStorage.getItem("viz-fps"));
    if (VIZ_FPS.includes(f)) motion.vizFps = f;
    motion.vizFish = localStorage.getItem("viz-fish") !== "0";
    if (localStorage.getItem("eq-fps") === "30") motion.eqFps = 30;
    const v = localStorage.getItem("beat-live");
    if (v !== null && Number.isFinite(+v)) motion.live = Math.max(0, Math.min(100, +v));
  } catch {}
  document.documentElement.classList.toggle("viz-flat", !motion.vizFish);
}

export function setEqFps(fps: number) {
  motion.eqFps = fps;
  remember("eq-fps", String(fps));
}

export function setVizFish(on: boolean) {
  motion.vizFish = on;
  document.documentElement.classList.toggle("viz-flat", !on);
  remember("viz-fish", on ? "1" : "0");
}

export function setBeatTap(on: boolean) {
  motion.tap = on;
  remember("beat-tap", on ? "1" : "0");
}

export function setBeatFocus(on: boolean) {
  motion.focusOnly = on;
  remember("beat-focus", on ? "1" : "0");
}

export function setVizFps(fps: number) {
  motion.vizFps = fps;
  remember("viz-fps", String(fps));
}

export function setBeatLive(v: number) {
  motion.live = Math.max(0, Math.min(100, Math.round(v)));
  remember("beat-live", String(motion.live));
}

// The sound's levels (`beat.rs`, ~60 a second, 0–1): the five bands, bass … highs, each its own bar of every playing
// marker, left to right; then the visualizer's 32-band spectrum (zeros while it is closed). Rust already smooths them (an instant rise, a ~150 ms fall), so each is just set; `meter(null)` hands the bars
// back to CSS. A loud hit reaches 1.5 times the marker's height, past its box (a transform, so nothing moves).
// The CSS loop runs on until the first levels come (a tap starting takes a moment), and either hand-over glides: each
// bar from where it stands into what drives it next (an implicit to-keyframe follows the loop or the levels under it).
export function meter(levels: number[] | null) {
  const html = document.documentElement;
  if (!!levels === html.classList.contains("beat")) return set(levels);
  // The visualizer's disc too, over twice as long (--m-6): a pause winds it down, a play winds it up (its wave, a
  // path, eases on its own: `set`).
  const ringEls = [...document.querySelectorAll<HTMLElement>(".disc")];
  const bars = [...document.querySelectorAll<HTMLElement>(".eq:not(.held) i"), ...ringEls];
  const from = bars.map((b) => getComputedStyle(b).transform);
  html.classList.toggle("beat", !!levels);
  set(levels);
  if (motion.ms && !motion.reduce)
    bars.forEach((b, i) => {
      b.getAnimations().forEach((a) => a.id === "hand" && a.cancel());
      b.animate([{ transform: from[i], offset: 0 }], { id: "hand", duration: motion.ms * (ringEls.includes(b) ? 2 : 1), easing: EASE });
    });
}

/** The visualizer's wave: each point's height (0–1.5 of `--viz-bar`), `WAVE_N` round the ball, drawn as one smooth
 *  path (`wavePath`) in the ring's units: the ball's radius 1, `--viz-bar` 0.72 of it (`--viz-bar` is 0.36 of the
 *  cover). Without levels it glides down to rest over --m-6 (a frame loop only for that while), then stops. */
export const WAVE_N = 64;
export const WAVE_REST = 0.08;
export const WAVE_BAR = 0.72;
let wave = Array<number>(WAVE_N).fill(WAVE_REST);
let falling = 0;
/** The visualizer's frame rate as drawn, counted over each second it draws (0 at rest), shown by its controls. */
export const vizStat = $state({ fps: 0 });
let frames = 0, since = 0;
const drawWave = (w = wave) => {
  const d = wavePath(w.map((h) => 1 + WAVE_BAR * h));
  for (const p of document.querySelectorAll(".ring .wave")) p.setAttribute("d", d);
  const t = performance.now();
  if (t - since > 1500) (since = t), (frames = 0); // after a rest: count from now
  else if (++frames, t - since >= 1000) (vizStat.fps = Math.round((frames * 1000) / (t - since))), (since = t), (frames = 0);
};
function waveDown() {
  cancelAnimationFrame(falling);
  falling = 0;
  cancelAnimationFrame(tween);
  tween = 0;
  if (!document.querySelector(".ring") || !motion.ms || motion.reduce) return (wave.fill(WAVE_REST), drawWave());
  const from = [...wave], t0 = performance.now(), dur = motion.ms * 2;
  const step = (t: number) => {
    const p = Math.min(1, (t - t0) / dur), e = cubicInOut(p);
    wave = from.map((w) => w + (WAVE_REST - w) * e);
    drawWave();
    falling = p < 1 ? requestAnimationFrame(step) : ((vizStat.fps = 0), 0);
  };
  falling = requestAnimationFrame(step);
}

/** The visualizer disc's push: the ring's bottom bars' height (eased once more, up quickly, down softly). */
let kick = 0;
/** When the visualizer last drew: its state follows every level, its drawing only `motion.vizFps` times a second. */
let drawn = 0;
/** When the playing marker last moved (`motion.eqFps`). */
let eqAt = 0;
/** Over 60 fps: display frames (at most `motion.vizFps` a second) draw between the last drawn state and the newest,
 *  over one level's ~16.7 ms; the loop stops once it is there, so it runs only while levels come. */
let tween = 0;
let from = { wave, kick: 0 }, shown = { wave, kick: 0 }, at = 0;
const push = (kk: number, k: number) => {
  for (const r of document.querySelectorAll<HTMLElement>(".ring")) r.parentElement!.style.transform = `scale(${1 + 0.45 * k * kk})`;
};
function between(k: number) {
  from = shown;
  at = performance.now();
  if (tween) return;
  const step = (t: number) => {
    const f = Math.min(1, (t - at) / (1000 / 60));
    if (f < 1 && t - drawn < 1000 / motion.vizFps - 2) return void (tween = requestAnimationFrame(step)); // 2 ms of slack
    drawn = t;
    shown = { wave: from.wave.map((w, i) => w + (wave[i] - w) * f), kick: from.kick + (kick - from.kick) * f };
    drawWave(shown.wave);
    push(shown.kick, k);
    tween = f < 1 ? requestAnimationFrame(step) : 0;
  };
  tween = requestAnimationFrame(step);
}

function set(levels: number[] | null) {
  // The visualizer's ring (`.ring`): a wave whose every point grows out from the ball by its point of the spectrum. The bass pushes the whole disc (cover and ring) towards the viewer as far as its bars stand: the mean of
  // the spectrum's lowest seven bands (40–150 Hz, the ring's bottom), so it rides the bass, not only its kicks. Both
  // by Liveliness (`k`: 1 at 50, the default; 1.5 at 100; 0.5 at 0): the bars reach k times
  // as far, the disc grows k times 45% at most (squared, so the hits leap and the bed under them stays small).
  const k = 0.5 + motion.live / 100;
  const fps = motion.vizFps;
  const viz = motion.reduce ? null : levels;
  const low = viz ? (viz.slice(5, 12).reduce((a, b) => a + b, 0) / 7) ** 2 : 0; // squared: a loud hit stands out from the bed
  kick = viz ? kick + (low - kick) * (low > kick ? 0.5 : 0.2) : 0;
  const now = performance.now();
  const draw = !viz || (fps <= 60 && now - drawn >= 1000 / fps - 4); // 4 ms of slack: the levels come ~16.7 ms apart
  if (draw) {
    drawn = now;
    if (viz) push(kick, k);
    else for (const r of document.querySelectorAll<HTMLElement>(".ring")) r.parentElement!.style.transform = "";
  }
  if (viz && document.querySelector(".ring")) {
    cancelAnimationFrame(falling);
    falling = 0;
    const v = ring(viz.slice(5, 5 + 32), WAVE_N);
    wave = wave.map((w, i) => w + (WAVE_REST + (1 - WAVE_REST) * k * v[i] - w) * 0.6); // a touch more ease, so a start glides
    if (draw) drawWave(), (shown = { wave, kick });
    else if (fps > 60) between(k);
  } else if (!viz && wave.some((w) => w !== WAVE_REST)) waveDown();
  if (levels && now - eqAt < 1000 / motion.eqFps - 4) return;
  eqAt = now;
  for (const eq of document.querySelectorAll<HTMLElement>(".eq")) {
    const bars = eq.children as HTMLCollectionOf<HTMLElement>;
    for (let i = 0; i < bars.length; i++)
      bars[i].style.transform = levels && !eq.classList.contains("held") ? `scaleY(${0.15 + 1.35 * (levels[i] ?? 0)})` : "";
  }
}

type Opts = {
  /** Travel in px (positive = from/to below). */
  y?: number;
  /** Sideways travel in px (positive = from/to the right). */
  x?: number;
  /** Start/end scale, 1 = none. */
  scale?: number;
  /** Duration as a multiple of the speed setting. */
  f?: number;
  /** Delay as a multiple of the speed setting. */
  delay?: number;
  /** Grow from / shrink to zero height, so the content around follows instead of jumping. */
  collapse?: boolean;
  /** A dialog in the top layer: fades and travels `y` by layout (--dy, added to its inset), never a transform, since
   *  WebKit draws a transformed top-layer element without the page zoom (UI scale): it opened small and stretched. */
  sheet?: boolean;
  /** "out": the smooth ease-out (`--ease-out`, the sidebar's) instead of the default in-out. */
  ease?: "out";
};

/** Where a leaving element stands as it starts to leave: its opacity, lift and scale as drawn, so one still entering
 *  leaves from there. `in:` and `out:` are two transitions in Svelte; an exit doesn't stop the entrance, it starts at
 *  rest, so a page swapped mid-entrance snapped full and in place before fading (switching playlists quickly). */
type From = { o: number; tx: number; ty: number; s: number };

function run(node: Element, { x = 0, y = 0, scale = 1, f = 1, delay = 0, collapse = false, sheet = false, ease }: Opts, intro = false, from: From = { o: 1, tx: 0, ty: 0, s: 1 }) {
  const still = reduced();
  const easing = ease === "out" ? cubicOut : cubicInOut;
  const h = collapse ? (node as HTMLElement).offsetHeight : 0;
  // Collapsing shrinks the padding and margins with the height (and lifts min-height), or a padded row stops at its
  // padding and min-height, then jumps the rest of the way at the end.
  const box = collapse ? getComputedStyle(node) : null;
  const edges = box ? (["padding-top", "padding-bottom", "margin-top", "margin-bottom"] as const).map((k) => [k, parseFloat(box.getPropertyValue(k)) || 0] as const) : [];
  // A sheet: opacity in keyframes; --dy and its backdrop's --t per frame, since WebKit doesn't animate custom
  // properties in keyframes. An entering sheet gets its start state at once: the first tick comes a frame late.
  if (sheet) {
    const el = node as HTMLElement;
    const tick = (t: number, u: number) => {
      el.style.setProperty("--t", String(t));
      el.style.setProperty("--dy", `${still ? 0 : u * y}px`);
    };
    if (intro) tick(still || !motion.ms ? 1 : 0, 1);
    return { duration: motion.ms * f, delay: motion.ms * delay, easing, css: (t: number) => `opacity:${t};`, tick };
  }
  return {
    duration: motion.ms * f,
    delay: motion.ms * delay,
    easing,
    css: (t: number, u: number) =>
      `opacity:${t * from.o};--t:${t};` +
      (still || (!x && !y && scale === 1 && !from.tx && !from.ty && from.s === 1) ? "" : `transform:translate(${from.tx + u * x}px, ${from.ty + u * y}px) scale(${from.s + (scale - from.s) * u});`) +
      // border-box: `h` is the offsetHeight, padding included; content-box added the padding again, so a padded
      // element grew past its size and dropped back at the end.
      (collapse ? `box-sizing:border-box;height:${t * h}px;min-height:0;overflow:hidden;` + edges.map(([k, v]) => `${k}:${t * v}px;`).join("") : ""),
  };
}

/** The start: fades in, rising `y` px and growing from `scale`. Pair it with `out:exit`. */
export const enter = (node: Element, o: Opts = {}) => run(node, { y: 8, ...o }, true);

/** Pinning writes of the leaving elements, applied together in a microtask. */
const pins: (() => void)[] = [];

/** The end: the start played back, at the same speed. Unless it collapses, the leaving element is pinned
 *  where it stands (absolute, same box), so what replaces it takes its place at once instead of stacking below. */
export function exit(node: Element, o: Opts = {}) {
  const el = node as HTMLElement;
  // Read before pinning: an entrance still running is in the computed style.
  const cs = getComputedStyle(el);
  const m = cs.transform === "none" ? null : new DOMMatrixReadOnly(cs.transform);
  const from = { o: parseFloat(cs.opacity) || 0, tx: m?.m41 ?? 0, ty: m?.m42 ?? 0, s: m?.a ?? 1 };
  // One already out of the flow (absolute, fixed) stays as it is: pinned to its rounded offsetWidth, a text sized by
  // its content wrapped onto a second line as it left.
  if (!o.collapse && el.offsetParent && cs.position !== "absolute" && cs.position !== "fixed") {
    const { offsetTop: top, offsetLeft: left, offsetWidth: width, offsetHeight: height } = el;
    // Written together after every leaving sibling has read its box: a write between two reads forced a layout per row.
    pins.push(() => Object.assign(el.style, { position: "absolute", top: `${top}px`, left: `${left}px`, width: `${width}px`, height: `${height}px`, margin: "0", pointerEvents: "none" }));
    if (pins.length === 1) queueMicrotask(() => pins.splice(0).forEach((f) => f()));
  }
  return run(node, { y: -4, ...o }, false, from);
}

/** One observer for every marquee (a track list holds dozens): each observed box runs its marquee's fit. */
const fits = new WeakMap<Element, () => void>();
let mqRo: ResizeObserver | undefined;
const mqObserver = () => (mqRo ??= new ResizeObserver((es) => new Set(es.map((e) => fits.get(e.target))).forEach((f) => f?.())));

/** A line too long for its box glides to its end and back (.marquee in +page.svelte), only while `on` (playing); hover
 *  holds it so its links can be clicked. Measured on resize only: no timers. The first child is what moves. */
export function marquee(node: HTMLElement, on: boolean) {
  const inner = node.firstElementChild as HTMLElement | null;
  // The glide's own leg in WAAPI: back to the start once stopped, or on to the end when it starts again mid-way back.
  let leg: Animation | null = null;
  /** Where a leg to the end lands (null for one going back). */
  let legEnd: number | null = null;
  // The CSS glide let run to the start after a stop that came while it was already gliding back.
  let ending: Animation | null = null;
  const fit = (): void => {
    // Inside the floating dock while its width glides: measured once it lands, not each frame.
    if (dockRun?.playState === "running" && node.closest(".dock")) return void dockRun.finished.then(fit, fit);
    const d = inner ? inner.scrollWidth - node.clientWidth : 0;
    node.classList.toggle("mq-long", d > 1);
    node.classList.toggle("mq-on", (on || !!ending) && d > 1 && motion.ms > 0);
    node.style.setProperty("--mq", `${-Math.max(0, d)}px`);
    // About 30px a second across, never under four --m-7 steps (the holds at each end included).
    node.style.setProperty("--mq-n", String(Math.max(4, d / 13)));
    // The box changed under a leg to the end (a playing row shows its icon): re-aimed from where it stands, so it lands
    // on the CSS glide's new end and hold instead of jumping there.
    if (inner && leg && legEnd !== null && leg.playState === "running" && legEnd !== -Math.max(d, 1)) {
      const x = new DOMMatrix(getComputedStyle(inner).transform).m41;
      const wait = Math.max(0, Number(leg.effect?.getTiming().delay ?? 0) - Number(leg.currentTime ?? 0));
      leg.cancel();
      forward(x, wait, wait > 0);
    }
  };
  /** A leg from `x` to the end after `wait` ms, the CSS glide taking over at its hold there (80 % of an iteration). */
  const forward = (x: number, wait: number, gentle: boolean) => {
    if (!inner) return;
    const d = Math.max(inner.scrollWidth - node.clientWidth, 1);
    // One iteration of the CSS glide (.marquee: --m-7 × --mq-n, a peek 1.5 × that); the move itself is its middle 60 %.
    const t = motion.ms * 3 * Math.max(4, d / 13) * (node.classList.contains("peek") ? 1.5 : 1);
    const ms = t * 0.6 * Math.min(1, (d + x) / d);
    inner.style.animationDelay = `${ms + wait - t * 0.8}ms`;
    legEnd = -d;
    // From rest under the pointer it eases off gently but soon gets going (the glide's symmetric in-out curve crept for
    // a second), then eases into the hold at the end as the CSS glide does.
    const easing = gentle ? "cubic-bezier(0.3, 0, 0.4, 1)" : getComputedStyle(node).getPropertyValue("--ease-glide").trim() || "ease-in-out";
    leg = inner.animate([{ transform: `translateX(${x}px)` }, { transform: `translateX(${-d}px)` }], { duration: ms, delay: wait, easing });
  };
  const ro = mqObserver();
  const boxes = inner ? [node, inner] : [node];
  for (const b of boxes) fits.set(b, fit), ro.observe(b);
  return {
    update(v: boolean) {
      if (ending) {
        // Asked to glide again before it got home: it just keeps going, as if never stopped.
        const a = ending;
        ending = null;
        a.onfinish = null;
        a.effect?.updateTiming({ iterations: Infinity });
        if (v) return void ((on = v), fit());
      }
      // Stopped while already gliding back (an odd, reversed iteration, between its holds): the CSS glide finishes
      // this leg itself and ends at its 20 % point, home, instead of a new leg from rest (that stalled, then sped up).
      const css = !v && !leg ? inner?.getAnimations().find((a) => a instanceof CSSAnimation) : undefined;
      const c = css?.effect?.getComputedTiming();
      if (css && c && c.currentIteration! % 2 === 1 && c.progress! > 0.2 && c.progress! <= 0.8) {
        on = false;
        ending = css;
        css.effect!.updateTiming({ iterations: c.currentIteration! + 0.8 });
        css.onfinish = () => ((ending = null), fit());
        return;
      }
      // Where the line stands now (mid-glide, or mid-way back), so neither stopping nor starting again jumps.
      const x = inner && (leg || node.classList.contains("mq-on")) ? new DOMMatrix(getComputedStyle(inner).transform).m41 : 0;
      leg?.cancel();
      leg = legEnd = null;
      node.classList.remove("mq-back");
      if (inner) inner.style.animationDelay = "";
      on = v;
      fit();
      // A peek starting from rest runs its first leg here too, so it can leave already moving (below).
      const peekStart = v && x >= 0 && node.classList.contains("peek");
      if (!inner || (x >= 0 && !peekStart)) return;
      const d = Math.max(inner.scrollWidth - node.clientWidth, 1);
      const t = motion.ms * 3 * Math.max(4, d / 13) * (node.classList.contains("peek") ? 1.5 : 1);
      const easing = getComputedStyle(node).getPropertyValue("--ease-glide").trim() || "ease-in-out";
      if (node.classList.contains("mq-on")) {
        // Started again on the way back (or a peek from rest): it glides on from here to the end, so it never starts
        // over. A peek waits a beat (two --m-4 steps) before it sets off, so a pointer passing over doesn't stir every line.
        forward(x, peekStart ? motion.ms * 2 : 0, peekStart);
      } else if (!v) {
        // Stopped mid-glide (a card left by the pointer): it glides back from where it stands, not a jump to the start.
        // Meanwhile .mq-back keeps the line at full width.
        node.classList.add("mq-back");
        leg = inner.animate([{ transform: `translateX(${x}px)` }, { transform: "none" }], { duration: t * 0.6 * Math.min(1, -x / d), easing });
        leg.onfinish = () => node.classList.remove("mq-back");
      }
    },
    destroy: () => boxes.forEach((b) => (ro.unobserve(b), fits.delete(b))),
  };
}

/** The floating player's width (+page.svelte): as wide as `bar` wants (measured unbounded, so no container query
 *  trims it; the dock's CSS max-width keeps it inside the body). A new width glides on --ease over --m-4, the one
 *  animated width (AGENTS.md). The bar stays the dock's full width meanwhile, so the now part is pinned to the
 *  capsule's left edge and the controls to its right (Player.svelte's grid): only the now column's room changes,
 *  clipped by the dock. A fit asking for the width it already glides to lets it run on; one asking for another starts
 *  from the width drawn now. The first fit, and any with no motion, lands at once. */
/** The capsule's width with both halves equal: 2 × the wider side + the centre track + gaps + padding. Reads are
 *  batched (plain width, tracks, styles), then one write and one read. Without a .side (narrow), or not three
 *  columns, the plain max-content width stands. Reasoning check: centre midpoint = padL + wide + gap + centre/2
 *  = want/2 when padL = padR (both are --sp-2), so it sits on the dock's midpoint. */
/** The player's side buttons cut for room (`data-cut`, Player's `fitSide`) shown again while measuring what it wants;
 *  returns the putting back. */
function uncut(bar: HTMLElement) {
  const cut = [...bar.querySelectorAll<HTMLElement>("[data-cut]")];
  for (const el of cut) delete el.dataset.cut;
  return () => cut.forEach((el) => (el.dataset.cut = ""));
}
function floatWidth(bar: HTMLElement) {
  const [now, mid, side] = [".now", ".center", ".side"].map((q) => bar.querySelector<HTMLElement>(q));
  const plain = bar.getBoundingClientRect().width;
  if (!now || !mid || !side) return plain;
  const cs = getComputedStyle(bar);
  const cols = cs.gridTemplateColumns.split(" ").map(parseFloat);
  const m = getComputedStyle(side);
  if (cols.length !== 3 || cols.some(isNaN) || m.display === "none") return plain;
  const extra = 2 * (parseFloat(cs.columnGap) || 0) + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + cols[1];
  const marg = (parseFloat(m.marginLeft) || 0) + (parseFloat(m.marginRight) || 0);
  now.style.width = side.style.width = "max-content";
  const wide = Math.max(now.getBoundingClientRect().width, side.getBoundingClientRect().width + marg);
  now.style.width = side.style.width = "";
  return 2 * wide + extra;
}
/** The narrowest the floating player gets at a fixed width: every button it shows in full, and room for the visualizer's
 *  even when it isn't there (`viz` false: Live visualizer off or hidden), the now part as wide as the side, the centre
 *  down to its own least (the transport, at least the grid's 240px). Sets `--float-side` on the dock, so the side
 *  columns hold their buttons and the centre gives way first (Player.svelte). */
export function floatMin(dock: HTMLElement, bar: HTMLElement, viz: boolean) {
  const side = bar.querySelector<HTMLElement>(".side"), mid = bar.querySelector<HTMLElement>(".transport");
  if (!side) return 0;
  // Measured unbounded, so no container query hides the volume or the side.
  const w = dock.style.width;
  dock.style.maxWidth = "none";
  dock.style.width = "9999px";
  const recut = uncut(bar);
  const cs = getComputedStyle(bar), m = getComputedStyle(side);
  side.style.width = "max-content";
  if (mid) mid.style.width = "max-content";
  const icon = side.querySelector<HTMLElement>(".icon")?.getBoundingClientRect().width ?? 0;
  const wide = Math.ceil(side.getBoundingClientRect().width + (parseFloat(m.marginLeft) || 0) + (parseFloat(m.marginRight) || 0) + (viz ? 0 : icon + (parseFloat(m.columnGap) || 0)));
  const centre = Math.max(240, mid?.getBoundingClientRect().width ?? 0); // 240: the centre column's least (Player.svelte)
  side.style.width = dock.style.maxWidth = "";
  if (mid) mid.style.width = "";
  dock.style.width = w;
  recut();
  dock.style.setProperty("--float-side", `${wide}px`);
  const extra = 2 * (parseFloat(cs.columnGap) || 0) + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + centre;
  // 661: Player.svelte hides the volume at a dock of 660px and less.
  return Math.max(661, Math.ceil(2 * wide + extra));
}
let dockRun: Animation | null = null;
let dockTo = 0;
export function fitFloat(dock: HTMLElement, bar: HTMLElement, on: boolean, instant = false) {
  // Where it stands as drawn now (a glide under way included), read before the glide stops.
  const shown = dock.style.width ? dock.getBoundingClientRect().width : 0;
  const run = dockRun;
  const at = run?.playState === "running" ? run.currentTime : null;
  if (run) (run.onfinish = null), run.cancel();
  dockRun = null;
  bar.style.width = dock.style.overflow = "";
  if (!on) return void ((dock.style.width = ""), (dockTo = 0));
  dock.style.maxWidth = "none";
  dock.style.width = "9999px";
  bar.style.width = "max-content";
  const recut = uncut(bar);
  const want = Math.ceil(floatWidth(bar));
  recut();
  bar.style.width = dock.style.maxWidth = "";
  dock.style.width = `${want}px`;
  const end = dock.getBoundingClientRect().width;
  const hold = (r: Animation) => {
    dockRun = r;
    // Clipped to the capsule meanwhile: the now column, narrower than its text, never shows outside the glass.
    dock.style.overflow = "hidden";
    r.onfinish = r.oncancel = () => dockRun === r && ((dock.style.overflow = ""), (dockRun = null));
  };
  // Asked again for where it already goes (a second change in one song): the glide carries on untouched.
  if (!instant && run && at != null && want === dockTo) {
    run.currentTime = at;
    run.play();
    return hold(run);
  }
  dockTo = want;
  if (instant || !shown || Math.abs(shown - end) < 1 || !motion.ms) return;
  hold(dock.animate([{ width: `${shown}px` }, { width: `${end}px` }], { duration: motion.ms, easing: EASE })); // --ease, --m-4
}

/** Fake-smooth progress: while `ms` > 0 the progress fill runs linearly from `from` (0–1) to the end in `ms`, as
 *  compositor animations (Web Animations), over whatever the clock sets underneath. A new report restarts them; `ms` 0
 *  (paused, dragging) cancels them and the live value shows. Nothing is re-created, so the input under them is untouched. */
export function glide(node: HTMLElement, o: { from: number; ms: number }) {
  let runs: Animation[] = [];
  const set = ({ from, ms }: { from: number; ms: number }) => {
    runs.forEach((a) => a.cancel());
    runs = [];
    if (!(ms > 0)) return;
    const timing = { duration: ms, easing: "linear", fill: "forwards" } as const;
    // The fill slides in from the left (.lit) while its content slides back the same (.lit-in), so it stays put.
    const lit = node.querySelector(".lit");
    const litIn = node.querySelector(".lit-in");
    if (lit) runs.push(lit.animate([{ transform: `translateX(${(from - 1) * 100}%)` }, { transform: "translateX(0%)" }], timing));
    if (litIn) runs.push(litIn.animate([{ transform: `translateX(${(1 - from) * 100}%)` }, { transform: "translateX(0%)" }], timing));
  };
  set(o);
  return { update: set, destroy: () => set({ from: 0, ms: 0 }) };
}

/** The sidebar's glide (+page.svelte): each element already stands where the change puts it and slides there from
 *  its `dx` px aside, on --ease-out over --m-4, transform only; `fade` fades in (1) or out (-1) beside them.
 *  `done` runs when all rest, or at once with no motion. */
export function slide(moves: [HTMLElement, number][], fade: { el: HTMLElement; dir: 1 | -1 } | null, done: () => void) {
  if (!motion.ms || reduced()) return done();
  const timing = { id: "slide", duration: motion.ms, easing: EASE_OUT }; // --ease-out, the sidebar's
  const runs = moves.filter(([, dx]) => Math.abs(dx) > 0.5).map(([el, dx]) => el.animate([{ transform: `translateX(${dx}px)` }, { transform: "none" }], timing));
  if (fade) runs.push(fade.el.animate([{ opacity: fade.dir > 0 ? 0 : 1 }, { opacity: fade.dir > 0 ? 1 : 0 }], { ...timing, fill: "forwards" }));
  Promise.all(runs.map((a) => a.finished)).then(done, () => {});
}

/** One layout change, animated (FLIP): records where the tiles of `grids` and everything below the grids (up to their
 *  scroller) stand, runs `change`, then glides each from its old place to its new one. Only what is on screen moves.
 *  Used by the sidebar (Library.svelte). */
/** `scale` off: a resized element only moves (a section a row joined or left isn't stretched). */
export function glides(grids: HTMLElement[], change: () => void, scale = true, ease = EASE) {
  if (!motion.ms || reduced()) return change();
  const scroller = grids[0] && findScroller(grids[0]);
  const view = scroller?.getBoundingClientRect() ?? { top: 0, bottom: innerHeight };
  const els = new Set<HTMLElement>();
  for (const g of grids) {
    for (const k of g.children) els.add(k as HTMLElement);
    for (let el: Element | null = g; el && el !== scroller && el.parentElement; el = el.parentElement)
      for (let s = el.nextElementSibling; s; s = s.nextElementSibling) els.add(s as HTMLElement);
  }
  const list = [...els];
  // Where each is seen now (an unfinished glide included), so a new glide carries on from there instead of jumping.
  const before = list.map((el) => el.getBoundingClientRect());
  for (const el of list) el.getAnimations().forEach((a) => a.id === "glide" && a.cancel());
  change();
  const after = list.map((el) => el.getBoundingClientRect());
  // Page deltas; an element inside another that moves (a section below, its own grid's tiles) moves only by the
  // difference, since its transform adds to its parent's.
  const delta = new Map(list.map((el, i) => [el, [before[i].left - after[i].left, before[i].top - after[i].top]]));
  const timing = { id: "glide", duration: motion.ms, easing: ease }; // --ease, as enter/exit
  const seen = (r: DOMRect) => r.bottom > view.top - 100 && r.top < view.bottom + 100;
  list.forEach((el, i) => {
    let [dx, dy] = delta.get(el)!;
    for (let p = el.parentElement; p && p !== scroller; p = p.parentElement) {
      const d = delta.get(p as HTMLElement);
      if (d) {
        dx -= d[0];
        dy -= d[1];
        break;
      }
    }
    // An element that changed size also scales from its old size, from its top-left corner.
    const sx = after[i].width ? before[i].width / after[i].width : 1;
    const sy = after[i].height ? before[i].height / after[i].height : 1;
    const scaled = scale && (Math.abs(sx - 1) > 0.005 || Math.abs(sy - 1) > 0.005);
    if ((Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5 || scaled) && (seen(before[i]) || seen(after[i])))
      el.animate(
        [
          { transform: `translate(${dx}px, ${dy}px)` + (scaled ? ` scale(${sx}, ${sy})` : ""), transformOrigin: "0 0" },
          { transform: "none", transformOrigin: "0 0" },
        ],
        timing,
      );
  });
}

function findScroller(node: Element) {
  for (let el = node.parentElement; el; el = el.parentElement) {
    const o = getComputedStyle(el).overflowY;
    if (o === "auto" || o === "scroll") return el;
  }
  return null;
}

/** A skip button's answer to a click: its arrow (`.fill` in the glyph) darts `dx` px the way it skips and springs back,
 *  while the bar holds still. Off under reduced motion or with motion 0. */
export function nudge(node: HTMLElement, dx: number) {
  const go = () => {
    // The whole glyph darts: the arrow alone ran into its bar.
    const glyph = node.querySelector("svg");
    if (!glyph || !motion.ms || reduced()) return;
    glyph.animate(
      [{ transform: "none" }, { transform: `translateX(${dx}px)`, offset: 0.4 }, { transform: "none" }],
      { duration: motion.ms, easing: EASE },
    );
  };
  node.addEventListener("click", go);
  node.addEventListener("press", go);
  return { update: (v: number) => void (dx = v), destroy: () => (node.removeEventListener("click", go), node.removeEventListener("press", go)) };
}

/** A jump button's answer to a click: its turning arrow (`.arc`) winds `deg` the way it jumps and springs back, as a
 *  dial turned, while its seconds (`text`) dip and come back. Off under reduced motion or with motion 0. */
export function spin(node: HTMLElement, deg: number) {
  const go = () => {
    if (!motion.ms || reduced()) return;
    const o = { duration: motion.ms, easing: EASE }; // --ease
    node.querySelector(".arc")?.animate([{ transform: "none" }, { transform: `rotate(${deg}deg)`, offset: 0.35 }, { transform: "none" }], o);
    node.querySelector("text")?.animate([{ transform: "none", opacity: 1 }, { transform: "scale(0.8)", opacity: 0.5, offset: 0.35 }, { transform: "none", opacity: 1 }], o);
  };
  node.addEventListener("click", go);
  node.addEventListener("press", go);
  return { update: (v: number) => void (deg = v), destroy: () => (node.removeEventListener("click", go), node.removeEventListener("press", go)) };
}

/** A press that came from a key (media keys, Space), not the pointer: the button dips as `:active` does, then its
 *  own click move (`nudge`, `pop`) runs. Nothing on a disabled button; off under reduced motion or with motion 0. */
export function press(node: HTMLElement | undefined, ease = EASE) {
  if (!node || node.matches(":disabled") || !motion.ms || reduced()) return;
  node.animate([{ transform: "none" }, { transform: "scale(0.9)", offset: 0.3 }, { transform: "none" }], { duration: motion.ms, easing: ease }); // --m-4, --ease
  node.dispatchEvent(new Event("press"));
}

/** A dragged row let go `dy` px from its slot: it glides the rest of the way in (transform only). */
export function settle(node: Element, dy: number, ease = EASE) {
  if (!dy || !motion.ms || reduced()) return;
  node.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: motion.ms, easing: ease });
}

/** A list whose rows move between its sections (a pin, an unpin): `change` runs, then every `[data-k]` inside `list`
 *  glides from where its key was to where it is now (see `flips`). */
export function reorders(list: HTMLElement | undefined, change: () => void, ease = EASE) {
  const play = flips(list, ease);
  change();
  play?.();
}

/** Notes where every `[data-k]` inside `list` stands; the returned function, called once the list has changed, glides
 *  each from where its key was to where it is now, even when a row is a new element in another section; a key that
 *  wasn't there fades in. Rows off screen before and after are left alone. Keys must be unique in the list. Only fades
 *  under reduced motion; nothing (undefined) with motion 0 or no list. */
/** `delay` (a multiple of the speed setting) holds the rows where they stood till then (`fill: backwards`), e.g. till a
 *  leaving one has faded, so nothing glides over it. `fade: false` leaves a new row to its own `in:enter`: two
 *  fades on one element fought (the later one restarting it from clear, a blink). */
export function flips(list: HTMLElement | undefined, ease = EASE, delay = 0, fade = true) {
  if (!list || !motion.ms) return;
  const all = () => [...list.querySelectorAll<HTMLElement>("[data-k]")];
  const was = new Map(all().map((el) => [el.dataset.k!, el.getBoundingClientRect().top]));
  const view = list.getBoundingClientRect();
  const seen = (y: number) => y > view.top - 100 && y < view.bottom + 100;
  return () => {
    const timing: KeyframeAnimationOptions = { duration: motion.ms, delay: motion.ms * delay, easing: ease, fill: "backwards" };
    for (const el of all()) {
      const from = was.get(el.dataset.k!);
      const top = el.getBoundingClientRect().top;
      if (!seen(top) && (from == null || !seen(from))) continue;
      const dy = from == null ? 0 : from - top;
      if (from == null) fade && el.animate([{ opacity: 0 }, { opacity: 1 }], timing);
      else if (Math.abs(dy) > 0.5 && !reduced()) el.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], timing);
    }
  };
}

/** A toggle's answer to a click: its glyph turns in from `turn` degrees back (repeat's arrows come round) or, at 0,
 *  dips and springs back (shuffle, mute). Off under reduced motion or with motion 0. */
export function pop(node: HTMLElement, turn = 0) {
  const go = () => {
    const glyph = node.querySelector("svg");
    if (!glyph || !motion.ms || reduced()) return;
    glyph.animate(
      turn ? [{ transform: `rotate(${-turn}deg)` }, { transform: "none" }] : [{ transform: "none" }, { transform: "scale(0.8)", offset: 0.3 }, { transform: "none" }],
      { duration: motion.ms, easing: EASE }, // --m-4, --ease: brief (AGENTS.md › Motion)
    );
  };
  node.addEventListener("click", go);
  return { update: (v: number) => void (turn = v), destroy: () => node.removeEventListener("click", go) };
}

/** `.seg`'s underline: one bar under the chosen option that glides to the next one (transform only). Placed without
 *  a transition on mount; re-measured when the switcher resizes (Scale, fonts, counts). */
export function underline(node: HTMLElement, i: number) {
  const place = () => {
    const b = node.children[i] as HTMLElement | undefined;
    if (!b) return;
    node.style.setProperty("--x", `${b.offsetLeft}px`);
    node.style.setProperty("--w", String(b.offsetWidth / 100));
  };
  const ro = new ResizeObserver(place);
  ro.observe(node);
  place();
  requestAnimationFrame(() => (node.dataset.ready = ""));
  return { update: (n: number) => ((i = n), place()), destroy: () => ro.disconnect() };
}

/** A floating layer's flight (a dragged song landing in a playlist or going back): from where it stands to `to`
 *  (translate in px, a scale), fading out, then `done`. Under reduced motion it only fades; with motion 0, at once. */
export function fly(node: HTMLElement, to: { x: number; y: number; scale: number }, done: () => void, ease = EASE) {
  if (!motion.ms) return done();
  const now = { transform: getComputedStyle(node).transform, opacity: 1 };
  const end = reduced() ? { transform: now.transform, opacity: 0 } : { transform: `translate(${to.x}px, ${to.y}px) scale(${to.scale})`, opacity: 0 };
  node.animate([now, end], { duration: motion.ms, easing: ease, fill: "forwards" }).finished.then(done, done); // --m-4
}

/** How far along a glide of `ms` (motion's) started at `t0` is, eased as --ease; 1 under reduced motion or motion 0. */
export function along(t0: number) {
  if (!motion.ms || reduced()) return 1;
  const t = Math.min(1, (performance.now() - t0) / motion.ms);
  return cubicInOut(t);
}
