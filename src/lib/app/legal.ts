// Text is Markdown-lite (md.ts `inline`): [links](https://…) and the like.
// The Privacy policy and Terms of use, shared by the site's pages and their raw text versions (/privacy.md, /terms.md).
/** The Privacy policy and Terms of use: [section, blocks]; a block is a paragraph, or a list when it's an array.
    Each fact lives in one document only: data and cookies in the policy, rules, risk and Spotify in the terms. */
type Doc = [string, (string | string[])[]][];
export const UPDATED = "17 December 2026";
const privacyPolicy: Doc = [
  ["Who is responsible", [
    "Lowkey and this website are made and run by whynoctlx, an independent developer. For any question or request about this policy or your data, contact us through our [GitHub repository](https://github.com/whynoctlx/lowkey-build).",
  ]],
  ["The Lowkey app", [
    "The app collects nothing about you. It has no account of ours, no server of ours, no analytics, no telemetry, no crash reporting, no logs and no ads.",
    "It connects to two services only:",
    [
      "Spotify, to sign you in, show your library and play music, to suggest songs when Autoplay continues your queue, and to resolve spotify.link short links you open. Lowkey also shows up as a device in Spotify Connect, so your other Spotify apps can see it. Spotify handles all of this under its own privacy policy.",
      "GitHub, to check for and download updates and their release notes. The check sends nothing about you or your listening; GitHub sees your IP address, as with any request, under its own policy.",
    ],
    "Lowkey never handles music itself. The audio is streamed and played by Soloist, Spotify's official player, which Lowkey downloads from Spotify and only tells what to play. Lowkey never receives, decrypts, records or stores any song or podcast; the only things it keeps on disk are your settings, your queue, your listening history, a cache of names and cover art, and the sign-in below.",
    "Your Spotify session and Soloist key are stored only on your computer, encrypted (ChaCha20-Poly1305) with a key tied to that machine. Your settings, queue and listening history stay on your computer as well, unencrypted, and are never sent anywhere. You choose how long the history is kept, or turn it off, in Settings › Queue, and can clear it at any time. Uninstalling Lowkey and deleting its app data removes all of it.",
  ]],
  ["This website", [
    "The site runs no analytics, advertising or tracking, sets no cookies and stores nothing in your browser. The pictures of the app on it are drawings with made-up music: they never sign in to Spotify and play no music.",
    [
      "Download count. Each time you start a download we add one to a single running total. Nothing else is stored with it: no IP address, no browser details, nothing that identifies you.",
      "Redirect count. A link copied in the app leads through this site to Spotify, and a Spotify link opened through this site (Open in Lowkey) leads to the app; each time either is opened we add one to a single running total. The link itself, the song and your IP address are never stored.",
      "Open in Lowkey. A Spotify link opened through this site (lowkey.ctlx.app/?…) is used only to hand it to the app on your computer, and is never stored.",
      "Version and changelogs. To show the latest version, your browser fetches it straight from GitHub, which sees your IP address like any request. The changelogs are fetched from GitHub by our server and sent to you with the page, so GitHub doesn't see you for those.",
    ],
  ]],
  ["Service providers", [
    "This website runs on services of independent companies. We are not affiliated with them, and we don't collect, keep or read their logs. Like any web service, they may see your IP address and keep ordinary server logs; what they log, and for how long, is up to them and their own privacy policies:",
    [
      "[Vercel](https://vercel.com/legal/privacy-policy) hosts this website.",
      "[Turso](https://turso.tech/privacy-policy) holds the database, which contains only the download and redirect totals.",
      "[GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement) serves the installers, versions and release notes.",
    ],
    "These companies may process data outside the EU, for example in the United States, under the safeguards described in their policies.",
    "The Lowkey app itself keeps no logs and has no server of ours to send any to.",
  ]],
  ["Your choices and rights", [
    "We hold no personal data about you ourselves, so there is nothing for us to access, correct or delete. For anything a service provider above may have logged, contact that provider under its own policy.",
    "If you are in the EU, you have the right to complain to a data protection authority. In Slovakia, that is the [Office for Personal Data Protection of the Slovak Republic](https://dataprotection.gov.sk).",
  ]],
  ["Children", [
    "This website and Lowkey are not aimed at children under 16, and we knowingly collect nothing from anyone, of any age.",
  ]],
  ["Changes to this policy", [
    "When this policy changes, the new version is published on this page with a new date.",
  ]],
];
export const terms: Doc = [
  ["Agreement", [
    "These terms apply to the Lowkey app and this website. By downloading or using either, you agree to them. If you don't, please don't use them.",
  ]],
  ["Using Lowkey", [
    "Lowkey is made and owned by whynoctlx. We give you a free, personal, non-exclusive and non-transferable licence to use it for non-commercial purposes. You must be old enough to use Spotify where you live, and you need your own Spotify Premium account and your own Soloist API key. You agree not to:",
    [
      "use Lowkey to get around Spotify's subscription, or to copy, download, record, convert, “rip” or redistribute music, podcasts or any other content from Spotify;",
      "modify Lowkey, or build on it, to do any of the above, or help anyone else do so;",
      "sell, rent or repackage Lowkey, or distribute modified copies presented as Lowkey;",
      "use Lowkey in a way that breaks the law or harms Spotify's service or other people.",
    ],
  ]],
  ["Streaming only", [
    "Lowkey is a remote control for Spotify's own playback. Music is streamed and played only by Soloist, Spotify's official player, with your Premium account, so every play is a normal Spotify stream that counts for the artist.",
    "Lowkey has no download, recording, export or offline feature, does not access or decrypt audio, and does not work without Premium. We will never add any of these, and we do not accept contributions or requests that would.",
  ]],
  ["Soloist and your key", [
    "Soloist is Spotify's own player. Lowkey downloads it from Spotify on first run (it is never bundled) and fetches a fresh build when Spotify retires the old one. It runs only on Apple Silicon Macs.",
    "To use Soloist you need your own Soloist API key, which you create in [Spotify's developer dashboard](https://developer.spotify.com/dashboard/soloist); the app walks you through it on first run. The key is yours and is covered by Spotify's developer terms, which apply alongside these. Keep it to yourself and don't share it with anyone.",
  ]],
  ["Spotify", [
    "Lowkey is an unofficial, independent project, not affiliated with, endorsed by or sponsored by Spotify AB. Spotify is a trademark of Spotify AB.",
    "Your agreement with Spotify still applies when you use Lowkey. Lowkey signs in with Spotify's desktop client ID and relies on undocumented Spotify endpoints, which may change, stop working or be restricted at any time and may not comply with Spotify's terms. You use Lowkey at your own risk, including any risk to your Spotify account.",
  ]],
  ["Updates", [
    "Lowkey installs signed updates from GitHub. Features may change, be added or be removed at any time, and we may stop developing Lowkey without notice.",
  ]],
  ["This website", [
    "The pictures of the app on this website are illustrations. The artists, songs, albums and playlists in them are made up, they show no real account and play no music. Names of Spotify's own playlists and features appear only to show where they sit in the app.",
  ]],
  ["No warranty", [
    "Lowkey and this website are provided “as is” and “as available”, without warranty of any kind, express or implied, including merchantability, fitness for a particular purpose and non-infringement.",
  ]],
  ["Limitation of liability", [
    "To the fullest extent the law allows, whynoctlx is not liable for any indirect, incidental or consequential damage, or any loss of data, account access or profit, arising from your use of Lowkey or this website. Nothing in these terms limits liability that cannot be limited by law.",
  ]],
  ["Ending", [
    "You can stop using Lowkey at any time by deleting it. Your licence ends on its own if you break these terms. We hold no account of yours, so there is nothing else to close.",
  ]],
  ["Changes to these terms", [
    "We may update these terms. The current version is always published on this page with its date, and bigger changes are also noted in the changelog. Continuing to use Lowkey after a change means you accept it.",
  ]],
  ["Law and disputes", [
    "These terms are governed by the laws of the Slovak Republic. If you are a consumer in the EU, you also keep the protection of the mandatory consumer laws of the country you live in, and can bring a claim there.",
  ]],
  ["General", [
    "If any part of these terms is found invalid, the rest still applies. These terms and the Privacy policy are the whole agreement between you and us about Lowkey and this website. For questions, contact us through our [GitHub repository](https://github.com/whynoctlx/lowkey-build).",
  ]],
];

export const legal = {
  privacy: { title: "Privacy policy", lede: "Lowkey collects no personal data. This policy explains what the app and this website handle, and who else is involved.", doc: privacyPolicy },
  terms: { title: "Terms of use", lede: "The terms for using the Lowkey app and this website.", doc: terms },
};

/** A document as plain Markdown-style text: the raw version, no page around it. */
export function raw(kind: keyof typeof legal): string {
  const { title, lede, doc } = legal[kind];
  const out = [`# Lowkey ${title}`, "", lede, ""];
  for (const [name, blocks] of doc) {
    out.push(`## ${name}`, "");
    for (const b of blocks) out.push(typeof b === "string" ? b : b.map((li) => `- ${li}`).join("\n"), "");
  }
  out.push(`Last updated ${UPDATED}`, "");
  return out.join("\n");
}
