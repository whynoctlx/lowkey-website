<script lang="ts">
  /** The save menu (AGENTS.md › Interaction): one .menu for the whole app, opened by a saved song's button (the player,
   *  every track row) and anchored to it. Where the song is kept: Liked songs on top (a press takes it out or puts it
   *  back), a hairline, then the playlists songs can be added to, a filter once there are many. Each place holding the
   *  song shows the accent check; a press puts the song in or takes it out. */
  import { L } from "../i18n";
  import { dismiss } from "../actions/menu";
  import type { LibItem } from "../views/Library.svelte";

  let {
    playlists,
    has,
    set,
    liked,
    setLiked,
  }: {
    playlists: LibItem[];
    /** Does this playlist hold the song; undefined: not known (not loaded this run). */
    has: (playlist: string, track: string) => boolean | undefined;
    /** Puts the song in the playlist (`on`) or takes it out. */
    set: (playlist: LibItem, track: string, on: boolean) => void;
    liked: (track: string) => boolean;
    setLiked: (track: string, on: boolean) => void;
  } = $props();

  let menu: HTMLDivElement;
  let track = $state("");
  let query = $state("");
  let at: HTMLElement | null = null;

  /** Opens the menu for `uri` at `el` (the button that was pressed); pressed again, it closes. */
  export function open(uri: string, el: HTMLElement) {
    if (menu.matches(":popover-open")) {
      menu.hidePopover();
      if (el === at) return;
    }
    at?.style.removeProperty("anchor-name");
    (at = el).style.setProperty("anchor-name", "--add-to");
    track = uri;
    query = "";
    menu.showPopover();
    list?.scrollTo({ top: 0 });
    menu.querySelector<HTMLElement>("input, button")?.focus();
  }

  const shown = $derived.by(() => {
    const q = query.trim().toLocaleLowerCase(L.locale);
    return q ? playlists.filter((p) => p.name.toLocaleLowerCase(L.locale).includes(q)) : playlists;
  });
  const isLiked = $derived(!!track && liked(track));

  // Arrows move between the rows (and the filter), as in Select.
  function key(e: KeyboardEvent) {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const all = [...menu.querySelectorAll<HTMLElement>("input, button:not(:disabled)")];
    const i = all.indexOf(document.activeElement as HTMLElement);
    all[(i + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length]?.focus();
    e.preventDefault();
  }
  const pick = (go: () => void) => (menu.hidePopover(), go());

  // Which ends of the playlists have more beyond them: that end fades (a mask on the rows, not on the glass), as in
  // Select and MultiSelect, so the list shows it scrolls.
  let list = $state<HTMLElement>();
  let more = $state({ up: false, down: false });
  function edges() {
    if (!list) return;
    const { scrollTop: t, scrollHeight: h, clientHeight: c } = list;
    const up = t > 1, down = t + c < h - 1;
    if (up !== more.up || down !== more.down) more = { up, down };
  }
  $effect(() => void (shown.length, track, list && requestAnimationFrame(edges)));
</script>

{#snippet check()}<svg class="check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div class="menu" popover="manual" use:dismiss={() => at} bind:this={menu} role="menu" tabindex="-1" aria-label={L.common.saveTo} onkeydown={key}>
  <!-- Liked songs is a command, named for what it does, its glyph a heart (filled in --accent while the song is in it). -->
  <button class="hl act" class:liked={isLiked} role="menuitem" onclick={() => pick(() => setLiked(track, !isLiked))}>
    <svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" /></svg>
    <span class="name">{isLiked ? L.common.unlike : L.common.like}</span>
  </button>
  {#if playlists.length}
    <hr />
    {#if playlists.length > 8}
      <label class="find">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6" /><path d="m20 20-4.5-4.5" /></svg>
        <input type="search" placeholder={L.common.findPlaylist} aria-label={L.common.findPlaylist} bind:value={query} />
      </label>
    {:else}
      <p class="t-label head">{L.common.addTo}</p>
    {/if}
    <div class="rows" class:up={more.up} class:down={more.down} bind:this={list} onscroll={edges}>
      {#each shown as p (p.uri)}
        {@const inside = has(p.uri, track) === true}
        <button class="hl" role="menuitemcheckbox" aria-checked={inside} data-tip={inside ? L.common.removeFrom(p.name) : undefined} onclick={() => pick(() => set(p, track, !inside))}>
          <span class="pic">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>
            {#if p.image}<img src={p.image} alt="" width="24" height="24" loading="lazy" />{/if}
          </span>
          <span class="name">{p.name}</span>
          {#if inside}{@render check()}{:else if p.count != null}<span class="count">{p.count}</span>{/if}
        </button>
      {:else}
        <p class="none">{L.common.notFound}</p>
      {/each}
    </div>
  {/if}
</div>

<style>
  /* The global .menu under the button (above it when there's no room below, as at the player), as the app's other
     menus (Select, MultiSelect): one-line rows --ctl-h high, --sp-0 apart. Liked songs a command with its glyph; a
     hairline; the search (a bare field over a hairline, as Select's) or the list's label; then the playlists: a small
     cover, the name, its song count quiet at the right (--fg-3), or the --accent check where the song is. */
  .menu {
    position-anchor: --add-to;
    top: calc(anchor(bottom) + var(--sp-1));
    left: calc(anchor(left) - var(--sp-2));
    position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline;
    width: var(--pick-w);
    box-sizing: border-box;
    flex-direction: column;
  }
  .menu:popover-open { display: flex; }
  .menu button { flex: none; height: var(--ctl-h); gap: var(--sp-2); padding: 0 var(--sp-2); }
  .glyph { flex: none; width: 15px; height: 15px; margin: 0 calc((var(--ctl-h) - var(--sp-2) - 15px) / 2); fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linejoin: round; color: var(--fg-3); }
  /* Stays --accent when the row is lit too (the menus' glyphs otherwise turn --fg there). */
  :global(.menu) .act.liked:is(*, :hover, :focus-visible) .glyph { fill: currentColor; color: var(--accent); }
  hr { flex: none; height: 1px; margin: var(--sp-1) calc(var(--sp-1) * -1); border: 0; background: var(--border); transform: scaleY(0.5); }
  .head { flex: none; margin: 0; padding: var(--sp-1) var(--sp-2); }
  .find { flex: none; display: flex; align-items: center; gap: var(--sp-2); height: var(--ctl-h); padding: 0 var(--sp-2); margin-bottom: var(--sp-1); border-bottom: 1px solid var(--border); color: var(--fg-3); }
  .find svg { flex: none; width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }
  .find input { flex: 1; min-width: 0; height: 100%; padding: 0; border: none; background: none; color: var(--fg); font: inherit; font-size: var(--fs); outline: none; }
  .find input::placeholder { color: var(--fg-3); }
  .find input::-webkit-search-cancel-button { display: none; }
  /* At most nine and a half rows (60vh in a short window); an end with more beyond it fades over --sp-6. */
  .rows { flex: 1; min-height: 0; max-height: min(calc(9.5 * var(--ctl-h) + 9 * var(--sp-0)), 60vh); overflow-y: auto; --fade-up: 0px; --fade-down: 0px;
    -webkit-mask: linear-gradient(transparent, #000 var(--fade-up), #000 calc(100% - var(--fade-down)), transparent);
    mask: linear-gradient(transparent, #000 var(--fade-up), #000 calc(100% - var(--fade-down)), transparent); }
  .rows.up { --fade-up: var(--sp-6); }
  .rows.down { --fade-down: var(--sp-6); }
  /* A cover a control's height less --sp-2, or its placeholder (a note on a faint ground) under it until it loads. */
  .pic { position: relative; flex: none; display: grid; place-items: center; width: calc(var(--ctl-h) - var(--sp-2)); height: calc(var(--ctl-h) - var(--sp-2)); overflow: hidden; border-radius: var(--r-1); background: color-mix(in srgb, var(--fg) 5%, transparent); color: color-mix(in srgb, var(--fg) 30%, transparent); outline: 0.5px solid color-mix(in srgb, var(--fg) 10%, transparent); outline-offset: -0.5px; }
  .pic svg { width: 50%; height: 50%; fill: none; stroke: currentColor; stroke-width: 2; }
  .pic img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .name { flex: 1; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .count { flex: none; margin-left: var(--sp-2); color: var(--fg-3); font-size: var(--meta-fs); font-variant-numeric: tabular-nums; }
  .check { flex: none; width: 14px; height: 14px; fill: none; color: var(--accent); stroke: currentColor; stroke-width: 2.25; stroke-linecap: round; stroke-linejoin: round; }
  .none { margin: 0; padding: 0 var(--sp-2); line-height: var(--ctl-h); color: var(--fg-3); }
</style>
