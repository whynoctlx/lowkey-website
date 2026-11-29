<script lang="ts">
  import { onMount } from "svelte";
  import Mark from "#lib/app/components/Mark.svelte";
  import type { OpenTarget } from "#lib/spotifyLink.ts";
  import { DOWNLOAD, getLatest } from "#lib/site.ts";

  // `open`: a Spotify link handed to the app (lowkey://); without one, a `?redirect=` token that names nothing.
  let { open = null }: { open?: OpenTarget | null } = $props();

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
    location.href = open.lowkeyUrl;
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
    <a class="home" href="/" aria-label="Lowkey home"><Mark class="mark" /><span class="wordmark">lowkey</span></a>
    {#if open}
      <p class="kind">{KIND[open.kind]}</p>
      <h1>{hint && !trying ? "Open in Lowkey" : "Opening in Lowkey…"}</h1>
      <div class="actions">
        <a class="btn glass" class:trying href={open.lowkeyUrl} aria-busy={trying} onclick={(e) => (e.preventDefault(), launch())}>
          <Mark class="btn-mark" />
          {trying ? "Opening…" : hint ? "Try again" : "Open in Lowkey"}
        </a>
        <a class="btn ghost" href={open.webUrl} rel="noopener">Open in Spotify instead</a>
      </div>
      <p class="hint" class:show={hint} aria-live="polite">
        {#if hint}Didn't open? Lowkey needs to be installed, with <b>Open in Lowkey</b> on in Settings.
          <a href={DOWNLOAD("mac")} onclick={(e) => (e.preventDefault(), getLatest("mac"))}>Download Lowkey</a>{/if}
      </p>
    {:else}
      <h1>Invalid redirect link</h1>
      <p class="sub">This link is incomplete or was changed.</p>
      <div class="actions"><a class="btn solid" href="/">Go to Lowkey</a></div>
    {/if}
  </div>
</main>

<style>
  .handoff {
    min-height: 100svh;
    display: grid;
    place-items: center;
    padding: 24px var(--gut);
    background: var(--bg);
    color: var(--fg);
  }
  .card {
    width: 100%;
    max-width: 440px;
    padding: 40px 28px 32px;
    border-radius: clamp(16px, 2vw, 22px);
    background: var(--surface);
    box-shadow: 0 0 0 0.5px var(--border-strong);
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
  }
  .home {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    color: var(--fg);
    margin-bottom: 28px;
  }
  .home :global(.mark) {
    width: 22px;
    height: 22px;
  }
  .wordmark {
    font-size: 13px;
  }
  .kind {
    margin: 0 0 6px;
    font-size: 12px;
    font-weight: 500;
    color: var(--fg-3);
  }
  h1 {
    margin: 0;
    font-size: clamp(24px, 3vw, 30px);
    font-weight: 660;
    letter-spacing: -0.03em;
    line-height: 1.1;
  }
  .sub {
    margin: 10px 0 0;
    font-size: 15px;
    line-height: 1.5;
    color: var(--fg-2);
  }
  .actions {
    margin-top: 26px;
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
    width: 100%;
  }
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 40px;
    padding: 0 18px;
    border-radius: var(--radius-pill);
    font-size: 13.5px;
    font-weight: 560;
    letter-spacing: -0.01em;
    transition: background 0.16s ease, color 0.16s ease, transform 0.14s ease;
  }
  .btn:active {
    transform: scale(0.975);
  }
  .solid {
    background: var(--cta-bg);
    color: var(--cta-fg);
  }
  .solid:hover {
    background: var(--cta-bg-hover);
  }
  /* The hero's Download: quiet frosted glass, hairline edge, no glow. */
  .glass {
    gap: 8px;
    background: color-mix(in srgb, var(--fg) 7%, transparent);
    color: var(--fg);
    backdrop-filter: blur(16px) saturate(1.5);
    -webkit-backdrop-filter: blur(16px) saturate(1.5);
    box-shadow:
      inset 0 1px 0 color-mix(in srgb, var(--fg) 10%, transparent),
      0 0 0 0.5px color-mix(in srgb, var(--fg) 18%, transparent);
  }
  .glass:hover {
    background: color-mix(in srgb, var(--fg) 11%, transparent);
  }
  .glass :global(.btn-mark) {
    width: 16px;
    height: 16px;
  }
  /* While it tries: the mark breathes, the press waits. */
  .glass.trying {
    pointer-events: none;
    color: var(--fg-2);
  }
  .glass.trying :global(.btn-mark) {
    animation: breathe 1.2s ease-in-out infinite;
  }
  @keyframes breathe {
    50% { opacity: 0.35; }
  }
  .ghost {
    color: var(--fg-2);
  }
  .ghost:hover {
    color: var(--fg);
  }
  .hint {
    margin: 18px 0 0;
    min-height: 3em;
    font-size: 12.5px;
    line-height: 1.5;
    color: var(--fg-3);
    opacity: 0;
    transition: opacity 0.3s var(--e);
  }
  .hint.show {
    opacity: 1;
  }
  .hint b {
    font-weight: 560;
    color: var(--fg-2);
  }
  .hint a {
    display: block;
    margin-top: 4px;
    width: fit-content;
    margin-inline: auto;
    color: var(--fg);
    text-decoration: underline;
    text-underline-offset: 2px;
  }
  @media (prefers-reduced-motion: reduce) {
    .hint {
      transition: none;
    }
    .glass.trying :global(.btn-mark) {
      animation: none;
    }
  }
</style>
