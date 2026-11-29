<script lang="ts" generics="T extends { uri: string }">
  import { untrack, type Snippet } from "svelte";
  import { recount, tiles } from "../actions/tiles";

  /** Every row of cards (a `.tiles` grid, tiles.ts). Over WHOLE cards it draws only the rows near the view (OVER rows
   *  each side), padding standing in for the rest, as a long track list. Rows are one height (measured); columns are
   *  the grid's --cols. Updated on scroll and resize, never on a timer; a leaving page (pinned by the motion engine)
   *  keeps its rows. */
  const WHOLE = 60;
  const OVER = 3;

  let { items, own = false, tile }: { items: T[]; /** Sized on its own (tiles.ts). */ own?: boolean; tile: Snippet<[T]> } = $props();

  let el = $state<HTMLElement>();
  let a = $state(0);
  let b = $state(WHOLE);
  let top = $state(0);
  let bottom = $state(0);
  /** One row's height with its gap, kept: a grid scrolled far off draws no card to measure. */
  let step = 0;
  const windowed = $derived(items.length > WHOLE);

  function measure(sc: Element) {
    if (!el || el.closest<HTMLElement>(".page")?.style.position === "absolute") return;
    const first = el.querySelector<HTMLElement>(":scope > *");
    if (first) step = first.offsetHeight + (parseFloat(getComputedStyle(el).rowGap) || 0);
    if (!step) return;
    const cols = parseInt(el.style.getPropertyValue("--per")) || parseInt(el.style.getPropertyValue("--cols")) || 1;
    const rows = Math.ceil(items.length / cols);
    const at = el.getBoundingClientRect().top - sc.getBoundingClientRect().top;
    const ra = Math.max(0, Math.min(rows, Math.floor(-at / step) - OVER));
    const rb = Math.max(ra, Math.min(rows, Math.ceil((sc.clientHeight - at) / step) + OVER));
    if (ra * cols !== a) a = ra * cols;
    if (rb * cols !== b) b = rb * cols;
    top = ra * step;
    bottom = (rows - rb) * step;
  }
  // A new count resets the cards in a row (tiles.ts --per), after Svelte has drawn them.
  $effect(() => {
    void items.length;
    if (el) recount(el);
  });
  $effect(() => {
    void items.length;
    const sc = el?.closest("main");
    if (!windowed || !el || !sc) return;
    let raf = 0;
    const go = () => (cancelAnimationFrame(raf), (raf = requestAnimationFrame(() => measure(sc))));
    untrack(() => measure(sc));
    sc.addEventListener("scroll", go, { passive: true });
    const ro = new ResizeObserver(go);
    ro.observe(sc);
    ro.observe(el);
    // What is above may change height (another discography kind), moving the grid without a scroll.
    for (const c of sc.children) ro.observe(c);
    return () => (cancelAnimationFrame(raf), sc.removeEventListener("scroll", go), ro.disconnect());
  });
</script>

<ul class="tiles" use:tiles={own} bind:this={el} data-all={items.length} style:padding-top={windowed && top ? `${top}px` : undefined} style:padding-bottom={windowed && bottom ? `${bottom}px` : undefined}>
  {#each windowed ? items.slice(a, b) : items as r (r.uri)}{@render tile(r)}{/each}
</ul>
