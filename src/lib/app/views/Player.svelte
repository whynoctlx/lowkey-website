<script lang="ts" module>
  // Soloist entity envelope: see Soloist WebSocket API docs.
  export type Entity = {
    uri: string;
    decorations?: {
      identity?: { name?: string };
      visual_identity?: { cover?: { url: string; size: string }[] };
      creators?: { entity: Entity }[];
      playback?: { duration_ms?: number };
    };
  };
  export type Position = { position_ms: number; timestamp_ms: number; speed: number };
  export type Options = { shuffle: boolean; repeat: "off" | "context" | "track" };
  export type Playback = {
    status: string;
    item?: Entity;
    position?: Position;
    volume: number;
    options?: Options;
    available_actions?: Record<string, unknown>;
  };
  /** The buttons Settings › Player › Buttons can hide (play, previous and next always show). */
  export const PLAYER_BUTTONS = ["seek", "viz", "queue", "like", "shuffle", "repeat", "volume"] as const;
  export type PlayerButton = (typeof PLAYER_BUTTONS)[number];
  /** The seek and volume steps' ranges (whole seconds, whole percent). */
  export const SEEK_STEPS = [1, 30] as const;
  export const VOL_STEPS = [1, 20] as const;
  /** The floating player's fixed width, in px (CSS still keeps it inside the body's gutters); 0: Maximum, the body's
   *  whole width less its gutters. */
  export const FLOAT_WIDTHS = [400, 8000] as const;
  /** Settings › Player (one setting, `player`): what the now-playing text shows, the bar's size (html.player-small/large),
   *  docked or floating (where it sits, hiding while scrolling), the buttons, the right time, long names, the keys'
   *  steps. */
  export type PlayerLook = {
    album: boolean;
    year: boolean;
    size: "small" | "normal" | "large";
    float: boolean;
    align: "left" | "center" | "right";
    /** Floating: as wide as its parts want, or `width` px (0: as wide as the body allows). */
    fit: "auto" | "fixed";
    width: number;
    hide: PlayerButton[];
    left: boolean;
    /** The times on the progress: only while it is touched (it swells into a capsule), or always (it stays swelled). */
    seekStep: number;
    volStep: number;
  };
  export const PLAYER_LOOK: PlayerLook = {
    album: true, year: true, size: "normal", float: false, align: "center", fit: "auto", width: 800, hide: [], left: false, seekStep: 5, volStep: 5,
  };
</script>

<script lang="ts">
  import { tick, untrack } from "svelte";
  import { L } from "../i18n";
  import { shareUrl } from "../utils/link";
  import { enter, exit, glide, motion, nudge, pop, spin, press as pressEl } from "../actions/motion.svelte";
  import { dismiss } from "../actions/menu";
  import Marquee from "../components/Marquee.svelte";
  import PlayIcon from "../components/PlayIcon.svelte";
  import SaveIcon from "../components/SaveIcon.svelte";
  import type { Track } from "./Playlist.svelte";
  import type { Row } from "./Library.svelte";
  import { keys, type Action } from "../keys.svelte";
  import { label as keyLabel } from "../utils/keys";
  import { songDrop } from "../actions/songdrag.svelte";
  let {
    playback,
    track,
    send,
    open,
    openArtist,
    look = PLAYER_LOOK,
    playing: held,
    liked,
    setLiked,
    addTo,
    fit,
    viz,
    queueOpen = false,
    toggleQueue,
    shuffleState,
    repeatState,
    onToggleShuffle,
    onCycleRepeat,
    onNext,
    onPrev,
    onPlayToggle,
    hasQueue = false,
  }: {
    playback: Playback | null;
    /** Details of the playing track (explicit, version, album, year), once loaded. */
    track: Track | null;
    send: (command: string, extra?: Record<string, unknown>) => unknown;
    open: (row: Row) => void;
    openArtist: (uri: string, name: string) => void;
    look?: PlayerLook;
    /** Playing as the app holds it (through a start or skip, while Soloist reports stopped/paused for a moment). */
    playing?: boolean;
    /** A song is in Liked songs; undefined: unknown or not a song (the heart hides). Asked for the song shown. */
    liked?: (uri: string) => boolean | undefined;
    setLiked: (uri: string, on: boolean) => void;
    /** Opens the save menu (Liked songs, playlists) at the saved button. */
    addTo?: (uri: string, at: HTMLElement) => void;
    /** Fits the floating player's width to what it now shows. */
    fit?: () => void;
    /** Opens the visualizer; none (no button) while Live visualizer is off. */
    viz?: () => void;
    /** The queue popover is open (its button lit). */
    queueOpen?: boolean;
    /** Opens or closes the queue at its button (none when the button is hidden: the queue's own anchor). */
    toggleQueue?: (at?: HTMLElement) => void;
    /** Lowkey's queue's shuffle and repeat, shown before Soloist reports them. */
    shuffleState?: boolean;
    repeatState?: "off" | "context" | "track";
    /** Lowkey's queue drives these; without them, Soloist's commands. */
    onToggleShuffle?: () => void;
    onCycleRepeat?: () => void;
    onNext?: () => void;
    onPrev?: () => void;
    onPlayToggle?: () => void;
    /** Lowkey has a song to play (a restored queue) before Soloist has one loaded: the transport stays usable. */
    hasQueue?: boolean;
  } = $props();
  const MAC = document.documentElement.classList.contains("mac");
  const keyOf = (a: Action) => keyLabel(keys.map[a], MAC, L.settings.keyWords) || undefined;
  const volKeys = $derived(
    [L.common.altScroll(MAC), [keyOf("volDown"), keyOf("volUp")].filter(Boolean).join("/"), keyOf("mute")].filter(Boolean).join(" · ") || undefined,
  );
  /** The card's height and its cover's: the rest (names, controls) is what the cover leaves room for in a short window. */
  const shows = (b: PlayerButton) => !look.hide.includes(b);

  let playBtn = $state<HTMLButtonElement>();
  let prevBtn = $state<HTMLButtonElement>();
  let backBtn = $state<HTMLButtonElement>();
  let fwdBtn = $state<HTMLButtonElement>();
  let nextBtn = $state<HTMLButtonElement>();
  let queueBtn = $state<HTMLButtonElement>();
  const playToggle = () => (onPlayToggle ? onPlayToggle() : send(playing ? "pause" : "play"));
  const goNext = () => (skip(1), onNext ? onNext() : send("skip_next"));
  const goPrev = () => (skip(-1), onPrev ? onPrev() : send("skip_prev"));
  const toggleShuffle = () => (onToggleShuffle ? onToggleShuffle() : send("set_shuffle", { enabled: !shuffle }));
  const nextRepeat = () => (onCycleRepeat ? onCycleRepeat() : cycleRepeat());
  /** A key pressed the transport (media keys, Space): its button answers as if clicked. */
  export function press(key: "play" | "next" | "prev") {
    if (key !== "play") skip(key === "next" ? 1 : -1);
    pressEl(key === "play" ? playBtn : key === "next" ? nextBtn : prevBtn);
  }
  const jump = (d: number) => seek(shownPos + d * look.seekStep * 1000);
  /** A shortcut (Settings › Player › Shortcuts): does what its control does, as far as the control would. */
  export function act(a: Exclude<Action, "viz">) {
    if (a === "queue") return toggleQueue?.(queueBtn);
    if (a === "play") return (item || hasQueue) && (press("play"), playToggle());
    if (a === "next" || a === "prev") return can(a === "next" ? "skip_next" : "skip_prev") && (press(a), a === "next" ? goNext() : goPrev());
    if (a === "back" || a === "fwd") return !seekOff && (pressEl(a === "fwd" ? fwdBtn : backBtn), jump(a === "fwd" ? 1 : -1));
    if (a === "volUp" || a === "volDown") return playback && setVolume(volume + (a === "volUp" ? 1 : -1) * look.volStep);
    if (a === "mute") return playback && toggleMute();
    if (a === "shuffle") return can("shuffle") && toggleShuffle();
    if (a === "repeat") return can("set_repeat") && nextRepeat();
  }
  /** Which way a song change moves: back after a press of previous (if the change follows within a few seconds), else
   *  on (next, a song ending, a song picked). Read by the change's transitions as they start. */
  let dir = 1;
  let skippedAt = 0;
  const skip = (d: 1 | -1) => ((dir = d), (skippedAt = Date.now()));
  const way = () => (Date.now() - skippedAt < 3000 ? dir : 1);

  // The clock only drives the time labels (and the line under reduced motion): once a second, only while playing and seen.
  let now = $state(Date.now());
  let seen = $state(!document.hidden);
  $effect(() => {
    const on = () => (seen = !document.hidden);
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  });
  $effect(() => {
    // Each report resets the clock too: one coming while hidden (a new song) would else read as before its own timestamp, so 0:00.
    void playback?.position;
    now = Date.now();
    if (!playing || !seen) return;
    const t = setInterval(() => (now = Date.now()), 1000);
    return () => clearInterval(t);
  });

  // Local values while the user drags, so the thumb doesn't jump back mid-drag.
  let seeking = $state<number | null>(null);
  let volumeDrag = $state<number | null>(null);
  // After a seek the local value stays until Soloist reports the new position (or 2 s pass), so the head doesn't snap back.
  let seekDragging = false;
  let seekTimer: ReturnType<typeof setTimeout> | undefined;
  $effect(() => {
    void playback?.position;
    if (!seekDragging) seeking = null;
  });
  function seek(v: number) {
    seekDragging = false;
    seeking = Math.max(0, Math.min(duration, v));
    send("seek", { position_ms: seeking });
    clearTimeout(seekTimer);
    seekTimer = setTimeout(() => (seeking = null), 2000);
  }

  // Volume is heard while it moves: sent at most every 100 ms (the last value always goes), and the local value
  // stays 1.5 s after the last send, by when Soloist has reported it back.
  let volTimer: ReturnType<typeof setTimeout> | undefined;
  let volSent = 0;
  let unmuteTo = 50;
  function setVolume(v: number) {
    const vol = Math.round(Math.max(0, Math.min(100, v)));
    volumeDrag = vol;
    clearTimeout(volTimer);
    const go = () => {
      volSent = Date.now();
      send("set_volume", { volume: vol });
      volTimer = setTimeout(() => (volumeDrag = null), 1500);
    };
    if (Date.now() - volSent > 100) go();
    else volTimer = setTimeout(go, 100);
  }
  // Mute remembers the level, so unmuting returns to it instead of jumping to full.
  function toggleMute() {
    if (volume) unmuteTo = volume;
    setVolume(volume ? 0 : unmuteTo);
  }
  // The pointer drives the volume itself (the range and the speaker only take keys and screen readers), so a drag works
  // over its whole width, the speaker's end included: a press there that doesn't move mutes.
  let volDown: { x: number; speaker: boolean; moved: boolean } | null = null;
  function volPointer(e: PointerEvent) {
    const el = e.currentTarget as HTMLElement;
    const r = el.getBoundingClientRect();
    const at = () => Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * 100;
    if (e.type === "pointerdown") {
      if (!playback || e.button) return;
      el.setPointerCapture(e.pointerId);
      const speaker = e.clientX >= el.querySelector(".mute")!.getBoundingClientRect().left;
      volDown = { x: e.clientX, speaker, moved: false };
      if (!speaker) setVolume(at());
      return;
    }
    if (!volDown) return;
    if (e.type === "pointermove") {
      if (Math.abs(e.clientX - volDown.x) > 3) volDown.moved = true;
      if (volDown.moved || !volDown.speaker) setVolume(at());
      return;
    }
    if (e.type === "pointerup" && volDown.speaker && !volDown.moved) toggleMute();
    volDown = null;
  }
  // A slider swells (.held stands in for :hover) a moment after the pointer arrives (--m-1), so a pass over it doesn't,
  // and stays 120 ms after it leaves, so a slip off doesn't collapse it under the pointer coming back. Neither swap
  // starts while the last swell or shrink (--m-3) still runs, so darting in and out never makes it jump back and forth.
  function linger(node: HTMLElement) {
    let t: ReturnType<typeof setTimeout> | undefined;
    let busyTill = 0;
    const to = (held: boolean, ms: number) =>
      (t = setTimeout(() => (node.classList.toggle("held", held), (busyTill = performance.now() + (motion.ms * 2) / 3)), Math.max(ms, busyTill - performance.now())));
    const on = () => (clearTimeout(t), node.classList.contains("held") || to(true, motion.ms / 3));
    const off = () => (clearTimeout(t), node.classList.contains("held") && to(false, 120));
    node.addEventListener("pointerenter", on);
    node.addEventListener("pointerleave", off);
    return {
      destroy() {
        clearTimeout(t);
        node.removeEventListener("pointerenter", on);
        node.removeEventListener("pointerleave", off);
      },
    };
  }
  // Scrolling over the volume (wheel or two fingers, either axis) turns it; Option/Alt steps finely (1 % at a time).
  let wheelAcc = 0;
  /** Too little room: the side's parts go one by one from the right (the volume first), back as room comes
   *  (`data-cut`; the floating player's measuring shows them, motion.svelte.ts `uncut`). Measured as drawn: the
   *  first part's left to the last's right against the side's own width. */
  function fitSide(node: HTMLElement) {
    const fit = () => {
      const kids = [...node.children] as HTMLElement[];
      for (const k of kids) delete k.dataset.cut;
      const room = node.clientWidth;
      for (let n = kids.length; n > 0; n--) {
        const shown = kids.slice(0, n);
        if (shown[n - 1].getBoundingClientRect().right - shown[0].getBoundingClientRect().left <= room + 0.5) return;
        kids[n - 1].dataset.cut = "";
      }
    };
    const ro = new ResizeObserver(fit);
    const mo = new MutationObserver(fit);
    ro.observe(node);
    mo.observe(node, { childList: true });
    return { destroy: () => (ro.disconnect(), mo.disconnect()) };
  }
  function wheelVolume(e: WheelEvent) {
    if (!playback) return;
    e.preventDefault();
    const d = e.deltaX - e.deltaY;
    wheelAcc += e.altKey ? Math.max(-1, Math.min(1, d / 24)) : d / 4;
    const step = Math.trunc(wheelAcc);
    if (!step) return;
    wheelAcc -= step;
    setVolume(volume + step);
  }
  // Scrolling over the progress bar seeks (seekStep normally, 1 s with Option/Alt), committing once scrolling pauses.
  let seekAcc = 0;
  let seekWheelTimer: ReturnType<typeof setTimeout> | undefined;
  function wheelSeek(e: WheelEvent) {
    if (seekOff) return;
    e.preventDefault();
    const d = e.deltaX - e.deltaY;
    const unit = (e.altKey ? 1 : look.seekStep) * 1000;
    seekAcc += Math.max(-1, Math.min(1, d / 24));
    const step = Math.trunc(seekAcc);
    if (!step) return;
    seekAcc -= step;
    seekDragging = true;
    seeking = Math.max(0, Math.min(duration, (seeking ?? position) + step * unit));
    clearTimeout(seekWheelTimer);
    seekWheelTimer = setTimeout(() => {
      if (seeking !== null) seek(seeking);
    }, 120);
  }
  $effect(() => () => (clearTimeout(seekWheelTimer), clearTimeout(copyTimer)));

  const item = $derived(playback?.item);
  const playing = $derived(held ?? playback?.status === "playing");
  const duration = $derived(item?.decorations?.playback?.duration_ms ?? 0);
  const position = $derived.by(() => {
    const p = playback?.position;
    if (!p) return 0;
    return Math.max(0, Math.min(duration, p.position_ms + (now - p.timestamp_ms) * p.speed));
  });
  const shownPos = $derived(seeking ?? position);
  // The progress line runs on its own: from where Soloist last reported, a linear CSS animation to the end in the time
  // left. Each report (seek, pause, next track) restarts it; a drag or a pause stops it.
  const runFrom = $derived.by(() => {
    const p = playback?.position;
    return p ? Math.max(0, Math.min(duration, p.position_ms + (Date.now() - p.timestamp_ms) * p.speed)) : 0;
  });
  // Reduced motion: no run, the line steps with the clock.
  const runFor = $derived(
    !motion.reduce && playing && seeking === null && duration && playback?.position?.speed ? (duration - runFrom) / playback.position.speed : 0,
  );
  const volume = $derived(volumeDrag ?? playback?.volume ?? 0);
  const shuffle = $derived(shuffleState ?? playback?.options?.shuffle ?? false);
  const repeat = $derived(repeatState ?? playback?.options?.repeat ?? "off");

  // The now part changes once per song: the old one stays until the new one's details (version, explicit, album) are
  // in, at most 400 ms, so its text and the floating player's width change in one step, not two or three.
  const ready = $derived(track && item && (track.uri === item.uri || track.name === item.decorations?.identity?.name) ? track : null);
  let shown = $state<{ item: typeof item; track: Track | null }>({ item: untrack(() => playback?.item), track: null });
  $effect(() => {
    const it = item, tr = ready;
    const same = it?.uri === untrack(() => shown.item?.uri);
    if (same || tr || !it) return void (shown = { item: it, track: tr ?? (same ? untrack(() => shown.track) : null) });
    const t = setTimeout(() => (shown = { item: it, track: null }), 400);
    return () => clearTimeout(t);
  });
  // Once the swap is drawn, the floating player takes its new width.
  $effect(() => {
    void shown;
    tick().then(() => fit?.());
  });
  let songMenu = $state<HTMLDivElement>();
  let songMenuAt: HTMLElement | null = null;
  const song = $derived(shown.item);
  const trackUrl = $derived(song?.uri ? shareUrl(song.uri) : null);
  let copied = $state(false);
  let copyTimer: ReturnType<typeof setTimeout> | undefined;
  $effect(() => {
    void song?.uri;
    copied = false;
    clearTimeout(copyTimer);
    if (songMenu?.matches(":popover-open")) songMenu.hidePopover();
  });
  function copyTrack() {
    if (!trackUrl) return;
    navigator.clipboard?.writeText(trackUrl).then(() => {
      copied = true;
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => (copied = false), 1400);
    }).catch(() => {});
  }
  function openTrackAlbum() {
    if (details?.album_uri) open({ uri: details.album_uri, name: details.album, image: details.image, kind: "albums", line: L.kind.album });
  }
  /** Clicking the cover or title opens the song menu (Open album, Copy link); Option/Alt-clicking copies the link directly. */
  function onSongClick(e: MouseEvent) {
    if (e.altKey) {
      if (songMenu?.matches(":popover-open")) songMenu.hidePopover();
      return copyTrack();
    }
    const el = e.currentTarget as HTMLElement;
    if (!songMenu) return;
    if (songMenu.matches(":popover-open")) {
      songMenu.hidePopover();
      if (el === songMenuAt) return;
    }
    songMenuAt?.style.removeProperty("anchor-name");
    (songMenuAt = el).style.setProperty("anchor-name", "--song-menu");
    songMenu.showPopover();
    songMenu.querySelector<HTMLElement>("button")?.focus();
  }
  function songMenuKey(e: KeyboardEvent) {
    if (!songMenu || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
    const all = [...songMenu.querySelectorAll<HTMLElement>("button:not(:disabled)")];
    if (!all.length) return;
    const i = all.indexOf(document.activeElement as HTMLElement);
    all[(i + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length]?.focus();
    e.preventDefault();
  }
  const saved = $derived(song?.uri ? liked?.(song.uri) : undefined);
  const title = $derived(song?.decorations?.identity?.name ?? "");
  const creators = $derived(
    (song?.decorations?.creators ?? []).map((c) => ({ uri: c.entity?.uri, name: c.entity?.decorations?.identity?.name ?? "" })).filter((c) => c.name),
  );
  const artists = $derived(creators.map((c) => c.name).join(", "));
  // Only details that belong to this track (they load a moment after it starts).
  const details = $derived(shown.track);
  const cover = $derived.by(() => {
    const covers = song?.decorations?.visual_identity?.cover ?? [];
    return (covers.find((c) => c.size === "default") ?? covers[0])?.url;
  });

  // Without available_actions (older snapshot) assume everything is allowed. Not used for
  // play/pause: Soloist omits "play" from the list even while paused.
  // Lowkey's queue skips, shuffles and repeats on its own, so with one those never wait on Soloist's list.
  const OWN = new Set(["skip_next", "skip_prev", "shuffle", "set_repeat"]);
  const can = (a: string) => (hasQueue && OWN.has(a)) || (!!item && (!playback?.available_actions || a in playback.available_actions));
  // At rest the progress line stops short of each end by the room the volume's line leaves before its speaker
  // (132px × (1 − 0.74), times the player's size), so the two lines read alike.
  const VOL_GAP = 132 * (1 - 0.74);
  const PLAYER_K = { small: 0.8, normal: 1, large: 1.25 };
  let seekW = $state(0);
  const seekOff = $derived(!can("seek") || !duration);

  const mmss = (ms: number) => {
    const s = Math.floor(ms / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  };

  // Soloist sets repeat in two steps, order matters (see WebSocket API docs).
  function cycleRepeat() {
    if (repeat === "off") {
      send("set_repeat_track", { enabled: false });
      send("set_repeat_context", { enabled: true });
    } else if (repeat === "context") {
      send("set_repeat_context", { enabled: false });
      send("set_repeat_track", { enabled: true });
    } else {
      send("set_repeat_track", { enabled: false });
      send("set_repeat_context", { enabled: false });
    }
  }


  // Long names (Settings › Player): Auto glides them while playing, On hover only while the now part is pointed at.
  let hover = $state(false);
  const glides = $derived(playing);

  const repeatLabel = $derived(
    repeat === "off" ? L.player.repeat : repeat === "context" ? L.player.repeatTrack : L.player.repeatOff,
  );
</script>

{#snippet level()}
  <div class="vol-row" aria-hidden="true">
    <svg viewBox="0 0 24 24">
      <path class="fill" d="M11 5 6 9H3v6h3l5 4z" />
      {#if volume === 0}
        <path d="m16 9 5 6M21 9l-5 6" />
      {:else}
        <path d="M15.5 8.5a5 5 0 0 1 0 7" />
        {#if volume > 50}<path d="M18.5 5.5a9 9 0 0 1 0 13" />{/if}
      {/if}
    </svg>
    <span class="pct">{volume}</span>
  </div>
{/snippet}

<!-- The player shows no tooltips (`data-no-tip`, AGENTS.md › Tooltip), but for shuffle and repeat (`data-tips`), whose
     tips name their state; and its sliders' value label. -->
<footer class="bar {look.size}" aria-label={L.player.label} data-no-tip data-tip-above data-queue-zone>
  <div class="now" role="presentation" onpointerenter={() => (hover = true)} onpointerleave={() => (hover = false)}>
    {#if copied}
      <div class="copied-pill" role="status" in:enter={{ y: 4 }} out:exit={{ y: -4 }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 12.5 10 17 18.5 7.5" /></svg>
        <span>{L.player.copied}</span>
      </div>
    {/if}
    {#key song?.uri}
      <!-- One authored moment: the song changes like a page turning the way it went: the old one (pinned in place) slips
           out to one side as the new one slides in from the other, a touch longer, crossfading. -->
      <div class="now-in" in:enter={{ y: 0, x: 14 * way(), scale: 0.98 }} out:exit={{ y: 0, x: -10 * way(), scale: 0.98 }}>
        <div class="art">
          {#if song && cover && (details?.album_uri || trackUrl)}
            <button class="cover-open" aria-haspopup="menu" aria-label={L.player.songActions} data-open={details?.album_uri} data-alt-tip={trackUrl ? L.player.copyLink : undefined} data-key={trackUrl ? L.common.altClick(MAC) : undefined} onclick={onSongClick}>
              <img class="cover" src={cover} alt="" />
            </button>
          {:else if song && cover}
            <img class="cover" src={cover} alt="" />
          {:else}
            <div class="cover cover-empty" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>
            </div>
          {/if}
        </div>
        <div class="meta">
          {#if song}
            <div class="title-row">
              <span class="title"><Marquee on={glides} title={details?.version ? `${title} · ${details.version}` : title}>{#if details?.album_uri || trackUrl}<button class="link title-open" aria-haspopup="menu" aria-label={L.player.songActions} data-open={details?.album_uri} data-alt-tip={trackUrl ? L.player.copyLink : undefined} data-key={trackUrl ? L.common.altClick(MAC) : undefined} onclick={onSongClick}>{title}{#if details?.version}<span class="ver">{" · "}{details.version}</span>{/if}</button>{:else}{title}{#if details?.version}<span class="ver">{" · "}{details.version}</span>{/if}{/if}</Marquee></span>
              {#if details?.explicit}<span class="explicit" title={L.common.explicit} aria-label={L.common.explicit}>E</span>{/if}
              <!-- Save, right after the title as in the track lists: saves to Liked songs, saved opens where it's saved. -->
              {#if saved !== undefined && song.uri && shows("like")}
                <button class="like" class:on={saved} use:pop aria-haspopup={saved ? "menu" : undefined} aria-label={saved ? L.common.saved : L.common.like} title={saved ? L.common.saved : L.common.like} data-alt-tip={saved ? L.common.saved : L.common.like} onclick={(e) => (saved ? (addTo ? addTo(song.uri!, e.currentTarget) : setLiked(song.uri!, false)) : setLiked(song.uri!, true))}>
                  <SaveIcon on={saved} />
                </button>
              {/if}
            </div>
            <div class="artist"><Marquee on={glides} title={artists} inner="links">{#each creators as c, i}{#if i}<span class="sep">{", "}</span>{/if}{#if c.uri?.startsWith("spotify:artist:")}<button class="link" onclick={() => openArtist(c.uri!, c.name)} data-open={c.uri}>{c.name}</button>{:else}<span>{c.name}</span>{/if}{/each}</Marquee></div>
            {#if look.album && details?.album}
              <div class="album" in:enter={{ y: 0 }} out:exit={{ y: 0, collapse: true }}><svg class="disc" viewBox="0 0 24 24" role="img" aria-label={L.player.album}><circle cx="12" cy="12" r="9" /><circle class="fill" cx="12" cy="12" r="2" /></svg><Marquee on={glides}>
                {#if details.album_uri}<button class="link" title={details.album} data-open={details.album_uri} onclick={() => open({ uri: details.album_uri!, name: details.album, image: details.image, kind: "albums", line: L.kind.album })}>{details.album}</button>{:else}<span>{details.album}</span>{/if}{#if look.year && details.year}<span class="year">{" · "}{details.year}</span>{/if}
              </Marquee></div>
            {/if}
          {:else}
            <div class="title idle">{L.player.idle}</div>
            <div class="artist">{L.player.idleHint}</div>
          {/if}
        </div>
      </div>
    {/key}
  </div>

  <div class="center">
    <div class="transport">
      {#if shows("seek")}
      <button class="icon jump" bind:this={backBtn} use:spin={-40} aria-label={L.player.jumpBack(look.seekStep)} data-alt-tip={L.player.jumpBack(look.seekStep)} data-key={keyOf("back")} disabled={seekOff} onclick={() => jump(-1)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><g class="arc"><path d="M12 3.5a9 9 0 1 1-6.36 2.64" /><path class="fill" d="M9 3.5 12.4 1.5v4z" /></g><text x="12" y="12.5">{look.seekStep}</text></svg>
      </button>
      {/if}
      <button class="icon skip" bind:this={prevBtn} use:nudge={-1.5} aria-label={L.player.previous} data-alt-tip={L.player.previous} data-key={keyOf("prev")} disabled={!can("skip_prev")} onclick={goPrev}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path class="fill" d="M19 19 9 12l10-7z" /><path d="M5.5 18.5v-13" /></svg>
      </button>
      <button
        class="play" bind:this={playBtn} aria-label={playing ? L.common.pause : L.common.play}
        data-alt-tip={playing ? L.common.pause : L.common.play} data-key={keyOf("play")}
        disabled={!item && !hasQueue}
        onclick={playToggle}
      >
        <PlayIcon {playing} />
      </button>
      <button class="icon skip" bind:this={nextBtn} use:nudge={1.5} aria-label={L.player.next} data-alt-tip={L.player.next} data-key={keyOf("next")} disabled={!can("skip_next")} onclick={goNext}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path class="fill" d="m5 5 10 7-10 7z" /><path d="M18.5 5.5v13" /></svg>
      </button>
      {#if shows("seek")}
      <button class="icon jump" bind:this={fwdBtn} use:spin={40} aria-label={L.player.jumpFwd(look.seekStep)} data-alt-tip={L.player.jumpFwd(look.seekStep)} data-key={keyOf("fwd")} disabled={seekOff} onclick={() => jump(1)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><g class="arc"><path d="M12 3.5a9 9 0 1 0 6.36 2.64" /><path class="fill" d="M15 3.5 11.6 1.5v4z" /></g><text x="12" y="12.5">{look.seekStep}</text></svg>
      </button>
      {/if}
    </div>
    <!-- Progress: the volume's build across the centre (a line in --now that swells into a capsule, the
         times inside it). The native range on top takes the pointer, keys and screen readers. While
         playing, `glide` runs the fill to the end on the compositor. -->
    <div class="seek" use:linger class:off={seekOff} bind:clientWidth={seekW} style:--rest={!seekW ? 1 : 1 - (2 * VOL_GAP * PLAYER_K[look.size]) / seekW} style:--f={duration ? Math.min(1, shownPos / duration) : 0} use:glide={{ from: duration ? runFrom / duration : 0, ms: runFor }} data-alt-tip={seekOff ? undefined : L.player.fineSeek} data-key={seekOff ? undefined : L.common.altScroll(MAC)} onwheel={wheelSeek}>
      <div class="bed well" aria-hidden="true"></div>
      <div class="bed" aria-hidden="true"><div class="lit"></div></div>
      <div class="times" aria-hidden="true"><span>{item ? mmss(shownPos) : "–:––"}</span><span>{item ? (look.left ? `−${mmss(Math.max(0, duration - shownPos))}` : mmss(duration)) : "–:––"}</span></div>
      <input
        type="range" min="0" max={duration || 1} step="1000" aria-label={L.player.position} aria-valuetext={L.player.of(mmss(shownPos), mmss(duration))}
        value={shownPos} disabled={seekOff}
        onkeydown={(e) => {
          // Arrows move the seek step (Settings › Player), or 1 s with Option/Alt.
          const d = ({ ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 } as Record<string, number>)[e.key];
          if (!d) return;
          e.preventDefault();
          seek(shownPos + d * (e.altKey ? 1 : look.seekStep) * 1000);
        }}
        oninput={(e) => { seekDragging = true; seeking = +e.currentTarget.value; }}
        onchange={(e) => seek(+e.currentTarget.value)}
      />
    </div>
  </div>

  <!-- The right: the play order's toggles, then the volume. -->
  <div class="side" data-tips use:fitSide>
    {#if viz && shows("viz")}
    <!-- Its glyph is the playing marker itself (live on the sound's levels; paused, five still bars, not the pause sign). -->
    <button class="icon toggle" aria-label={L.player.visualizer} data-tip={L.player.visualizer} data-key={keyOf("viz")} disabled={!item} onclick={viz}>
      <span class="eq rest" class:held={!playing} aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
    </button>
    {/if}
    {#if toggleQueue && shows("queue")}
    <!-- Opens the queue above it; a song dragged onto it joins the queue's end. -->
    <button
      class="icon toggle" bind:this={queueBtn} class:on={queueOpen} class:drop-over={songDrop.over === "lowkey:queue"} data-drop="lowkey:queue"
      aria-pressed={queueOpen} aria-label={L.player.queue} data-tip={L.player.queue} data-key={keyOf("queue")} onclick={() => toggleQueue?.(queueBtn)}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true"><path class="fill" d="M3 4.5 8.5 7.5 3 10.5z" /><path d="M12.5 7.5H21M3 13h18M3 18.5h18" /></svg>
    </button>
    {/if}
    {#if shows("shuffle")}
    <button
      class="icon toggle" use:pop class:on={shuffle} aria-pressed={shuffle} aria-label={L.player.shuffle}
      data-tip={shuffle ? L.item.shuffleOnTip : L.item.shuffleOffTip} data-key={keyOf("shuffle")}
      disabled={!can("shuffle")} onclick={toggleShuffle}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
      </svg>
    </button>
    {/if}
    {#if shows("repeat")}
    <button
      class="icon toggle" use:pop={180} class:on={repeat !== "off"} aria-label={repeatLabel}
      data-tip={repeat === "off" ? L.player.repeatOffTip : repeat === "context" ? L.player.repeatAllTip : L.player.repeatTrackTip} data-key={keyOf("repeat")}
      disabled={!can("set_repeat")} onclick={nextRepeat}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="m17 2 4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3" />
      </svg>
      {#if repeat === "track"}<span class="badge" aria-hidden="true">1</span>{/if}
    </button>
    {/if}

  <!-- Volume: a thin line that swells into a thick capsule on hover (as Control Center's), filled from the left in --fg; the speaker (right)
       and the level (left) sit inside it, drawn twice: quiet on the well, in --bg on the fill (a copy the fill's clip reveals). The native range
       over it takes the pointer, keys and screen readers; the speaker on top mutes. -->
    {#if shows("volume")}
    <div class="vol" role="presentation" use:linger class:off={!playback} style:--f={volume / 100} data-alt-tip={playback ? L.player.fineVolume : undefined} data-key={playback ? volKeys : undefined} onwheel={wheelVolume}
      onpointerdown={volPointer} onpointermove={volPointer} onpointerup={volPointer} onpointercancel={volPointer}>
      <div class="bed well" aria-hidden="true"></div>
      {@render level()}
      <div class="bed" aria-hidden="true"><div class="lit"><div class="lit-in">{@render level()}</div></div></div>
      <input
        type="range" min="0" max="100" step="1" aria-label={L.player.volume} aria-valuetext={`${volume} %`}
        value={volume} disabled={!playback}
        onkeydown={(e) => {
          const d = ({ ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 } as Record<string, number>)[e.key];
          if (!d) return;
          e.preventDefault();
          setVolume(volume + d * (e.altKey ? 1 : look.volStep));
        }}
        oninput={(e) => setVolume(+e.currentTarget.value)}
      />
      <button class="mute" aria-label={volume ? L.player.mute : L.player.unmute} disabled={!playback} onclick={toggleMute}></button>
    </div>
    {/if}
  </div>
</footer>

<!-- Song menu (cover or title click): anchored above the player. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div class="menu song-menu" popover="manual" use:dismiss={() => songMenuAt} bind:this={songMenu} role="menu" tabindex="-1" aria-label={L.player.songActions} onkeydown={songMenuKey}>
  {#if details?.album_uri}
    <button class="hl" role="menuitem" onclick={() => (songMenu?.hidePopover(), openTrackAlbum())}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><circle class="fill" cx="12" cy="12" r="2" /></svg>
      <span>{L.player.open}</span>
    </button>
  {/if}
  {#if trackUrl}
    <button class="hl" role="menuitem" onclick={() => (songMenu?.hidePopover(), copyTrack())}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>
      <span>{L.player.copyLink}</span>
    </button>
  {/if}
</div>

<style>
  /* No fill of its own: the row's glass is .dock in +page.svelte. Three columns like the toolbar above it: what plays
     close to the sidebar, the transport centred on the body, the volume on the right edge. */
  /* Size (Settings › Player): every part scales together by --player-k (0.8 / 1 / 1.25, +page.svelte): cover,
     controls, glyphs, the slider's line, knob and width; text steps one type size. --k scales a px size here. */
  .bar {
    --k: var(--player-k, 1);
    height: 100%;
    box-sizing: border-box;
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(240px, 520px) minmax(0, 1fr);
    align-items: center;
    gap: var(--sp-5);
    padding: 0 var(--gutter) 0 var(--sp-3);
    position: relative;
  }

  /* What plays: the cover, then one text stack in three clear steps, each a size and a colour down:
     title (--name-fs 600 --fg, the version a --fg-3 suffix) › artists (--sub-fs --fg-2) › album · year (--small-fs --fg-3). */
  .now { position: relative; min-width: 0; }
  :global(html.player-float) .now { max-width: var(--float-now); }
  /* Floating: the side columns never narrower than the side's buttons (--float-side, floatMin) while the window holds them
     (else the centre keeps its 240px and the side's buttons go from the right, fitSide), so at a fixed width the
     centre gives way first. */
  :global(html.player-float) .bar {
    --side-min: min(var(--float-side, 0px), calc((100% - 240px - 2 * var(--sp-5)) / 2));
    grid-template-columns: minmax(var(--side-min), 1fr) minmax(240px, 520px) minmax(var(--side-min), 1fr);
  }
  .now-in { display: flex; align-items: center; gap: var(--sp-3); min-width: 0; }
  .art { position: relative; flex: none; width: var(--player-cover); height: var(--player-cover); }
  .cover {
    display: block;
    width: 100%;
    height: 100%;
    border-radius: var(--r-2);
    object-fit: cover;
    outline: 0.5px solid color-mix(in srgb, var(--fg) 10%, transparent);
    outline-offset: -0.5px;
  }
  /* The cover opens its album: pressed it dips, focused it takes the accent ring. */
  .cover-open { width: 100%; height: 100%; border-radius: var(--r-2); transition: transform var(--m-3) var(--ease); }
  .cover-open:active { transform: scale(0.96); transition-duration: var(--m-1); }
  .cover-open:focus-visible { outline: 2px solid color-mix(in srgb, var(--accent) 60%, transparent); outline-offset: 2px; }
  .cover-empty { display: grid; place-items: center; background: color-mix(in srgb, var(--fg) 5%, transparent); color: var(--fg-3); }
  .cover-empty svg { width: 40%; height: 40%; }
  .meta { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: var(--sp-0); }
  .title-row { display: flex; align-items: center; gap: var(--sp-2); min-width: 0; }
  .title-row .title { flex: 0 1 auto; min-width: 0; }
  .title, .artist, .album { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; line-height: 1.3; }
  .title { font-size: var(--name-fs); font-weight: 600; color: var(--fg); }
  .ver { font-weight: 400; color: var(--fg-3); }
  .title.idle { color: var(--fg-2); font-weight: 500; }
  .artist { font-size: var(--sub-fs); color: var(--fg-2); }
  /* The artists inside a moving line: a plain row, no scroll or fade of their own. */
  .artist :global(.links) { overflow: visible; mask-image: none; }
  /* The album line opens with a small disc, so it reads as the album at a glance. */
  .album { display: flex; align-items: center; gap: var(--sp-1); font-size: var(--small-fs); color: var(--fg-3); }
  .album .disc { flex: none; width: 1.1em; height: 1.1em; stroke-width: 2; }
  .album .link { color: inherit; }
  .year { font-variant-numeric: tabular-nums; }
  /* Size (Settings): the bar, cover and play scale with --player-k (+page.svelte); the text steps a type size. */
  .small .title { font-size: var(--fs); }
  .small .artist { font-size: var(--meta-fs); }
  .large .title { font-size: var(--t-section); }
  .large .artist { font-size: var(--name-fs); }
  .large :is(.album, .times) { font-size: var(--sub-fs); }

  /* Centre: the transport over the progress, one instrument. The toggles sit on the right with the volume. */
  .center { display: flex; flex-direction: column; align-items: stretch; gap: var(--sp-0); min-width: 0; }
  .transport { display: flex; align-items: center; justify-content: center; gap: var(--sp-2); }
  .side { display: flex; align-items: center; justify-content: flex-end; gap: var(--sp-0); min-width: 0; }
  .side .vol { margin-left: var(--sp-2); }
  .side > :global([data-cut]) { display: none; }

  .bar button:where(:not(.link, .like)) {
    display: grid;
    place-items: center;
    border: none;
    background: none;
    color: var(--fg-2);
    padding: 0;
    position: relative;
    border-radius: var(--r-2);
  }
  .bar button:disabled { opacity: 0.35; }

  .bar svg { width: calc(18px * var(--k)); height: calc(18px * var(--k)); fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }
  .bar svg .fill { fill: currentColor; }

  .song-menu { position-anchor: --song-menu; bottom: calc(anchor(top) + var(--sp-2)); left: anchor(left); min-width: 164px; transform-origin: bottom left; }
  .song-menu button { height: var(--ctl-h); gap: var(--sp-2); padding: 0 var(--sp-3) 0 var(--sp-2); }
  .song-menu svg { flex: none; width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; color: var(--fg-3); }
  .song-menu svg .fill { fill: currentColor; stroke: none; }
  .copied-pill {
    position: absolute; left: 0; bottom: calc(100% + var(--sp-3)); z-index: 10; pointer-events: none;
    display: inline-flex; align-items: center; gap: var(--sp-1); height: calc(var(--ctl-h) - var(--sp-1));
    padding: 0 var(--sp-3) 0 var(--sp-2); border-radius: var(--r-3);
    background: var(--glass-menu); -webkit-backdrop-filter: var(--glass-blur); backdrop-filter: var(--glass-blur);
    box-shadow: var(--shadow); color: var(--fg); font-size: var(--sub-fs); font-weight: 500; line-height: 1; white-space: nowrap;
  }
  .bar .copied-pill svg { width: 13px; height: 13px; flex: none; stroke-width: 2.25; color: var(--accent); }
  /* Icon buttons ride the control height, so density reaches them. Rank: play › skips (--fg) › toggles (--fg-2). */
  .icon { width: calc((var(--ctl-h) + var(--sp-1)) * var(--k)); height: calc(var(--ctl-h) * var(--k)); }
  .skip { color: var(--fg); }
  /* The glyph darts the way it skips on a click (motion `nudge`); pressed, the button dips. */
  .skip svg { width: calc(17px * var(--k)); height: calc(17px * var(--k)); }
  .toggle svg { width: calc(15px * var(--k)); height: calc(15px * var(--k)); }
  /* Jump back and forward by the seek step (Settings › Player), its seconds inside the turning arrow; quieter than the skips. */
  /* As SF's go-backward/forward: a ring open at the top beside a small solid arrowhead pointing the way, the seconds centred. */
  .jump svg { width: calc(20px * var(--k)); height: calc(20px * var(--k)); stroke-width: 1.6; }
  /* Pressed, the arrow winds about the dial's centre (motion `spin`) and the seconds dip at it. */
  .jump :is(.arc, text) { transform-origin: 12px 12.5px; }
  .jump text { fill: currentColor; stroke: none; font-size: 8px; font-weight: 600; letter-spacing: -0.02em; text-anchor: middle; dominant-baseline: central; font-variant-numeric: tabular-nums; }
  .toggle.on, .toggle.on:hover:not(:disabled) { color: var(--accent); }
  /* A song dragged over the queue's button: it takes the accent, as a toggle on, and dips on the drop (motion `press`). */
  .toggle.drop-over { color: var(--accent); background: color-mix(in srgb, var(--accent) 14%, transparent); }
  /* A song added via Play next / Add to queue or dropped on the button: brief accent wash + icon pop on arrival. */
  .toggle:global(.queue-flash), .toggle:global(.queue-flash):hover:not(:disabled) {
    color: var(--accent);
    background: color-mix(in srgb, var(--accent) 16%, transparent);
    transition-duration: var(--m-1);
  }
  .toggle .badge { position: absolute; top: 2px; right: 3px; font-size: var(--micro-fs); font-weight: 700; line-height: 1; transform: scale(0.75); }

  /* Play/pause: no disc, a bare --fg glyph, the largest in the row, so it leads by size alone. Its box is the play
     size (--ctl-h + --sp-1, times the player's size); pointed at it swells a little, pressed it dips. Flat: no shadow.
     Glyphs: a soft-cornered triangle and two rounded bars; the swap turns a quarter and scales through the centre. */
  .play { width: calc((var(--ctl-h) + var(--sp-1)) * var(--k)); height: calc((var(--ctl-h) + var(--sp-1)) * var(--k)); color: var(--fg); }
  /* Every player button answers alike, with no fill: pointed at its glyph turns --fg (no swell: AGENTS.md › Motion), pressed it dips;
     keyboard focus is an accent ring. A click adds its own move: play/pause swaps, skips dart (nudge), toggles pop. */
  .play, .icon { transition: transform var(--m-3) var(--ease), color var(--m-2) var(--ease), background var(--m-4) var(--ease); }
  :is(.play, .icon):hover:not(:disabled) { color: var(--fg); transition-duration: var(--m-1); }
  :is(.play, .icon):active:not(:disabled) { transform: scale(0.9); transition-duration: var(--m-1); }
  :is(.play, .icon):focus-visible { outline: 2px solid color-mix(in srgb, var(--accent) 60%, transparent); outline-offset: 0; }
  .play :global(svg) { width: 80%; height: 80%; }

  /* Volume: at rest a thin line (as the progress) with the speaker after it (--fg-2, the player's other glyphs); touched,
     the line swells into a thick capsule (as Control Center's) under the speaker, filled in --fg, the level in it.
     The swell is a scale of the well and the fill (.bed, from the left: --vol-rest across, --vol-line high); the glyphs
     never scale. The fill is a full-width layer slid left by (1 - f) and its content slid back the same, so the glyphs
     on it stay put; a drag follows at once. */
  .vol {
    --rest: 0.74; --line: 0.16;
    position: relative; flex: none; width: calc(132px * var(--k)); height: calc(var(--ctl-h) * var(--k));
    color: var(--fg-2); transition: color var(--m-2) var(--ease);
  }
  .bed {
    position: absolute; inset: 0; border-radius: var(--r-2); overflow: hidden; transform-origin: left center;
    transform: scale(var(--rest), var(--line)); transition: transform var(--m-3) var(--ease);
  }
  .well { background: var(--border-strong); transition-property: transform, background; }
  .vol-row { position: absolute; inset: 0; display: flex; flex-direction: row-reverse; align-items: center; justify-content: space-between; padding: 0 var(--sp-2); }
  .vol svg { width: calc(15px * var(--k)); height: calc(15px * var(--k)); }
  .pct { font-size: var(--micro-fs); font-weight: 500; font-variant-numeric: tabular-nums; opacity: 0; transition: opacity var(--m-2) var(--ease); }
  .lit, .lit-in { position: absolute; inset: 0; transition: transform var(--m-3) var(--ease); will-change: transform; }
  .lit { overflow: hidden; border-radius: var(--r-2); background: var(--fg-2); color: var(--bg); transform: translateX(calc((var(--f) - 1) * 100%)); transition-property: transform, background; }
  .lit-in { transform: translateX(calc((1 - var(--f)) * 100%)); }
  .lit-in .vol-row { opacity: 0; transition: opacity var(--m-2) var(--ease); }
  :is(.vol, .seek):active :is(.lit, .lit-in) { transition-duration: 0s, var(--m-2); }
  :is(.vol, .seek):not(.off):is(.held, :active, :has(:focus-visible)) { color: var(--fg); }
  :is(.vol, .seek):not(.off):is(.held, :active, :has(:focus-visible)) .bed { transform: none; }
  :is(.vol, .seek):not(.off):is(.held, :active, :has(:focus-visible)) .well { background: var(--ctl-hover); }
  .vol:not(.off):is(.held, :active, :has(:focus-visible)) .lit { background: var(--fg); }
  .vol:not(.off):is(.held, :active, :has(:focus-visible)) :is(.pct, .lit-in .vol-row) { opacity: 1; }
  .seek:not(.off):is(.held, :active, :has(:focus-visible)) .times { opacity: 1; }
  /* Settings › Player › Show time › Always: the progress stays swelled, its times showing. */
  :is(.vol, .seek):has(:focus-visible) { outline: 2px solid color-mix(in srgb, var(--accent) 60%, transparent); outline-offset: 1px; border-radius: var(--r-2); }
  :is(.vol, .seek).off { opacity: 0.45; }
  :is(.vol, .seek) input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; appearance: none; background: none; z-index: 1; }
  :is(.vol, .seek) input::-webkit-slider-runnable-track { height: 100%; background: none; border: none; }
  /* A 1px native thumb, so the range maps the pointer over its full width, the same as the drawn fill. */
  :is(.vol, .seek) input::-webkit-slider-thumb { appearance: none; width: 1px; height: 100%; border: none; }
  /* The speaker's room: a hit area over the glyph, on top of the range. */
  .vol :is(input, .mute) { pointer-events: none; }
  .vol .mute { position: absolute; inset: 0 0 0 auto; width: calc(15px * var(--k) + 2 * var(--sp-2)); z-index: 2; border-radius: 0; }
  .vol .mute:focus-visible { outline: none; }

  /* Progress: the volume's swell across the centre, a smaller one (20px high). At rest a solid --now line; touched,
     the fill dims to a --now tint ending in a solid --now playhead, so the times (elapsed left, length right, --fg)
     read over it as over the well, drawn once. */
  .seek .bed { transform-origin: center; }
  .seek { --line: 0.22; position: relative; height: calc(20px * var(--k)); color: var(--fg-2); transition: color var(--m-2) var(--ease); }
  .seek .lit { background: var(--now); border-radius: 0; }
  .seek .lit::after {
    content: ""; position: absolute; top: 3px; bottom: 3px; right: 0; width: 3px; border-radius: 1.5px;
    background: var(--now); opacity: 0; transition: opacity var(--m-2) var(--ease);
  }
  .seek:not(.off):is(.held, :active, :has(:focus-visible)) .lit { background: color-mix(in srgb, var(--now) 25%, transparent); }
  .seek:not(.off):is(.held, :active, :has(:focus-visible)) .lit::after { opacity: 1; }
  .times {
    position: absolute; inset: 0; display: flex; align-items: center; justify-content: space-between; padding: 0 var(--sp-2);
    font-size: var(--micro-fs); font-weight: 500; font-variant-numeric: tabular-nums; line-height: 1;
    opacity: 0; transition: opacity var(--m-2) var(--ease);
  }

  /* Floating: the cover sits --sp-2 from the dock's edges on three sides (the dock's height follows, +page.svelte),
     its corner the dock's less that inset, so the two curves run side by side. */
  :global(html.player-float) .bar { padding: 0 var(--sp-2); flex: none; width: 100%; }
  /* Symmetric side tracks: .now holds the left wall, .side the right, the transport is centred in the capsule (both 1fr
     tracks size to the larger of the two, so nothing is cut short). Marquee lines are nowrap: they clip while the width glides.
     The right wall's wider inset is a margin on .side, inside its track, so the centre stays centred. */
  :global(html.player-float) .side { margin-right: calc(var(--sp-4) - var(--sp-2)); }
  :global(html.player-float) :is(.cover, .cover-open) { border-radius: max(var(--r-1), calc(var(--r-3) - var(--sp-2))); }


  @media (prefers-reduced-motion: reduce) {
    button, .times, .cover-open, .vol, .bed, .lit, .lit-in, .pct, .vol-row { transition: none; }
    :is(.play, .icon):is(:hover, :active), .cover-open:active { transform: none !important; }
  }

  /* Container is .dock (the body's width). */
  @container (max-width: 760px) {
    .bar { gap: var(--sp-4); }
  }
  @container (max-width: 520px) {
    .bar { grid-template-columns: minmax(0, 1fr) auto; }
    :global(html.player-float) .bar { grid-template-columns: minmax(0, 1fr) auto; }
    .side { display: none; }
  }
</style>
