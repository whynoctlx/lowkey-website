<script lang="ts">
  import type { Snippet } from "svelte";
  import Footer from "#lib/deck/Footer.svelte";

  type To = "changelog" | "privacy" | "terms";
  let {
    active,
    children,
  }: {
    active: To;
    children: Snippet;
  } = $props();

</script>

<!-- The reading frame the changelogs, privacy and terms share: a wide page, one prose style, and the site footer.
     It wears the home page's look (warm paper, ink, violet, a soft dusk light up top) by re-pointing the site tokens. -->
<div class="doc">
  <main class="body">
    {@render children()}
  </main>
  <Footer {active} />
</div>

<style>
  .doc {
    --bg: #fbf8f4;
    --fg: #17141f;
    --fg-2: #5c566a;
    --fg-3: #8f889c;
    --accent: #7c4dff;
    --border: rgb(23 20 31 / 0.08);
    --border-strong: rgb(23 20 31 / 0.14);
    --surface: rgb(255 255 255 / 0.75);
    --surface-hover: #fff;
    --hover: rgb(23 20 31 / 0.05);
    position: relative;
    isolation: isolate;
    min-height: 100svh;
    padding-bottom: 40px;
    background: var(--bg);
    color: var(--fg);
    color-scheme: light;
  }
  /* The home page's light: soft violet, pink and peach pools behind the header, and a faint dot grid, fading out. */
  .doc::before,
  .doc::after {
    content: "";
    position: absolute;
    inset: 0 0 auto;
    height: 720px;
    z-index: -1;
    pointer-events: none;
  }
  .doc::before {
    background:
      radial-gradient(ellipse 45% 60% at 30% 0%, rgb(124 77 255 / 0.16), transparent),
      radial-gradient(ellipse 35% 50% at 80% 10%, rgb(255 79 163 / 0.09), transparent),
      radial-gradient(ellipse 30% 45% at 60% 30%, rgb(255 154 98 / 0.08), transparent);
    -webkit-mask-image: linear-gradient(180deg, #000 40%, transparent);
    mask-image: linear-gradient(180deg, #000 40%, transparent);
  }
  .doc::after {
    background-image: radial-gradient(rgb(23 20 31 / 0.1) 1px, transparent 1.2px);
    background-size: 24px 24px;
    -webkit-mask-image: radial-gradient(ellipse 50% 60% at 30% 20%, #000, transparent);
    mask-image: radial-gradient(ellipse 50% 60% at 30% 20%, #000, transparent);
  }
  .body {
    max-width: var(--page);
    margin: 0 auto;
  }
  .body {
    padding: clamp(48px, 9vh, 96px) var(--gut) 0;
    box-sizing: content-box;
  }

  /* Page header the three pages share: centred like the home page's sections, an eyebrow pill over a big title. */
  .body :global(header) {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
  }
  .body :global(.eyebrow) {
    margin: 0 0 18px;
    padding: 6px 14px;
    border-radius: 999px;
    background: rgb(255 255 255 / 0.7);
    box-shadow: 0 0 0 1px var(--border);
    font-size: 14px;
    font-weight: 600;
    color: var(--accent);
  }
  /* The home page's panel: white, rounded, a hairline ring and a soft shadow; content inside splits by hairlines. */
  .body :global(.panel) {
    border-radius: 32px;
    background: rgb(255 255 255 / 0.85);
    box-shadow: 0 0 0 1px var(--border), 0 40px 80px -50px rgb(23 20 31 / 0.3);
    overflow: clip; /* not hidden: that would stop the sticky titles inside */
  }
  .body :global(.kicker) {
    display: flex;
    width: fit-content;
    margin-inline: auto;
    align-items: center;
    gap: 6px;
    margin-bottom: 20px;
    padding: 6px 12px 6px 10px;
    border: 0;
    border-radius: var(--radius-pill);
    background: rgb(255 255 255 / 0.7);
    box-shadow: 0 0 0 1px var(--border);
    font: inherit;
    font-size: 13px;
    font-weight: 600;
    color: var(--accent);
    cursor: pointer;
    transition:
      color 0.15s ease,
      background 0.15s ease;
  }
  .body :global(.kicker:hover) {
    background: #fff;
  }
  .body :global(h1) {
    margin: 0;
    font-size: clamp(44px, 6vw, 76px);
    font-weight: 800;
    letter-spacing: -0.045em;
    line-height: 1.02;
    text-wrap: balance;
  }
  .body :global(.lede) {
    max-width: 56ch;
    margin: 18px auto 0;
    font-size: clamp(17px, 1.5vw, 20px);
    line-height: 1.5;
    letter-spacing: -0.01em;
    color: var(--fg-2);
    text-wrap: pretty;
  }
  .body :global(.meta) {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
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
    box-shadow: 0 0 0 1px var(--border);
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
    border-top: 1px solid var(--border);
  }
  .body :global(.rail) {
    position: sticky;
    top: 32px;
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
    scroll-margin-top: 32px;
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
    .body :global(.prose) {
      font-size: 16.5px;
    }
  }
</style>
