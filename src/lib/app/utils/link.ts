const KINDS = "playlist|album|artist|track";
const URI = new RegExp(`^spotify:(${KINDS}):([A-Za-z0-9]{22})$`);
const URL_ = new RegExp(`^(?:https?://)?(?:open|play)\\.spotify\\.com/(?:intl-[a-z-]+/)?(${KINDS})/([A-Za-z0-9]{22})(?:[/?#].*)?$`, "i");

const SHORT = /^(?:https?:\/\/)?(spotify(?:\.app)?\.link\/[A-Za-z0-9]+)(?:[?#].*)?$/i;

/** Lowkey's website: Copy link points at it (`?redirect=<token>`, on to Spotify); `?<Spotify link>` opens in Lowkey. */
export const SITE_URL = "https://lowkey.ctlx.app";
const SITE = /^(?:https?:\/\/)?(?:lowkey\.ctlx\.app|lowkey\.whyno\.love|lowkeyctlx\.vercel\.app)\/?\?(.+)$/i;

// The redirect codec: 18 bytes (2 bits version, 2 bits kind, the id's 132 bits, a check byte), masked, as 24
// Base64URL chars. Offline both ways, and a token can only ever name an open.spotify.com item. Mirrored 1:1 by the
// website (`src/lib/spotifyLink.ts`): change both or neither.
const B62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const CODEC_KINDS = ["track", "album", "playlist", "artist"] as const;
const MASK = [0x5a, 0xc3, 0x17, 0x9e, 0x2b, 0xd4, 0x68, 0xf1, 0x0c, 0xa7, 0x3e, 0x91, 0x76, 0xeb, 0x42, 0xb8, 0x1d, 0xe5];
const MAX_ID = 62n ** 22n;
/** FNV-1a over the first 17 bytes, folded to one. */
function check(b: number[]): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < 17; i++) h = Math.imul(h ^ b[i], 0x01000193) >>> 0;
  return (h ^ (h >>> 8) ^ (h >>> 16) ^ (h >>> 24)) & 0xff;
}

/** The opaque 24-char token of a `spotify:<track|album|playlist|artist>:<id>` uri, else null. */
export function encodeRedirect(uri: string): string | null {
  const m = uri.trim().match(URI);
  const kind = m ? CODEC_KINDS.indexOf(m[1] as (typeof CODEC_KINDS)[number]) : -1;
  if (!m || kind < 0) return null;
  let n = 0n;
  for (const c of m[2]) n = n * 62n + BigInt(B62.indexOf(c));
  const b = [(1 << 6) | (kind << 4) | Number(n >> 128n)];
  for (let i = 15; i >= 0; i--) b.push(Number((n >> BigInt(i * 8)) & 0xffn));
  b.push(check(b));
  const s = String.fromCharCode(...b.map((x, i) => x ^ MASK[i]));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_");
}

/** The `spotify:<kind>:<id>` uri a token names, else null (tampered, wrong length, unknown version or kind). */
export function decodeRedirect(token: string): string | null {
  if (!/^[A-Za-z0-9_-]{24}$/.test(token)) return null;
  const b = Array.from(atob(token.replace(/-/g, "+").replace(/_/g, "/")), (c, i) => c.charCodeAt(0) ^ MASK[i]);
  if (b.length !== 18 || b[17] !== check(b) || b[0] >> 6 !== 1) return null;
  let n = BigInt(b[0] & 0x0f);
  for (let i = 1; i < 17; i++) n = (n << 8n) | BigInt(b[i]);
  if (n >= MAX_ID) return null;
  let id = "";
  for (let i = 0; i < 22; i++) (id = B62[Number(n % 62n)] + id), (n /= 62n);
  return `spotify:${CODEC_KINDS[(b[0] >> 4) & 3]}:${id}`;
}

/** Copy link's URL: the website's redirect to the item on Spotify, else null. */
export function shareUrl(uri: string): string | null {
  const t = encodeRedirect(uri);
  return t ? `${SITE_URL}/?redirect=${t}` : null;
}

/** A pasted link to Lowkey's website as what it wraps (a redirect's uri, or the Spotify link after `?`), else as is. */
function unwrap(text: string): string {
  const m = text.trim().match(SITE);
  if (!m) return text.trim();
  const r = m[1].match(/^redirect=([^&#]*)/);
  if (r) return decodeRedirect(r[1]) ?? "";
  try {
    return decodeURIComponent(m[1]).trim();
  } catch {
    return m[1];
  }
}

/** A spotify.link short link as an https URL (resolved by Rust), else null. */
export function shortLink(text: string): string | null {
  const m = unwrap(text).match(SHORT);
  return m ? `https://${m[1]}` : null;
}

/** The `spotify:<kind>:<id>` uri of a pasted Spotify link or uri (playlist, album, artist, track), else null. */
export function spotifyUri(text: string): string | null {
  const t = unwrap(text);
  const m = t.match(URI) ?? t.match(URL_);
  return m ? `spotify:${m[1].toLowerCase()}:${m[2]}` : null;
}

