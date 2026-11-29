<script lang="ts">
  import App from "#lib/app/App.svelte";
  import { RELEASES } from "#lib/site.ts";
</script>

<svelte:head>
  <title>Lowkey · Live demo</title>
</svelte:head>

<App />

<noscript>
  <h1>Lowkey · Spotify, quieter.</h1>
  <p>A native, lightweight desktop player for Spotify Premium. Free, forever. macOS on Apple Silicon.</p>
  <p><a href={RELEASES}>Download Lowkey</a></p>
</noscript>

<style>
  noscript { display: block; padding: 48px 24px; }
</style>
