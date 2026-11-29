<script lang="ts">
  import { legal, UPDATED } from "#lib/app/legal.ts";
  import { inline } from "#lib/app/md.ts";
  import DocShell from "./DocShell.svelte";

  let {
    kind,
    onHome,
    onNav,
  }: {
    kind: "privacy" | "terms";
    onHome?: () => void;
    onNav?: (to: "privacy" | "terms" | "changelog") => void;
  } = $props();
  const data = $derived(legal[kind]);
</script>

<svelte:head>
  <title>{data.title} · Lowkey</title>
</svelte:head>

<DocShell active={kind} {onHome} {onNav}>
  <header>
    <h1>{data.title}</h1>
    <p class="lede">{data.lede}</p>
    <div class="meta">
      <span>Updated {UPDATED}</span>
      <a href="/{kind}.md" target="_blank" rel="noopener">View as Markdown</a>
    </div>
  </header>

  <article class="doc">
    {#each data.doc as [name, blocks], n (name)}
      <section class="sec">
        <h2><span class="num">{String(n + 1).padStart(2, "0")}</span>{name}</h2>
        <div class="prose">
          {#each blocks as b, i (i)}
            {#if typeof b === "string"}
              <p>{@html inline(b)}</p>
            {:else}
              <ul>
                {#each b as li (li)}
                  <li>{@html inline(li)}</li>
                {/each}
              </ul>
            {/if}
          {/each}
        </div>
      </section>
    {/each}
  </article>
</DocShell>

<style>
  /* Editorial rows: number and title on the left, the text on the right, a hairline between sections. */
  .doc {
    margin-top: clamp(56px, 8vh, 96px);
  }
  .sec {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 64ch);
    gap: clamp(32px, 6vw, 96px);
    padding: clamp(32px, 5vh, 48px) 0;
    border-top: 0.5px solid var(--border);
  }
  .sec:last-child {
    border-bottom: 0.5px solid var(--border);
  }
  h2 {
    position: sticky;
    top: 88px;
    align-self: start;
    margin: 0;
    font-size: clamp(20px, 1.9vw, 26px);
    font-weight: 650;
    letter-spacing: -0.022em;
    line-height: 1.2;
    text-wrap: balance;
  }
  .num {
    display: block;
    margin-bottom: 10px;
    font-size: 12.5px;
    font-weight: 600;
    letter-spacing: 0.04em;
    font-variant-numeric: tabular-nums;
    color: var(--accent);
  }
  .prose :global(> :last-child) {
    margin-bottom: 0;
  }

  @media (max-width: 820px) {
    .sec {
      grid-template-columns: minmax(0, 1fr);
      gap: 16px;
    }
    h2 {
      position: static;
    }
  }
</style>
