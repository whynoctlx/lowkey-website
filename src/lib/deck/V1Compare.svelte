<!-- The home page's Lowkey vs Spotify: eight cards, each a tiny side-by-side you get without reading. Spotify's half is grey and
     a little sad, Lowkey's is the same thing done right, moving where it matters. Claims from the lowkey-rs README. -->
<script lang="ts">
  // "spotify": Lowkey vs Spotify. "old": Lowkey 1.0 (the Rust rewrite) vs Lowkey 0.x (Tauri + Svelte), the home page's note on what's next.
  let { set = "spotify" }: { set?: "spotify" | "old" } = $props();
  const C = ["#9f8fc2", "#c99a8f", "#8fae9c", "#8e9bbd", "#c9ad80", "#c79aa8"];
  // 0.x's processes and this one's (the main page's benchmark, without the webview's three WebKit ones).
  const OLD_PROCS = ["Lowkey", "WebKit.WebContent", "WebKit.GPU", "WebKit.Networking", "soloist", "crashpad"];
  const NEW_PROCS = ["Lowkey", "soloist", "crashpad"];
</script>

{#if set === "old"}
<ul class="cmp">
  <!-- Under the hood: four layers become one -->
  <li class="cc rise">
    <div class="vis">
      <div class="half them">
        <span class="who">Lowkey 0.x</span>
        <span class="layers">{#each ["Svelte", "WebKit", "Tauri", "Rust"] as l (l)}<b>{l}</b>{/each}</span>
      </div>
      <div class="half us">
        <span class="who">1.0 · soon</span>
        <span class="layers one"><b>Rust</b></span>
      </div>
    </div>
    <p class="k">Under the hood</p>
    <b class="now">One layer, not four</b>
  </li>

  <!-- Drawn by: a web view vs the GPU -->
  <li class="cc rise">
    <div class="vis">
      <div class="half them">
        <span class="who">Lowkey 0.x</span>
        <span class="webview"><span class="url">index.html</span><em></em><em class="s"></em></span>
      </div>
      <div class="half us">
        <span class="who">1.0 · soon</span>
        <span class="chip"><svg viewBox="0 0 24 24"><path d="M7 7h10v10H7zM9.5 3v4M14.5 3v4M9.5 17v4M14.5 17v4M3 9.5h4M3 14.5h4M17 9.5h4M17 14.5h4" /></svg>GPU</span>
      </div>
    </div>
    <p class="k">Drawn by</p>
    <b class="now">Your GPU, natively</b>
  </li>

  <!-- JavaScript -->
  <li class="cc rise">
    <div class="vis">
      <div class="half them">
        <span class="who">Lowkey 0.x</span>
        <span class="code">{#each [70, 52, 84, 40, 66] as w, i (i)}<em style:width="{w}%"></em>{/each}</span>
      </div>
      <div class="half us">
        <span class="who">1.0 · soon</span>
        <span class="zero">0</span>
        <small class="with">lines of JavaScript</small>
      </div>
    </div>
    <p class="k">JavaScript</p>
    <b class="now">None left</b>
  </li>

  <!-- Processes -->
  <li class="cc rise">
    <div class="vis">
      <div class="half them">
        <span class="who">Lowkey 0.x</span>
        <span class="procs">{#each OLD_PROCS as p (p)}<i class:web={p.startsWith("WebKit")}></i>{/each}</span>
        <small class="cnt">6 processes</small>
      </div>
      <div class="half us">
        <span class="who">1.0 · soon</span>
        <span class="procs">{#each NEW_PROCS as p (p)}<i></i>{/each}</span>
        <small class="cnt">3 processes</small>
      </div>
    </div>
    <p class="k">Processes</p>
    <b class="now">Half as many</b>
  </li>
</ul>
{:else}
<ul class="cmp">
  <!-- Home -->
  <li class="cc rise">
    <div class="vis">
      <div class="half them">
        <span class="who">Spotify</span>
        <span class="promo"><b>Podcast for you</b><small>Sponsored</small></span>
        <span class="promo dim"><b>Try audiobooks</b></span>
      </div>
      <div class="half us">
        <span class="who">Lowkey</span>
        <span class="grid4">{#each C.slice(0, 4) as c (c)}<i style:background={c}></i>{/each}</span>
      </div>
    </div>
    <p class="k">Home</p>
    <b class="now">Just your music</b>
    <p class="d">Spotify’s Home pushes podcasts, audiobooks and promos. Lowkey’s shows only your own music.</p>
  </li>

  <!-- Long titles -->
  <li class="cc rise">
    <div class="vis">
      <div class="half them">
        <span class="who">Spotify</span>
        <span class="title cut">Somewhere Between Two Cities (Live)</span>
      </div>
      <div class="half us">
        <span class="who">Lowkey</span>
        <span class="title clip"><span class="glide">Somewhere Between Two Cities (Live)</span></span>
      </div>
    </div>
    <p class="k">Long song names</p>
    <b class="now">Read the whole title</b>
    <p class="d">Spotify cuts long names off with “…”. Lowkey slides the text so you can read all of it.</p>
  </li>

  <!-- Card rows -->
  <li class="cc rise">
    <div class="vis">
      <div class="half them">
        <span class="who">Spotify</span>
        <span class="row3">{#each C.slice(0, 3) as c (c)}<i style:background={c}></i>{/each}</span>
        <span class="more">Show all</span>
      </div>
      <div class="half us">
        <span class="who">Lowkey</span>
        <span class="grid6">{#each C as c (c)}<i style:background={c}></i>{/each}</span>
      </div>
    </div>
    <p class="k">Rows of covers</p>
    <b class="now">No “Show all”</b>
    <p class="d">Spotify shows a few covers and hides the rest behind a button. Lowkey fills the space with all of them.</p>
  </li>

  <!-- Animations -->
  <li class="cc rise">
    <div class="vis">
      <div class="half them">
        <span class="who">Spotify</span>
        <span class="slide jitter">{#each C.slice(0, 3) as c (c)}<i style:background={c}></i>{/each}</span>
      </div>
      <div class="half us">
        <span class="who">Lowkey</span>
        <span class="slide smooth">{#each C.slice(0, 3) as c (c)}<i style:background={c}></i>{/each}</span>
      </div>
    </div>
    <p class="k">Animations</p>
    <b class="now">Smooth, not jumpy</b>
    <p class="d">When you resize the window, Spotify’s covers jump into place. In Lowkey they glide.</p>
  </li>

  <!-- Pages -->
  <li class="cc rise">
    <div class="vis">
      <div class="half them">
        <span class="who">Spotify</span>
        <span class="spin"></span>
      </div>
      <div class="half us">
        <span class="who">Lowkey</span>
        <span class="page"><i style:background={C[0]}></i><em></em><em class="s"></em></span>
        <svg class="cursor" viewBox="0 0 24 24"><path d="M5 3v16l4.5-4.5 3 6 2.5-1.2-3-5.8H18z" /></svg>
      </div>
    </div>
    <p class="k">Opening a page <span class="in1">In 1.0</span></p>
    <b class="now">Open, no waiting</b>
    <p class="d">Spotify starts loading a page when you click. Lowkey starts as soon as you point at it, so it’s there when you click.</p>
  </li>

  <!-- Start -->
  <li class="cc rise">
    <div class="vis">
      <div class="half them">
        <span class="who">Spotify</span>
        <span class="bar slow"><span></span></span>
      </div>
      <div class="half us">
        <span class="who">Lowkey</span>
        <span class="ready"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7" /></svg>Ready</span>
      </div>
    </div>
    <p class="k">Starting the app <span class="in1">In 1.0</span></p>
    <b class="now">Ready right away</b>
    <p class="d">Spotify takes a while to load when you open it. Lowkey is ready to play the moment it opens.</p>
  </li>

  <!-- Look -->
  <li class="cc rise">
    <div class="vis">
      <div class="half them">
        <span class="who">Spotify</span>
        <span class="sw"><i style:background="#2a2a2e"></i></span>
      </div>
      <div class="half us">
        <span class="who">Lowkey</span>
        <span class="sw many">{#each ["#9b5de5", "#2f7cf6", "#0fa3a3", "#2fa84f", "#e0a100", "#e0427f"] as c (c)}<i style:background={c}></i>{/each}</span>
      </div>
    </div>
    <p class="k">Look</p>
    <b class="now">Make it yours</b>
    <p class="d">Spotify has one look. Lowkey has light and dark palettes, any accent colour and see-through glass.</p>
  </li>

  <!-- Price: Lowkey alone. It needs Premium, so there's no Spotify side to set it against. -->
  <li class="cc rise">
    <div class="vis solo">
      <div class="half us">
        <span class="who">Lowkey</span>
        <span class="zero">€0</span>
        <small class="with">with your Spotify Premium</small>
      </div>
    </div>
    <p class="k">Price</p>
    <b class="now">Free, forever</b>
    <p class="d">Lowkey costs nothing. All you need is the Spotify Premium you already have.</p>
  </li>
</ul>
{/if}

<style>
  /* One panel cut into cells by hairlines (the gap shows the line colour), like the hero's three reasons. */
  .cmp {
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
  .cc {
    display: flex;
    flex-direction: column;
    padding: 24px 24px 22px;
    background: rgb(255 255 255 / 0.82);
    transition: background 0.3s ease, opacity 1s var(--ease), translate 1.1s var(--ease) !important;
  }
  .cc:hover {
    background: #fff;
  }
  .cc:nth-child(n + 2) { transition-delay: 60ms !important; }
  .cc:nth-child(n + 3) { transition-delay: 120ms !important; }
  .cc:nth-child(n + 4) { transition-delay: 180ms !important; }

  /* Words first, then the picture: Spotify's side faded to grey, Lowkey's in colour on a faint violet light. */
  .vis {
    order: 3;
    display: grid;
    grid-template-columns: 1fr 1fr;
    height: 136px;
    /* Pinned to the card's foot, so the drawings line up whatever the length of the text above. */
    margin-top: auto;
    padding-top: 20px;
    box-sizing: content-box;
  }
  .half {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 24px 10px 6px;
    min-width: 0;
    overflow: hidden;
    font-size: 11px;
  }
  .them {
    color: #8f889c;
    filter: grayscale(1);
    opacity: 0.6;
    border-right: 1px dashed var(--line);
  }
  .us {
    color: var(--ink);
    background: radial-gradient(closest-side, rgb(124 77 255 / 0.09), transparent);
  }
  .who {
    position: absolute;
    top: 0;
    left: 50%;
    translate: -50% 0;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }
  .us .who {
    color: var(--violet);
  }
  .half i {
    display: block;
    border-radius: 5px;
  }

  .k {
    margin: 0;
    font-size: 13px;
    font-weight: 600;
    color: var(--violet);
  }
  /* One plain sentence: what Spotify does, what Lowkey does instead. */
  .d {
    margin: 8px 0 0;
    font-size: 14.5px;
    line-height: 1.45;
    color: var(--ink-2, #5c566a);
  }
  .now {
    margin: 4px 0 0;
    font-size: clamp(20px, 1.8vw, 24px);
    font-weight: 800;
    line-height: 1.1;
    letter-spacing: -0.03em;
  }

  /* Home: promos vs covers. */
  .promo {
    width: 100%;
    padding: 6px 8px;
    border-radius: 8px;
    background: #e2e0e6;
    display: flex;
    flex-direction: column;
  }
  .promo b { font-weight: 600; font-size: 10px; }
  .promo small { font-size: 8px; opacity: 0.7; }
  .promo.dim { opacity: 0.6; }
  .grid4 {
    display: grid;
    grid-template-columns: repeat(2, 34px);
    gap: 6px;
  }
  .grid4 i { height: 34px; box-shadow: 0 6px 12px -6px rgb(23 20 31 / 0.4); }

  /* Long titles: cut vs gliding. */
  .title {
    width: 100%;
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
  }
  .cut {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .clip {
    overflow: hidden;
  }
  .glide {
    display: inline-block;
    animation: glide 6s ease-in-out infinite;
  }
  @keyframes glide {
    0%, 15% { translate: 0; }
    50%, 65% { translate: calc(-100% + 110px); }
    100% { translate: 0; }
  }

  /* Card rows: one row and "Show all" vs everything. */
  .row3 {
    display: flex;
    gap: 5px;
  }
  .row3 i { width: 26px; height: 26px; }
  .more {
    font-size: 9px;
    font-weight: 600;
    text-decoration: underline;
  }
  .grid6 {
    display: grid;
    grid-template-columns: repeat(3, 26px);
    gap: 5px;
  }
  .grid6 i { height: 26px; box-shadow: 0 6px 12px -6px rgb(23 20 31 / 0.4); }

  /* Resizing: steps that stutter vs a glide. */
  .slide {
    display: flex;
    gap: 5px;
  }
  .slide i { width: 24px; height: 24px; }
  .jitter { animation: jitter 2.4s steps(4) infinite; }
  .smooth { animation: smooth 2.4s cubic-bezier(0.45, 0, 0.55, 1) infinite; }
  @keyframes jitter {
    0%, 100% { translate: -10px 0; }
    50% { translate: 12px 0; }
  }
  @keyframes smooth {
    0%, 100% { translate: -12px 0; }
    50% { translate: 12px 0; }
  }

  /* Opening a page: a spinner vs a page already there under the pointer. */
  .spin {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    border: 2.5px solid #d6d3db;
    border-top-color: #8f889c;
    animation: spin 0.9s linear infinite;
  }
  @keyframes spin { to { rotate: 1turn; } }
  .page {
    display: grid;
    grid-template-columns: 30px 1fr;
    grid-template-rows: auto auto;
    align-items: center;
    column-gap: 7px;
    row-gap: 4px;
    width: 100%;
    padding: 8px;
    border-radius: 9px;
    background: #fff;
    box-shadow: 0 8px 18px -10px rgb(23 20 31 / 0.35);
  }
  .page i { grid-row: span 2; height: 30px; }
  .page em { height: 5px; border-radius: 3px; background: #d8d2e6; }
  .page em.s { width: 60%; background: #ebe6f3; }
  .cursor {
    position: absolute;
    right: 18px;
    bottom: 16px;
    width: 16px;
    height: 16px;
    fill: var(--ink);
    stroke: #fff;
    stroke-width: 1.4;
    stroke-linejoin: round;
  }

  /* Cold start: a slow bar vs ready. */
  .bar {
    width: 80%;
    height: 6px;
    border-radius: 3px;
    background: #e2e0e6;
    overflow: hidden;
  }
  .bar span {
    display: block;
    height: 100%;
    background: #a9a3b3;
    animation: load 3.5s ease-in-out infinite;
  }
  @keyframes load {
    from { width: 5%; }
    to { width: 70%; }
  }
  .ready {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    border-radius: 999px;
    background: #fff;
    box-shadow: 0 8px 18px -10px rgb(23 20 31 / 0.35);
    font-size: 12px;
    font-weight: 700;
  }
  .ready svg {
    width: 14px;
    height: 14px;
    fill: none;
    stroke: #2fa84f;
    stroke-width: 2.6;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  /* Appearance: one look vs the app's accent swatches. */
  .sw {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 6px;
    max-width: 90px;
  }
  .sw i { width: 22px; height: 22px; border-radius: 50%; }
  .sw.many i { box-shadow: 0 0 0 2px #fff, 0 4px 8px -4px rgb(23 20 31 / 0.4); }

  /* Price. */
  .vis.solo {
    grid-template-columns: 1fr;
  }
  .with {
    font-size: 11px;
    font-weight: 500;
    color: var(--ink-3);
  }
  .zero {
    font-size: 40px;
    font-weight: 800;
    letter-spacing: -0.05em;
    line-height: 1;
  }

  /* 0.x vs now. */
  .layers {
    display: flex;
    flex-direction: column;
    gap: 4px;
    width: 74%;
  }
  .layers b {
    padding: 3px 0;
    border-radius: 6px;
    background: #e2e0e6;
    font-size: 10px;
    font-weight: 600;
    text-align: center;
  }
  .layers.one b {
    padding: 14px 0;
    font-size: 15px;
    font-weight: 800;
    color: #fff;
    background: linear-gradient(135deg, #8b5cf6, #b18cff);
    box-shadow: 0 12px 24px -10px rgb(124 77 255 / 0.6);
  }
  .webview {
    width: 90%;
    padding: 6px;
    border-radius: 8px;
    background: #e2e0e6;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .url {
    padding: 2px 6px;
    border-radius: 4px;
    background: #f1f0f2;
    font-size: 8px;
    font-family: ui-monospace, monospace;
  }
  .webview em,
  .code em {
    display: block;
    height: 5px;
    border-radius: 3px;
    background: #cfccd6;
  }
  .webview em.s { width: 60%; }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 8px 14px;
    border-radius: 12px;
    background: #fff;
    box-shadow: 0 0 0 1px rgb(124 77 255 / 0.25), 0 10px 24px -8px rgb(124 77 255 / 0.5);
    font-size: 15px;
    font-weight: 800;
    color: var(--violet);
  }
  .chip svg {
    width: 18px;
    height: 18px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .code {
    display: flex;
    flex-direction: column;
    gap: 5px;
    width: 80%;
    font-family: ui-monospace, monospace;
  }
  .procs {
    display: grid;
    grid-template-columns: repeat(3, 18px);
    gap: 6px;
  }
  .procs i {
    height: 18px;
    border-radius: 5px;
    background: linear-gradient(135deg, #b18cff, #8b5cf6);
    box-shadow: 0 6px 12px -6px rgb(124 77 255 / 0.6);
  }
  .them .procs i {
    background: #cfccd6;
    box-shadow: none;
  }
  .them .procs i.web {
    background: #b7b2c0;
  }
  .cnt {
    font-size: 10px;
    font-weight: 600;
  }

  @media (max-width: 1000px) {
    .cmp { grid-template-columns: repeat(2, 1fr); }
  }
  @media (max-width: 520px) {
    .cmp { grid-template-columns: 1fr; }
  }
  @media (prefers-reduced-motion: reduce) {
    .glide, .jitter, .smooth, .spin, .bar span { animation: none; }
  }
  /* Claims only Lowkey 1.0 makes good on: today's download is 0.x. */
  .in1 {
    margin-left: 6px;
    padding: 1px 7px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--violet, #7c4dff) 12%, transparent);
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0;
    text-transform: none;
    color: var(--violet, #7c4dff);
    vertical-align: 1px;
  }
</style>
