<script lang="ts">
  import { onMount } from "svelte";
  import Mark from "#lib/app/components/Mark.svelte";
  import { initMotion } from "#lib/app/actions/motion.svelte.ts";
  import { DOWNLOAD, getLatest, REPO } from "#lib/site.ts";
  import HeroPreview from "#lib/deck/HeroPreview.svelte";
  import FeatureCarousel from "#lib/deck/FeatureCarousel.svelte";
  import BenchmarkSlide from "#lib/deck/BenchmarkSlide.svelte";
  import LegalPage from "#lib/deck/LegalPage.svelte";
  import ChangelogPage from "#lib/deck/ChangelogPage.svelte";
  import HandoffPage from "#lib/deck/HandoffPage.svelte";
  import type { PageData } from "./$types";

  // A `?<Spotify link>` handoff or a bad `?redirect=` token, decided by the server (+page.server.ts).
  let { data }: { data: PageData } = $props();
  const handoff = $derived(!!data.open || data.redirectError);
  /** Copy link redirects opened, all time (api/redirects); hidden while 0. */
  let redirects = $state(0);
  /** Counted downloads, all time (api/downloads); hidden while 0. */
  let downloads = $state(0);

  type Subpage =
    | { kind: "privacy" }
    | { kind: "terms" }
    | { kind: "changelog"; version: string | null }
    | null;

  let subpage = $state<Subpage>(null);
  let dark = $state(false);
  let previewExpanded = $state(false);
  let methodOpen = $state(false);
  let showTop = $state(false);
  let releaseVersion = $state<string | null>(null);

  function readQuery(): Subpage {
    const q = new URLSearchParams(location.search);
    if (q.has("privacy")) return { kind: "privacy" };
    if (q.has("tos") || q.has("terms")) return { kind: "terms" };
    if (q.has("changelog")) {
      const v = q.get("changelog")?.trim() || null;
      return { kind: "changelog", version: v };
    }
    return null;
  }

  function openSubpage(next: Subpage) {
    subpage = next;
    const url = !next
      ? "/"
      : next.kind === "privacy"
        ? "/?privacy"
        : next.kind === "terms"
          ? "/?tos"
          : next.version
            ? `/?changelog=${encodeURIComponent(next.version.replace(/\.md$/i, ""))}.md`
            : "/?changelog";
    if (location.pathname + location.search !== url) {
      history.pushState(null, "", url);
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  const dl = (os: string) => (e: MouseEvent) => {
    e.preventDefault();
    getLatest(os);
  };

  function toggleTheme() {
    dark = !dark;
    document.documentElement.classList.toggle("dark", dark);
    try {
      localStorage.setItem("theme", dark ? "dark" : "light");
    } catch {}
  }

  onMount(() => {
    initMotion();
    dark = document.documentElement.classList.contains("dark");

    const syncQuery = () => {
      subpage = readQuery();
      document.documentElement.classList.remove("subpage-init");
    };
    syncQuery();

    const dlOs = new URLSearchParams(location.search).get("download");
    if (dlOs) getLatest(dlOs);

    window.addEventListener("popstate", syncQuery);

    const mq = matchMedia("(prefers-color-scheme: dark)");
    const onScheme = (e: MediaQueryListEvent) => {
      try {
        const saved = localStorage.getItem("theme");
        if (saved === "light" || saved === "dark") return;
      } catch {}
      dark = e.matches;
      document.documentElement.classList.toggle("dark", dark);
    };
    mq.addEventListener("change", onScheme);

    const onScroll = () => {
      showTop = window.scrollY > 640;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    // Reels: one wheel/trackpad gesture = exactly one slide; inertia is swallowed until the gesture goes quiet.
    // shortcut: a slide taller than the window can't be read past its top, add in-slide scrolling if that ever happens.
    let locked = false;
    let quiet = 0;
    const onWheel = (e: WheelEvent) => {
      if (subpage || previewExpanded || methodOpen || e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      clearTimeout(quiet);
      quiet = window.setTimeout(() => (locked = false), 160);
      if (locked) return;
      locked = true;
      const tops = [...document.querySelectorAll<HTMLElement>(".page .slide")].map((s) => s.getBoundingClientRect().top + scrollY);
      const cur = tops.reduce((b, t, i) => (Math.abs(t - scrollY) < Math.abs(tops[b] - scrollY) ? i : b), 0);
      const next = Math.max(0, Math.min(tops.length - 1, cur + Math.sign(e.deltaY)));
      window.scrollTo({ top: tops[next], behavior: "smooth" });
    };
    window.addEventListener("wheel", onWheel, { passive: false });

    const total = (url: string, set: (n: number) => void) =>
      fetch(url)
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((r: { total: number }) => set(Number(r.total) || 0))
        .catch(() => {});
    if (!handoff) {
      total("/api/redirects", (n) => (redirects = n));
      total("/api/downloads", (n) => (downloads = n));
    }

    fetch("https://api.github.com/repos/whynoctlx/lowkey-build/releases/latest")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((r: { tag_name: string }) => {
        releaseVersion = r.tag_name.replace(/^v/i, "").replace(/\.0$/, "");
      })
      .catch(() => {});

    return () => {
      window.removeEventListener("popstate", syncQuery);
      mq.removeEventListener("change", onScheme);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("wheel", onWheel);
    };
  });
</script>

<svelte:head>
  <title>Lowkey · Spotify, quieter.</title>
  <meta
    name="description"
    content="Lowkey is a small, fast, quiet native desktop player for Spotify Premium on macOS. 10.2 MB, built in Rust and Tauri 2."
  />
</svelte:head>

{#if handoff}
  <HandoffPage open={data.open} />
{:else if subpage?.kind === "privacy" || subpage?.kind === "terms"}
  <LegalPage
    kind={subpage.kind}
    onHome={() => openSubpage(null)}
    onNav={(to) => openSubpage(to === "changelog" ? { kind: "changelog", version: null } : { kind: to })}
  />
{:else if subpage?.kind === "changelog"}
  <ChangelogPage
    version={subpage.version}
    onSelect={(v) => openSubpage({ kind: "changelog", version: v })}
    onHome={() => openSubpage(null)}
    onNav={(to) => openSubpage({ kind: to })}
  />
{:else}
<main class="page">
  <!-- 1. Calm Centered Editorial Hero + Painterly Live Window -->
  <section class="hero slide" id="top">
    <div class="hero-copy">
      <div class="brand-row">
        <span class="brand-lockup">
          <Mark class="brand-mark" />
          <span class="wordmark">lowkey</span>
        </span>

        <span class="brand-div" aria-hidden="true"></span>

        <a
          class="ver-link"
          href={releaseVersion ? `/?changelog=${encodeURIComponent(releaseVersion)}.md` : "/?changelog"}
          onclick={(e) => (e.preventDefault(), openSubpage({ kind: "changelog", version: releaseVersion }))}
        >
          <i class="ver-dot" aria-hidden="true"></i>
          <span>{releaseVersion ? `v${releaseVersion} · What’s new` : "Changelogs"}</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 6 6 6-6 6" /></svg>
        </a>
      </div>

      <h1 class="hero-title">
        Spotify, <span class="quiet">quieter.</span>
      </h1>

      <p class="hero-lead">
        A native Mac player for Spotify Premium. Same account, same library — a calmer room for your music.
      </p>

      <div class="cta-row">
        <a class="btn-solid glass" href={DOWNLOAD("mac")} onclick={dl("mac")}>
          <svg class="apple-ic" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M12.15 6.9c-.95 0-2.42-1.08-3.96-1.04-2.04.03-3.91 1.18-4.96 3.01-2.12 3.68-.55 9.1 1.52 12.09 1.01 1.45 2.2 3.09 3.79 3.04 1.52-.07 2.09-.99 3.94-.99 1.83 0 2.35.99 3.96.95 1.64-.03 2.68-1.48 3.68-2.95 1.16-1.69 1.64-3.33 1.66-3.42-.04-.01-3.18-1.22-3.22-4.86-.03-3.04 2.48-4.49 2.6-4.56-1.43-2.09-3.62-2.32-4.39-2.38-2-.16-3.68 1.09-4.62 1.09zm3.38-3.07c.84-1.01 1.4-2.43 1.25-3.83-1.21.05-2.66.8-3.53 1.82-.78.9-1.46 2.34-1.27 3.71 1.34.1 2.71-.69 3.55-1.7z"
            />
          </svg>
          <span>Download for macOS</span>
        </a>

      </div>

      <div class="spec-strip" aria-label="App details">
        <span>Apple Silicon</span>
        <i aria-hidden="true"></i>
        <span>10.2 MB</span>
        <i aria-hidden="true"></i>
        <span>Rust &amp; Tauri</span>
      </div>
    </div>

    <HeroPreview {dark} bind:expanded={previewExpanded} onToggleTheme={toggleTheme} />
  </section>

  <!-- 2. "Built in, so nothing gets in the way." — 6 Painterly Feature Cards -->
  <div class="slide">
    <FeatureCarousel {dark} />
  </div>

  <!-- 3. Measured macOS resource benchmark (Lowkey 0.7 vs Spotify 1.3.9) -->
  <div class="slide">
    <BenchmarkSlide bind:methodOpen />
  </div>

  <!-- 4. Privacy, download and footer share the last slide -->
  <div class="slide last">
  <section class="close-sec" id="get" aria-labelledby="get-title">
    <div class="wrap">
      <!-- The download, drawn like the DMG's background: dotted paper, pen ink, a highlighter, notes taped on. -->
      <div class="close-card">
        <svg class="pen-defs" aria-hidden="true">
          <filter id="pen" x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="9" />
            <feDisplacementMap in="SourceGraphic" scale="2.4" />
          </filter>
        </svg>

        <div class="pitch">
          <div class="sticker" aria-hidden="true">
            <img class="close-icon" src="/art/lowkey.svg" alt="" width="84" height="84" />
            <i class="tape"></i>
          </div>
          <h2 id="get-title" class="hand">keep it <mark>lowkey.</mark></h2>
          <p class="final-sub hand">all of your spotify music.<br />none of spotify’s ideas about it.</p>

          <div class="cta-row">
            <p class="psst hand" aria-hidden="true">
              psst. it’s free
              <svg viewBox="0 0 52 40"><path d="M6 10 C 22 5, 36 12, 37 33" /><path d="M31 27 L 37 34 L 43 26" /></svg>
            </p>
            <a class="btn-solid ink" href={DOWNLOAD("mac")} onclick={dl("mac")}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19.5h14" />
              </svg>
              <span>Download for macOS</span>
            </a>
            <a
              class="btn-soft ghost scribble"
              href={releaseVersion ? `/?changelog=${encodeURIComponent(releaseVersion)}.md` : "/?changelog"}
              onclick={(e) => (e.preventDefault(), openSubpage({ kind: "changelog", version: releaseVersion }))}
            >
              <span>{releaseVersion ? `What’s new in ${releaseVersion} →` : "Changelogs →"}</span>
            </a>
          </div>
        </div>

        <div class="notes">
          <div class="index-card hand">
            <p class="list-title">things lowkey will never do:</p>
            <ul>
              <li><s>autoplay a podcast you didn’t ask for</s></li>
              <li><s>sell you an audiobook mid-chorus</s></li>
              <li><s>turn your 3am sad songs into a “daylist”</s></li>
              <li><s>tell the whole world in december</s></li>
              <li class="yes">play the song. that’s it.</li>
            </ul>
          </div>

          {#if downloads > 0 || redirects > 0}
            <div class="sticky hand">
              <i class="tape" aria-hidden="true"></i>
              <p class="sticky-title">the lowkey club, so far</p>
              {#if downloads > 0}
                <p><b>{downloads.toLocaleString("en")}</b> {downloads === 1 ? "mac went quiet" : "macs went quiet"}</p>
              {/if}
              {#if redirects > 0}
                <p><b>{redirects.toLocaleString("en")}</b> {redirects === 1 ? "song" : "songs"} passed along</p>
              {/if}
              <p class="aside">(we’d tell you more, but we don’t track you)</p>
            </div>
          {/if}
        </div>
      </div>

      <p class="private">
        <svg class="lock" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3" /></svg>
        <strong>Private by design.</strong>
        <span>No account, no analytics, no server of ours.</span>
        <a href="/?privacy" onclick={(e) => (e.preventDefault(), openSubpage({ kind: "privacy" }))}>Privacy policy →</a>
      </p>
    </div>
  </section>

  <footer class="site-footer">
    <p class="disclaimer">Unofficial. Not affiliated with Spotify AB.</p>
    <nav class="foot-links" aria-label="Footer">
      <a href="/?changelog" onclick={(e) => (e.preventDefault(), openSubpage({ kind: "changelog", version: null }))}>Changelogs</a>
      <a href="/?privacy" onclick={(e) => (e.preventDefault(), openSubpage({ kind: "privacy" }))}>Privacy</a>
      <a href="/?tos" onclick={(e) => (e.preventDefault(), openSubpage({ kind: "terms" }))}>Terms</a>
      <a href={REPO} target="_blank" rel="noopener">GitHub</a>
      <button
        type="button"
        class="theme-btn"
        onclick={toggleTheme}
        aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
        title={dark ? "Light mode" : "Dark mode"}
      >
        {#if dark}
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="4" />
            <path d="M12 3v2M12 19v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M3 12h2M19 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
          </svg>
        {:else}
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" />
          </svg>
        {/if}
      </button>
    </nav>
  </footer>
  </div>
</main>

<button
  type="button"
  class="to-top"
  class:show={showTop && !previewExpanded && !methodOpen}
  onclick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
  aria-label="Back to top"
  tabindex={showTop && !previewExpanded && !methodOpen ? 0 : -1}
>
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg>
</button>
{/if}

<style>
  :global(html.subpage-init) .page { opacity: 0; }
  /* Fullscreen preview: the slides below would composite through it while scrolling (they fought over who's on top). */
  :global(html.preview-expanded) .slide:not(.hero) {
    visibility: hidden;
  }
  :global(html.preview-expanded),
  :global(html.preview-expanded body) {
    overflow: hidden;
    overscroll-behavior: none;
  }

  /* Four full-screen slides; the wheel snaps one at a time, like reels. */
  :global(html:has(.page)) {
    scroll-snap-type: y mandatory;
  }
  .slide {
    min-height: calc(100svh / var(--zoom));
    scroll-snap-align: start;
    scroll-snap-stop: always;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  .slide.last .close-sec {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }

  /* The whole site a size up; viewport units get zoomed too, so heights divide by --zoom. */
  .page {
    --zoom: 1.1;
    zoom: var(--zoom);
    background:
      radial-gradient(70% 55% at 50% -8%, color-mix(in srgb, #7c3aed 22%, transparent), transparent 70%),
      radial-gradient(45% 40% at 92% 38%, color-mix(in srgb, #db2777 9%, transparent), transparent 70%),
      radial-gradient(50% 45% at 6% 78%, color-mix(in srgb, #2563eb 10%, transparent), transparent 70%),
      var(--bg);
    background-attachment: fixed;
    color: var(--fg);
  }

  /* ——— 1. Calm Centered Lowkey Hero ——— */
  .hero {
    position: relative;
    padding: clamp(32px, 5vh, 96px) var(--gut) clamp(16px, 3vh, 44px);
    text-align: center;
    overflow: hidden;
  }
  .hero::before {
    content: "";
    position: absolute;
    top: -120px;
    left: 50%;
    transform: translateX(-50%);
    width: min(760px, 94vw);
    height: 360px;
    background: radial-gradient(60% 60% at 50% 44%, color-mix(in srgb, var(--accent) 11%, transparent), transparent 72%);
    pointer-events: none;
    z-index: 0;
  }
  :global(html.dark) .hero::before {
    background: radial-gradient(60% 60% at 50% 44%, color-mix(in srgb, var(--accent) 14%, transparent), transparent 72%);
  }

  /* Opening: the copy rises in line by line, then the live window settles in under it. */
  .hero-copy > * {
    animation: enter 0.8s var(--e) backwards;
  }
  .hero-copy > :nth-child(2) { animation-delay: 70ms; }
  .hero-copy > :nth-child(3) { animation-delay: 140ms; }
  .hero-copy > :nth-child(4) { animation-delay: 210ms; }
  .hero-copy > :nth-child(n + 5) { animation-delay: 280ms; }
  .hero :global(.preview-slot) {
    animation: enter-win 1.1s var(--e) 0.32s backwards;
  }
  @keyframes enter {
    from { opacity: 0; translate: 0 12px; filter: blur(6px); }
  }
  @keyframes enter-win {
    from { opacity: 0; translate: 0 32px; scale: 0.98; }
  }
  @media (prefers-reduced-motion: reduce) {
    .hero-copy > *,
    .hero :global(.preview-slot) { animation: none; }
  }

  .hero-copy {
    position: relative;
    z-index: 1;
    max-width: 620px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  /* Native Lowkey brand lockup + quiet version link */
  .brand-row {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    height: 30px;
    padding: 0 12px 0 10px;
    border-radius: var(--radius-pill);
    background: transparent;
    box-shadow: 0 0 0 0.5px var(--border-strong);
    margin-bottom: 28px;
  }
  .brand-lockup {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    font-weight: 600;
    color: var(--fg);
  }
  .page :global(.brand-mark) {
    width: 16px;
    height: 16px;
    color: var(--fg-2);
  }
  .brand-div {
    width: 1px;
    height: 12px;
    background: var(--border-strong);
  }
  .ver-link {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    font-weight: 500;
    color: var(--fg-2);
    letter-spacing: -0.005em;
    transition: color 0.16s ease;
  }
  .ver-link:hover {
    color: var(--fg);
  }
  .ver-dot {
    width: 5.5px;
    height: 5.5px;
    border-radius: 50%;
    background: var(--accent);
    box-shadow: 0 0 0 2.5px color-mix(in srgb, var(--accent) 22%, transparent);
  }
  .ver-link svg {
    width: 11px;
    height: 11px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.1;
    stroke-linecap: round;
    stroke-linejoin: round;
    opacity: 0.6;
    transition: transform 0.18s var(--e), opacity 0.16s ease;
  }
  .ver-link:hover svg {
    transform: translateX(1.5px);
    opacity: 1;
  }

  .hero-title {
    margin: 0;
    font-size: clamp(40px, 4.8vw, 60px);
    font-weight: 660;
    line-height: 1.06;
    letter-spacing: -0.036em;
    color: var(--fg);
    text-wrap: balance;
  }
  .hero-title .quiet {
    color: var(--fg-3);
    font-weight: 560;
  }

  .hero-lead {
    margin: 18px 0 0;
    max-width: 40ch;
    font-size: clamp(15px, 1.15vw, 17px);
    line-height: 1.52;
    letter-spacing: -0.01em;
    color: var(--fg-2);
    text-wrap: balance;
  }

  .cta-row {
    margin-top: 30px;
    display: inline-flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: 10px;
  }

  .btn-solid,
  .btn-soft {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    height: 40px;
    padding: 0 18px;
    border-radius: var(--radius-pill);
    font-size: 13.5px;
    font-weight: 560;
    letter-spacing: -0.01em;
    white-space: nowrap;
    transition: background 0.16s ease, transform 0.14s ease, box-shadow 0.18s ease, color 0.16s ease;
  }
  .btn-solid:active,
  .btn-soft:active {
    transform: scale(0.975);
  }

  .btn-solid {
    background: var(--cta-bg);
    color: var(--cta-fg);
    box-shadow: none;
  }
  :global(html.dark) .btn-solid {
    box-shadow: none;
  }
  .btn-solid:hover {
    background: var(--cta-bg-hover);
  }
  .btn-solid svg {
    width: 14px;
    height: 14px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .btn-solid .apple-ic {
    width: 15px;
    height: 15px;
    fill: currentColor;
    stroke: none;
    margin-top: -1.5px;
  }

  /* Hero download: quiet frosted glass, hairline edge, no glow. */
  .btn-solid.glass,
  :global(html.dark) .btn-solid.glass {
    background: color-mix(in srgb, var(--fg) 7%, transparent);
    color: var(--fg);
    backdrop-filter: blur(16px) saturate(1.5);
    -webkit-backdrop-filter: blur(16px) saturate(1.5);
    box-shadow:
      inset 0 1px 0 color-mix(in srgb, var(--fg) 10%, transparent),
      0 0 0 0.5px color-mix(in srgb, var(--fg) 18%, transparent);
  }
  .btn-solid.glass:hover {
    background: color-mix(in srgb, var(--fg) 11%, transparent);
  }

  .btn-soft.ghost {
    background: transparent;
    box-shadow: none;
    color: var(--fg-2);
  }
  .btn-soft.ghost:hover {
    background: transparent;
    color: var(--fg);
    transform: none;
  }

  .btn-soft {
    background: var(--cta-sec-bg);
    color: var(--cta-sec-fg);
    box-shadow: 0 0 0 0.5px var(--border-strong);
  }
  .btn-soft:hover {
    background: var(--cta-sec-bg-hover);
    transform: translateY(-1px);
  }

  .spec-strip {
    margin-top: 22px;
    display: inline-flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: 6px 10px;
    font-size: 12px;
    font-weight: 450;
    color: var(--fg-3);
  }
  .spec-strip i {
    width: 2.5px;
    height: 2.5px;
    border-radius: 50%;
    background: var(--fg-3);
    opacity: 0.5;
    display: block;
  }

  /* ——— 3. Download card + privacy line ——— */
  .close-sec {
    padding: clamp(28px, 5vh, 72px) var(--gut) clamp(24px, 4vh, 56px);
  }
  .wrap {
    width: 100%;
    max-width: var(--page);
    margin: 0 auto;
  }

  /* Paper and pen from the DMG background; dark mode turns it into a night page with chalky ink. */
  .close-card {
    --paper: #fbfaf6;
    --dots: #d9d5c8;
    --ink: #26324f;
    --pen-red: #c0392b;
    --marker: rgb(255 213 74 / 0.55);
    --note: #fff3a8;
    --card: #fffefb;
    position: relative;
    isolation: isolate;
    padding: clamp(28px, 3.5vw, 44px) clamp(24px, 5vw, 64px);
    border-radius: clamp(16px, 2vw, 22px);
    display: grid;
    grid-template-columns: 1.1fr 1fr;
    align-items: center;
    gap: clamp(32px, 5vw, 72px);
    color: var(--ink);
    background: var(--paper) radial-gradient(circle, var(--dots) 1px, transparent 1.3px) 10px 10px / 20px 20px;
    box-shadow: 0 0 0 0.5px var(--border-strong), 0 24px 60px -30px rgb(0 0 0 / 0.3);
  }
  :global(html.dark) .close-card {
    --paper: #17181e;
    --dots: #2c2e38;
    --ink: #d9dcec;
    --pen-red: #ff7d6e;
    --marker: rgb(180 138 240 / 0.42);
    --note: #3b3550;
    --card: #1f2029;
  }
  .pen-defs {
    position: absolute;
    width: 0;
    height: 0;
  }
  .hand {
    font-family: "Bradley Hand", "Noteworthy", "Segoe Print", cursive;
  }

  .pitch {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    text-align: left;
  }
  /* The icon taped onto the page like a sticker. */
  .sticker {
    position: relative;
    margin-bottom: 22px;
    transform: rotate(-5deg);
  }
  .close-icon {
    display: block;
    width: 76px;
    height: 76px;
    border-radius: 22%;
    box-shadow: 0 0 0 0.5px rgb(0 0 0 / 0.2), 0 16px 30px -12px rgb(0 0 0 / 0.45);
  }
  .tape {
    position: absolute;
    top: -9px;
    left: 50%;
    width: 54px;
    height: 18px;
    translate: -50% 0;
    rotate: 8deg;
    background: var(--marker);
    clip-path: polygon(3% 0, 97% 4%, 100% 50%, 96% 100%, 2% 96%, 0 48%);
  }
  .close-card h2 {
    margin: 0;
    font-size: clamp(40px, 5.2vw, 64px);
    font-weight: 700;
    line-height: 1.05;
    letter-spacing: -0.01em;
    transform: rotate(-1.5deg);
  }
  /* The highlighter swipe: a lopsided band across the lower half of the words. */
  .close-card mark {
    color: inherit;
    padding: 0 0.12em;
    background: linear-gradient(176deg, transparent 50%, var(--marker) 50% 88%, transparent 88%);
  }
  .close-card .final-sub {
    margin: 16px 0 0;
    font-size: clamp(17px, 1.7vw, 20px);
    line-height: 1.45;
    opacity: 0.85;
  }
  .close-card .cta-row {
    position: relative;
    margin-top: 58px;
    justify-content: flex-start;
  }
  /* A margin note above the button, its arrow dropping into it. */
  .psst {
    position: absolute;
    bottom: calc(100% + 2px);
    left: 4px;
    margin: 0;
    display: flex;
    align-items: flex-start;
    font-size: 16px;
    white-space: nowrap;
    color: var(--pen-red);
    transform: rotate(-3deg);
  }
  .psst svg {
    width: 52px;
    height: 40px;
    margin: 8px 0 0 2px;
    fill: none;
    stroke: var(--ink);
    stroke-width: 2.2;
    stroke-linecap: round;
    stroke-linejoin: round;
    filter: url(#pen);
  }
  .btn-solid.ink {
    background: var(--ink);
    color: var(--paper);
    border-radius: 255px 15px 225px 15px / 15px 225px 15px 255px;
    box-shadow: 2px 3px 0 color-mix(in srgb, var(--ink) 25%, transparent);
  }
  .btn-solid.ink:hover {
    background: color-mix(in srgb, var(--ink) 88%, var(--paper));
  }
  .btn-soft.scribble {
    color: var(--ink);
    text-decoration: underline wavy color-mix(in srgb, var(--pen-red) 70%, transparent);
    text-decoration-thickness: 1px;
    text-underline-offset: 6px;
  }

  /* An index card with the satire, a sticky note with the numbers slapped over its corner. */
  .notes {
    position: relative;
  }
  .index-card {
    position: relative;
    padding: 22px 26px 20px 46px;
    border-radius: 3px;
    background:
      linear-gradient(to right, transparent 32px, color-mix(in srgb, var(--pen-red) 45%, transparent) 32px 33px, transparent 33px),
      repeating-linear-gradient(to bottom, transparent 0 29px, color-mix(in srgb, #5b8bd0 22%, transparent) 29px 30px),
      var(--card);
    background-position: 0 0, 0 18px, 0 0;
    box-shadow: 0 1px 2px rgb(0 0 0 / 0.08), 0 14px 30px -16px rgb(0 0 0 / 0.3);
    transform: rotate(1.5deg);
  }
  .list-title {
    margin: 0 0 4px;
    font-size: 18px;
    font-weight: 700;
    line-height: 30px;
  }
  .index-card ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .index-card li {
    position: relative;
    font-size: 16px;
    line-height: 30px;
  }
  .index-card li::before {
    content: "✗";
    position: absolute;
    left: -22px;
    color: var(--pen-red);
  }
  .index-card li.yes::before {
    content: "✓";
    font-weight: 700;
  }
  .index-card s {
    text-decoration: line-through var(--pen-red) 1.5px;
    opacity: 0.6;
  }
  .index-card li.yes {
    font-weight: 700;
  }
  .sticky {
    position: relative;
    width: 230px;
    margin: -26px -10px 0 auto;
    padding: 20px 18px 16px;
    background: var(--note);
    box-shadow: 0 2px 3px rgb(0 0 0 / 0.08), 0 18px 30px -14px rgb(0 0 0 / 0.35);
    transform: rotate(-4deg);
  }
  .sticky p {
    margin: 0;
    font-size: 16px;
    line-height: 1.5;
  }
  .sticky .sticky-title {
    margin-bottom: 6px;
    font-size: 13px;
    color: var(--pen-red);
  }
  .sticky b {
    font-size: 26px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    margin-right: 2px;
  }
  .sticky .aside {
    margin-top: 8px;
    font-size: 12px;
    opacity: 0.65;
  }

  @media (max-width: 900px) {
    .close-card {
      grid-template-columns: 1fr;
    }
    .sticky {
      margin-right: 8px;
    }
  }
  @media (max-width: 480px) {
    .psst {
      display: none;
    }
    .close-card .cta-row {
      margin-top: 28px;
    }
    .index-card {
      padding-left: 40px;
    }
    .sticky {
      width: auto;
      margin: -14px 14px 0;
    }
  }

  /* One quiet line under the card, its width: the promise, then where it is written down. */
  .private {
    margin: clamp(18px, 3vh, 28px) 0 0;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 4px 8px;
    font-size: 14px;
    line-height: 1.5;
    color: var(--fg-2);
    text-align: center;
  }
  .private strong {
    font-weight: 620;
    color: var(--fg);
  }
  .private a {
    color: var(--fg);
    white-space: nowrap;
  }
  .private a:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .lock {
    width: 15px;
    height: 15px;
    fill: none;
    stroke: var(--fg-2);
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  /* ——— 6. Minimal Footer ——— */
  .site-footer {
    max-width: var(--page);
    margin: 0 auto;
    width: calc(100% - 2 * var(--gut));
    border-top: 0.5px solid var(--border);
    padding: 18px 0 24px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px 24px;
  }
  .foot-links {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 22px;
    font-size: 13px;
    color: var(--fg-3);
  }
  .foot-links a:hover {
    color: var(--fg);
  }

  .theme-btn {
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    color: var(--fg-3);
    cursor: pointer;
    transition: color 0.16s ease;
  }
  .theme-btn:hover {
    color: var(--fg);
  }
  .theme-btn svg {
    width: 13.5px;
    height: 13.5px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.9;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .disclaimer {
    margin: 0;
    font-size: 12px;
    color: var(--fg-3);
  }

  .to-top {
    position: fixed;
    right: 22px;
    bottom: 22px;
    z-index: 30;
    width: 34px;
    height: 34px;
    display: grid;
    place-items: center;
    padding: 0;
    border: 0;
    border-radius: 50%;
    cursor: pointer;
    color: var(--fg-2);
    background: var(--panel);
    box-shadow: var(--ring-pill);
    opacity: 0;
    transform: translateY(8px);
    pointer-events: none;
    transition: opacity 0.24s var(--e), transform 0.28s var(--e), color 0.16s ease;
  }
  .to-top.show {
    opacity: 1;
    transform: none;
    pointer-events: auto;
  }
  .to-top:hover {
    color: var(--fg);
    box-shadow: var(--ring-pill-hover);
  }
  .to-top svg {
    width: 13.5px;
    height: 13.5px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }


</style>
