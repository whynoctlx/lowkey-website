<script lang="ts">
  import { page } from "$app/state";
  import ChangelogPage from "#lib/deck/ChangelogPage.svelte";

  let { data } = $props();
</script>

<ChangelogPage list={data.list} version={page.params.version} />
