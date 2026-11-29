<script lang="ts">
  import { onMount } from "svelte";
  import { fetchChangelogs, RELEASES, type Changelog } from "#lib/site.ts";
  import DocShell from "./DocShell.svelte";

  let {
    version = null,
    onSelect,
    onHome,
    onNav,
  }: {
    /** Version string (supports "0.5", "v0.5", "0.5.md"); null shows all changelogs. */
    version?: string | null;
    onSelect?: (ver: string | null) => void;
    onHome?: () => void;
    onNav?: (to: "privacy" | "terms") => void;
  } = $props();

  const normalize = (v: string | null | undefined) =>
    v ? v.trim().replace(/\.md$/i, "").replace(/^v/i, "") : null;

  let list = $state<Changelog[] | null | undefined>(undefined);
  const target = $derived(normalize(version));
  const at = $derived(
    target && list ? list.findIndex((l) => normalize(l.version) === target) : -1,
  );
  const current = $derived(at >= 0 && list ? list[at] : null);

  function goVersion(v: string | null) {
    if (onSelect) {
      onSelect(v);
      return;
    }
    const url = v ? `/?changelog=${encodeURIComponent(v)}.md` : "/?changelog";
    location.href = url;
  }

  onMount(() => {
    fetchChangelogs()
      .then((res) => (list = res))
      .catch(() => (list = null));
  });
</script>

<svelte:head>
  <title>{current ? `${current.title ?? `Lowkey ${current.version}`} · Lowkey` : target ? `Lowkey ${target} · Changelogs` : "Changelogs · Lowkey"}</title>
</svelte:head>

{#snippet fail()}
  <p class="state">Couldn’t reach GitHub just now. <a href={RELEASES} target="_blank" rel="noopener">View releases on GitHub →</a></p>
{/snippet}

{#snippet go(l: Changelog, cls: string, body: import("svelte").Snippet)}
  <a class={cls} href="/?changelog={encodeURIComponent(l.version)}.md" onclick={(e) => (e.preventDefault(), goVersion(l.version))}>{@render body()}</a>
{/snippet}

<DocShell active="changelog" {onHome} onNav={(to) => (to === "changelog" ? goVersion(null) : onNav?.(to))}>
  {#if target}
    <button type="button" class="kicker" onclick={() => goVersion(null)}>← All changelogs</button>
    {#if list === undefined}
      <h1>Lowkey {target}</h1>
      <p class="state">Loading…</p>
    {:else if list === null}
      <h1>Lowkey {target}</h1>
      {@render fail()}
    {:else if !current}
      <h1>Lowkey {target}</h1>
      <p class="state">There is no changelog for version {target}.</p>
    {:else}
      <header>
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
            <article class="prose">{@html current.html}</article>
          {:else}
            <p class="state">Couldn’t load notes for this version.</p>
          {/if}

          {#if list[at - 1] || list[at + 1]}
            <nav class="pager" aria-label="More changelogs">
              {#if list[at - 1]}
                {@const newer = list[at - 1]}
                {#snippet nb()}<small>← Newer</small><span>{newer.title ?? `Lowkey ${newer.version}`}</span>{/snippet}
                {@render go(newer, "page", nb)}
              {:else}
                <span></span>
              {/if}
              {#if list[at + 1]}
                {@const older = list[at + 1]}
                {#snippet ob()}<small>Older →</small><span>{older.title ?? `Lowkey ${older.version}`}</span>{/snippet}
                {@render go(older, "page older", ob)}
              {/if}
            </nav>
          {/if}
        </div>
      </div>
    {/if}
  {:else}
    <header>
      <h1>Changelogs</h1>
      <p class="lede">What changed in each version of Lowkey, newest first.</p>
      <div class="meta"><a href={RELEASES} target="_blank" rel="noopener">GitHub Releases ↗</a></div>
    </header>

    {#if list === undefined}
      <p class="state">Loading…</p>
    {:else if list === null}
      {@render fail()}
    {:else if list.length === 0}
      <p class="state">No changelogs published yet.</p>
    {:else}
      <ol class="list">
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
    display: grid;
    gap: 12px;
    margin: clamp(48px, 7vh, 80px) 0 0;
    padding: 0;
    list-style: none;
  }
  .card {
    display: grid;
    grid-template-columns: 120px minmax(0, 1fr) auto;
    align-items: start;
    gap: clamp(16px, 3vw, 40px);
    padding: clamp(22px, 3vw, 32px) clamp(20px, 3vw, 36px);
    border-radius: var(--radius-card);
    background: var(--surface);
    color: var(--fg);
    transition:
      background 0.2s ease,
      transform 0.3s var(--ease),
      box-shadow 0.3s var(--ease);
  }
  .card:hover {
    background: var(--surface-hover);
    box-shadow: var(--card-shadow-sm);
    transform: translateY(-1px);
  }
  .card:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 3px;
  }
  .card.latest {
    background: color-mix(in srgb, var(--accent) 7%, var(--surface));
  }
  .card.latest:hover {
    background: color-mix(in srgb, var(--accent) 11%, var(--surface));
  }
  .ver {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }
  .ver .num {
    font-size: clamp(26px, 2.6vw, 34px);
    font-weight: 700;
    letter-spacing: -0.03em;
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
    font-weight: 650;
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
    background: var(--hover);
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
    color: var(--fg);
    font-weight: 600;
    background: var(--surface);
  }
  .gh {
    padding: 0 12px;
    font-size: 12.5px;
    color: var(--fg-3);
  }
  .gh:hover {
    color: var(--fg);
  }

  .pager {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    max-width: 68ch;
    margin-top: 64px;
  }
  .page {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 18px 20px;
    border-radius: var(--radius-inner);
    background: var(--surface);
    font-size: 15px;
    font-weight: 600;
    color: var(--fg);
    transition: background 0.2s ease;
  }
  .page:hover {
    background: var(--surface-hover);
  }
  .page small {
    font-size: 12px;
    font-weight: 500;
    color: var(--fg-3);
  }
  .page.older {
    grid-column: 2;
    align-items: flex-end;
    text-align: right;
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
