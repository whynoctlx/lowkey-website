<script lang="ts">
  import "../app.css";
  import { onNavigate } from "$app/navigation";
  let { children } = $props();

  // Page to page (a changelog to the next, the footer's links) cross-fades instead of cutting, where the browser can.
  onNavigate((nav) => {
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    return new Promise((done) => {
      document.startViewTransition(async () => {
        done();
        await nav.complete;
      });
    });
  });

  // Like a desktop app: no browser context menu or dragged images. The app's own menus still open (they preventDefault
  // themselves), and text fields keep their native menu for paste and spelling.
  const block = (e: Event) => {
    if (!(e.target instanceof Element && e.target.closest("input, textarea, [contenteditable]"))) e.preventDefault();
  };
</script>

<svelte:document oncontextmenu={block} ondragstart={block} />

{@render children()}

<style>
  :global(::view-transition-old(root)),
  :global(::view-transition-new(root)) {
    animation-duration: 0.28s;
    animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
  }
</style>
