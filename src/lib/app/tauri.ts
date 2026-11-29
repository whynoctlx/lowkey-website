import * as demo from "./demo";
import type { Track } from "./views/Playlist.svelte";

/** Web shim for the Rust commands `queue.svelte.ts` calls: no database, no Soloist; Autoplay picks from the demo's songs. */
let id = 100;
const all = () => [...demo.tracks.values()];
export async function invoke<T>(command: string, args: Record<string, any> = {}): Promise<T> {
  const r = ((): unknown => {
    switch (command) {
      case "history_add": return ++id;
      case "history_list": return demo.history();
      case "history_stats": return { count: demo.played.length, bytes: 4096 };
      case "autoplay_tracks": {
        const seed = demo.tracks.get(args.seed);
        const by = new Set(seed?.artists.map((a) => a.uri));
        return all().filter((t) => !t.artists.some((a) => by.has(a.uri))).sort(() => Math.random() - 0.5).slice(0, 8) satisfies Track[];
      }
    }
  })();
  return r as T;
}
