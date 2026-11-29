import { md, parts } from "./app/md";

export const RELEASES = "https://github.com/whynoctlx/lowkey-build/releases";
export const REPO = "https://github.com/whynoctlx/lowkey-build";

const FILES: Record<string, RegExp> = {
  mac: /_aarch64\.dmg$/,
  win: /_x64-setup\.exe$/,
};

export const DOWNLOAD = (os: string) => `?download=${os}`;

export async function getLatest(os: string) {
  fetch("/api/downloads", { method: "POST", keepalive: true }).catch(() => {});
  let url = RELEASES;
  try {
    const res = await fetch("https://api.github.com/repos/whynoctlx/lowkey-build/releases/latest");
    const release: { assets: { name: string; browser_download_url: string }[] } = await res.json();
    url = release.assets.find((a) => FILES[os]?.test(a.name))?.browser_download_url ?? RELEASES;
  } catch {}
  location.href = url;
}

export type Changelog = {
  name: string;
  version: string;
  url: string;
  title?: string | null;
  summary?: string;
  tally?: string;
  html?: string | null;
};

export async function fetchChangelogs(): Promise<Changelog[]> {
  const repo = "https://api.github.com/repos/whynoctlx/lowkey-build";
  const cRes = await fetch(`${repo}/commits/main`);
  if (!cRes.ok) throw new Error("commits failed");
  const commit: { sha: string } = await cRes.json();
  const fRes = await fetch(`${repo}/contents/changelogs?ref=${commit.sha}`);
  if (fRes.status === 404) return [];
  if (!fRes.ok) throw new Error("contents failed");
  const files: { name: string; type: string; download_url: string }[] = await fRes.json();
  const list: Changelog[] = files
    .filter((f) => f.type === "file" && /\.md$/i.test(f.name))
    .map((f) => ({
      name: f.name,
      url: f.download_url,
      version: f.name.replace(/\.md$/i, "").replace(/^v/i, ""),
    }))
    .sort((a, b) => b.version.localeCompare(a.version, undefined, { numeric: true }));

  await Promise.all(
    list.map(async (l) => {
      try {
        const res = await fetch(l.url);
        if (!res.ok) throw new Error("raw failed");
        const text = await res.text();
        const p = parts(text);
        const tally = p.sections
          .filter((x) => x.n)
          .map((x) => `${x.n} ${x.name.toLowerCase()}`)
          .join(" · ");
        Object.assign(l, { title: p.title, summary: p.summary, tally, html: md(p.body) });
      } catch {
        l.html = null;
      }
    }),
  );
  return list;
}
