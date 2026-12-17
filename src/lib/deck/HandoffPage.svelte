<script lang="ts">
  import { onMount } from "svelte";
  import Mark from "#lib/app/components/Mark.svelte";
  import Footer from "#lib/deck/Footer.svelte";
  import type { OpenTarget } from "#lib/spotifyLink.ts";
  import { DOWNLOAD, getLatest } from "#lib/site.ts";

  // `open`: a Spotify link handed to the app (lowkey://); without one, a `?redirect=` token that names nothing.
  // `test`: the same page and flow, but nothing opens (no lowkey://, Spotify or download), for /handoff.
  let { open = null, test = false }: { open?: OpenTarget | null; test?: boolean } = $props();
  const stay = (e: MouseEvent) => test && e.preventDefault();

  const KIND = { track: "Song", album: "Album", playlist: "Playlist", artist: "Artist", short: "Spotify link" };
  let hint = $state(false);
  /** Between a launch and the moment it's clear whether the app took the link. */
  let trying = $state(false);

  // The app taking the link moves the focus away; still here after a moment, it isn't installed or the setting is off.
  let left = false;
  let t: ReturnType<typeof setTimeout> | undefined;
  function launch() {
    if (!open) return;
    left = false;
    trying = true;
    clearTimeout(t);
    if (!test) location.href = open.lowkeyUrl;
    t = setTimeout(() => {
      trying = false;
      hint = hint || (!left && !document.hidden);
    }, 1800);
  }
  onMount(() => {
    if (!open) return;
    const away = () => (left = true);
    addEventListener("blur", away);
    document.addEventListener("visibilitychange", away);
    launch();
    return () => {
      clearTimeout(t);
      removeEventListener("blur", away);
      document.removeEventListener("visibilitychange", away);
    };
  });
</script>

<svelte:head>
  <title>{open ? "Open in Lowkey" : "Invalid redirect link"} · Lowkey</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<main class="handoff">
  <div class="card">
    <a class="home" class:trying href="/" aria-label="Lowkey home"><Mark class="mark" /></a>
    {#if open}
      <h1>{hint && !trying ? "Open in Lowkey" : "Opening in Lowkey…"}</h1>
      <p class="sub">{KIND[open.kind]} from Spotify</p>
      <div class="actions">
        <a class="btn" class:trying href={open.lowkeyUrl} aria-busy={trying} onclick={(e) => (e.preventDefault(), launch())}>
          {trying ? "Opening…" : hint ? "Try again" : "Open in Lowkey"}
        </a>
        <a class="alt" href={open.webUrl} rel="noopener" onclick={stay}>Open in Spotify instead</a>
      </div>
      <div class="hint" class:show={hint} aria-live="polite">
        <div>
          {#if hint}<p>Didn’t open? Install Lowkey and turn on <b>Open in Lowkey</b> in Settings.
            <a href={DOWNLOAD("mac")} onclick={(e) => (e.preventDefault(), test || getLatest("mac"))}>Download</a></p>{/if}
        </div>
      </div>
    {:else}
      <h1>Invalid link</h1>
      <p class="sub">This link is incomplete or was changed.</p>
      <div class="actions"><a class="btn" href="/">Go to Lowkey</a></div>
    {/if}
  </div>
  <Footer active={null} />
</main>

<style>
  /* The home page's look: warm paper, ink, violet, soft dusk light and a faint dot grid behind a white card. */
  .handoff {
    --bg: #fbf8f4;
    --fg: #17141f;
    --fg-2: #5c566a;
    --fg-3: #8f889c;
    --violet: #7c4dff;
    --line: rgb(23 20 31 / 0.08);
    position: relative;
    isolation: isolate;
    overflow: hidden;
    min-height: 100svh;
    display: grid;
    grid-template-rows: 1fr auto;
    place-items: center;
    padding: 24px var(--gut) 0;
    background: var(--bg);
    color: var(--fg);
    color-scheme: light;
  }
  .handoff::before,
  .handoff::after {
    content: "";
    position: absolute;
    inset: 0;
    z-index: -1;
    pointer-events: none;
  }
  .handoff::before {
    background:
      radial-gradient(ellipse 45% 40% at 50% 30%, rgb(124 77 255 / 0.2), transparent),
      radial-gradient(ellipse 30% 30% at 25% 60%, rgb(255 79 163 / 0.1), transparent),
      radial-gradient(ellipse 30% 30% at 75% 65%, rgb(255 154 98 / 0.1), transparent);
  }
  .handoff::after {
    background-image: radial-gradient(rgb(23 20 31 / 0.1) 1px, transparent 1.2px);
    background-size: 24px 24px;
    -webkit-mask-image: radial-gradient(ellipse 40% 45% at 50% 45%, #000, transparent);
    mask-image: radial-gradient(ellipse 40% 45% at 50% 45%, #000, transparent);
  }
  /* One quiet card: the mark, one line, one button. The hint slides open under a hairline only when needed. */
  .card {
    width: 100%;
    max-width: 380px;
    padding: 36px 28px 28px;
    border-radius: 24px;
    background: rgb(255 255 255 / 0.9);
    box-shadow: 0 0 0 1px var(--line), 0 24px 48px -32px rgb(23 20 31 / 0.25);
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
  }
  .home {
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    margin-bottom: 20px;
    border-radius: 14px;
    background: rgb(23 20 31 / 0.04);
    color: var(--fg);
  }
  .home :global(.mark) {
    width: 26px;
    height: 26px;
  }
  /* While it tries, the mark breathes. */
  .home.trying :global(.mark) {
    animation: breathe 1.2s ease-in-out infinite;
  }
  @keyframes breathe {
    50% { opacity: 0.35; }
  }
  h1 {
    margin: 0;
    font-size: 26px;
    font-weight: 700;
    letter-spacing: -0.03em;
    line-height: 1.15;
  }
  .sub {
    margin: 6px 0 0;
    font-size: 15px;
    line-height: 1.45;
    color: var(--fg-3);
  }
  .actions {
    margin-top: 24px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
    width: 100%;
  }
  .btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 46px;
    border-radius: 999px;
    background: var(--fg);
    color: #fff;
    font-size: 15px;
    font-weight: 600;
    letter-spacing: -0.01em;
    transition: background 0.2s ease, color 0.2s ease, transform 0.2s var(--e);
  }
  .btn:hover {
    background: #2a2533;
  }
  .btn:active {
    transform: scale(0.98);
  }
  .btn.trying {
    pointer-events: none;
    color: rgb(255 255 255 / 0.6);
  }
  .alt {
    font-size: 14px;
    font-weight: 500;
    color: var(--fg-2);
    transition: color 0.2s ease;
  }
  .alt:hover {
    color: var(--violet);
  }
  .btn:focus-visible,
  .alt:focus-visible,
  .home:focus-visible {
    outline: 2px solid var(--violet);
    outline-offset: 3px;
  }
  .hint {
    display: grid;
    grid-template-rows: 0fr;
    width: 100%;
    opacity: 0;
    transition: grid-template-rows 0.4s var(--e), opacity 0.3s ease;
  }
  .hint.show {
    grid-template-rows: 1fr;
    opacity: 1;
  }
  .hint > div {
    overflow: hidden;
  }
  .hint p {
    margin: 20px 0 0;
    padding-top: 16px;
    border-top: 1px solid var(--line);
    font-size: 13px;
    line-height: 1.5;
    color: var(--fg-3);
  }
  .hint b {
    font-weight: 600;
    color: var(--fg-2);
  }
  .hint a {
    font-weight: 600;
    color: var(--violet);
  }
  .hint a:hover {
    text-decoration: underline;
    text-underline-offset: 2px;
  }
  @media (prefers-reduced-motion: reduce) {
    .hint {
      transition: none;
    }
    .home.trying :global(.mark) {
      animation: none;
    }
  }
</style>
