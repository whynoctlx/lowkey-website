<script lang="ts">
  let { class: cls = "" }: { class?: string } = $props();
  const id = $props.id();
</script>

<!-- The Lowkey mark in one color (favicon.svg's sun, cut, bar and reflection): a setting sun over its horizon. -->
<svg class={cls} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
  <mask id="cut-{id}">
    <rect width="24" height="24" fill="#fff" />
    <rect y="8.9" width="24" height=".7" />
    <rect y="10.6" width="24" height="1" />
  </mask>
  <path d="M4.6 12.6a7.4 7.4 0 0 1 14.8 0z" mask="url(#cut-{id})" />
  <rect x="2" y="13.6" width="20" height="1.7" rx=".85" />
  <rect x="6.5" y="16.8" width="11" height="1.4" rx=".7" opacity=".55" />
</svg>
