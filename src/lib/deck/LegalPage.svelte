<script lang="ts">
  import { legal, UPDATED } from "#lib/app/legal.ts";
  import { inline } from "#lib/app/md.ts";
  import DocShell from "./DocShell.svelte";

  let {
    kind,
  }: {
    kind: "privacy" | "terms";
  } = $props();
  const data = $derived(legal[kind]);
</script>

<svelte:head>
  <title>{data.title} · Lowkey</title>
</svelte:head>

<DocShell active={kind}>
  <header>
    <p class="eyebrow">Legal</p>
    <h1>{data.title}</h1>
    <p class="lede">{data.lede}</p>
    <div class="meta">
      <span>Updated {UPDATED}</span>
      <a href="/{kind}.md" target="_blank" rel="noopener">View as Markdown</a>
    </div>
  </header>

  <article class="doc panel">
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
  /* One white panel: number and title on the left, the text on the right, a hairline between sections. */
  .doc {
    max-width: 1080px;
    margin: clamp(48px, 7vh, 80px) auto 0;
  }
  .sec {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 64ch);
    gap: clamp(32px, 6vw, 80px);
    padding: clamp(32px, 5vh, 48px) clamp(24px, 4vw, 56px);
  }
  .sec + .sec {
    border-top: 1px solid var(--border);
  }
  h2 {
    position: sticky;
    top: 32px;
    align-self: start;
    margin: 0;
    font-size: clamp(20px, 1.9vw, 26px);
    font-weight: 800;
    letter-spacing: -0.03em;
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
