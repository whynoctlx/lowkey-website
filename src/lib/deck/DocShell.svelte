<script lang="ts">
  import type { Snippet } from "svelte";
  import Mark from "#lib/app/components/Mark.svelte";

  type To = "changelog" | "privacy" | "terms";
  let {
    active,
    onHome,
    onNav,
    children,
  }: {
    active: To;
    onHome?: () => void;
    onNav?: (to: To) => void;
    children: Snippet;
  } = $props();

  const LINKS: [To, string, string][] = [
    ["changelog", "Changelogs", "/?changelog"],
    ["privacy", "Privacy", "/?privacy"],
    ["terms", "Terms", "/?tos"],
  ];
</script>

<!-- The reading frame the changelogs, privacy and terms share: a sticky glass bar, a wide page, and one prose style. -->
<div class="doc">
  <nav class="bar">
    <div class="in">
      <a class="home" href="/" onclick={(e) => onHome && (e.preventDefault(), onHome())}>
        <Mark class="mark" />
        <span class="wordmark">lowkey</span>
      </a>
      <div class="links">
        {#each LINKS as [to, label, href] (to)}
          <a {href} class:on={active === to} aria-current={active === to ? "page" : undefined} onclick={(e) => onNav && (e.preventDefault(), onNav(to))}>{label}</a>
        {/each}
      </div>
    </div>
  </nav>

  <main class="body">
    {@render children()}
  </main>
</div>

<style>
  .doc {
    min-height: 100svh;
    padding-bottom: 120px;
    background: var(--bg);
    color: var(--fg);
  }
  .bar {
    position: sticky;
    top: 0;
    z-index: 10;
    padding: 0 var(--gut);
    background: var(--glass);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    border-bottom: 0.5px solid var(--border);
  }
  .in,
  .body {
    max-width: var(--page);
    margin: 0 auto;
  }
  .in {
    height: 56px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }
  .home {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    color: var(--fg);
  }
  .home :global(.mark) {
    width: 20px;
    height: 20px;
  }
  .home .wordmark {
    font-size: 13px;
  }
  .links {
    display: flex;
    gap: 4px;
    font-size: 13.5px;
  }
  .links a {
    padding: 6px 12px;
    border-radius: var(--radius-pill);
    color: var(--fg-3);
    transition:
      color 0.15s ease,
      background 0.15s ease;
  }
  .links a:hover {
    color: var(--fg);
  }
  .links a.on {
    color: var(--fg);
    background: var(--hover);
  }
  .body {
    padding: clamp(48px, 9vh, 96px) var(--gut) 0;
    box-sizing: content-box;
  }

  /* Page header the three pages share. */
  .body :global(.kicker) {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 20px;
    padding: 6px 12px 6px 10px;
    border: 0;
    border-radius: var(--radius-pill);
    background: var(--hover);
    font: inherit;
    font-size: 13px;
    color: var(--fg-2);
    cursor: pointer;
    transition:
      color 0.15s ease,
      background 0.15s ease;
  }
  .body :global(.kicker:hover) {
    color: var(--fg);
    background: var(--active);
  }
  .body :global(h1) {
    margin: 0;
    font-size: clamp(38px, 5.4vw, 64px);
    font-weight: 700;
    letter-spacing: -0.035em;
    line-height: 1.04;
    text-wrap: balance;
  }
  .body :global(.lede) {
    max-width: 60ch;
    margin: 18px 0 0;
    font-size: clamp(17px, 1.5vw, 20px);
    line-height: 1.5;
    letter-spacing: -0.01em;
    color: var(--fg-2);
    text-wrap: pretty;
  }
  .body :global(.meta) {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 24px 0 0;
    padding: 0;
    list-style: none;
  }
  .body :global(.meta > *) {
    display: inline-flex;
    align-items: center;
    height: 28px;
    padding: 0 12px;
    border-radius: var(--radius-pill);
    background: var(--surface);
    font-size: 12.5px;
    font-weight: 500;
    color: var(--fg-2);
  }
  .body :global(.meta a:hover) {
    color: var(--fg);
    background: var(--surface-hover);
  }
  .body :global(.meta .hot) {
    background: color-mix(in srgb, var(--accent) 14%, transparent);
    color: var(--accent);
  }

  /* Two columns for reading: a sticky side rail and a measure-limited text column. */
  .body :global(.reader) {
    display: grid;
    grid-template-columns: 200px minmax(0, 1fr);
    gap: clamp(40px, 6vw, 96px);
    margin-top: clamp(48px, 7vh, 80px);
    padding-top: clamp(32px, 5vh, 48px);
    border-top: 0.5px solid var(--border);
  }
  .body :global(.rail) {
    position: sticky;
    top: 88px;
    align-self: start;
    font-size: 13px;
  }
  .body :global(.rail-label) {
    margin: 0 0 12px;
    font-size: 11.5px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--fg-3);
  }

  /* Prose: the Markdown reader. */
  .body :global(.prose) {
    max-width: 68ch;
    font-size: 17px;
    line-height: 1.72;
    letter-spacing: -0.006em;
    color: var(--fg-2);
    text-wrap: pretty;
    hanging-punctuation: first;
  }
  .body :global(.prose > :first-child) {
    margin-top: 0;
  }
  .body :global(.prose h2) {
    margin: 64px 0 14px;
    font-size: 24px;
    font-weight: 650;
    letter-spacing: -0.02em;
    line-height: 1.25;
    color: var(--fg);
    scroll-margin-top: 88px;
  }
  .body :global(.prose h3),
  .body :global(.prose h4) {
    display: flex;
    align-items: center;
    gap: 12px;
    margin: 44px 0 14px;
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--fg-3);
  }
  .body :global(.prose h3::after),
  .body :global(.prose h4::after) {
    content: "";
    flex: 1;
    height: 0.5px;
    background: var(--border-strong);
  }
  .body :global(.prose p) {
    margin: 0 0 1.1em;
  }
  .body :global(.prose ul) {
    margin: 0 0 1.2em;
    padding: 0;
    list-style: none;
  }
  .body :global(.prose li) {
    position: relative;
    padding-left: 24px;
  }
  .body :global(.prose li + li) {
    margin-top: 0.6em;
  }
  .body :global(.prose li::before) {
    content: "";
    position: absolute;
    left: 4px;
    top: 0.72em;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: color-mix(in srgb, var(--accent) 70%, var(--fg-3));
  }
  .body :global(.prose strong) {
    font-weight: 600;
    color: var(--fg);
  }
  .body :global(.prose a) {
    color: var(--fg);
    text-decoration: underline;
    text-decoration-thickness: 1px;
    text-decoration-color: color-mix(in srgb, var(--accent) 55%, transparent);
    text-underline-offset: 3px;
    transition:
      color 0.15s ease,
      text-decoration-color 0.15s ease;
  }
  .body :global(.prose a:hover) {
    color: var(--accent);
    text-decoration-color: currentColor;
  }
  .body :global(.prose code) {
    font: 500 0.86em/1 ui-monospace, "SF Mono", Menlo, monospace;
    padding: 2px 6px;
    border-radius: 5px;
    background: var(--surface);
    color: var(--fg);
  }
  .body :global(::selection) {
    background: color-mix(in srgb, var(--accent) 28%, transparent);
  }

  @media (max-width: 880px) {
    .body :global(.reader) {
      grid-template-columns: minmax(0, 1fr);
    }
    .body :global(.rail) {
      position: static;
    }
  }
  @media (max-width: 480px) {
    .links a {
      padding: 6px 9px;
    }
    .body :global(.prose) {
      font-size: 16.5px;
    }
  }
</style>
