import type { Track } from "../views/Playlist.svelte";
import type { Entity } from "../views/Player.svelte";
import { isIgnored, type Ignored } from "./ignored";
import { randomShuffle, trueShuffle } from "./shuffle";

/** Lowkey's own queue (pure; `queue.svelte.ts` holds it): what played, what plays, and what comes next. */
export type QueueBucket = "past" | "current" | "manual" | "context" | "autoplay";
export type QueueMode = "lowkey" | "spotify";
export type RepeatMode = "off" | "context" | "track";
export type QueueItem = { id: string; bucket: QueueBucket; track: Track };
export type QueueSettings = { trueShuffle: boolean; persist: boolean; resumeOnLaunch: boolean; autoplay: boolean; historyDays: number };
export const QUEUE_DEFAULTS: QueueSettings = { trueShuffle: true, persist: true, resumeOnLaunch: false, autoplay: true, historyDays: 7 };
/** Settings › Queue › Keep history: days; 0 forever, -1 off. */
export const HISTORY_DAYS_OPTIONS = [7, 14, 30, 90, 365, 0, -1] as const;
export type HistoryRow = {
  id: number;
  track_uri: string;
  linked_from?: string | null;
  played_at: number;
  source_uri?: string | null;
  source_name?: string | null;
  via: "queue" | "autoplay" | "external";
  track: Track;
};
export type HistoryStats = { count: number; bytes: number };
/** The Rust IPC contract (`queue_save` / `queue_load`). */
export type SavedQueue = {
  state: {
    mode: QueueMode;
    source_uri: string | null;
    source_name: string | null;
    current_index: number;
    position_ms: number;
    shuffle: boolean;
    repeat_mode: RepeatMode;
    updated_at: number;
  };
  items: { id: string; position: number; bucket: QueueBucket; track_uri: string; linked_from: string | null; track: Track }[];
  origin: Track[];
};
export type QueueCore = {
  current: QueueItem | null;
  past: QueueItem[];
  upcoming: QueueItem[];
  /** The source's songs in its own order (ignored ones left out): unshuffle and repeat start from it. */
  origin: Track[];
  sourceUri: string | null;
  sourceName: string | null;
  shuffle: boolean;
  repeat: RepeatMode;
};

const PAST_MAX = 200;

/** A song Soloist reports, as a Track (until `nowTrack` fills in the album and the rest). */
export function entityToTrack(e: Entity): Track {
  const d = e.decorations;
  const covers = d?.visual_identity?.cover ?? [];
  return {
    uri: e.uri,
    name: d?.identity?.name ?? "",
    artists: (d?.creators ?? []).map((c) => ({ name: c.entity?.decorations?.identity?.name ?? "", uri: c.entity?.uri })),
    album: "",
    image: (covers.find((c) => c.size === "small") ?? covers[0])?.url ?? null,
    duration_ms: d?.playback?.duration_ms ?? 0,
  };
}

let seq = 0;
/** A short id per queue entry, so a song listed twice is still two rows. */
export const uid = () => `${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const item = (track: Track, bucket: QueueBucket): QueueItem => ({ id: uid(), bucket, track });
const artistUris = (t: Track) => t.artists.map((a) => a.uri);
const same = (t: Track, uri: string) => t.uri === uri || t.linked_from === uri;

/** Shuffles tracks the chosen way. */
export function shuffleTracks(tracks: readonly Track[], useTrueShuffle: boolean, recency: Record<string, number>, rng = Math.random) {
  return useTrueShuffle ? trueShuffle(tracks, recency, Date.now(), rng) : randomShuffle(tracks, rng);
}
/** Shuffles queue entries by their tracks, keeping their ids and buckets. */
function shuffleItems(items: readonly QueueItem[], useTrueShuffle: boolean, recency: Record<string, number>, rng = Math.random) {
  const wrapped = items.map((x) => ({ ...x.track, x }));
  return (useTrueShuffle ? trueShuffle(wrapped, recency, Date.now(), rng) : randomShuffle(wrapped, rng)).map((w) => w.x);
}

/** A queue from a source's songs: `startUri` (a song picked in it) plays first, else the first (or a random one). An
 *  ignored artist's songs are left out, but for the picked one while `ignoredPick` is on; a picked song left out
 *  starts the queue at the next one. */
export function buildQueue(o: {
  tracks: readonly Track[];
  startUri?: string | null;
  sourceUri: string | null;
  sourceName: string | null;
  shuffle: boolean;
  useTrueShuffle: boolean;
  recency: Record<string, number>;
  ignoredBy: Ignored;
  ignoredPick: boolean;
  repeat?: RepeatMode;
  rng?: () => number;
}): QueueCore {
  const start = o.startUri ? o.tracks.findIndex((t) => same(t, o.startUri!)) : -1;
  const keep = o.tracks.map((t, i) => (i === start && o.ignoredPick) || !isIgnored(artistUris(t), o.ignoredBy));
  const origin = o.tracks.filter((_, i) => keep[i]);
  let first: Track | undefined, rest: Track[];
  if (o.shuffle) {
    const pick = start >= 0 && keep[start] ? o.tracks[start] : undefined;
    const mixed = shuffleTracks(pick ? origin.filter((t) => t !== pick) : origin, o.useTrueShuffle, o.recency, o.rng);
    [first, ...rest] = pick ? [pick, ...mixed] : mixed;
  } else {
    const from = o.tracks.findIndex((_, i) => i >= Math.max(0, start) && keep[i]);
    first = o.tracks[from];
    rest = from < 0 ? [] : o.tracks.filter((_, i) => i > from && keep[i]);
  }
  return {
    current: first ? item(first, "context") : null,
    past: [],
    upcoming: rest.map((t) => item(t, "context")),
    origin,
    sourceUri: o.sourceUri,
    sourceName: o.sourceName,
    shuffle: o.shuffle,
    repeat: o.repeat ?? "off",
  };
}

/** Songs added by hand: "next" plays them first, "end" after the other songs added by hand (before the source's). */
export function enqueueTracks(upcoming: readonly QueueItem[], tracks: readonly Track[], where: "next" | "end"): QueueItem[] {
  const at = where === "next" ? 0 : upcoming.findLastIndex((x) => x.bucket === "manual") + 1;
  return [...upcoming.slice(0, at), ...tracks.map((t) => item(t, "manual")), ...upcoming.slice(at)];
}

/** Moves the entries `ids` (in their order) to `toIndex`, a slot of the list as it is (0 … its length). */
export function reorderUpcoming(upcoming: readonly QueueItem[], ids: readonly string[], toIndex: number): QueueItem[] {
  const set = new Set(ids);
  const moved = upcoming.filter((x) => set.has(x.id));
  if (!moved.length) return upcoming.slice();
  const at = toIndex - upcoming.slice(0, toIndex).filter((x) => set.has(x.id)).length;
  const rest = upcoming.filter((x) => !set.has(x.id));
  return [...rest.slice(0, at), ...moved, ...rest.slice(at)];
}

/** Shuffles what's up next again, the autoplay songs staying at the end (or shuffled among themselves when alone). */
export function reshuffleUpcoming(upcoming: readonly QueueItem[], useTrueShuffle: boolean, recency: Record<string, number>, rng = Math.random): QueueItem[] {
  const own = upcoming.filter((x) => x.bucket !== "autoplay"), auto = upcoming.filter((x) => x.bucket === "autoplay");
  return own.length ? [...shuffleItems(own, useTrueShuffle, recency, rng), ...auto] : shuffleItems(auto, useTrueShuffle, recency, rng);
}

/** Shuffle turned on or off: on, shuffles the unplayed songs of the source (or what's left of context); off, restores
 *  the source's order strictly from the playing song to the end (no wrap-around); manual songs stay first, autoplay last. */
export function applyShuffleToggle(core: QueueCore, enabled: boolean, useTrueShuffle: boolean, recency: Record<string, number>, rng = Math.random): QueueCore {
  const manual = core.upcoming.filter((x) => x.bucket === "manual"), auto = core.upcoming.filter((x) => x.bucket === "autoplay");
  const context = core.upcoming.filter((x) => x.bucket === "context");
  let next: QueueItem[];
  if (enabled) {
    if (core.origin.length) {
      const done = new Set([...core.past, ...manual].map((x) => x.track.uri));
      if (core.current) done.add(core.current.track.uri);
      const unplayed = core.origin.filter((t) => !done.has(t.uri));
      const pool = unplayed.length ? unplayed : core.origin.filter((t) => t.uri !== core.current?.track.uri);
      next = shuffleTracks(pool, useTrueShuffle, recency, rng).map((t) => item(t, "context"));
    } else {
      next = shuffleItems(context, useTrueShuffle, recency, rng);
    }
  } else {
    const anchor = core.current ?? context[0];
    const i = anchor ? core.origin.findIndex((t) => same(t, anchor.track.uri)) : -1;
    if (i >= 0) {
      // Strictly from the current track to the end in source order (no wrapping earlier tracks onto the end).
      const tail = anchor === core.current ? core.origin.slice(i + 1) : core.origin.slice(i);
      const manualUris = new Set(manual.map((x) => x.track.uri));
      next = tail.filter((t) => !manualUris.has(t.uri)).map((t) => item(t, "context"));
    } else {
      next = context;
    }
  }
  return { ...core, shuffle: enabled, upcoming: [...manual, ...next, ...auto] };
}

export type Advance = { core: QueueCore; track: Track | null; repeatTrack: boolean; ended: boolean };

/** The next song: the same on repeat-one, the next entry, or with repeat on the source again from its start. */
export function advanceQueue(core: QueueCore, useTrueShuffle: boolean, recency: Record<string, number>, rng = Math.random): Advance {
  if (core.repeat === "track" && core.current) return { core, track: core.current.track, repeatTrack: true, ended: false };
  let upcoming = core.upcoming;
  if (!upcoming.length && core.repeat === "context" && core.origin.length)
    upcoming = (core.shuffle ? shuffleTracks(core.origin, useTrueShuffle, recency, rng) : core.origin).map((t) => item(t, "context"));
  if (!upcoming.length) return { core, track: null, repeatTrack: false, ended: true };
  const [current, ...rest] = upcoming;
  const past = core.current ? [...core.past, core.current].slice(-PAST_MAX) : core.past;
  return { core: { ...core, past, current, upcoming: rest }, track: current.track, repeatTrack: false, ended: false };
}

/** Back to the song before (none: unchanged). */
export function stepBackQueue(core: QueueCore): QueueCore {
  const prev = core.past.at(-1);
  if (!prev) return core;
  return { ...core, past: core.past.slice(0, -1), current: prev, upcoming: core.current ? [core.current, ...core.upcoming] : core.upcoming };
}

/** Plays an entry of up next at once; the ones before it are dropped. */
export function jumpToItem(core: QueueCore, id: string): QueueCore {
  const at = core.upcoming.findIndex((x) => x.id === id);
  if (at < 0) return core;
  const past = core.current ? [...core.past, core.current].slice(-PAST_MAX) : core.past;
  return { ...core, past, current: core.upcoming[at], upcoming: core.upcoming.slice(at + 1) };
}

export const removeItems = (upcoming: readonly QueueItem[], ids: ReadonlySet<string>) => upcoming.filter((x) => !ids.has(x.id));
export const clearUpcoming = (_upcoming: readonly QueueItem[]): QueueItem[] => [];


/** The queue as Rust keeps it: the played, the playing (`current_index`) and the coming in one list. */
export function serializeQueue(core: QueueCore, mode: QueueMode, positionMs: number): SavedQueue {
  const rows = [...core.past.map((x) => ({ ...x, bucket: "past" as const })), ...(core.current ? [{ ...core.current, bucket: "current" as const }] : []), ...core.upcoming];
  return {
    state: {
      mode,
      source_uri: core.sourceUri,
      source_name: core.sourceName,
      current_index: core.current ? core.past.length : -1,
      position_ms: Number.isFinite(positionMs) ? Math.max(0, Math.round(positionMs)) : 0,
      shuffle: core.shuffle,
      repeat_mode: core.repeat,
      updated_at: Date.now(),
    },
    items: rows.map((x, position) => ({ id: x.id, position, bucket: x.bucket, track_uri: x.track.uri, linked_from: x.track.linked_from ?? null, track: x.track })),
    origin: core.origin,
  };
}

