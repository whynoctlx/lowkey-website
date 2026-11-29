import { json } from "@sveltejs/kit";
import { readRedirects } from "#lib/server/redirects.ts";
import type { RequestHandler } from "./$types";

export const prerender = false;

export const GET: RequestHandler = async ({ setHeaders }) => {
  setHeaders({ "cache-control": "public, max-age=60" });
  return json({ total: await readRedirects().catch(() => 0) });
};
