// @ts-ignore bun ships its own test runner (run with `bun test`).
import { expect, test } from "bun:test";
import { decodeRedirect, encodeRedirect, parseOpenTarget, redirectUrl } from "./spotifyLink";

const id = "37i9dQZF1DXcBWIGoYBM5M";
// The same token Lowkey's own test (Lowkey src/lib/utils/link.test.ts) expects: the two codecs agree.
const SAMPLE = "GqW_xIH6eLr8wDTlbM54_TFH";
test("codec matches the app", () => {
  expect(encodeRedirect(`spotify:track:${id}`)).toBe(SAMPLE);
  expect(decodeRedirect(SAMPLE)).toBe(`spotify:track:${id}`);
  expect(redirectUrl(SAMPLE)).toBe(`https://open.spotify.com/track/${id}`);
  for (const k of ["album", "playlist", "artist"]) expect(redirectUrl(encodeRedirect(`spotify:${k}:${id}`)!)).toBe(`https://open.spotify.com/${k}/${id}`);
  expect(redirectUrl("x".repeat(24))).toBeNull();
  expect(redirectUrl(SAMPLE.slice(0, 23) + (SAMPLE[23] === "A" ? "B" : "A"))).toBeNull();
  expect(redirectUrl("https://evil.com")).toBeNull();
});
test("open targets", () => {
  const t = parseOpenTarget(`?https://open.spotify.com/track/${id}?si=a&pt=b`)!;
  expect(t.kind).toBe("track");
  expect(t.lowkeyUrl).toBe(`lowkey://open?url=${encodeURIComponent(`https://open.spotify.com/track/${id}`)}`);
  expect(parseOpenTarget(`?open.spotify.com/intl-de/album/${id}`)?.target).toBe(`spotify:album:${id}`);
  expect(parseOpenTarget(`?play.spotify.com/artist/${id}`)?.webUrl).toBe(`https://open.spotify.com/artist/${id}`);
  expect(parseOpenTarget(`?spotify:playlist:${id}`)?.kind).toBe("playlist");
  expect(parseOpenTarget(`?${encodeURIComponent(`https://open.spotify.com/track/${id}`)}`)?.kind).toBe("track");
  expect(parseOpenTarget("?https://spotify.link/AbC123?si=1")).toMatchObject({ kind: "short", webUrl: "https://spotify.link/AbC123" });
  expect(parseOpenTarget("?spotify.app.link/xyz")?.webUrl).toBe("https://spotify.app.link/xyz");
  for (const bad of ["", "?", "?privacy", "?changelog=1.0.md", "?redirect=abc", "?https://evil.com/spotify", `?https://evil.com/open.spotify.com/track/${id}`, `?https://open.spotify.com.evil.com/track/${id}`, `?https://open.spotify.com/episode/${id}`, "?spotify.link.evil.com/x", "?javascript:alert(1)"])
    expect(parseOpenTarget(bad)).toBeNull();
});
