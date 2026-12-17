<script lang="ts">
  import { onMount } from "svelte";
  import { getLatest } from "#lib/site.ts";
  import Presentation from "#lib/deck/Presentation.svelte";
  import HandoffPage from "#lib/deck/HandoffPage.svelte";
  import type { PageData } from "./$types";

  // A `?<Spotify link>` handoff or a bad `?redirect=` token, decided by the server (+page.server.ts), which also
  // sends the old `?privacy` / `?tos` / `?changelog` links on to their pages.
  let { data }: { data: PageData } = $props();
  const handoff = $derived(!!data.open || data.redirectError);
  /** Counted downloads, all time (api/downloads); hidden while 0. */
  let downloads = $state(0);
  let releaseVersion = $state<string | null>(null);

  onMount(() => {
    const dlOs = new URLSearchParams(location.search).get("download");
    if (dlOs) getLatest(dlOs);

    if (!handoff) {
      fetch("/api/downloads")
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((r: { total: number }) => (downloads = Number(r.total) || 0))
        .catch(() => {});
    }

    fetch("https://api.github.com/repos/whynoctlx/lowkey-build/releases/latest")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((r: { tag_name: string }) => {
        releaseVersion = r.tag_name.replace(/^v/i, "").replace(/\.0$/, "");
      })
      .catch(() => {});
  });
</script>

<svelte:head>
  <title>Lowkey · Same Spotify, just quieter</title>
  <meta
    name="description"
    content="Lowkey is your Spotify in a quiet Mac app, a third of Spotify’s memory. Lowkey 1.0, rewritten in pure Rust, is coming soon."
  />
</svelte:head>

{#if handoff}
  <HandoffPage open={data.open} />
{:else}
  <Presentation version={releaseVersion} {downloads} />
{/if}
