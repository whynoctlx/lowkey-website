<!-- Test page for the handoff: a sample song, the whole flow, nothing opened and nothing counted. ?invalid shows the bad-link card. -->
<script lang="ts">
  import { page } from "$app/state";
  import HandoffPage from "#lib/deck/HandoffPage.svelte";
  import { parseOpenTarget } from "#lib/spotifyLink.ts";

  const sample = parseOpenTarget("?https://open.spotify.com/track/37i9dQZF1DXcBWIGoYBM5M");
  const open = $derived(page.url.searchParams.has("invalid") ? null : sample);
</script>

{#key open}<HandoffPage {open} test />{/key}
