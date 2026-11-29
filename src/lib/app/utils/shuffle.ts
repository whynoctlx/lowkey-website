/** Shuffles for the queue: a plain one, and True Shuffle (every song once, artists spread out, recent plays later). */

type Shufflable = { uri: string; linked_from?: string | null; artists?: { name: string; uri?: string }[]; album_uri?: string; album?: string };

const DAY = 86_400_000;

/** Fisher-Yates on a copy: every order equally likely. */
export function randomShuffle<T>(items: readonly T[], rng = Math.random): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const artistKey = (t: Shufflable) => t.artists?.[0]?.uri || t.artists?.[0]?.name?.toLowerCase() || t.uri;

/** 1 for a song played in the last day, fading to 0 at a week; 0 for one never played here. */
function heat(t: Shufflable, recency: Record<string, number>, now: number) {
  const last = Math.max(recency[t.uri] ?? 0, t.linked_from ? (recency[t.linked_from] ?? 0) : 0);
  if (!last) return 0;
  return Math.min(1, Math.max(0, 1 - (now - last - DAY) / (6 * DAY)));
}

/** Every item once, each artist's songs spread evenly over the cycle (Fiedler's balanced shuffle: a random phase per
 *  artist, jittered), songs played lately drifting towards the second half; then neighbours of one artist are parted. */
export function trueShuffle<T extends Shufflable>(items: readonly T[], recency: Record<string, number>, now = Date.now(), rng = Math.random): T[] {
  const groups = new Map<string, { t: T; h: number; r: number }[]>();
  for (const t of items) {
    const k = artistKey(t);
    const g = groups.get(k) ?? [];
    g.push({ t, h: heat(t, recency, now), r: rng() });
    groups.set(k, g);
  }
  const placed: { t: T; pos: number }[] = [];
  for (const g of groups.values()) {
    // Fresher songs first within the artist, still random among equals.
    g.sort((a, b) => a.h + a.r * 0.5 - (b.h + b.r * 0.5));
    const k = g.length, phase = rng() / k;
    g.forEach(({ t, h }, j) => placed.push({ t, pos: phase + j / k + (rng() - 0.5) * (0.2 / k) + h * 0.5 }));
  }
  const out = placed.sort((a, b) => a.pos - b.pos).map((p) => p.t);
  // Parts neighbours of one artist: swaps with the nearest item a few slots on that makes no new clash.
  const key = out.map(artistKey);
  const clash = (i: number, k: string, skip: number) => (i - 1 !== skip && i > 0 && key[i - 1] === k) || (i + 1 !== skip && i + 1 < key.length && key[i + 1] === k);
  for (let i = 1; i < out.length; i++) {
    if (key[i] !== key[i - 1]) continue;
    for (let j = i + 1; j < Math.min(out.length, i + 8); j++) {
      if (key[j] === key[i - 1] || clash(i, key[j], j) || clash(j, key[i], i)) continue;
      [out[i], out[j]] = [out[j], out[i]];
      [key[i], key[j]] = [key[j], key[i]];
      break;
    }
  }
  return out;
}
