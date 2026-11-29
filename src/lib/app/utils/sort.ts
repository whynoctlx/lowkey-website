import type { Track } from "../views/Playlist.svelte";

export type Sort = "default" | "title" | "artist" | "album" | "duration";

const abc = new Intl.Collator(undefined, { sensitivity: "base", numeric: true });
const BY: Record<Exclude<Sort, "default">, (a: Track, b: Track) => number> = {
  title: (a, b) => abc.compare(a.name, b.name),
  artist: (a, b) => abc.compare(a.artists[0]?.name ?? "", b.artists[0]?.name ?? ""),
  album: (a, b) => abc.compare(a.album, b.album) || (a.disc ?? 1) - (b.disc ?? 1) || (a.number ?? 0) - (b.number ?? 0),
  duration: (a, b) => a.duration_ms - b.duration_ms,
};

/** `tracks` in `sort`'s order (stable: equal ones keep the list's own order), `rev` turned around; unchanged, the list itself. */
export function sortTracks(tracks: Track[], sort: Sort, rev = false) {
  const s = sort === "default" ? tracks : tracks.toSorted(BY[sort]);
  return rev ? s.toReversed() : s;
}
