<script lang="ts">
  /** A song row's menu (right-click), as the sidebar's (Library.svelte) 1:1: at the pointer, in groups parted by
   *  hairlines: Play / Pause, Play next, Add to queue; Save to Liked songs, Add to playlist (a submenu); for one song,
   *  Open album, Open artist (a submenu for several), Copy link; Remove from the open list (asks on itself). A row
   *  among the Option/Alt-picked songs acts on all of them (a "n selected" head). */
  import { flushSync } from "svelte";
  import { L } from "../i18n";
  import { dismiss } from "../actions/menu";
  import { flyToQueue } from "../actions/songdrag.svelte";
  import { shareUrl } from "../utils/link";
  import type { LibItem } from "../views/Library.svelte";
  import type { Track } from "../views/Playlist.svelte";

  let {
    playingTrack,
    playing = false,
    onPlay,
    onPlayNext,
    onAddToQueue,
    liked,
    setLiked,
    playlists = [],
    inPlaylist,
    setInPlaylist,
    createPlaylist,
    loadMembers,
    onOpenAlbum,
    onOpenArtist,
    onRemoveFromList,
    removeLabel,
    hideAlbum = false,
    hideArtistUri,
  }: {
    playingTrack?: string;
    playing?: boolean;
    /** Plays the song, or pauses/resumes it when it is the playing one. */
    onPlay?: (uri: string) => void;
    onPlayNext?: (tracks: Track[]) => void;
    onAddToQueue?: (tracks: Track[]) => void;
    liked?: Set<string>;
    setLiked?: (uris: string | string[], on: boolean) => void;
    /** Editable playlists for the "Add to playlist" submenu. */
    playlists?: LibItem[];
    inPlaylist?: (playlistUri: string, trackUri: string) => boolean | undefined;
    setInPlaylist?: (playlist: LibItem, uris: string | string[], on: boolean) => void;
    /** Creates a new playlist and adds the song(s) to it. */
    createPlaylist?: (tracks: Track[]) => void;
    /** Loads the playlists' songs (for the checks) as the menu opens. */
    loadMembers?: () => void;
    onOpenAlbum?: (uri: string, name: string, image?: string | null) => void;
    onOpenArtist?: (uri: string, name: string) => void;
    /** On an editable playlist or Liked songs: takes the song(s) out of it. */
    onRemoveFromList?: (tracks: Track[]) => void;
    removeLabel?: string;
    /** On an album's page: no Open album. */
    hideAlbum?: boolean;
    /** On an artist's page: that artist left out of Open artist. */
    hideArtistUri?: string;
  } = $props();

  let menu: HTMLElement;
  let songs = $state<Track[]>([]);
  let at = $state({ x: 0, y: 0 });
  let from: HTMLElement | null = null;

  /** Opens the menu at the pointer for `tracks`; `fromEl` (the row) stays lit while it is open. */
  export function open(e: MouseEvent, tracks: Track[], fromEl: HTMLElement | null) {
    e.preventDefault();
    if (!tracks.length) return;
    from?.removeAttribute("data-menu");
    from = fromEl;
    from?.setAttribute("data-menu", "");
    songs = tracks;
    sure = null;
    closeSub();
    loadMembers?.();
    const box = (fromEl ?? (e.currentTarget as HTMLElement)).getBoundingClientRect();
    const pt = e.clientX || e.clientY ? { x: e.clientX, y: e.clientY } : { x: box.left + 8, y: box.top + 8 };
    flushSync();
    if (!menu.matches(":popover-open")) menu.showPopover();
    at = { x: Math.max(8, Math.min(pt.x, innerWidth - menu.offsetWidth - 8)), y: Math.max(8, Math.min(pt.y, innerHeight - menu.offsetHeight - 8)) };
    menu.querySelector<HTMLElement>("button")?.focus();
  }
  function closed(e: ToggleEvent) {
    if (e.newState !== "closed") return;
    from?.removeAttribute("data-menu");
    sure = null;
    closeSub();
    if (document.documentElement.classList.contains("pointer")) (document.activeElement as HTMLElement | null)?.blur();
  }
  const act = (run: () => unknown) => (menu.hidePopover(), run());

  /** A destroying item asks on itself: the first press turns it into its question, the second does it. */
  let sure = $state<string | null>(null);
  function confirm(key: string, run: () => unknown) {
    if (sure !== key) return void (sure = key);
    act(run);
  }

  // One submenu beside its item (Add to playlist, or Open artist for several), on hover or →, as Move to folder's.
  let sub = $state<HTMLElement>();
  let subBtn: HTMLElement | null = null;
  let subKind = $state<"pl" | "art" | null>(null);
  let subAt = $state({ x: 0, y: 0 });
  let subOpen = $state(false);
  function openSub(kind: "pl" | "art", btn: HTMLElement, focus = false) {
    if (!sub) return;
    subKind = kind;
    subBtn = btn;
    flushSync();
    if (!sub.matches(":popover-open")) sub.showPopover();
    list?.scrollTo({ top: 0 });
    const x = at.x + menu.offsetWidth - 4;
    subAt = {
      x: x + sub.offsetWidth > innerWidth - 8 ? at.x - sub.offsetWidth + 4 : x,
      y: Math.max(8, Math.min(at.y + btn.offsetTop - 4, innerHeight - sub.offsetHeight - 8)),
    };
    edges();
    if (focus) sub.querySelector<HTMLElement>("button")?.focus();
  }
  function closeSub() {
    if (sub?.matches(":popover-open")) sub.hidePopover();
  }
  const subKey = (kind: "pl" | "art") => (e: KeyboardEvent) => e.key === "ArrowRight" && (e.preventDefault(), openSub(kind, e.currentTarget as HTMLElement, true));

  // Arrows move between the rows of the menu holding the focus (the menu or its submenu).
  function key(e: KeyboardEvent) {
    if (e.key === "ArrowLeft" && sub?.contains(document.activeElement)) return void (e.preventDefault(), closeSub(), subBtn?.focus());
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const m = sub?.contains(document.activeElement) ? sub : menu;
    const all = [...m.querySelectorAll<HTMLElement>(":scope > button:not(:disabled), :scope > .rows > button:not(:disabled)")];
    const i = all.indexOf(document.activeElement as HTMLElement);
    all[(i + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length]?.focus();
    e.preventDefault();
  }

  // The playlists' ends with more beyond them fade (a mask on the rows), as in AddTo.
  let list = $state<HTMLElement>();
  let more = $state({ up: false, down: false });
  function edges() {
    if (!list) return;
    const { scrollTop: t, scrollHeight: h, clientHeight: c } = list;
    const up = t > 1, down = t + c < h - 1;
    if (up !== more.up || down !== more.down) more = { up, down };
  }

  const one = $derived(songs.length === 1 ? songs[0] : undefined);
  const uris = $derived(songs.map((s) => s.uri));
  const allLiked = $derived(!!liked && songs.every((s) => liked.has(s.uri)));
  const artists = $derived((one?.artists ?? []).filter((a) => a.uri?.startsWith("spotify:artist:") && a.uri !== hideArtistUri) as { name: string; uri: string }[]);
  const play = $derived(!!(one && onPlay));
  const queue = $derived(play || !!onPlayNext || !!onAddToQueue);
  const likeRow = $derived(!!(liked && setLiked));
  const plRow = $derived(!!(setInPlaylist && (playlists.length || createPlaylist)));
</script>

{#snippet check()}<svg class="kind check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>{/snippet}
{#snippet arrow()}<svg class="kind sub-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>{/snippet}

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div class="menu ctx" popover="manual" use:dismiss={() => from} bind:this={menu} ontoggle={closed} onkeydown={key} role="menu" tabindex="-1"
  aria-label={one ? one.name : L.library.selected(songs.length)} style:left="{at.x}px" style:top="{at.y}px"
  onpointerover={(e) => !sub?.contains(e.target as Node) && !subBtn?.contains(e.target as Node) && closeSub()}>
  {#if songs.length > 1}
    <p class="t-label head">{L.library.selected(songs.length)}</p>
    <hr />
  {/if}
  {#if one && onPlay}
    {@const live = one.uri === playingTrack && playing}
    <button class="hl" role="menuitem" onclick={() => act(() => onPlay(one.uri))}>
      <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d={live ? "M8 5v14M16 5v14" : "M7 5.5v13l11-6.5z"} /></svg>
      <span class="label">{live ? L.common.pause : L.common.play}</span>
    </button>
  {/if}
  {#if onPlayNext}
    <button class="hl" role="menuitem" onclick={() => { const anchor = from; act(() => (flyToQueue(songs, anchor), onPlayNext(songs))); }}>
      <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M4 12h9M4 17h6" /><path class="fill" d="m16 13 5 3.5-5 3.5z" /></svg>
      <span class="label">{L.queue.playNext}</span>
    </button>
  {/if}
  {#if onAddToQueue}
    <button class="hl" role="menuitem" onclick={() => { const anchor = from; act(() => (flyToQueue(songs, anchor), onAddToQueue(songs))); }}>
      <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h11M4 12h11M4 17h7" /><path d="M18 14v6M15 17h6" /></svg>
      <span class="label">{L.queue.addToQueue}</span>
    </button>
  {/if}

  {#if likeRow || plRow}
    {#if queue}<hr />{/if}
    {#if likeRow}
      <button class="hl" class:liked={allLiked} role="menuitem" onclick={() => act(() => setLiked!(uris, !allLiked))}>
        <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path class:fill={allLiked} d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" /></svg>
        <span class="label">{allLiked ? L.common.unlike : L.common.like}</span>
      </button>
    {/if}
    {#if plRow}
      <button class="hl has-sub" role="menuitem" aria-haspopup="menu" aria-expanded={subOpen && subKind === "pl"}
        onpointerenter={(e) => openSub("pl", e.currentTarget)} onclick={(e) => openSub("pl", e.currentTarget, true)} onkeydown={subKey("pl")}>
        <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h11M4 12h11M4 17h7M18 14v6M15 17h6" /></svg>
        <span class="label">{L.common.addTo}</span>
        {@render arrow()}
      </button>
    {/if}
  {/if}

  {#if one}
    {#if queue || likeRow || plRow}<hr />{/if}
    {#if !hideAlbum && one.album_uri && onOpenAlbum}
      <button class="hl" role="menuitem" onclick={() => act(() => onOpenAlbum(one.album_uri!, one.album, one.image))}>
        <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><circle class="fill" cx="12" cy="12" r="2" /></svg>
        <span class="label">{L.player.open}</span>
      </button>
    {/if}
    {#if onOpenArtist && artists.length === 1}
      <button class="hl" role="menuitem" onclick={() => act(() => onOpenArtist(artists[0].uri, artists[0].name))}>
        <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4.5 20a7.5 7.5 0 0 1 15 0" /></svg>
        <span class="label">{L.common.openArtist}</span>
      </button>
    {:else if onOpenArtist && artists.length > 1}
      <button class="hl has-sub" role="menuitem" aria-haspopup="menu" aria-expanded={subOpen && subKind === "art"}
        onpointerenter={(e) => openSub("art", e.currentTarget)} onclick={(e) => openSub("art", e.currentTarget, true)} onkeydown={subKey("art")}>
        <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4.5 20a7.5 7.5 0 0 1 15 0" /></svg>
        <span class="label">{L.common.openArtist}</span>
        {@render arrow()}
      </button>
    {/if}
    <button class="hl" role="menuitem" onclick={() => act(() => { const url = shareUrl(one.uri); if (url) navigator.clipboard?.writeText(url).catch(() => {}); })}>
      <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>
      <span class="label">{L.player.copyLink}</span>
    </button>
  {/if}

  {#if onRemoveFromList}
    {#if queue || likeRow || plRow || one}<hr />{/if}
    <button class="hl confirm" class:sure={sure === "remove"} role="menuitem" onclick={() => confirm("remove", () => onRemoveFromList(songs))}>
      <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" /><path d="M8.5 12h7" /></svg>
      <span class="label swap"><span>{removeLabel ?? L.library.deleteFolder}</span><span>{L.library.sureRemove}</span></span>
    </button>
  {/if}

  <!-- The submenu, inside the menu (so a press in it is no press outside), as Move to folder's. -->
  <div class="menu ctx sub-menu" popover="manual" role="menu" tabindex="-1" aria-label={subKind === "art" ? L.common.artists : L.common.addTo} bind:this={sub}
    ontoggle={(e) => (subOpen = e.newState === "open")} style:left="{subAt.x}px" style:top="{subAt.y}px">
    {#if subKind === "pl"}
      {#if playlists.length}
        <div class="rows" class:up={more.up} class:down={more.down} bind:this={list} onscroll={edges}>
          {#each playlists as p (p.uri)}
            {@const allIn = songs.every((s) => inPlaylist?.(p.uri, s.uri) === true)}
            <button class="hl" role="menuitemcheckbox" aria-checked={allIn} onclick={() => act(() => setInPlaylist!(p, uris, !allIn))}>
              <span class="pl-art">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>
                {#if p.image}<img src={p.image} alt="" width="18" height="18" loading="lazy" />{/if}
              </span>
              <span class="label">{p.name}</span>
              {#if allIn}{@render check()}{/if}
            </button>
          {/each}
        </div>
      {/if}
      {#if createPlaylist}
        {#if playlists.length}<hr />{/if}
        <button class="hl" role="menuitem" onclick={() => act(() => createPlaylist(songs))}>
          <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          <span class="label">{L.library.createPlaylist}</span>
        </button>
      {/if}
    {:else if subKind === "art"}
      {#each artists as a (a.uri)}
        <button class="hl" role="menuitem" onclick={() => act(() => onOpenArtist?.(a.uri, a.name))}>
          <svg class="kind" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4.5 20a7.5 7.5 0 0 1 15 0" /></svg>
          <span class="label">{a.name}</span>
        </button>
      {/each}
    {/if}
  </div>
</div>

<style>
  /* As the sidebar's row menu (Library.svelte): the global .menu at the pointer, its rows as they are. */
  .menu.ctx { position: fixed; position-anchor: none; inset: auto; width: auto; min-width: 180px; transform-origin: top left; }
  .menu .kind { flex: none; width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; color: var(--fg-3); }
  .menu .kind .fill { fill: currentColor; stroke: none; }
  .menu .confirm .kind { color: inherit; }
  /* Liked: the heart stays --accent when the row is lit too, as in the save menu. */
  :global(.menu) .liked:is(*, :hover, :focus-visible) .kind { color: var(--accent); }
  .menu .head { margin: 0; padding: var(--sp-2) var(--sp-2) var(--sp-1); }
  /* 1px scaled to half, not 0.5px: a 0.5px box at a fractional offset can round away. */
  .menu hr { height: 1px; margin: var(--sp-1) calc(var(--sp-1) * -1); border: 0; background: var(--border); transform: scaleY(0.5); }
  .menu .label { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .menu .swap { overflow: visible; }
  .has-sub .sub-arrow { margin-left: auto; color: var(--fg-3); }
  .sub-menu { max-width: 260px; }
  /* At most ten rows (60vh in a short window); an end with more beyond it fades over --sp-6. */
  .rows { max-height: min(calc(10 * var(--row-h) + 9 * var(--sp-0)), 60vh); overflow-y: auto; --fade-up: 0px; --fade-down: 0px;
    -webkit-mask: linear-gradient(transparent, #000 var(--fade-up), #000 calc(100% - var(--fade-down)), transparent);
    mask: linear-gradient(transparent, #000 var(--fade-up), #000 calc(100% - var(--fade-down)), transparent); }
  .rows.up { --fade-up: var(--sp-6); }
  .rows.down { --fade-down: var(--sp-6); }
  /* A small cover, or its placeholder (a note on a faint ground) under it until it loads. */
  .pl-art { position: relative; flex: none; display: grid; place-items: center; width: 18px; height: 18px; overflow: hidden; border-radius: var(--r-1); background: color-mix(in srgb, var(--fg) 5%, transparent); color: color-mix(in srgb, var(--fg) 30%, transparent); outline: 0.5px solid color-mix(in srgb, var(--fg) 10%, transparent); outline-offset: -0.5px; }
  .pl-art svg { width: 60%; height: 60%; fill: none; stroke: currentColor; stroke-width: 2; }
  .pl-art img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .menu .check { width: 14px; height: 14px; margin-left: auto; color: var(--accent); stroke-width: 2.25; }
</style>
