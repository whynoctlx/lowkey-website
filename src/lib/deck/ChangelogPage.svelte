<script lang="ts">
  import { RELEASES, type Changelog } from "#lib/site.ts";
  import DocShell from "./DocShell.svelte";

  let {
    list,
    version = null,
  }: {
    /** Every release's notes, newest first (loaded on the server); null when GitHub couldn't be reached. */
    list: Changelog[] | null;
    /** Version string (supports "0.5", "v0.5", "0.5.md"); null shows all changelogs. */
    version?: string | null;
  } = $props();

  const normalize = (v: string | null | undefined) =>
    v ? v.trim().replace(/\.md$/i, "").replace(/^v/i, "") : null;

  const target = $derived(normalize(version));
  const at = $derived(
    target && list ? list.findIndex((l) => normalize(l.version) === target) : -1,
  );
  const current = $derived(at >= 0 && list ? list[at] : null);

</script>

<svelte:head>
  <title>{current ? `${current.title ?? `Lowkey ${current.version}`} · Lowkey` : target ? `Lowkey ${target} · Changelogs` : "Changelogs · Lowkey"}</title>
</svelte:head>

{#snippet fail()}
  <p class="state">Couldn’t reach GitHub just now. <a href={RELEASES} target="_blank" rel="noopener">View releases on GitHub →</a></p>
{/snippet}

{#snippet go(l: Changelog, cls: string, body: import("svelte").Snippet)}
  <a class={cls} href="/changelogs/{encodeURIComponent(l.version)}">{@render body()}</a>
{/snippet}

<DocShell active="changelog">
  {#if target}
    <a class="kicker" href="/changelogs">← All changelogs</a>
    {#if list === null}
      <h1>Lowkey {target}</h1>
      {@render fail()}
    {:else if !current}
      <h1>Lowkey {target}</h1>
      <p class="state">There is no changelog for version {target}.</p>
    {:else}
      <header>
        <p class="eyebrow">Lowkey {current.version}</p>
        <h1>{current.title ?? `Lowkey ${current.version}`}</h1>
        <div class="meta">
          <span>Version {current.version}</span>
          {#if at === 0}<span class="hot">Latest</span>{/if}
          {#each current.tally?.split(" · ").filter(Boolean) ?? [] as t (t)}<span>{t}</span>{/each}
        </div>
      </header>

      <div class="reader">
        <nav class="rail" aria-label="Versions">
          <p class="rail-label">Versions</p>
          <ol class="vers">
            {#each list as l (l.name)}
              <li>
                {#snippet v()}<span>{l.version}</span>{#if l === list?.[0]}<small>Latest</small>{/if}{/snippet}
                {@render go(l, l === current ? "on" : "", v)}
              </li>
            {/each}
          </ol>
          <a class="gh" href={RELEASES} target="_blank" rel="noopener">GitHub Releases ↗</a>
        </nav>

        <div>
          {#if current.html}
            <article class="prose panel notes">{@html current.html}</article>
          {:else}
            <p class="state">Couldn’t load notes for this version.</p>
          {/if}

        </div>
      </div>
    {/if}
  {:else}
    <header>
      <p class="eyebrow">What’s new</p>
      <h1>Changelogs</h1>
      <p class="lede">What changed in each version of Lowkey, newest first.</p>
      <div class="meta"><a href={RELEASES} target="_blank" rel="noopener">GitHub Releases ↗</a></div>
    </header>

    {#if list === null}
      {@render fail()}
    {:else if list.length === 0}
      <p class="state">No changelogs published yet.</p>
    {:else}
      <ol class="list panel">
        {#each list as l, i (l.name)}
          <li>
            {#snippet card()}
              <span class="ver">
                <span class="num">{l.version}</span>
                {#if i === 0}<small>Latest</small>{/if}
              </span>
              <span class="txt">
                <span class="title">{l.title ?? `Lowkey ${l.version}`}</span>
                {#if l.summary}<span class="sum">{l.summary}</span>{/if}
                {#if l.tally}
                  <span class="tags">
                    {#each l.tally.split(" · ") as t (t)}<span>{t}</span>{/each}
                  </span>
                {/if}
              </span>
              <span class="arrow" aria-hidden="true">→</span>
            {/snippet}
            {@render go(l, i === 0 ? "card latest" : "card", card)}
          </li>
        {/each}
      </ol>
    {/if}
  {/if}
</DocShell>

<style>
  .state {
    margin: 32px 0 0;
    font-size: 16px;
    color: var(--fg-2);
  }
  .state a {
    color: var(--fg);
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  /* The list: one whole-card link per release. */
  .list {
    max-width: 1080px;
    margin: clamp(48px, 7vh, 80px) auto 0;
    padding: 0;
    list-style: none;
  }
  .list li + li {
    border-top: 1px solid var(--border);
  }
  .card {
    display: grid;
    grid-template-columns: 120px minmax(0, 1fr) auto;
    align-items: start;
    gap: clamp(16px, 3vw, 40px);
    padding: clamp(24px, 3vw, 36px) clamp(24px, 4vw, 48px);
    color: var(--fg);
    transition: background 0.2s ease;
  }
  .card:hover {
    background: #fff;
  }
  .card:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }
  /* The latest release on a faint violet light, like Lowkey's side of the home page's pictures. */
  .card.latest {
    background: radial-gradient(ellipse 60% 120% at 0% 0%, rgb(124 77 255 / 0.09), transparent);
  }
  .ver {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }
  .ver .num {
    font-size: clamp(28px, 2.8vw, 38px);
    font-weight: 800;
    letter-spacing: -0.04em;
    line-height: 1;
    font-variant-numeric: tabular-nums;
  }
  .ver small,
  .vers small {
    padding: 3px 8px;
    border-radius: var(--radius-pill);
    background: color-mix(in srgb, var(--accent) 16%, transparent);
    font-size: 11px;
    font-weight: 600;
    color: var(--accent);
  }
  .txt {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
  }
  .title {
    font-size: clamp(19px, 1.7vw, 23px);
    font-weight: 800;
    letter-spacing: -0.02em;
    line-height: 1.25;
  }
  .sum {
    max-width: 72ch;
    font-size: 16px;
    line-height: 1.6;
    color: var(--fg-2);
    text-wrap: pretty;
  }
  .tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 6px;
  }
  .tags span {
    padding: 3px 10px;
    border-radius: var(--radius-pill);
    background: #fff;
    box-shadow: 0 0 0 1px var(--border);
    font-size: 12px;
    font-weight: 500;
    color: var(--fg-2);
  }
  .arrow {
    align-self: center;
    font-size: 20px;
    color: var(--fg-3);
    transition:
      transform 0.3s var(--ease),
      color 0.2s ease;
  }
  .card:hover .arrow {
    color: var(--accent);
    transform: translateX(4px);
  }

  /* Detail: version rail on the side. */
  .vers {
    margin: 0 0 20px;
    padding: 0;
    list-style: none;
  }
  .vers a {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 7px 12px;
    border-radius: var(--radius-control);
    font-variant-numeric: tabular-nums;
    color: var(--fg-3);
    transition:
      color 0.15s ease,
      background 0.15s ease;
  }
  .vers a:hover {
    color: var(--fg);
    background: var(--hover);
  }
  .vers a.on {
    color: var(--accent);
    font-weight: 600;
    background: #fff;
    box-shadow: 0 0 0 1px var(--border);
  }
  /* The notes on a white page of their own. */
  .notes {
    padding: clamp(28px, 4vw, 48px);
  }
  .gh {
    padding: 0 12px;
    font-size: 12.5px;
    color: var(--fg-3);
  }
  .gh:hover {
    color: var(--fg);
  }

  @media (max-width: 880px) {
    .vers {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }
    .gh {
      display: none;
    }
  }
  @media (max-width: 600px) {
    .card {
      grid-template-columns: minmax(0, 1fr);
      gap: 14px;
    }
    .ver {
      flex-direction: row;
      align-items: center;
    }
    .arrow {
      display: none;
    }
  }
</style>
