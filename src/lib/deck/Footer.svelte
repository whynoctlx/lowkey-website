<!-- The footer every page shares (home, changelogs, privacy, terms, handoff): the site's links and the disclaimer. Its
     own colours, so it looks the same whatever tokens the page around it sets. -->
<script lang="ts">
  import { REPO } from "#lib/site.ts";

  type To = "home" | "changelog" | "privacy" | "terms";
  let {
    active = "home",
  }: {
    /** The page it sits on: its link is marked, and Home is left out on the home page itself. */
    active?: To | null;
  } = $props();

  const LINKS: [To, string, string][] = [
    ["home", "Home", "/"],
    ["changelog", "Changelogs", "/changelogs"],
    ["privacy", "Privacy", "/privacy"],
    ["terms", "Terms", "/tos"],
  ];
</script>

<footer class="foot">
  <nav aria-label="Footer">
    {#each LINKS as [to, label, href] (to)}
      {#if !(to === "home" && active === "home")}
        <a {href} class:on={active === to} aria-current={active === to ? "page" : undefined}>{label}</a>
      {/if}
    {/each}
    <a href={REPO} target="_blank" rel="noopener">GitHub</a>
  </nav>
  <p>Unofficial, not affiliated with Spotify AB.</p>
</footer>

<style>
  .foot {
    padding: 40px 20px 28px;
    text-align: center;
  }
  nav {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 6px 24px;
    font-size: 14px;
    font-weight: 600;
  }
  a {
    color: #5c566a;
    transition: color 0.2s ease;
  }
  a:hover,
  a.on {
    color: #7c4dff;
  }
  p {
    margin: 12px 0 0;
    font-size: 13px;
    color: #8f889c;
  }
</style>
