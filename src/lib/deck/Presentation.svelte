<!-- The home page: Lowkey, and what comes next (Lowkey 1.0, the Rust rewrite), presented against Spotify and, for people already on it,
     against Lowkey 0.x. Warm paper and dusk colours from the icon (DESIGN.md). Light only, on purpose. -->
<script lang="ts">
  import { onMount } from "svelte";
  import { getLatest, REPO } from "#lib/site.ts";
  import Footer from "#lib/deck/Footer.svelte";
  import V1Features from "#lib/deck/V1Features.svelte";
  import V1Compare from "#lib/deck/V1Compare.svelte";

  let {
    version = null,
    downloads = 0,
  }: {
    /** The latest release ("0.7"), for the What's new links. */
    version?: string | null;
    /** Counted downloads, all time; hidden while 0. */
    downloads?: number;
  } = $props();

  // Spotify 1.3.9's and Lowkey 0.7's processes as measured on the benchmark (29 Nov 2026, Mac mini M4 Pro).
  // This Lowkey's are 0.7's without the webview's three WebKit processes.
  const SPOTIFY = [
    { name: "Spotify", role: "Main process", web: false },
    { name: "Spotify Helper (Renderer)", role: "Web page", web: true },
    { name: "Spotify Helper (GPU)", role: "Web compositor", web: true },
    { name: "Spotify Helper (Network)", role: "Web networking", web: true },
    { name: "Spotify Helper (Storage)", role: "Web storage", web: true },
    { name: "Spotify Helper (CDM / DRM)", role: "DRM", web: false },
    { name: "Spotify Helper (Audio)", role: "Audio", web: false },
    { name: "Spotify Helper (crashpad)", role: "Crash reporter", web: false },
  ];
  const LOWKEY = [
    { name: "Lowkey", role: "The app", web: false },
    { name: "soloist", role: "Spotify’s player", web: false },
    { name: "soloist (crashpad-handler)", role: "Crash reporter", web: false },
  ];
  const LOWKEY_OLD = [
    { name: "Lowkey", role: "The app", web: false },
    { name: "com.apple.WebKit.WebContent", role: "Web page", web: true },
    { name: "com.apple.WebKit.GPU", role: "Web compositor", web: true },
    { name: "com.apple.WebKit.Networking", role: "Web networking", web: true },
    { name: "soloist", role: "Spotify’s player", web: false },
    { name: "soloist (crashpad-handler)", role: "Crash reporter", web: false },
  ];
  // Usage during playback from the benchmark. This Lowkey isn't measured yet.
  const MONS = [
    { v: "Spotify", e: "Electron", procs: SPOTIFY, use: [["Memory", "1,371 MB"], ["CPU", "19.6–50.4%"]] },
    { v: "Lowkey 0.x", e: "Tauri", procs: LOWKEY_OLD, use: [["Memory", "434 MB"], ["CPU", "3.6–4.2%"]] },
    { v: "Lowkey 1.0 · soon", e: "Rust", procs: LOWKEY, use: [] },
  ];

  // The doubts people have before they download; each answer matches the Terms of use.
  const FAQ = [
    ["Do I need Spotify Premium?", "Yes. Lowkey plays through Soloist, Spotify’s own player, and Soloist only plays for Premium accounts. Lowkey never gets around Spotify’s subscription."],
    ["Why only Macs with Apple Silicon?", "Soloist runs only on Apple Silicon, so Lowkey does too. You need macOS 14.2 or later."],
    ["What is the Soloist key?", "A free key you create in Spotify’s developer dashboard with your own account. On first run, Lowkey walks you through it in a minute. It stays on your Mac, encrypted."],
    ["Is it safe for my Spotify account?", "Lowkey signs in with Spotify and plays through Spotify’s own player, so every play is a normal stream. It also relies on parts of Spotify that aren’t public and can change, so you use it at your own risk, as the Terms say."],
    ["Can it download or record music?", "No, and it never will. Lowkey only streams, there is no offline mode, and it can’t play anything without Premium."],
    ["What changes with Lowkey 1.0?", "Under the hood, almost everything: it’s rewritten in Rust and draws its own window, lighter and quicker. What you see and use stays the same, and it stays free."],
  ];
  // One answer open at a time; opening another closes it.
  let faqOpen = $state(-1);
  const SAME = ["Library & folders", "Home, no promos", "Docked or floating player", "Queue & history", "Lyrics", "Visualizer", "Themes & glass", "Search", "Free, forever"];

  // From the privacy policy (legal.ts), the app's part: [icon path, title, text].
  const PRIVACY = [
    ["M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20a7.5 7.5 0 0 1 15 0M3 3l18 18", "No account of ours", "You sign in with Spotify. There’s nothing of ours to sign up for."],
    ["M4 19h16M7 15v-3M12 15V8M17 15v-5M3 3l18 18", "No analytics", "No telemetry, no crash reports, no ads. Nothing about you is collected."],
    ["M6 11V8a6 6 0 0 1 12 0v3M5 11h14v10H5zM12 15v2", "Stays on your Mac", "Your sign-in is encrypted with a key tied to your Mac. Settings, queue and history never leave it."],
    ["M9 15l6-6M10.5 6.5l1.8-1.8a4 4 0 0 1 5.7 5.7l-1.8 1.8M13.5 17.5l-1.8 1.8a4 4 0 0 1-5.7-5.7l1.8-1.8", "Two services, that’s it", "Spotify for your music, GitHub for updates. Nothing else."],
  ];

  /** More page below: the corner hint shows until the close comes into view. */
  let more = $state(true);
  onMount(() => {
    const reveal = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && (e.target.classList.add("in"), reveal.unobserve(e.target))),
      { threshold: 0.15 },
    );
    document.querySelectorAll(".v1 .rise").forEach((el) => reveal.observe(el));

    const close = document.querySelector(".v1 .close");
    const onScroll = () => {
      more = (close?.getBoundingClientRect().top ?? Infinity) > innerHeight * 0.8;
    };
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });

    return () => {
      removeEventListener("scroll", onScroll);
      reveal.disconnect();
    };
  });

  const dl = (e: MouseEvent) => (e.preventDefault(), getLatest("mac"));
  const news = $derived(version ? `/changelogs/${encodeURIComponent(version)}` : "/changelogs");
</script>

<main class="v1">
  <!-- 1. Hero: quiet paper, a soft dusk-coloured light behind the headline, and three plain reasons underneath. -->
  <section class="hero">
    <div class="aura" aria-hidden="true">
      <i class="a1"></i><i class="a2"></i><i class="a3"></i><i class="a4"></i>
      <i class="dots"></i>
    </div>
    <div class="hero-in">
      <a class="ver" href={news}><i aria-hidden="true"></i>{version ? `v${version} · What’s new` : "What’s new"}</a>
      <h1>Same Spotify.<br /><span class="grad">Just quieter.</span></h1>
      <p class="lead">Your account, your library, Spotify’s own playback. In a Mac app that feels wonderful to use and costs your Mac almost nothing.</p>
      <div class="ctas">
        <a class="btn ink" href="/?download=mac" onclick={dl}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19.5h14" /></svg>
          Download for Mac
        </a>
        <a class="btn glass" href="#vs">See how it compares</a>
      </div>
      <ul class="fine"><li>macOS 14.2+</li><li>Apple Silicon</li><li>Spotify Premium</li></ul>
      <p class="agree">By downloading, you agree to the <a href="/tos">Terms of use</a>.</p>
    </div>
    <ul class="proof">
      <li><b>Light on your Mac</b><span>434 MB, Spotify takes 1,371</span></li>
      <li><b>Just your music</b><span>No podcasts or promos</span></li>
      <li><b>Free, forever</b><span>No ads, no analytics</span></li>
    </ul>
  </section>

  <!-- 2. Lowkey vs Spotify -->
  <section class="chapter lilac" id="vs" aria-labelledby="vs-title">
    <div class="head rise">
      <p class="eyebrow">Lowkey vs Spotify</p>
      <h2 id="vs-title">Everything you use.<br />Nothing you don’t.</h2>
      <p class="sub">Same account, same library, Spotify’s own playback. Only the window changes.</p>
    </div>
    <V1Compare />

    <!-- Why switch: the measured difference in three numbers, then the move itself, which is nothing. -->
    <div class="switch rise">
      <ul class="wins">
        <li><b><span class="grad">3×</span></b><strong>less memory</strong><span>434 MB playing a song, Spotify takes 1,371 MB</span></li>
        <li><b><span class="grad">4–12×</span></b><strong>lighter on the CPU</strong><span>3.6–4.2 % against Spotify’s 19.6–50.4 %</span></li>
        <li><b><span class="grad">0</span></b><strong>things you didn’t ask for</strong><span>No promos, podcasts or audiobooks pushed at you</span></li>
      </ul>
      <div class="move">
        <p><b>Nothing to move.</b> Sign in with Spotify and your playlists, likes and library are already there. Not for you? Delete it, and Spotify is exactly as you left it.</p>
        <a class="btn ink" href="/?download=mac" onclick={dl}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19.5h14" /></svg>
          Try it free
        </a>
      </div>
    </div>
    <p class="measured rise">Lowkey 0.7 and Spotify 1.3.9, playing the same song on a Mac mini M4 Pro.</p>
  </section>

  <!-- 3. What it's like to use -->
  <V1Features />

  <!-- 4. Processes -->
  <section class="chapter lilac" aria-labelledby="mon-title">
    <div class="head rise">
      <p class="eyebrow">Under the hood</p>
      <h2 id="mon-title">A browser inside.<br /><span class="grad">Not for long.</span></h2>
      <p class="sub">Spotify runs a whole web browser to show you a playlist, and so does Lowkey today. Lowkey 1.0 drops it and draws everything natively, in Rust.</p>
    </div>

    <div class="mons">
      {#each MONS as m, mi (m.v)}
        <figure class="mon rise" class:next={mi === MONS.length - 1}>
          <div class="mon-bar">
            <span class="lights" aria-hidden="true"><i></i><i></i><i></i></span>
            <span class="mon-title">Activity Monitor</span>
            <span class="mon-v">{m.v}</span>
            <span class="mon-e">{m.e}</span>
          </div>
          <div class="mon-head"><span>Process Name</span><span>Does</span></div>
          <ul>
            {#each m.procs as p (p.name)}
              <li class:web={p.web}>
                <span class="pn">
                  {#if p.name === "Lowkey"}<img class="app-ic" src="/art/lowkey.svg" alt="" width="16" height="16" />{:else}<i class="gen" aria-hidden="true"></i>{/if}
                  {p.name}
                </span>
                <span class="kind">{p.role}</span>
              </li>
            {/each}
          </ul>
          <dl class="use">
            {#each m.use as [k, val] (k)}<div><dt>{k}</dt><dd>{val}</dd></div>{:else}<div><dt>Memory · CPU</dt><dd class="soon">Measured at release</dd></div>{/each}
          </dl>
          <figcaption><b>{m.procs.length}</b> processes{#if m.procs.some((p) => p.web)}, {m.procs.filter((p) => p.web).length} of them a browser{/if}</figcaption>
        </figure>
      {/each}
    </div>
    <p class="measured rise">Memory and CPU during playback, measured on a Mac mini M4 Pro · macOS 27.3</p>
  </section>

  <!-- Privacy: the policy's facts about the app, in four plain cells. -->
  <section class="chapter lilac" aria-labelledby="priv-title">
    <div class="head rise">
      <p class="eyebrow">Privacy</p>
      <h2 id="priv-title">Private by design.</h2>
      <p class="sub">Lowkey collects nothing about you. Your music is between you and Spotify.</p>
    </div>
    <ul class="priv rise">
      {#each PRIVACY as [icon, title, text] (title)}
        <li>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg>
          <b>{title}</b>
          <span>{text}</span>
        </li>
      {/each}
    </ul>
    <a class="policy rise" href="/privacy">Read the privacy policy →</a>
  </section>

  <!-- 5. For people already on Lowkey -->
  <section class="chapter peach" aria-labelledby="old-title">
    <div class="head rise">
      <p class="eyebrow">Already on Lowkey?</p>
      <h2 id="old-title">Lowkey 1.0<br /><span class="grad">Coming soon.</span></h2>
      <p class="sub">Today’s Lowkey draws its window as a web page. 1.0 is Rust all the way to the pixel: one layer, half the processes, and the same look you know.</p>
    </div>
    <V1Compare set="old" />
    <div class="stays rise">
      <p class="stays-k">Everything stays where you left it</p>
      <ul class="chips">
        {#each SAME as s (s)}<li>{s}</li>{/each}
      </ul>
    </div>
  </section>

  <!-- 6. Close: the download card, then the questions people ask before they download. -->
  <section class="close chapter lilac">
    <div class="cta rise">
      <div class="cta-sky" aria-hidden="true"><i class="c1"></i><i class="c2"></i><i class="c3"></i><i class="cdots"></i></div>
      <p class="cta-k">Free, forever · for Mac</p>
      <h2>Keep it <span class="grad">lowkey.</span></h2>
      <p class="cta-sub">All of your Spotify. None of the noise.</p>
      <div class="ctas">
        <a class="btn ink" href="/?download=mac" onclick={dl}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19.5h14" /></svg>
          Download for Mac
        </a>
        <a class="btn glass" href={news}>{version ? `What’s new in ${version}` : "What’s new"}</a>
      </div>
      <p class="agree">By downloading, you agree to the <a href="/tos">Terms of use</a>.</p>
      {#if downloads > 0}<p class="club">{downloads.toLocaleString("en")} {downloads === 1 ? "Mac" : "Macs"} went quiet so far</p>{/if}
      <div class="faq-wrap" aria-labelledby="faq-title">
        <div class="faq-side">
          <p class="eyebrow">Questions</p>
          <h2 id="faq-title" class="faq-h">Good to<br /><span class="grad">know.</span></h2>
          <p class="faq-sub">What people ask before they download. Something else on your mind?</p>
          <a class="faq-ask" href="{REPO}/issues" target="_blank" rel="noopener">Ask on GitHub →</a>
        </div>
        <div class="faq">
          {#each FAQ as [q, a], i (q)}
            <div class="qa" class:open={faqOpen === i}>
              <button type="button" aria-expanded={faqOpen === i} aria-controls="faq-{i}" onclick={() => (faqOpen = faqOpen === i ? -1 : i)}><span class="no" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span><span class="qt">{q}</span><i aria-hidden="true"></i></button>
              <div class="ans" id="faq-{i}" role="region" inert={faqOpen !== i}><div><p>{a}</p></div></div>
            </div>
          {/each}
        </div>
      </div>
    </div>

    <Footer />
  </section>
</main>

<!-- A quiet note in the corner that there's more below; decorative, the page reads fine without it. -->
<p class="more" class:show={more} aria-hidden="true">
  <span>Scroll to explore</span>
  <i></i>
</p>

<style>
  /* This page's own palette: warm paper, deep ink, and the dusk the icon's sun sets into. */
  .v1 {
    overflow-x: clip; /* the feature section's 100vw background must not add a sideways scroll */
    --paper: #fbf8f4;
    --ink: #17141f;
    --ink-2: #5c566a;
    --ink-3: #8f889c;
    --line: rgb(23 20 31 / 0.08);
    --violet: #7c4dff;
    --pink: #ff4fa3;
    --peach: #ff9a62;
    --dusk: linear-gradient(100deg, var(--violet), var(--pink) 55%, var(--peach));
    --ease: cubic-bezier(0.22, 1, 0.36, 1);
    color-scheme: light;
    min-height: 100vh;
    background: var(--paper);
    color: var(--ink);
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif;
    -webkit-font-smoothing: antialiased;
    overflow-x: clip;
  }
  :global(body:has(.v1)) {
    background: #fbf8f4;
  }
  :global(html:has(.v1)) {
    scroll-snap-type: y proximity;
    scroll-behavior: smooth;
  }

  /* ——— Type ——— */
  h1 {
    margin: 14px 0 0;
    font-size: clamp(56px, 9vw, 120px);
    font-weight: 800;
    line-height: 0.98;
    letter-spacing: -0.05em;
  }
  h2 {
    margin: 0;
    font-size: clamp(40px, 5.6vw, 76px);
    font-weight: 800;
    line-height: 1.02;
    letter-spacing: -0.045em;
    text-wrap: balance;
  }
  .grad {
    background: var(--dusk);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
    /* negative letter-spacing makes the last glyph overflow the box, cutting off the clipped gradient */
    padding: 0 0.08em 0.06em 0;
    margin-right: -0.08em;
  }
  .eyebrow {
    display: inline-block;
    margin: 0 0 18px;
    padding: 6px 14px;
    border-radius: 999px;
    background: rgb(255 255 255 / 0.7);
    box-shadow: 0 0 0 1px var(--line);
    font-size: 14px;
    font-weight: 600;
    color: var(--violet);
  }
  .sub,
  .lead {
    margin: 20px auto 0;
    max-width: 36ch;
    font-size: clamp(18px, 1.6vw, 22px);
    line-height: 1.45;
    letter-spacing: -0.012em;
    color: var(--ink-2);
    text-wrap: balance;
  }
  .fine {
    margin: 26px 0 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 6px 18px;
    font-size: 13px;
    font-weight: 500;
    color: var(--ink-2);
  }
  .fine li { display: inline-flex; align-items: center; gap: 7px; }
  .fine li::before {
    content: "";
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: var(--violet);
    opacity: 0.55;
  }

  /* ——— Hero ——— */
  .hero {
    position: relative;
    min-height: 100svh;
    display: grid;
    grid-template-rows: 1fr auto;
    justify-items: center;
    padding: 80px 20px 48px;
    text-align: center;
    isolation: isolate;
    scroll-snap-align: start;
  }
  /* Background: paper, three slow pools of dusk light (violet, pink, peach) high behind the headline, and a faint
     dot grid that fades out from the centre. Plain gradients, no blur filter, so it costs nothing to animate. */
  .aura {
    position: absolute;
    inset: 0;
    z-index: -1;
    overflow: hidden;
    /* Light fades out before the hero ends, so the next section starts on plain paper. */
    -webkit-mask-image: linear-gradient(180deg, #000 70%, transparent);
    mask-image: linear-gradient(180deg, #000 70%, transparent);
  }
  .aura i {
    position: absolute;
    border-radius: 50%;
  }
  .a1 {
    left: 50%;
    top: -18%;
    width: min(110vw, 1300px);
    aspect-ratio: 1.6;
    translate: -50% 0;
    background: radial-gradient(closest-side, rgb(124 77 255 / 0.42), rgb(124 77 255 / 0.16) 55%, transparent);
    animation: drift 18s ease-in-out infinite alternate;
  }
  .a2 {
    left: 8%;
    top: 10%;
    width: min(60vw, 720px);
    aspect-ratio: 1;
    background: radial-gradient(closest-side, rgb(255 79 163 / 0.32), transparent);
    animation: drift 22s ease-in-out -6s infinite alternate-reverse;
  }
  .a3 {
    right: 6%;
    top: 18%;
    width: min(56vw, 680px);
    aspect-ratio: 1;
    background: radial-gradient(closest-side, rgb(255 154 98 / 0.32), transparent);
    animation: drift 20s ease-in-out -11s infinite alternate;
  }
  /* A cool blue pool low behind the reasons, so the light doesn't stop at the headline. */
  .a4 {
    left: 50%;
    bottom: -30%;
    width: min(90vw, 1100px);
    aspect-ratio: 2;
    translate: -50% 0;
    background: radial-gradient(closest-side, rgb(114 135 253 / 0.26), transparent);
    animation: drift 24s ease-in-out -3s infinite alternate-reverse;
  }
  @keyframes drift {
    to { transform: translate(4%, 6%) scale(1.08); }
  }
  .aura .dots {
    inset: 0;
    border-radius: 0;
    background-image: radial-gradient(rgb(23 20 31 / 0.13) 1px, transparent 1.2px);
    background-size: 24px 24px;
    -webkit-mask-image: radial-gradient(ellipse 60% 55% at 50% 38%, #000, transparent);
    mask-image: radial-gradient(ellipse 60% 55% at 50% 38%, #000, transparent);
  }

  /* Three reasons at the foot of the hero, divided by hairlines rather than boxed. */
  .proof {
    align-self: end;
    width: 100%;
    max-width: 820px;
    margin: 56px 0 0;
    padding: 0;
    list-style: none;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 24px;
    text-align: center;
    animation: enter 1s var(--ease) 420ms backwards;
  }
  .proof li {
    display: grid;
    gap: 4px;
  }
  .proof b {
    font-size: 15px;
    font-weight: 650;
    letter-spacing: -0.01em;
  }
  .proof span {
    font-size: 13.5px;
    color: var(--ink-3);
  }
  @media (max-width: 760px) {
    .proof {
      grid-template-columns: 1fr;
      gap: 18px;
    }
  }
  .hero-in {
    align-self: center;
  }
  .hero-in > * {
    animation: enter 1s var(--ease) backwards;
  }
  .hero-in > :nth-child(2) { animation-delay: 100ms; }
  .hero-in > :nth-child(3) { animation-delay: 180ms; }
  .hero-in > :nth-child(4) { animation-delay: 260ms; }
  .hero-in > :nth-child(n + 5) { animation-delay: 340ms; }
  @keyframes enter {
    from { opacity: 0; translate: 0 18px; filter: blur(8px); }
  }
  .app-ic {
    flex: none;
    border-radius: 4px;
  }
  /* The release, as a small pill above the headline. */
  .ver {
    margin-bottom: 18px;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 6px 14px;
    border-radius: 999px;
    background: rgb(255 255 255 / 0.7);
    box-shadow: 0 0 0 1px var(--line);
    font-size: 14px;
    font-weight: 600;
    color: var(--ink-2);
    transition: color 0.2s ease, box-shadow 0.2s ease;
  }
  .ver:hover {
    color: var(--violet);
    box-shadow: 0 0 0 1px rgb(124 77 255 / 0.3);
  }
  .ver i {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #2fa84f;
    box-shadow: 0 0 0 3px rgb(47 168 79 / 0.18);
  }

  /* ——— Buttons ——— */
  .ctas {
    margin-top: 36px;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 12px;
  }
  .btn {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    height: 52px;
    padding: 0 28px;
    border-radius: 999px;
    font-size: 17px;
    font-weight: 600;
    letter-spacing: -0.01em;
    transition: transform 0.2s var(--ease), box-shadow 0.2s ease, background 0.2s ease;
  }
  .btn:hover { transform: translateY(-2px); }
  .btn:active { transform: scale(0.97); }
  .btn svg {
    width: 18px;
    height: 18px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.2;
    stroke-linecap: round;
    stroke-linejoin: round;
    transition: transform 0.25s var(--ease);
  }
  .btn:hover svg { transform: translateY(2px); }
  .btn.ink {
    background: var(--ink);
    color: #fff;
    box-shadow: 0 10px 24px -14px rgb(23 20 31 / 0.6);
  }
  .btn.ink:hover { background: #2b2636; }
  /* quiet secondary: text with a hairline ring, arrow nudges on hover */
  .btn.glass {
    background: transparent;
    box-shadow: inset 0 0 0 1px rgb(23 20 31 / 0.14);
    color: var(--ink);
  }
  .btn.glass::after {
    content: "→";
    transition: transform 0.25s var(--ease);
  }
  .btn.glass:hover {
    transform: none;
    background: rgb(23 20 31 / 0.04);
  }
  .btn.glass:hover::after { transform: translateX(3px); }
  .btn:focus-visible {
    outline: 3px solid var(--violet);
    outline-offset: 3px;
  }

  /* ——— Chapters ——— */
  .chapter {
    position: relative;
    min-height: 100svh;
    padding: clamp(80px, 12vh, 140px) 20px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    text-align: center;
    scroll-snap-align: start;
    isolation: isolate;
  }
  /* Same quiet paper as the hero: soft pools of light and a faint dot grid. Both layers fade out well before the
     section's edges, so neighbouring sections meet on plain paper with no seam. */
  .chapter.lilac {
    --pools:
      radial-gradient(ellipse 55% 30% at 50% 32%, rgb(124 77 255 / 0.13), transparent),
      radial-gradient(ellipse 35% 25% at 85% 62%, rgb(255 79 163 / 0.07), transparent),
      radial-gradient(ellipse 35% 25% at 12% 66%, rgb(114 135 253 / 0.08), transparent);
  }
  .chapter.peach {
    --pools:
      radial-gradient(ellipse 55% 30% at 50% 32%, rgb(255 154 98 / 0.15), transparent),
      radial-gradient(ellipse 35% 25% at 85% 62%, rgb(255 79 163 / 0.08), transparent),
      radial-gradient(ellipse 35% 25% at 12% 66%, rgb(124 77 255 / 0.07), transparent);
  }
  .chapter.lilac::before,
  .chapter.peach::before,
  .chapter.lilac::after,
  .chapter.peach::after {
    content: "";
    position: absolute;
    inset: 0;
    z-index: -1;
    pointer-events: none;
  }
  .chapter.lilac::before,
  .chapter.peach::before {
    background: var(--pools);
    -webkit-mask-image: linear-gradient(180deg, transparent, #000 22%, #000 78%, transparent);
    mask-image: linear-gradient(180deg, transparent, #000 22%, #000 78%, transparent);
  }
  .chapter.lilac::after,
  .chapter.peach::after {
    background-image: radial-gradient(rgb(23 20 31 / 0.1) 1px, transparent 1.2px);
    background-size: 24px 24px;
    -webkit-mask-image: radial-gradient(ellipse 42% 22% at 50% 30%, #000, transparent);
    mask-image: radial-gradient(ellipse 42% 22% at 50% 30%, #000, transparent);
  }
  .chapter.peach .eyebrow { color: #e2477d; }
  .head {
    margin-bottom: 56px;
  }

  .stays {
    max-width: 960px;
    margin: 64px auto 0;
  }
  .stays-k {
    margin: 0;
    font-size: 17px;
    font-weight: 700;
  }
  .chips {
    margin: 16px 0 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 10px;
  }
  .chips li {
    padding: 10px 18px;
    border-radius: 999px;
    background: #fff;
    box-shadow: 0 0 0 1px var(--line), 0 8px 18px -12px rgb(23 20 31 / 0.25);
    font-size: 15px;
    font-weight: 600;
  }
  .chips li::before {
    content: "✓";
    margin-right: 8px;
    color: #e2477d;
  }

  .mons {
    width: 100%;
    max-width: 1280px;
    margin: 0 auto;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 20px;
    align-items: start;
    text-align: left;
    color: var(--ink);
  }
  .mon {
    margin: 0;
    border-radius: 14px;
    background: rgb(255 255 255 / 0.94);
    box-shadow: 0 0 0 1px var(--line), 0 30px 60px -36px rgb(23 20 31 / 0.35);
    overflow: hidden;
    font-size: 12.5px;
  }
  .mon.next {
    transition-delay: 120ms;
    box-shadow: 0 0 0 1.5px rgb(124 77 255 / 0.35), 0 34px 70px -30px rgb(124 77 255 / 0.45);
  }
  .mon-bar {
    position: relative;
    height: 40px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    background: #f3f1f6;
    border-bottom: 1px solid var(--line);
  }
  .lights {
    position: absolute;
    left: 14px;
    display: flex;
    gap: 8px;
  }
  .lights i {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: #ff5f57;
  }
  .lights i:nth-child(2) { background: #febc2e; }
  .lights i:nth-child(3) { background: #28c840; }
  .mon-title {
    font-weight: 600;
    color: var(--ink-2);
  }
  .mon-v {
    padding: 2px 9px;
    border-radius: 999px;
    background: rgb(23 20 31 / 0.07);
    font-size: 12px;
    font-weight: 700;
    color: var(--ink-2);
  }
  /* The engine under each window: a quiet outlined tag beside its name. */
  .mon-e {
    position: absolute;
    right: 12px;
    padding: 1px 8px;
    border-radius: 999px;
    box-shadow: inset 0 0 0 1px rgb(23 20 31 / 0.14);
    font-size: 11px;
    font-weight: 600;
    color: var(--ink-3);
  }
  /* Phones: the bar can't fit lights, title, name and engine. */
  @media (max-width: 480px) {
    .mon-title { display: none; }
  }
  .next .mon-e {
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--violet) 45%, transparent);
    color: var(--violet);
  }
  .next .mon-v {
    background: var(--dusk);
    color: #fff;
  }
  .mon-head,
  .mon li {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 12px;
    padding: 0 16px;
  }
  .mon-head {
    height: 30px;
    align-items: center;
    font-size: 12px;
    font-weight: 600;
    color: var(--ink-3);
    border-bottom: 1px solid var(--line);
  }
  .mon ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .mon li {
    height: 32px;
    align-items: center;
  }
  .mon li:nth-child(even) {
    background: rgb(23 20 31 / 0.03);
  }
  .mon li.web {
    color: #c2185b;
    background: rgb(255 79 163 / 0.08);
  }
  .pn {
    display: flex;
    align-items: center;
    gap: 9px;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .gen {
    flex: none;
    width: 16px;
    height: 16px;
    border-radius: 4px;
    background: linear-gradient(#e6e3ec, #cbc6d4);
  }
  .web .gen {
    background: linear-gradient(#ffb3d4, #ff4fa3);
  }
  .kind {
    color: var(--ink-3);
    white-space: nowrap;
  }
  .web .kind {
    color: inherit;
  }
  .measured {
    margin: 28px 0 0;
    text-align: center;
    font-size: 13px;
    color: var(--ink-3);
  }
    /* Activity Monitor's bottom pane: the whole app's usage during playback. */
  .use {
    display: flex;
    gap: 24px;
    margin: 0;
    padding: 10px 16px;
    border-top: 1px solid var(--line);
    background: rgb(23 20 31 / 0.025);
    font-size: 12px;
  }
  .use dt {
    color: var(--ink-3);
  }
  .use dd.soon {
    font-weight: 600;
    color: var(--violet);
  }
  .use dd {
    margin: 2px 0 0;
    font-size: 15px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: var(--ink);
  }
  .mon figcaption {
    padding: 16px;
    border-top: 1px solid var(--line);
    color: var(--ink-2);
  }
  .mon figcaption b {
    margin-right: 4px;
    font-size: 30px;
    font-weight: 800;
    letter-spacing: -0.04em;
    color: var(--ink);
  }
  .next figcaption b {
    background: var(--dusk);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
  }

  /* ——— Close: the headline in the middle of the screen, the fine print at its foot ——— */
  .close {
    justify-content: flex-start;
    padding-bottom: 0;
    padding-inline: clamp(12px, 2vw, 24px);
    scroll-snap-align: end;
  }
  /* The last word: one white card on the paper, a faint dusk light drifting inside it. */
  .cta {
    position: relative;
    isolation: isolate;
    overflow: clip;
    width: 100%;
    max-width: 1180px;
    margin: auto;
    padding: clamp(64px, 10vh, 112px) clamp(20px, 4vw, 48px) 0;
    border-radius: clamp(28px, 4vw, 44px);
    background: rgb(255 255 255 / 0.8);
    color: var(--ink);
    box-shadow: 0 0 0 1px var(--line), 0 50px 100px -50px rgb(124 77 255 / 0.35);
  }
  .cta-sky {
    position: absolute;
    inset: 0;
    z-index: -1;
  }
  .cta-sky i {
    position: absolute;
    border-radius: 50%;
  }
  .c1 {
    left: -10%;
    top: -30%;
    width: 70%;
    aspect-ratio: 1;
    background: radial-gradient(closest-side, #ff4fa3, transparent);
    opacity: 0.12;
    animation: drift 16s ease-in-out infinite alternate;
  }
  .c2 {
    right: -15%;
    bottom: -40%;
    width: 75%;
    aspect-ratio: 1;
    background: radial-gradient(closest-side, #ff9a62, transparent);
    opacity: 0.14;
    animation: drift 19s ease-in-out -7s infinite alternate-reverse;
  }
  .c3 {
    left: 30%;
    top: 20%;
    width: 50%;
    aspect-ratio: 1;
    background: radial-gradient(closest-side, #7c4dff, transparent);
    opacity: 0.14;
    animation: drift 22s ease-in-out -3s infinite alternate;
  }
  .cta-sky .cdots {
    inset: 0;
    border-radius: 0;
    background-image: radial-gradient(rgb(23 20 31 / 0.08) 1px, transparent 1.2px);
    background-size: 24px 24px;
    -webkit-mask-image: radial-gradient(ellipse 60% 55% at 50% 40%, #000, transparent);
    mask-image: radial-gradient(ellipse 60% 55% at 50% 40%, #000, transparent);
  }
  .cta-k {
    display: inline-block;
    margin: 0 0 22px;
    padding: 6px 14px;
    border-radius: 999px;
    background: rgb(255 255 255 / 0.7);
    box-shadow: 0 0 0 1px var(--line);
    font-size: 14px;
    font-weight: 600;
    color: var(--violet);
  }
  .cta h2 {
    font-size: clamp(48px, 7vw, 96px);
  }
  .cta-sub {
    max-width: 34ch;
    margin: 22px auto 0;
    font-size: clamp(18px, 1.6vw, 21px);
    line-height: 1.45;
    color: var(--ink-2);
  }
  /* The terms note under each Download (the terms say downloading is agreeing). */
  .agree {
    margin: 10px 0 0;
    font-size: 12px;
    color: var(--ink-3);
  }
  .agree a {
    color: inherit;
    text-decoration: underline;
    text-decoration-color: rgb(23 20 31 / 0.25);
    text-underline-offset: 3px;
  }
  .agree a:hover {
    color: var(--violet);
    text-decoration-color: currentColor;
  }
  .club {
    margin: 22px 0 0;
    font-size: 14px;
    font-weight: 600;
    color: var(--ink-3);
  }
  /* Privacy: one panel, four cells split by hairlines, like the home page's comparisons. */
  /* Why switch: one panel, three measured wins split by hairlines, the move underneath. */
  .switch {
    width: 100%;
    max-width: 1180px;
    margin: 64px auto 0;
    display: grid;
    gap: 1px;
    background: var(--line);
    border-radius: 28px;
    overflow: hidden;
    box-shadow: 0 0 0 1px var(--line), 0 40px 80px -50px rgb(124 77 255 / 0.35);
    text-align: left;
  }
  .wins {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 1px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .wins li {
    display: grid;
    align-content: start;
    gap: 4px;
    padding: 32px 32px 30px;
    background: rgb(255 255 255 / 0.85);
  }
  .wins b {
    font-size: clamp(44px, 5vw, 64px);
    font-weight: 800;
    line-height: 1;
    letter-spacing: -0.045em;
  }
  .wins strong {
    margin-top: 8px;
    font-size: 18px;
    font-weight: 700;
    letter-spacing: -0.01em;
  }
  .wins span:not(.grad) {
    font-size: 14.5px;
    line-height: 1.45;
    color: var(--ink-2);
  }
  .move {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24px;
    padding: 24px 24px 24px 32px;
    background: #fff;
  }
  .move p {
    margin: 0;
    max-width: 62ch;
    font-size: 16px;
    line-height: 1.5;
    color: var(--ink-2);
  }
  .move p b { color: var(--ink); }
  .move .btn { flex: none; }
  @media (max-width: 820px) {
    .wins { grid-template-columns: 1fr; }
    .move { flex-direction: column; align-items: flex-start; padding: 24px; }
  }
  /* Questions: the heading on the left, the answers as soft cards on the right; the open one lifts. */
  .faq-wrap {
    /* Inside the card, under the download, on the same background; a short line fading at both ends between them. */
    position: relative;
    margin: clamp(56px, 9vh, 88px) 0 0;
    padding: clamp(56px, 9vh, 88px) clamp(4px, 3vw, 40px) clamp(48px, 8vh, 80px);
    display: grid;
    grid-template-columns: 1fr 1.7fr;
    gap: clamp(32px, 5vw, 72px);
    align-items: start;
    text-align: left;
  }
  .faq-wrap::before {
    content: "";
    position: absolute;
    top: 0;
    left: 50%;
    width: min(560px, 80%);
    height: 1px;
    translate: -50% 0;
    background: linear-gradient(90deg, transparent, var(--line) 30%, var(--line) 70%, transparent);
  }
  .faq-side {
    position: sticky;
    top: 32px;
  }
  .cta .faq-h {
    margin: 0;
    font-size: clamp(32px, 3.2vw, 44px);
    font-weight: 800;
    line-height: 1.05;
    letter-spacing: -0.04em;
  }
  .faq-sub {
    margin: 16px 0 0;
    max-width: 28ch;
    font-size: 17px;
    line-height: 1.5;
    color: var(--ink-2);
  }
  .faq-ask {
    display: inline-block;
    margin-top: 14px;
    font-size: 15px;
    font-weight: 650;
    color: var(--violet);
  }
  .faq-ask:hover { text-decoration: underline; text-underline-offset: 3px; }
  .faq {
    display: grid;
    gap: 10px;
  }
  @media (max-width: 820px) {
    .faq-wrap { grid-template-columns: 1fr; }
    .faq-side { position: static; text-align: center; }
    .faq-sub { margin-inline: auto; }
  }
  .qa {
    border-radius: 20px;
    background: rgb(23 20 31 / 0.025);
    box-shadow: 0 0 0 1px var(--line);
    transition: background 0.3s ease, box-shadow 0.4s var(--ease), translate 0.4s var(--ease);
  }
  .qa:hover {
    background: rgb(23 20 31 / 0.045);
  }
  .qa.open {
    background: #fff;
    box-shadow: 0 0 0 1px color-mix(in srgb, var(--violet) 22%, transparent), 0 24px 48px -28px rgb(124 77 255 / 0.35);
  }
  .qa button {
    display: flex;
    align-items: center;
    gap: 16px;
    width: 100%;
    padding: 20px 20px 20px 24px;
    border: 0;
    background: none;
    font: inherit;
    font-size: 17px;
    font-weight: 650;
    letter-spacing: -0.01em;
    text-align: left;
    color: var(--ink);
    cursor: pointer;
  }
  .qt { flex: 1; }
  .no {
    font-size: 13px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: var(--ink-3);
    transition: color 0.3s ease;
  }
  .qa.open .no { color: var(--violet); }
  .qa button:focus-visible {
    outline: 2px solid var(--violet);
    outline-offset: -4px;
    border-radius: 20px;
  }
  /* A plus that turns into a minus. */
  .qa button i {
    position: relative;
    flex: none;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: rgb(23 20 31 / 0.05);
    transition: background 0.25s ease, rotate 0.4s var(--ease);
  }
  .qa button i::before,
  .qa button i::after {
    content: "";
    position: absolute;
    top: 50%;
    left: 50%;
    width: 11px;
    height: 2px;
    border-radius: 1px;
    background: var(--ink-2);
    translate: -50% -50%;
    transition: rotate 0.4s var(--ease), opacity 0.3s ease, background 0.25s ease;
  }
  .qa button i::after { rotate: 90deg; }
  .qa.open button i {
    background: color-mix(in srgb, var(--violet) 12%, transparent);
    rotate: 180deg;
  }
  .qa.open button i::before { background: var(--violet); }
  .qa.open button i::after { opacity: 0; }
  /* The answer slides open: its row grows from 0fr to 1fr while the text fades and rises in. */
  .ans {
    display: grid;
    grid-template-rows: 0fr;
    transition: grid-template-rows 0.45s var(--ease);
  }
  .qa.open .ans { grid-template-rows: 1fr; }
  .ans > div { overflow: hidden; }
  .ans p {
    margin: -6px 0 0;
    padding: 0 64px 22px 56px;
    font-size: 16px;
    line-height: 1.55;
    color: var(--ink-2);
    opacity: 0;
    translate: 0 -6px;
    transition: opacity 0.3s ease, translate 0.45s var(--ease);
  }
  .qa.open .ans p {
    opacity: 1;
    translate: 0;
    transition-delay: 0.08s;
  }
  @media (prefers-reduced-motion: reduce) {
    .ans, .ans p, .qa button i { transition: none; }
  }
  @media (max-width: 520px) {
    .qa button { padding: 18px 16px 18px 18px; font-size: 16px; gap: 12px; }
    .ans p { padding: 0 18px 18px 18px; }
  }
  .priv {
    width: 100%;
    max-width: 1180px;
    margin: 0 auto;
    padding: 0;
    list-style: none;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 1px;
    background: var(--line);
    border-radius: 28px;
    overflow: hidden;
    box-shadow: 0 0 0 1px var(--line), 0 40px 80px -50px rgb(23 20 31 / 0.3);
    text-align: left;
  }
  .priv li {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 28px 26px 30px;
    background: rgb(255 255 255 / 0.82);
  }
  .priv svg {
    width: 26px;
    height: 26px;
    margin-bottom: 10px;
    fill: none;
    stroke: var(--violet);
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .priv b {
    font-size: clamp(19px, 1.6vw, 22px);
    font-weight: 800;
    letter-spacing: -0.03em;
  }
  .priv span {
    font-size: 15px;
    line-height: 1.5;
    color: var(--ink-2);
  }
  .policy {
    align-self: center;
    margin-top: 28px;
    font-size: 15px;
    font-weight: 600;
    color: var(--violet);
  }
  .policy:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  @media (max-width: 1000px) {
    .priv { grid-template-columns: repeat(2, 1fr); }
  }
  @media (max-width: 520px) {
    .priv { grid-template-columns: 1fr; }
  }

  /* Scroll hint, bottom right: small text beside a thin track with a dot gliding down it. */
  .more {
    position: fixed;
    right: clamp(16px, 3vw, 32px);
    bottom: clamp(16px, 3vw, 32px);
    z-index: 20;
    display: flex;
    align-items: center;
    gap: 12px;
    margin: 0;
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.01em;
    color: var(--ink-3);
    pointer-events: none;
    opacity: 0;
    translate: 0 8px;
    transition: opacity 0.5s ease, translate 0.6s var(--ease);
  }
  .more.show {
    opacity: 1;
    translate: 0 0;
    transition-delay: 0.8s; /* after the hero has settled in */
  }
  .more i {
    position: relative;
    width: 1.5px;
    height: 36px;
    border-radius: 1px;
    background: var(--line);
    overflow: hidden;
  }
  .more i::after {
    content: "";
    position: absolute;
    left: 0;
    width: 100%;
    height: 12px;
    border-radius: 1px;
    background: var(--violet);
    animation: glide-down 1.8s var(--ease) infinite;
  }
  @keyframes glide-down {
    from { top: -12px; }
    to { top: 36px; }
  }

  /* Scroll arrivals. */
  .v1 :global(.rise) {
    opacity: 0;
    translate: 0 24px;
    transition: opacity 1s var(--ease), translate 1.1s var(--ease);
  }
  .v1 :global(.rise.in) {
    opacity: 1;
    translate: 0 0;
  }

  @media (max-width: 1100px) {
    .mons { grid-template-columns: 1fr; max-width: 560px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .aura i,
    .cta-sky i,
    .proof,
    .more i::after,
    .hero-in > * { animation: none; }
    .v1 :global(.rise) { opacity: 1; translate: none; transition: none; }
    :global(html:has(.v1)) { scroll-behavior: auto; }
  }
</style>
