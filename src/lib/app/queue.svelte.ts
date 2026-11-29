import { invoke } from "./tauri";
import { ignored } from "./ignored.svelte";
import { remember } from "./settings";
import { isIgnored } from "./utils/ignored";
import * as Q from "./utils/queue";
import type { HistoryRow, HistoryStats, QueueCore, QueueItem, QueueMode, QueueSettings, RepeatMode, SavedQueue } from "./utils/queue";
import type { Entity, Playback } from "./views/Player.svelte";
import type { Track } from "./views/Playlist.svelte";

/** Lowkey's queue, its hand-over with Soloist and the listening history. Soloist only ever plays the one song we
 *  send (`play { uri }`), plus the next one queued 15 s before the end (`add_to_queue`) so the change is gapless; a
 *  song changed mid-way by anyone else (Spotify Connect) hands the queue to Spotify (`mode: "spotify"`), keeping
 *  Lowkey's to take over again. No polling: one timer for the look-ahead and one for history, both only while playing. */

export type QueueHost = {
  send: (command: string, extra?: Record<string, unknown>) => unknown;
  /** Holds the UI as playing while a play lands (`+page.svelte` `hold`). */
  hold: (uri: string) => void;
  getPlayback: () => Playback | null;
  getNowTrack: () => Track | null;
  getAccount: () => string | null | undefined;
  /** An item's songs and name (playlist, album), for `playUri`. */
  fetchItem: (uri: string) => Promise<{ tracks: Track[]; name?: string | null } | null>;
  onError: (e: unknown) => void;
};
let host: QueueHost | null = null;
/** Wires the page in (no import back into `+page.svelte`). Call `onSoloist` with every message after the page applied it. */
export const initQueueHost = (h: QueueHost) => void (host = h);

const SETTING: Record<keyof QueueSettings, string> = {
  trueShuffle: "queue-true-shuffle",
  persist: "queue-persist",
  resumeOnLaunch: "queue-resume",
  autoplay: "queue-autoplay",
  historyDays: "history-days",
};
function readSettings(): QueueSettings {
  const s = { ...Q.QUEUE_DEFAULTS };
  try {
    for (const k of Object.keys(SETTING) as (keyof QueueSettings)[]) {
      const v = localStorage.getItem(SETTING[k]);
      if (v === null) continue;
      if (k === "historyDays") (Q.HISTORY_DAYS_OPTIONS as readonly number[]).includes(+v) && (s.historyDays = +v);
      else s[k] = v === "on";
    }
  } catch {}
  return s;
}

export const queue = $state<
  QueueCore & {
    mode: QueueMode;
    /** Spotify's up next while it has the queue, with ids kept across its updates: the panel's rows act on them as on Lowkey's. */
    spotifyQueue: QueueItem[];
    hasSavedLowkey: boolean;
    settings: QueueSettings;
    history: HistoryRow[];
    historyStats: HistoryStats;
    /** Plays just cleared, while their Undo lasts (12 s); null otherwise. */
    historyUndo: number | null;
    restoredPaused: boolean;
    restoredPosMs: number;
    open: boolean;
  }
>({
  mode: "lowkey",
  current: null,
  past: [],
  upcoming: [],
  origin: [],
  sourceUri: null,
  sourceName: null,
  shuffle: false,
  repeat: "off",
  spotifyQueue: [],
  hasSavedLowkey: false,
  settings: readSettings(),
  history: [],
  historyStats: { count: 0, bytes: 0 },
  historyUndo: null,
  restoredPaused: false,
  restoredPosMs: 0,
  open: false,
});

const core = (): QueueCore => ({
  current: queue.current,
  past: queue.past,
  upcoming: queue.upcoming,
  origin: queue.origin,
  sourceUri: queue.sourceUri,
  sourceName: queue.sourceName,
  shuffle: queue.shuffle,
  repeat: queue.repeat,
});
function setCore(c: QueueCore) {
  Object.assign(queue, c);
  relook();
  saveDebounced();
}

const relinks = new Map<string, string>();
const norm = (s: string | undefined) => (s ?? "").trim().toLowerCase();
function rememberRelink(requested: string | undefined, actual: string | undefined) {
  if (!requested || !actual || requested === actual) return;
  relinks.set(requested, actual);
  relinks.set(actual, requested);
  while (relinks.size > 400) relinks.delete(relinks.keys().next().value!);
}
const matches = (t: Track | undefined | null, uri: string | undefined) =>
  !!t && !!uri && (t.uri === uri || t.linked_from === uri || relinks.get(t.uri) === uri || relinks.get(uri) === t.uri);
function matchesEntity(t: Track | undefined | null, e: Entity | undefined): boolean {
  if (!t || !e?.uri) return false;
  if (matches(t, e.uri)) return true;
  const name = norm(e.decorations?.identity?.name);
  if (!name || name !== norm(t.name)) return false;
  const a1 = norm(t.artists[0]?.name);
  if (!a1) return true;
  const creators = (e.decorations?.creators ?? []).map((c) => norm(c.entity?.decorations?.identity?.name)).filter(Boolean);
  return !creators.length || creators.includes(a1);
}
function tracksSame(a: Track | undefined | null, b: Track | undefined | null): boolean {
  if (!a || !b) return false;
  if (matches(a, b.uri) || (b.linked_from && matches(a, b.linked_from))) return true;
  const na = norm(a.name);
  const a1 = norm(a.artists[0]?.name);
  const b1 = norm(b.artists[0]?.name);
  // A live or extended version of the same title is another song: lengths, when both known, within 2 s.
  const near = !(a.duration_ms > 0 && b.duration_ms > 0) || Math.abs(a.duration_ms - b.duration_ms) <= 2000;
  return !!na && na === norm(b.name) && (!a1 || !b1 || a1 === b1) && near;
}
const artistsOf = (t: Track) => t.artists.map((a) => a.uri);

// --- Settings -------------------------------------------------------------------------------------------------------

export function setQueueSettings(p: Partial<QueueSettings>) {
  queue.settings = { ...queue.settings, ...p };
  for (const [k, v] of Object.entries(p) as [keyof QueueSettings, QueueSettings[keyof QueueSettings]][])
    remember(SETTING[k], typeof v === "number" ? String(v) : v ? "on" : "off");
  if (p.persist === false && account) invoke("queue_clear").catch(() => {});
  if (p.persist) saveDebounced();
  if (p.historyDays !== undefined && account) loadHistory(false);
  if (p.autoplay === false) queue.upcoming = queue.upcoming.filter((x) => x.bucket !== "autoplay");
  else if (p.autoplay) ensureAutoplay();
}

// --- History ----------------------------------------------------------------------------------------------------------

let account: string | null = null;
// shortcut: recency comes from the loaded history (newest 500 plays), not all of it; ask `history_recency` if older plays should cool songs too.
let recency: Record<string, number> = {};
function rebuildRecency() {
  recency = {};
  for (const r of queue.history) {
    recency[r.track_uri] = Math.max(recency[r.track_uri] ?? 0, r.played_at);
    if (r.linked_from) recency[r.linked_from] = Math.max(recency[r.linked_from] ?? 0, r.played_at);
  }
}
const previewKey = () => `recent-preview:${account}`;
const savePreview = () => account && remember(previewKey(), JSON.stringify(queue.history.slice(0, 50)));

async function loadHistory(prune: boolean) {
  const days = queue.settings.historyDays;
  try {
    if (prune) await invoke("history_prune", { days });
    const [rows, stats] = await Promise.all([invoke<HistoryRow[]>("history_list", { days, limit: 500, offset: 0 }), invoke<HistoryStats>("history_stats")]);
    queue.history = rows;
    queue.historyStats = stats;
    savePreview();
    rebuildRecency();
  } catch (e) {
    host?.onError(e);
  }
}

type NewEntry = Omit<HistoryRow, "id">;
/** A clear is written at once but only hides the plays (`history_clear`); its Undo shows them again (`history_unclear`),
 *  and once the Undo ends they are deleted (`history_purge`). A quit meanwhile leaves them hidden, purged by the next load. */
let pendingClear: { rows: HistoryRow[]; stats: HistoryStats; recency: Record<string, number> } | null = null;
let historyUndoTimer: ReturnType<typeof setTimeout> | undefined;
/** The clear's latest database call: the next one waits for it, so they land in order. */
let clearOp: Promise<unknown> = Promise.resolve();
const clearCall = (command: string) => (clearOp = clearOp.then(() => invoke(command)).catch((e) => host?.onError(e)));

export function clearHistory() {
  if (pendingClear || (!queue.historyStats.count && !queue.history.length)) return;
  pendingClear = { rows: queue.history, stats: queue.historyStats, recency: { ...recency } };
  queue.history = [];
  queue.historyStats = { count: 0, bytes: 0 };
  recency = {};
  savePreview();
  clearCall("history_clear");
  queue.historyUndo = pendingClear.stats.count || pendingClear.rows.length;
  historyUndoTimer = setTimeout(commitHistoryClear, 12_000);
}

/** The Undo is over: the cleared plays are deleted for good. Safe to call with nothing pending. */
export async function commitHistoryClear() {
  if (!pendingClear) return;
  pendingClear = null;
  clearTimeout(historyUndoTimer);
  queue.historyUndo = null;
  await clearCall("history_purge");
}

/** Puts every cleared play back, with any recorded since on top. */
export function undoClearHistory() {
  const p = pendingClear;
  if (!p) return;
  pendingClear = null;
  clearTimeout(historyUndoTimer);
  queue.historyUndo = null;
  queue.history = [...queue.history, ...p.rows];
  queue.historyStats = { count: p.stats.count + queue.historyStats.count, bytes: p.stats.bytes + queue.historyStats.bytes };
  recency = { ...p.recency, ...recency };
  savePreview();
  clearCall("history_unclear");
}

/** The song playing now, counted once it played `threshold` ms (paused time not counted). */
type Listen = {
  uri: string;
  track: Track;
  startedAt: number;
  playedMs: number;
  lastTickAt: number;
  isPlaying: boolean;
  /** 0 not yet, -1 being written, else the row's id. */
  recordedId: number;
  sourceUri: string | null;
  sourceName: string | null;
  via: HistoryRow["via"];
};
let listen: Listen | null = null;
let listenTimer: ReturnType<typeof setTimeout> | undefined;
const threshold = (t: Track) => Math.min(5000, Math.max(1500, t.duration_ms * 0.3));

type Pos = NonNullable<Playback["position"]>;
/** A position's ms now; a missing speed counts as 1, anything not finite as 0. */
function posAt(p: Pos) {
  const v = p.position_ms + (Date.now() - p.timestamp_ms) * (Number.isFinite(p.speed) ? p.speed : 1);
  return Number.isFinite(v) ? Math.max(0, v) : 0;
}
/** Current playback position in ms, or 0 if unknown. */
function posNow() {
  const p = host?.getPlayback()?.position;
  return p ? posAt(p) : 0;
}

/** True when `top` (the latest history row) is already this same uninterrupted play (e.g. dev reload / app restart
 *  while the song kept playing, or Soloist re-emitting state mid-song). */
function samePlay(top: HistoryRow | undefined, uri: string, fromState: boolean) {
  if (!top || (top.track_uri !== uri && !matches(top.track, uri))) return false;
  const pos = posNow();
  // Estimated start of the current playback matches the recorded play's start (within 25 s for pauses/clock drift, at most
  // half the song's length so a short song on repeat counts each time).
  const window = Math.min(25_000, (top.track?.duration_ms || duration || 50_000) / 2);
  if (Math.abs(Date.now() - pos - top.played_at) < window) return true;
  // Re-attaching to a song already past its start on startup/reload (even if it sat paused for minutes before reload).
  return fromState && pos > 5000 && Date.now() - top.played_at < 86_400_000;
}

function listenStart(e: Entity | undefined, fromState = false) {
  listenPause();
  if (!e?.uri) return void (listen = null);
  const lowkey = queue.mode === "lowkey" && matches(queue.current?.track, e.uri);
  const known = host?.getNowTrack();
  const top = queue.history[0];
  const existing = samePlay(top, e.uri, fromState) ? top.id : 0;
  listen = {
    uri: e.uri,
    track: lowkey ? queue.current!.track : matches(known, e.uri) ? known! : Q.entityToTrack(e),
    startedAt: Date.now(),
    playedMs: 0,
    lastTickAt: Date.now(),
    isPlaying: false,
    recordedId: existing,
    sourceUri: lowkey && queue.current!.bucket !== "autoplay" ? queue.sourceUri : null,
    sourceName: lowkey && queue.current!.bucket !== "autoplay" ? queue.sourceName : null,
    via: !lowkey ? "external" : queue.current!.bucket === "autoplay" ? "autoplay" : "queue",
  };
  if (!existing && host?.getPlayback()?.status === "playing") listenResume();
}
function listenResume() {
  if (!listen || listen.isPlaying || listen.recordedId) return;
  listen.isPlaying = true;
  listen.lastTickAt = Date.now();
  clearTimeout(listenTimer);
  listenTimer = setTimeout(record, Math.max(0, threshold(listen.track) - listen.playedMs));
}
function listenPause() {
  clearTimeout(listenTimer);
  listenTimer = undefined;
  if (!listen?.isPlaying) return;
  listen.playedMs += Date.now() - listen.lastTickAt;
  listen.isPlaying = false;
}
async function record() {
  listenTimer = undefined;
  const l = listen;
  if (!l || l.recordedId || queue.settings.historyDays < 0 || !account) return;
  // Guard against history loading after listenStart (or duplicate track_changed mid-song): never double-record the same play.
  const top = queue.history[0];
  if (samePlay(top, l.uri, false)) return void (l.recordedId = top.id);
  l.recordedId = -1;
  const entry: NewEntry = { track_uri: l.uri, linked_from: l.track.linked_from ?? null, played_at: l.startedAt, source_uri: l.sourceUri, source_name: l.sourceName, via: l.via, track: l.track };
  try {
    const id = await invoke<number>("history_add", { entry });
    l.recordedId = id;
    // Details that came in while writing.
    if (entry.track !== l.track) invoke("history_enrich", { id, track: l.track }).catch(() => {});
    queue.history = [{ id, ...entry, track: l.track }, ...queue.history];
    queue.historyStats = { count: queue.historyStats.count + 1, bytes: queue.historyStats.bytes + JSON.stringify(l.track).length };
    recency[l.uri] = l.startedAt;
    savePreview();
  } catch (e) {
    l.recordedId = 0;
    host?.onError(e);
  }
}

/** The playing song's full details (`nowTrack`): into its history row and its queue entry. */
export function enrichCurrentHistory(track: Track) {
  if (queue.current && matches(queue.current.track, track.uri) && !queue.current.track.album) queue.current = { ...queue.current, track };
  if (!listen || !matches(track, listen.uri)) return;
  listen.track = track;
  const id = listen.recordedId;
  if (id <= 0) return;
  invoke("history_enrich", { id, track }).catch(() => {});
  queue.history = queue.history.map((r) => (r.id === id ? { ...r, track } : r));
  savePreview();
}

// --- Playing ----------------------------------------------------------------------------------------------------------

let expectedUri: string | null = null;
let expectedAt = 0;
/** Bumped by anything that starts something new: a background merge or refill of an older one is dropped. */
let playSeq = 0;
let lookaheadUri: string | null = null;
let lookaheadTimer: ReturnType<typeof setTimeout> | undefined;
let pendingSeek: { uri: string; ms: number } | null = null;
let savedLowkey: QueueCore | null = null;
/** The playing song's length and where it stood, kept here: on `track_changed` the page already holds the new one. */
let duration = 0;
/** The position Soloist last sent is the song before's (a change, until its next `position_sync`). */
let posStale = false;
/** Fallback clock until `position_sync` arrives after `track_changed` (pauses when playback pauses). */
let trackStartedAt = 0;
let fallbackPosMs = 0;
let fallbackAt = 0;
let userSeekAt = 0;
/** Soloist's latest upcoming queue (`queue_changed`), keeping each entry's source (`queue` vs `autoplay`/`context`). */
type SoloistEntry = { track: Track; source: string };
let soloistUpcoming: SoloistEntry[] = [];
const USER_QUEUE_SOURCES = new Set(["queue", "user_queue", "user", "manual"]);
const isUserQueued = (e: SoloistEntry | undefined) => !!e && USER_QUEUE_SOURCES.has(e.source);

function resetClock(playingNow: boolean) {
  posStale = true;
  trackStartedAt = Date.now();
  fallbackPosMs = 0;
  fallbackAt = playingNow ? trackStartedAt : 0;
}
function pauseClock() {
  if (!fallbackAt) return;
  fallbackPosMs += Date.now() - fallbackAt;
  fallbackAt = 0;
}
function resumeClock() {
  if (!fallbackAt) fallbackAt = Date.now();
}

/** The songs Lowkey itself sent with `add_to_queue`: the only ones it may skip out of Spotify's queue. */
const sentToQueue = new Set<string>();
const ours = (e: SoloistEntry) => isUserQueued(e) && [...sentToQueue].some((u) => matches(e.track, u));
function leadingOurs() {
  let n = 0;
  while (n < soloistUpcoming.length && ours(soloistUpcoming[n])) n++;
  return n;
}

function playItem(it: QueueItem | null) {
  const hadAhead = !!lookaheadUri;
  clearLookahead();
  lookaheadUri = null;
  if (!it || !host) return;
  // Anything played ends a restored queue's paused display (a next or a pick, not only Play).
  queue.restoredPaused = false;
  expectedUri = it.track.uri;
  expectedAt = Date.now();
  duration = it.track.duration_ms;
  resetClock(true);
  // Drain stale Spotify User Queue entries (e.g. unconsumed look-ahead or leftovers) right before `play`: `play { uri }`
  // alone keeps Spotify's User Queue, which would otherwise hijack and cut the next track's crossfade.
  // Only Lowkey's own entries: a song queued from another device is never skipped.
  const stale = host.getPlayback()?.item ? Math.min(10, Math.max(leadingOurs(), hadAhead && !soloistUpcoming.length ? 1 : 0)) : 0;
  soloistUpcoming = soloistUpcoming.slice(stale).filter(isUserQueued);
  host.hold(it.bucket === "autoplay" ? it.track.uri : (queue.sourceUri ?? it.track.uri));
  for (let i = 0; i < stale; i++) host.send("skip_next");
  host.send("play", { uri: it.track.uri });
}

function left() {
  if (!duration) return Infinity;
  const pb = host?.getPlayback();
  const p = pb?.position;
  if (p && !posStale) return duration - posAt(p);
  if (trackStartedAt) {
    const elapsed = fallbackPosMs + (fallbackAt && pb?.status === "playing" ? Date.now() - fallbackAt : 0);
    return Math.max(0, duration - elapsed);
  }
  return Infinity;
}

/** How early the next song goes to Soloist (`add_to_queue`): 15 s, room for Spotify's own Crossfade (up to 12 s), Automix
 *  and gapless to buffer and blend; a short song less (45% of it, at least 2.5 s). */
const lookaheadMs = (d: number) => Math.min(15_000, Math.max(2500, Math.floor(d * 0.45)));

function clearLookahead() {
  clearTimeout(lookaheadTimer);
  lookaheadTimer = undefined;
}
function sendLookahead() {
  const n = queue.upcoming[0];
  if (!n || queue.mode !== "lowkey" || queue.repeat === "track" || lookaheadUri) return;
  const first = soloistUpcoming[0];
  // Already next in Soloist (e.g. Soloist's own autoplay or queued before reload): don't push a duplicate.
  if (first && tracksSame(n.track, first.track)) {
    lookaheadUri = first.track.uri;
    return;
  }
  // If Spotify's User Queue still has a stale track at index 0, or already holds this song, don't append a duplicate.
  if (isUserQueued(first) || soloistUpcoming.some((x) => isUserQueued(x) && tracksSame(x.track, n.track))) return;
  lookaheadUri = n.track.uri;
  if (sentToQueue.size > 200) sentToQueue.clear();
  sentToQueue.add(n.track.uri);
  host?.send("add_to_queue", { uri: n.track.uri });
}
/** (Re)arms the look-ahead for the song up next; an `add_to_queue` already sent stays (a mismatch is caught on change). */
function relook() {
  clearLookahead();
  const pb = host?.getPlayback();
  const next = queue.upcoming[0];
  if (queue.mode !== "lowkey" || pb?.status !== "playing" || !next || queue.repeat === "track" || lookaheadUri || !queue.current) return;
  if (!matchesEntity(queue.current.track, pb.item)) return;
  const ms = left();
  if (!Number.isFinite(ms)) return;
  const speed = (!posStale && pb.position?.speed) || 1;
  const wait = Math.max(0, ms - lookaheadMs(duration)) / speed;
  if (wait <= 0) return sendLookahead();
  lookaheadTimer = setTimeout(() => {
    lookaheadTimer = undefined;
    if (host?.getPlayback()?.status !== "playing") return;
    sendLookahead();
  }, wait);
}

/** Called right before sending `seek` to Soloist: if seeking into the crossfade/look-ahead stretch, queue the next song
 *  first so it lands before Soloist jumps into crossfade. */
export function beforeSeek(positionMs: number) {
  userSeekAt = Date.now();
  if (queue.mode !== "lowkey" || queue.repeat === "track" || !duration || lookaheadUri) return;
  if (duration - positionMs <= lookaheadMs(duration) + 5000) sendLookahead();
}

/** Plays a list (playlist, album, a song among others): `startUri` first; shuffle as it is unless given. */
export function playTracks(tracks: Track[], o: { sourceUri: string | null; sourceName: string | null; startUri?: string | null; shuffle?: boolean }) {
  // Read the active shuffle before switching out of `spotify` mode so a stale `queue.shuffle` never forces shuffle on.
  const wantShuffle = o.shuffle ?? (queue.mode === "spotify" ? !!(host?.getPlayback()?.options?.shuffle) : queue.shuffle);
  playSeq++;
  restoredDone = account;
  savedLowkey = null;
  queue.hasSavedLowkey = false;
  queue.restoredPaused = false;
  queue.mode = "lowkey";
  const c = Q.buildQueue({ tracks, startUri: o.startUri, sourceUri: o.sourceUri, sourceName: o.sourceName, shuffle: wantShuffle, useTrueShuffle: queue.settings.trueShuffle, recency, ignoredBy: ignored.by, ignoredPick: ignored.pick, repeat: queue.repeat });
  setCore(c);
  playItem(c.current);
  ensureAutoplay();
}

/** Plays an item by its uri, its songs fetched by the page. */
export async function playUri(uri: string, name: string | null, startUri?: string | null, shuffle?: boolean) {
  const seq = ++playSeq;
  try {
    const got = await host?.fetchItem(uri);
    if (seq === playSeq && got) playTracks(got.tracks, { sourceUri: uri, sourceName: got.name ?? name, startUri, shuffle });
  } catch (e) {
    host?.onError(e);
  }
}


/** The next song (the player's next, or the end of one). Pressed, repeat-one still moves on. */
export function next(pressed = true) {
  if (!host) return;
  if (queue.mode === "spotify") return void host.send("skip_next");
  const c = core();
  const a = Q.advanceQueue(pressed && c.repeat === "track" ? { ...c, repeat: "context" } : c, queue.settings.trueShuffle, recency);
  if (a.ended) return void (queue.settings.autoplay && queue.repeat === "off" ? autoplayThen(true) : host.send("pause"));
  // If Soloist already has this exact song at the head of its queue (look-ahead or autoplay) with no extra stale
  // user-queue items behind it, `skip_next` plays and consumes it cleanly; otherwise `playItem` drains stale items too.
  const canSkip =
    !!a.core.current &&
    !isUserQueued(soloistUpcoming[1]) &&
    (soloistUpcoming.length ? tracksSame(a.core.current.track, soloistUpcoming[0].track) : !!(lookaheadUri && matches(a.core.current.track, lookaheadUri)));
  setCore({ ...a.core, repeat: queue.repeat });
  if (canSkip && a.core.current) {
    clearLookahead();
    lookaheadUri = null;
    if (soloistUpcoming.length) soloistUpcoming = soloistUpcoming.slice(1);
    queue.restoredPaused = false;
    expectedUri = a.core.current.track.uri;
    expectedAt = Date.now();
    duration = a.core.current.track.duration_ms;
    resetClock(true);
    host.hold(a.core.current.bucket === "autoplay" ? a.core.current.track.uri : (queue.sourceUri ?? a.core.current.track.uri));
    host.send("skip_next");
  } else {
    playItem(a.core.current);
  }
  ensureAutoplay();
}

/** The player's previous: back to the song's start after 3 s (or with nothing before), else the song before. */
export function prev() {
  if (!host) return;
  if (queue.mode === "spotify") return void host.send("skip_prev");
  if (!queue.past.length || left() < duration - 3000) return void host.send("seek", { position_ms: 0 });
  setCore(Q.stepBackQueue(core()));
  playItem(queue.current);
}

/** Play pressed after a restored queue: the saved song from where it stood. False when there is none. */
export function resumeRestored() {
  if (!queue.restoredPaused || !queue.current) return false;
  queue.restoredPaused = false;
  pendingSeek = queue.restoredPosMs > 0 ? { uri: queue.current.track.uri, ms: queue.restoredPosMs } : null;
  playItem(queue.current);
  return true;
}

export function jumpTo(id: string) {
  promoteFromSpotify();
  setCore(Q.jumpToItem(core(), id));
  playItem(queue.current);
  ensureAutoplay();
}
export function reorder(ids: string[], toIndex: number) {
  promoteFromSpotify();
  queue.upcoming = Q.reorderUpcoming(queue.upcoming, ids, toIndex);
  relook();
  saveDebounced();
}
export const moveToTop = (ids: string[]) => reorder(ids, 0);
export function remove(ids: string[]) {
  promoteFromSpotify();
  queue.upcoming = Q.removeItems(queue.upcoming, new Set(ids));
  relook();
  saveDebounced();
  ensureAutoplay();
}
export function clear() {
  promoteFromSpotify();
  queue.upcoming = Q.clearUpcoming(queue.upcoming);
  relook();
  saveDebounced();
  ensureAutoplay();
}
/** Undo of `clear`: the cleared rows back as up next, in place of any Autoplay picks fetched since. */
export function restoreUpcoming(items: QueueItem[]) {
  promoteFromSpotify();
  restoredDone = account;
  queue.upcoming = items;
  relook();
  saveDebounced();
}
export function reshuffle() {
  promoteFromSpotify();
  queue.upcoming = Q.reshuffleUpcoming(queue.upcoming, queue.settings.trueShuffle, recency);
  relook();
  saveDebounced();
}

export function setShuffle(enabled: boolean) {
  if (queue.mode === "spotify") return void ((queue.shuffle = enabled), host?.send("set_shuffle", { enabled }));
  setCore(Q.applyShuffleToggle(core(), enabled, queue.settings.trueShuffle, recency));
  if (!enabled) ensureAutoplay();
}
/** Repeat: Lowkey's own (Soloist repeats only the one song, gapless); handed to Soloist while Spotify has the queue. */
export function setRepeat(mode: RepeatMode) {
  queue.repeat = mode;
  host?.send("set_repeat_track", { enabled: mode === "track" });
  host?.send("set_repeat_context", { enabled: queue.mode === "spotify" && mode === "context" });
  if (mode === "off") ensureAutoplay();
  else queue.upcoming = queue.upcoming.filter((x) => x.bucket !== "autoplay");
  relook();
  saveDebounced();
}

/** Songs added (a menu's Play next / Add to queue): with nothing playing, the first plays at once; else they join up
 *  next, Lowkey taking the queue back from Spotify if it had it. */
export function smartEnqueue(tracks: Track[], where: "next" | "end") {
  if (!tracks.length || !host) return;
  restoredDone = account;
  const pb = host.getPlayback();
  if (!queue.current && !pb?.item) {
    playSeq++;
    queue.mode = "lowkey";
    setCore({ ...core(), past: [], current: { id: Q.uid(), bucket: "manual", track: tracks[0] }, upcoming: Q.enqueueTracks(queue.upcoming, tracks.slice(1), where) });
    playItem(queue.current);
    return;
  }
  if (queue.mode === "spotify") promoteFromSpotify();
  else if (!queue.current && pb?.item) queue.current = { id: Q.uid(), bucket: "context", track: playingTrack()! };
  queue.upcoming = Q.enqueueTracks(queue.upcoming, tracks, where);
  // A look-ahead already sent for the old next one is caught as a mismatch on change.
  relook();
  saveDebounced();
}

/** Songs dropped into the queue (`onQueueDrop`): at slot `at` of up next, or (null) at its end. */
export function enqueueAt(tracks: Track[], at: number | null) {
  if (at === null) return smartEnqueue(tracks, "end");
  if (!tracks.length || !host) return;
  restoredDone = account;
  const pb = host.getPlayback();
  if (!queue.current && !pb?.item) return smartEnqueue(tracks, "next");
  if (queue.mode === "spotify") promoteFromSpotify();
  else if (!queue.current && pb?.item) queue.current = { id: Q.uid(), bucket: "context", track: playingTrack()! };
  const i = Math.max(0, Math.min(at, queue.upcoming.length));
  queue.upcoming = [...queue.upcoming.slice(0, i), ...Q.enqueueTracks([], tracks, "next"), ...queue.upcoming.slice(i)];
  relook();
  saveDebounced();
}

const playingTrack = () => {
  const item = host?.getPlayback()?.item;
  if (!item) return null;
  const known = host!.getNowTrack();
  return matches(known, item.uri) ? known! : Q.entityToTrack(item);
};

/** Spotify had the queue and the user acts on it (a pick, a move, an add): Lowkey takes it over as it shows, the
 *  playing song now, Spotify's up next (their ids kept, so the action lands on the same rows) after it. */
function promoteFromSpotify() {
  if (queue.mode !== "spotify") return;
  restoredDone = account;
  const playing = playingTrack();
  const old = queue.current;
  savedLowkey = null;
  queue.hasSavedLowkey = false;
  queue.mode = "lowkey";
  const cur = playing ? { id: Q.uid(), bucket: "context" as const, track: playing } : null;
  let rest = queue.spotifyQueue;
  while (playing && rest[0] && tracksSame(rest[0].track, playing)) rest = rest.slice(1);
  const upcoming = rest.map((x) => ({ ...x, bucket: "context" as const }));
  queue.spotifyQueue = [];
  const opts = host?.getPlayback()?.options;
  const past = old && !matches(old.track, cur?.track.uri) ? [...queue.past, old].slice(-200) : queue.past;
  setCore({
    ...core(),
    current: cur,
    upcoming,
    past,
    origin: [...(cur ? [cur.track] : []), ...upcoming.map((x) => x.track)],
    sourceUri: null,
    sourceName: null,
    shuffle: opts ? !!opts.shuffle : queue.shuffle,
    repeat: opts?.repeat ?? queue.repeat,
  });
  duration = cur?.track.duration_ms ?? 0;
  host?.send("set_repeat_context", { enabled: false });
}
/** What the queue panel shows, what plays first (Save as playlist): Spotify's while it has the queue, else Lowkey's. */
export const shownQueue = (): Track[] =>
  (queue.mode === "spotify" ? [playingTrack(), ...queue.spotifyQueue.map((x) => x.track)] : [queue.current?.track, ...queue.upcoming.map((x) => x.track)]).filter((t): t is Track => !!t);

/** Soloist's up next as rows, each keeping the id it had in the last one (same song, in order). Drops leading
 *  duplicates of the playing song (e.g. stale user-queue leftover or pre-transition snapshot) and consecutive repeats. */
function spotifyItems(tracks: Track[]): QueueItem[] {
  const playing = playingTrack();
  let list = tracks;
  while (playing && list[0] && tracksSame(list[0], playing)) list = list.slice(1);
  const clean: Track[] = [];
  for (const t of list) if (!clean.length || !tracksSame(clean.at(-1), t)) clean.push(t);
  const ids = new Map<string, string[]>();
  for (const x of queue.spotifyQueue) ids.set(x.track.uri, [...(ids.get(x.track.uri) ?? []), x.id]);
  return clean.map((track) => ({ id: ids.get(track.uri)?.shift() ?? Q.uid(), bucket: "context", track }));
}

function toSpotify() {
  // Before the saved queue is back, its reconcile (`restoreQueueForAccount`) decides; an empty queue isn't Lowkey's to hand over.
  if (queue.mode === "spotify" || restoredDone !== account) return;
  playSeq++;
  clearLookahead();
  lookaheadUri = null;
  savedLowkey = core();
  queue.hasSavedLowkey = !!(savedLowkey.current || savedLowkey.upcoming.length);
  queue.mode = "spotify";
  host?.send("get_queue");
  saveDebounced();
}

// --- Autoplay ---------------------------------------------------------------------------------------------------------

let autoplayTimer: ReturnType<typeof setTimeout> | undefined;
const AUTOPLAY_MAX = 5;

function freshAutoplay(tracks: Track[]) {
  const seen = new Set([queue.current, ...queue.upcoming, ...queue.past.slice(-50)].filter(Boolean).map((x) => x!.track.uri));
  return tracks.filter((t) => !seen.has(t.uri) && !isIgnored(artistsOf(t), ignored.by) && (seen.add(t.uri), true));
}
function addAutoplay(tracks: Track[]) {
  const room = AUTOPLAY_MAX - queue.upcoming.filter((x) => x.bucket === "autoplay").length;
  const add = freshAutoplay(tracks).slice(0, Math.max(0, room));
  if (!add.length) return false;
  queue.upcoming = [...queue.upcoming, ...add.map((track) => ({ id: Q.uid(), bucket: "autoplay" as const, track }))];
  relook();
  saveDebounced();
  return true;
}

/** Keeps a few of Spotify's picks after the queue's last song: Soloist's own first, else Lowkey's (`autoplay_tracks`). */
function ensureAutoplay() {
  if (queue.mode !== "lowkey" || !queue.settings.autoplay || queue.repeat !== "off" || autoplayTimer || !queue.current) return;
  if (queue.upcoming.some((x) => x.bucket === "autoplay") || queue.upcoming.length > 1) return;
  autoplayThen(false);
}
/** Asks Soloist, then Rust after 1.2 s; `play`: the queue has ended, play the first pick. */
function autoplayThen(play: boolean) {
  if (!host || autoplayTimer) return;
  host.send("get_queue");
  const seq = playSeq;
  autoplayTimer = setTimeout(async () => {
    autoplayTimer = undefined;
    if (seq !== playSeq) return;
    if (!queue.upcoming.some((x) => x.bucket === "autoplay")) {
      const seed = (queue.upcoming.at(-1) ?? queue.current)?.track.uri;
      if (!seed) return;
      const got = await invoke<Track[]>("autoplay_tracks", { seed }).catch(() => [] as Track[]);
      if (seq !== playSeq || !addAutoplay(got)) return;
    }
    if (play) next(false);
  }, 1200);
}

/** Soloist's queue (`queue_changed`): its upcoming songs with their source (`queue` vs `autoplay`/`context`). */
function soloistQueueEntries(m: any): SoloistEntry[] {
  let raw = m.upcoming ?? m.queue ?? m.next_tracks ?? m.items ?? m.tracks ?? [];
  if (!Array.isArray(raw)) raw = raw.upcoming ?? raw.next_tracks ?? raw.tracks ?? raw.items ?? [];
  const out: SoloistEntry[] = [];
  for (const x of raw as any[]) {
    const e = (x?.item ?? x?.entity ?? x) as Entity | undefined;
    if (typeof e?.uri !== "string" || !e.uri.startsWith("spotify:track:")) continue;
    const source = typeof x?.source === "string" ? x.source.toLowerCase() : "";
    out.push({ track: Q.entityToTrack(e), source });
  }
  return out;
}

// --- Soloist ----------------------------------------------------------------------------------------------------------

function onTrack(e: Entity | undefined) {
  const uri = e?.uri;
  // A change this near the end is the song ending (a crossfade moves on up to the look-ahead early), not someone else's.
  const wasEnd = left() < Math.min(lookaheadMs(duration) + 1000, duration > 0 ? duration * 0.5 : Infinity);
  const ahead = lookaheadUri;
  clearLookahead();
  lookaheadUri = null;
  resetClock(host?.getPlayback()?.status === "playing");
  if (uri && soloistUpcoming[0] && matchesEntity(soloistUpcoming[0].track, e)) soloistUpcoming = soloistUpcoming.slice(1);
  if (!uri) return void listenStart(e);
  if (queue.mode === "spotify") {
    while (queue.spotifyQueue[0] && matchesEntity(queue.spotifyQueue[0].track, e)) queue.spotifyQueue = queue.spotifyQueue.slice(1);
    listenStart(e);
    return void host?.send("get_queue");
  }
  const head = queue.upcoming[0];
  // Expected play we just sent (`play` or `skip_next`), including Spotify-relinked URIs.
  if (expectedUri && (uri === expectedUri || matchesEntity(queue.current?.track, e))) {
    rememberRelink(expectedUri, uri);
    expectedUri = null;
    duration = e.decorations?.playback?.duration_ms || queue.current?.track.duration_ms || duration;
    if (pendingSeek && (pendingSeek.uri === uri || matches(queue.current?.track, pendingSeek.uri))) {
      beforeSeek(pendingSeek.ms);
      host?.send("seek", { position_ms: pendingSeek.ms });
    }
    pendingSeek = null;
    listenStart(e);
    relook();
    return;
  }
  // Our play is still on its way; ignore intermediate track_changed from the old context or drain skip_next calls.
  if (expectedUri && Date.now() - expectedAt < 5000) return;
  expectedUri = null;
  // Gapless / Crossfade: Soloist moved on to the song up next (queued by us, or Soloist's own autoplay/queue).
  if (head && matchesEntity(head.track, e) && (ahead || wasEnd)) {
    rememberRelink(head.track.uri, uri);
    duration = e.decorations?.playback?.duration_ms || head.track.duration_ms || duration;
    setCore({ ...core(), past: [...queue.past, ...(queue.current ? [queue.current] : [])].slice(-200), current: head, upcoming: queue.upcoming.slice(1) });
    listenStart(e);
    return ensureAutoplay();
  }
  // Soloist moved on to a look-ahead the queue has since changed past (reordered, removed, cleared): play what is up next.
  if (ahead && (uri === ahead || matches(Q.entityToTrack(e), ahead)) && head) {
    listenStart(e);
    return next(false);
  }
  // Mid-song echo (or repeat-one): ignore; at the end of a track, a repeat of the current song is a stale duplicate in
  // Spotify's User Queue and should advance to our real next song instead of replaying.
  if (((!wasEnd && !ahead) || queue.repeat === "track") && matchesEntity(queue.current?.track, e)) return void listenStart(e);
  if (wasEnd || ahead) {
    // If our queue already shows a next song (including an Autoplay pick), play that exact song rather than adopting a
    // different or stale track from Soloist.
    if (head || (queue.repeat !== "off" && queue.origin.length)) {
      listenStart(e);
      return next(false);
    }
    if (queue.settings.autoplay && queue.current) {
      // Spotify's own autoplay song: it becomes the playing one.
      const track = Q.entityToTrack(e);
      duration = track.duration_ms || e.decorations?.playback?.duration_ms || duration;
      setCore({ ...core(), past: [...queue.past, queue.current].slice(-200), current: { id: Q.uid(), bucket: "autoplay", track }, upcoming: queue.upcoming.filter((x) => !matches(x.track, uri)) });
      listenStart(e);
      return void host?.send("get_queue");
    }
    if (queue.current) return void (listenStart(e), host?.send("pause"));
  }
  // Changed mid-song by someone else: Spotify has the queue now.
  listenStart(e);
  toSpotify();
}

/** Every Soloist message, after the page applied it. */
export function onSoloist(m: any) {
  if (!host || !m?.type) return;
  switch (m.type) {
    case "playback_state":
      posStale = false;
      if (m.status === "playing" && m.item?.uri && !matchesEntity(queue.current?.track, m.item) && !expectedUri) toSpotify();
      if (queue.mode === "spotify" && m.options) {
        queue.shuffle = !!m.options.shuffle;
        if (m.options.repeat) queue.repeat = m.options.repeat;
      }
      if (!listen || !matches(listen.track, m.item?.uri)) listenStart(m.item, true);
      else if (m.status === "playing") listenResume();
      if (matchesEntity(queue.current?.track, m.item)) {
        rememberRelink(queue.current!.track.uri, m.item?.uri);
        duration = m.item?.decorations?.playback?.duration_ms || queue.current!.track.duration_ms || 0;
      }
      if (queue.mode === "lowkey" && m.item?.uri) host.send("get_queue");
      relook();
      break;
    case "options_changed":
      if (queue.mode === "spotify" && m.options) {
        queue.shuffle = !!m.options.shuffle;
        if (m.options.repeat) queue.repeat = m.options.repeat;
      }
      break;
    case "track_changed":
      onTrack(m.item);
      break;
    case "playback_changed":
      if (m.status === "playing") resumeClock(), listenResume(), relook();
      else {
        pauseClock();
        listenPause();
        clearLookahead();
        saveDebounced();
      }
      if (m.status === "stopped" && queue.mode === "lowkey" && queue.current && !expectedUri && !posStale && Date.now() - trackStartedAt > 3000 && left() < 2000) next(false);
      break;
    case "position_sync":
      // Ignore a trailing position_sync from the previous song right after a track change (unless the user just sought).
      if (posStale && Date.now() - trackStartedAt < 2500 && Date.now() - userSeekAt > 3000 && (m.position?.position_ms ?? 0) > 5000 && !pendingSeek) break;
      posStale = false;
      relook();
      break;
    case "command_result":
      if (m.command === "add_to_queue" && m.success === false) lookaheadUri = null;
      break;
    case "queue_changed": {
      const entries = soloistQueueEntries(m);
      soloistUpcoming = entries;
      const tracks = entries.map((x) => x.track);
      if (queue.mode === "spotify") queue.spotifyQueue = spotifyItems(tracks);
      else {
        const head = queue.upcoming[0];
        if (head && entries[0] && tracksSame(head.track, entries[0].track)) lookaheadUri = entries[0].track.uri;
        if (queue.settings.autoplay && queue.repeat === "off" && queue.upcoming.filter((x) => x.bucket !== "autoplay").length <= 1) {
          // Only adopt genuine autoplay/context recommendations, never stale user-queued entries.
          const auto = entries.filter((x) => !isUserQueued(x)).map((x) => x.track);
          if (auto.length) addAutoplay(auto);
        }
      }
      break;
    }
  }
}

// --- Persistence ------------------------------------------------------------------------------------------------------

let saveTimer: ReturnType<typeof setTimeout> | undefined;
/** The account whose saved queue has been loaded (or that the user started a queue for) this run: nothing is written
 *  before, so a reload's early messages never overwrite the saved queue with an empty one. */
let restoredDone: string | null = null;
const canSave = () => queue.settings.persist && !!account && restoredDone === account;
function saveDebounced() {
  if (!canSave()) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, 2000);
}
export function flushSave() {
  clearTimeout(saveTimer);
  saveTimer = undefined;
  if (!canSave()) return;
  if (queue.mode === "spotify" && !savedLowkey?.current && !savedLowkey?.upcoming.length) return;
  const c = queue.mode === "spotify" && savedLowkey ? savedLowkey : core();
  const p = host?.getPlayback()?.position;
  const gone = p && duration ? duration - left() : 0;
  const at = queue.restoredPaused ? queue.restoredPosMs : Number.isFinite(gone) ? gone : 0;
  invoke("queue_save", { snapshot: $state.snapshot(Q.serializeQueue(c, "lowkey", at)) }).catch(() => {});
}
// Always on the way out (not only with a save pending): the position is fresh for the next launch.
globalThis.addEventListener?.("pagehide", () => {
  if (saveTimer || queue.current || queue.upcoming.length) flushSave();
});

/** The account's last 50 plays from localStorage, synchronously: the sidebar's History row is there on the first frame. */
export function hydratePreview(acc: string) {
  account = acc;
  try {
    const v = JSON.parse(localStorage.getItem(previewKey()) ?? "[]");
    if (Array.isArray(v)) queue.history = v;
  } catch {}
  rebuildRecency();
}


