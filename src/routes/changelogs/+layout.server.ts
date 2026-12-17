// The changelogs, fetched from GitHub on the server, not in each visitor's browser: the page arrives with its text,
// nothing pops in, and visitors don't spend GitHub's per-IP API limit. The CDN keeps a copy for 10 minutes.
import { fetchChangelogs, type Changelog } from "#lib/site.ts";
import type { LayoutServerLoad } from "./$types";

export const prerender = false;

// shortcut: one copy per warm server instance, 10 minutes; a release shows up within that, redeploy to force it.
let cache: { at: number; list: Changelog[] } | null = null;
const TTL = 10 * 60 * 1000;

export const load: LayoutServerLoad = async ({ setHeaders }) => {
  setHeaders({ "cache-control": "public, s-maxage=600, stale-while-revalidate=86400" });
  if (cache && Date.now() - cache.at < TTL) return { list: cache.list };
  try {
    const list = await fetchChangelogs();
    cache = { at: Date.now(), list };
    return { list };
  } catch {
    // GitHub down or rate-limited: an older copy beats an error.
    return { list: cache?.list ?? null };
  }
};
