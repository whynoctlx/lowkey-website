<script lang="ts">
  import ChangelogPage from "#lib/deck/ChangelogPage.svelte";

  let { data } = $props();
</script>

<ChangelogPage list={data.list} />
