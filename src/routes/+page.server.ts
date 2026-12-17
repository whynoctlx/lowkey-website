// `?redirect=<token>` (Copy link in the app) counts one and goes on to Spotify; `?<Spotify link>` is the handoff to
// the app, drawn by the page, and counts one too (a token can only lead to open.spotify.com, see spotifyLink.ts).
import { redirect } from "@sveltejs/kit";
import { parseOpenTarget, redirectUrl } from "#lib/spotifyLink.ts";
import { incrementRedirects } from "#lib/server/redirects.ts";
import type { PageServerLoad } from "./$types";

export const prerender = false;

// Link previews (chat apps, crawlers) fetch the link without anyone opening it.
const BOT = /Discordbot|Twitterbot|Slackbot|WhatsApp|TelegramBot|facebookexternalhit|Applebot|LinkedInBot|Embedly|SkypeUriPreview|bot|crawler|spider/i;

export const load: PageServerLoad = async ({ url, request, setHeaders }) => {
  // The pages used to live in the query (`/?privacy`, `/?tos`, `/?changelog=0.8.md`); old links, the 0.x app's too, land here.
  const q = url.searchParams;
  if (q.has("privacy")) redirect(301, "/privacy");
  if (q.has("tos") || q.has("terms")) redirect(301, "/tos");
  if (q.has("changelog")) {
    const v = q.get("changelog")?.trim().replace(/\.md$/i, "").replace(/^v/i, "");
    redirect(301, v ? `/changelogs/${encodeURIComponent(v)}` : "/changelogs");
  }
  const token = url.searchParams.get("redirect");
  if (token !== null) {
    setHeaders({ "cache-control": "no-store" });
    const to = redirectUrl(token);
    if (!to) return { redirectError: true, open: null };
    await count(request);
    redirect(302, to, { external: ["https://open.spotify.com"] });
  }
  if (url.search === "") setHeaders({ "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400" });
  const open = parseOpenTarget(url.search);
  if (open) {
    setHeaders({ "cache-control": "no-store" });
    await count(request);
  }
  return { redirectError: false, open };
};

/** One more on the redirect total, unless a link preview fetched it; never holds the page up (a slow or failing database is skipped). */
async function count(request: Request) {
  if (BOT.test(request.headers.get("user-agent") ?? "")) return;
  await Promise.race([incrementRedirects(), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});
}
