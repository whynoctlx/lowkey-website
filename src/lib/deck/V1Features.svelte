<!-- The home page's feature grid: softly tinted cards, a tag, a line of copy and a small drawing of the app (plain HTML, no Svelte app). -->
<script lang="ts">
  // Made-up sleeves: soft mesh gradients (three blooms of colour over a base) with a gentle sheen from the top left.
  const mesh = (a: string, b: string, c: string, base: string) =>
    `linear-gradient(140deg, rgb(255 255 255 / 0.28), transparent 45%), ` +
    `radial-gradient(circle at 22% 24%, ${a}, transparent 58%), ` +
    `radial-gradient(circle at 82% 30%, ${b}, transparent 55%), ` +
    `radial-gradient(circle at 50% 100%, ${c}, transparent 65%), ${base}`;
  const C = {
    quiet: mesh("#ffb38a", "#c4a1ff", "#7c4dff", "#9a7cf0"),
    juno: mesh("#ffe08a", "#ff9e9e", "#ff7a59", "#ffb37a"),
    night: mesh("#7aa2ff", "#c084fc", "#1e1b4b", "#3b3a8f"),
    gym: mesh("#ff8a65", "#ff4d6d", "#2b0f1a", "#7a1f35"),
    marek: mesh("#ffc2e2", "#f472b6", "#9d174d", "#e879a9"),
    hex: mesh("#bbf7d0", "#34d399", "#065f46", "#3fb98a"),
    odd: mesh("#bae6fd", "#60a5fa", "#1e3a8a", "#4f7fd8"),
    daily: mesh("#ffd1e8", "#ff8fc7", "#a855f7", "#f08bc8"),
    discover: mesh("#a5f3fc", "#38bdf8", "#4338ca", "#5b8def"),
    wolke: mesh("#e0e7ff", "#a5b4fc", "#f0abfc", "#c3c8fb"),
    dnb: mesh("#d9f99d", "#4ade80", "#0f766e", "#5cc08a"),
    shift: mesh("#ddd6fe", "#a78bfa", "#312e81", "#8b7fe0"),
    radar: mesh("#fde68a", "#fb923c", "#be185d", "#f6894f"),
  };
  const COVERS = [C.quiet, C.juno, C.night, C.gym, C.daily, C.discover, C.dnb, C.radar];
  // Three of the app's palettes (Settings › Appearance), the playing row marked by the sidebar's dot.
  const THEMES = [
    { name: "Studio", cls: "t-white" },
    { name: "Catppuccin", cls: "t-mocha" },
    { name: "Mint", cls: "t-mint" },
  ];
  // Sidebar rows as the app writes them: a tag chip before the name, "Playlist · n songs" or "Artist" under it.
  const ROWS = [
    { tag: "Night", name: "Late Drive", line: "Playlist · 6 songs", c: C.night },
    { name: "Marek Dunaj", line: "Artist", c: C.marek, round: true },
    { tag: "Gym", name: "Heavy", line: "Playlist · 7 songs", c: C.gym, plays: true },
  ];
  // Glyphs, 24px stroke paths.
  const G = {
    home: "M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4v-5h-6v5H5a1 1 0 0 1-1-1z",
    heart: "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z",
    clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.5V12l3 2",
    plus: "M12 5v14M5 12h14",
    shuffle: "M4 7h3.5c2 0 3.2 1 4.5 3l1 2c1.3 2 2.5 3 4.5 3H20M17 12.5l3 2.5-3 2.5M4 17h3.5c1.2 0 2-.4 2.8-1.1M20 7h-2.5c-1.2 0-2 .4-2.8 1.1M17 4.5 20 7l-3 2.5",
    play: "M8 5.5v13l11-6.5z",
    sort: "M7 5v14m0 0-3-3m3 3 3-3M13 7h7M13 12h5M13 17h3",
    updown: "m8 9 4-4 4 4M8 15l4 4 4-4",
    back5: "M5 12a7 7 0 1 0 2-5M5 4v4h4",
    fwd5: "M19 12a7 7 0 1 1-2-5M19 4v4h-4",
    folder: "M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z",
    chevron: "m8 10 4 4 4-4",
    pin: "M9 4h6l-1 5 3 3H7l3-3zM12 15v5",
    check: "m8 12.5 2.8 2.8L16.5 9.5",
    cursor: "M6 3.5v15.5l4.2-4.1 2.7 6 2.6-1.2-2.7-5.9h5.8z",
    prev: "M6 6v12M18 6l-9 6 9 6z",
    next: "M18 6v12M6 6l9 6-9 6z",
    pause: "M8 5h3v14H8zM13 5h3v14h-3z",
    vol: "M4 9.5h3.5L12 6v12l-4.5-3.5H4zM15.5 9a4 4 0 0 1 0 6",
    search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4",
  };

  // Motion card: covers trading places at the app's Settings › Appearance › Animation length (0–200 ms, eases in and
  // out). Real milliseconds, so it's what the app does; the pills set it here too.
  // Glass card: try the real Transparency setting here.
  let glass = $state(64);
  const SPEEDS = [["Off", 0], ["Quick", 100], ["Smooth", 200]] as const;
  let speed = $state(200);
  let order = $state([0, 1, 2, 3, 4]);
  let up = $state<number[]>([]);
  $effect(() => {
    const t = setInterval(() => {
      const o = [...order];
      const a = Math.floor(Math.random() * 5);
      const b = (a + 1 + Math.floor(Math.random() * 4)) % 5;
      [o[a], o[b]] = [o[b], o[a]];
      up = [o[a], o[b]];
      order = o;
      setTimeout(() => (up = []), speed + 120);
    }, 1500);
    return () => clearInterval(t);
  });
</script>

<section class="feat" aria-labelledby="feat-title">
  <p class="eyebrow">Lowkey vs Spotify, every day</p>
  <h2 id="feat-title">Built for how you<br />actually listen.</h2>

  <div class="grid">
    <!-- Themes -->
    <article class="card violet w3 rise">
      <h3 class="tag">Themes</h3>
      <p>Six light and six dark palettes, and any accent you like or the playing cover’s own colour.</p>
      <div class="art">
        <div class="sides">
          {#each THEMES as t (t.name)}
            <div class="sb {t.cls}">
              <span class="sb-top"><span class="lights"><i></i><i></i><i></i></span><b class="pal">{t.name}</b></span>
              {@render quick()}
              {#each ROWS as r (r.name)}{@render row(r)}{/each}
            </div>
          {/each}
        </div>
      </div>
    </article>

    <!-- Marquee: the album's tracklist, the playing song's long title gliding -->
    <article class="card peach w2 rise">
      <h3 class="tag">Nothing cut off</h3>
      <p>Where Spotify trims long titles with “…”, Lowkey glides the text so you can read all of it.</p>
      <div class="art">
        <div class="pg t-white tracks">
          <span class="sort">Sort songs by<span class="pick">Track order<svg viewBox="0 0 24 24"><path d={G.updown} /></svg></span></span>
          <span class="tr plays">
            <span class="n"><span class="eq"><i></i><i></i><i></i><i></i></span></span>
            <span class="ln"><b class="clip"><span class="glide">Somewhere Between Two Cities (Live at the Harbour, 2019)</span></b><small>The Quiet Hours</small></span>
            <span class="d">4:11</span>
          </span>
          {#each [["Night Clouds", "4:39", true], ["Quiet Tides", "4:17", false], ["Cold Engines", "4:20", false]] as [n, d, liked], i (n)}
            <span class="tr">
              <span class="n">{i + 2}</span>
              <span class="ln"><b class="liked">{n}{#if liked}<svg class="ok" viewBox="0 0 24 24"><path d={G.check} /></svg>{/if}</b><small>The Quiet Hours</small></span>
              <span class="d">{d}</span>
            </span>
          {/each}
        </div>
      </div>
    </article>

    <!-- Library: the sidebar with pins, a folder's section and a playlist held mid-drag -->
    <article class="card mint w2 rise">
      <h3 class="tag">Library</h3>
      <p>Pins, folders and drag to reorder. Drop a playlist on a folder and it moves in Spotify too.</p>
      <div class="art">
        <div class="sb t-white lib">
          {@render quick()}
          {@render row({ tag: "Night", name: "Late Drive", line: "Playlist · 6 songs", c: C.night, pin: true })}
          {@render row({ name: "Hex Arlo", line: "Artist", c: C.hex, round: true, pin: true })}
          <span class="hd">Rotation</span>
          {@render row({ tag: "Gym", name: "Heavy", line: "Playlist · 7 songs", c: C.gym })}
          {@render row({ name: "Night Shift", line: "Playlist · 7 songs", c: C.shift, held: true })}
          {@render row({ tag: "Metal", name: "Rotation", line: "Playlist · 7 songs", c: C.gym })}
        </div>
      </div>
    </article>

    <!-- Player: an album page with the floating player over its foot -->
    <article class="card sky w3 rise">
      <h3 class="tag">Player</h3>
      <p>Docked under the page, or a frosted capsule floating over it, with the queue, shuffle and repeat a click away.</p>
      <div class="art">
        <div class="win t-white" style:--wash="#ffeedd">
          <span class="lights"><i></i><i></i><i></i></span>
          <div class="album">
            <i class="hero-c" style:background={C.juno}></i>
            <span class="ln"><b>Afterglow Season</b><small>Album · <em>Juno Park</em> · 2020 · 6 songs</small></span>
            <span class="acts">
              <span class="rb"><svg viewBox="0 0 24 24"><path d={G.plus} /></svg></span>
              <span class="rb"><svg viewBox="0 0 24 24"><path d={G.shuffle} /></svg></span>
              <span class="rb go"><svg viewBox="0 0 24 24"><path d={G.play} /></svg></span>
            </span>
          </div>
          <span class="tr"><span class="n">1</span><span class="ln"><b>Neon Gardens</b><small>Juno Park</small></span><span class="d">4:18</span></span>
          <span class="tr plays"><span class="n"><span class="eq"><i></i><i></i><i></i><i></i></span></span><span class="ln"><b>Slow Echoes</b><small>Juno Park</small></span><span class="d">2:36</span></span>
          <div class="capsule">
            <span class="np"><i style:background={C.juno}></i><span class="ln"><b>Slow Echoes</b><small>Juno Park</small></span></span>
            <span class="mid">
              <span class="tp">
                <svg class="o" viewBox="0 0 24 24"><path d={G.back5} /></svg>
                <svg viewBox="0 0 24 24"><path d={G.prev} /></svg>
                <svg class="pp" viewBox="0 0 24 24"><path d={G.pause} /></svg>
                <svg viewBox="0 0 24 24"><path d={G.next} /></svg>
                <svg class="o" viewBox="0 0 24 24"><path d={G.fwd5} /></svg>
              </span>
              <span class="line"><span></span></span>
            </span>
            <span class="vol"><span class="eq"><i></i><i></i><i></i><i></i></span><span class="line thin"><span></span></span><svg viewBox="0 0 24 24"><path d={G.vol} /></svg></span>
          </div>
        </div>
      </div>
    </article>

    <!-- Home: the line of the hour, what it shows, the shortcuts -->
    <article class="card butter w3 rise">
      <h3 class="tag">Home</h3>
      <p>Your shortcuts up top, then shelves of what you actually play. No promos, no podcasts you didn’t ask for.</p>
      <div class="art">
        <div class="pg t-white home">
          <b class="quip">Find something for the next hour.</b>
          <span class="show">Show on Home<span class="pick">Everything<svg viewBox="0 0 24 24"><path d={G.updown} /></svg></span></span>
          <div class="shelf-row">
            {#each [["Daily Mix 1", "Mara Vell, Hex Arlo", C.daily], ["Discover Weekly", "Theo Ash, Parallax", C.discover], ["[Night] Late Drive", "", C.night], ["Wolkenbruch", "Kalle Brandt", C.wolke], ["Drum & Bass Mix", "Northbound, Wire & Wake", C.dnb]] as [n, by, c] (n)}
              <span class="tile-c"><i style:background={c}></i><b>{n}</b><small>{by}</small></span>
            {/each}
          </div>
        </div>
      </div>
    </article>

    <!-- Search -->
    <article class="card rose w2 rise">
      <h3 class="tag">Search</h3>
      <p>Results as you type, and any Spotify link you paste opens right in Lowkey.</p>
      <div class="art">
        <div class="pg t-white search">
          <span class="field"><svg viewBox="0 0 24 24"><path d={G.search} /></svg>the qui<span class="caret"></span></span>
          <b class="title">Search</b>
          <small class="for">Results for “the qui”</small>
          <b class="sec">Songs</b>
          <span class="it on"><span class="cv"><span class="eq"><i></i><i></i><i></i><i></i></span></span><span class="ln"><b>Somewhere Between Two Cities</b><small>The Quiet Hours</small></span><span class="d">4:11</span></span>
          <span class="it"><i style:background={C.quiet}></i><span class="ln"><b>Night Clouds</b><small>The Quiet Hours</small></span><span class="d">4:39</span></span>
          <span class="it"><i style:background={C.quiet}></i><span class="ln"><b>Quiet Tides</b><small>The Quiet Hours</small></span><span class="d">4:17</span></span>
        </div>
      </div>
    </article>
    <!-- Glass: the window over a desktop, the Transparency slider under it -->
    <article class="card violet w2 rise">
      <h3 class="tag">Glass</h3>
      <p>Let your desktop show through the sidebar and the page, from clear to solid, tinted by what’s playing.</p>
      <div class="art">
        <div class="glass">
          <div class="desk">
            <div class="gwin t-white" style:--g={glass / 100}>
              <div class="gside">
                <span class="lights"><i></i><i></i><i></i></span>
                {@render quick()}
              </div>
              <div class="gpage">
                <i class="hero-c" style:background={C.quiet}></i>
                <b>Somewhere Between Two Cities</b>
                <small>Album · The Quiet Hours</small>
                <span class="bar"></span><span class="bar short"></span><span class="bar"></span>
              </div>
            </div>
          </div>
          <label class="slider"><b>Transparency</b><input type="range" min="0" max="100" bind:value={glass} style:--v="{glass}%" /><small>{glass} %</small></label>
        </div>
      </div>
    </article>

    <!-- Drag: two ⌥-picked songs on their way to a playlist in the sidebar -->
    <article class="card peach w3 rise">
      <h3 class="tag">Drag and drop</h3>
      <p>Drag songs onto a playlist, into the queue or into a new order. Hold ⌥ to pick several at once.</p>
      <div class="art">
        <div class="drag">
          <div class="sb t-white">
            {@render row({ tag: "Night", name: "Late Drive", line: "Playlist · 6 songs", c: C.night })}
            <span class="drop">{@render row({ name: "Night Shift", line: "Playlist · 7 songs", c: C.shift })}</span>
            {@render row({ tag: "Gym", name: "Heavy", line: "Playlist · 7 songs", c: C.gym })}
          </div>
          <div class="pg t-white tracks">
            <span class="tr"><span class="n">1</span><span class="ln"><b>Neon Gardens</b><small>Juno Park</small></span><span class="d">4:18</span></span>
            <span class="tr picked"><span class="n">2</span><span class="ln"><b>Slow Echoes</b><small>Juno Park</small></span><span class="d">2:36</span></span>
            <span class="tr picked"><span class="n">3</span><span class="ln"><b>Velvet Rooms</b><small>Juno Park</small></span><span class="d">2:45</span></span>
            <span class="tr"><span class="n">4</span><span class="ln"><b>Silver Wires</b><small>Juno Park</small></span><span class="d">3:15</span></span>
          </div>
          <span class="fly">
            <i style:background={C.juno}></i><b>Slow Echoes</b><em>2</em>
            <svg class="arrow" viewBox="0 0 24 24"><path d={G.cursor} /></svg>
          </span>
        </div>
      </div>
    </article>

    <!-- Queue: the queue as it comes back after a restart, and History beside it -->
    <article class="card mint w5 wide rise">
      <div class="wide-copy">
        <h3 class="tag">Queue and history</h3>
        <p>Up next, and Autoplay when it runs out. The queue comes back after you quit, and History keeps what you played, on your Mac only.</p>
      </div>
      <div class="art">
        <div class="qpair">
          <div class="pg t-white q-pg">
            <b class="ph">Queue</b>
            <small class="for">Playing from Afterglow Season</small>
            <b class="sec">Now playing</b>
            <span class="it on"><span class="cv"><span class="eq"><i></i><i></i><i></i><i></i></span></span><span class="ln"><b>Slow Echoes</b><small>Juno Park</small></span></span>
            <b class="sec">Up next</b>
            {#each [["Velvet Rooms", "Juno Park", C.juno], ["Night Clouds", "The Quiet Hours", C.quiet], ["Late Drive", "Hex Arlo", C.night]] as [n, by, c] (n)}
              <span class="it"><i style:background={c}></i><span class="ln"><b>{n}</b><small>{by}</small></span></span>
            {/each}
            <span class="sw"><span>Autoplay <small>Spotify picks</small></span><i class="on"></i></span>
          </div>
          <div class="pg t-white q-pg">
            <b class="ph">History</b>
            <small class="for">Kept on this computer only</small>
            <b class="sec">Today</b>
            {#each [["Neon Gardens", "Juno Park", "18:52", C.juno], ["Cold Engines", "The Quiet Hours", "18:47", C.quiet], ["Heavy", "Odd Hours Crew", "18:40", C.gym], ["Wolkenbruch", "Kalle Brandt", "18:36", C.wolke]] as [n, by, t, c] (n)}
              <span class="it"><i style:background={c}></i><span class="ln"><b>{n}</b><small>{by}</small></span><span class="d">{t}</span></span>
            {/each}
            <span class="sw"><span>Remember the queue <small>After you quit</small></span><i class="on"></i></span>
          </div>
        </div>
      </div>
    </article>

    <!-- Motion: a live sample of the app's animation setting -->
    <article class="card sky w5 motion rise">
      <div class="motion-copy">
        <h3 class="tag">Motion <span class="in1">In 1.0</span></h3>
        <p>Every glide, hover and resize is drawn on the GPU, frame by frame, as smooth as your screen can show. Make it quicker, slower, or switch it off.</p>
      </div>
      <div class="stage">
        <div class="row" aria-hidden="true">
          {#each [0, 1, 2, 3, 4] as c (c)}
            <i class="tile" class:up={up.includes(c)} style:background={COVERS[[0, 1, 2, 6, 5][c]]} style:--x={order.indexOf(c)} style:transition-duration="{speed}ms"></i>
          {/each}
        </div>
        <div class="ctl" role="radiogroup" aria-label="Animation length">
          <span class="ctl-k">Animation length</span>
          <span class="seg">
            {#each SPEEDS as [n, ms] (n)}
              <button type="button" role="radio" aria-checked={speed === ms} class:on={speed === ms} onclick={() => (speed = ms)}>{n}</button>
            {/each}
          </span>
          <span class="ms">{speed} ms</span>
        </div>
      </div>
    </article>
  </div>
</section>

{#snippet quick()}
  <span class="q on"><svg viewBox="0 0 24 24"><path d={G.home} /></svg>Home</span>
  <span class="q"><svg class="fill" viewBox="0 0 24 24"><path d={G.heart} /></svg>Liked songs</span>
  <span class="q"><svg viewBox="0 0 24 24"><path d={G.clock} /></svg>History</span>
  <span class="gap"></span>
{/snippet}

{#snippet row(r: { tag?: string; name: string; line: string; c: string; round?: boolean; pin?: boolean; plays?: boolean; held?: boolean })}
  <span class="it" class:plays={r.plays} class:held={r.held}>
    <i class:round={r.round} style:background={r.c}></i>
    <span class="ln"><b>{#if r.tag}<em class="chip">{r.tag}</em>{/if}{r.name}</b><small>{r.line}</small></span>
    {#if r.pin}<svg class="pin" viewBox="0 0 24 24"><path d={G.pin} /></svg>{/if}
  </span>
{/snippet}

<style>
  /* Each card has its own soft tint and a matching ink for its title; Presentation.svelte sets the palette (--ink…). */
  .feat {
    position: relative;
    isolation: isolate;
    max-width: 1120px;
    margin: 0 auto;
    padding: clamp(96px, 14vh, 160px) 20px 0;
    text-align: center;
  }
  /* Same quiet paper as the hero, bled to the window's edges: soft pools of light and a faint dot grid. */
  .feat::before,
  .feat::after {
    content: "";
    position: absolute;
    top: 0;
    bottom: 0;
    left: 50%;
    width: 100vw;
    translate: -50% 0;
    z-index: -1;
    pointer-events: none;
  }
  .feat::before {
    background:
      radial-gradient(ellipse 50% 520px at 50% 520px, rgb(124 77 255 / 0.12), transparent),
      radial-gradient(ellipse 35% 20% at 88% 55%, rgb(255 154 98 / 0.08), transparent),
      radial-gradient(ellipse 35% 20% at 10% 70%, rgb(47 168 79 / 0.06), transparent);
    /* Fades in and out on plain paper: no seam with the sections around it. */
    -webkit-mask-image: linear-gradient(180deg, transparent, #000 320px, #000 calc(100% - 320px), transparent);
    mask-image: linear-gradient(180deg, transparent, #000 320px, #000 calc(100% - 320px), transparent);
  }
  .feat::after {
    background-image: radial-gradient(rgb(23 20 31 / 0.1) 1px, transparent 1.2px);
    background-size: 24px 24px;
    -webkit-mask-image: radial-gradient(ellipse 40% 260px at 50% 360px, #000, transparent);
    mask-image: radial-gradient(ellipse 40% 260px at 50% 360px, #000, transparent);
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
  h2 {
    margin: 0 0 56px;
    font-size: clamp(40px, 5.6vw, 76px);
    font-weight: 800;
    line-height: 1.02;
    letter-spacing: -0.045em;
    text-wrap: balance;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    /* One panel cut by hairlines: the 1px gap shows the line colour, like the comparison above. */
    gap: 1px;
    background: var(--line);
    border-radius: 32px;
    overflow: hidden;
    box-shadow: 0 0 0 1px var(--line), 0 40px 80px -50px rgb(23 20 31 / 0.3);
    text-align: left;
  }
  .card {
    --tint: #f6f4f1;
    --tone: var(--ink);
    position: relative;
    display: flex;
    flex-direction: column;
    min-height: 420px;
    padding: 32px 32px 0;
    /* White fading to a whisper of the card's tint at the foot; the drawing keeps the app's own colours. */
    background: linear-gradient(180deg, rgb(255 255 255 / 0.85) 40%, color-mix(in srgb, var(--tint) 70%, transparent));
    overflow: hidden;
    transition: background 0.3s ease;
  }
  .card.violet { --tint: #f5f1ff; }
  .card.peach { --tint: #fff2ea; }
  .card.mint { --tint: #edf9f2; }
  .card.sky { --tint: #edf4ff; }
  .card.butter { --tint: #fff8e6; }
  .card.rose { --tint: #fff0f5; }
  .card:hover {
    background: linear-gradient(180deg, #fff 30%, var(--tint));
  }
  .w3 { grid-column: span 3; }
  .w2 { grid-column: span 2; }
  .w5 { grid-column: 1 / -1; }

  /* Wide cards (Queue): copy on the left, the drawing on the right. */
  .card.wide {
    min-height: 0;
    display: grid;
    grid-template-columns: 1fr 1.3fr;
    align-items: center;
    gap: 32px;
    padding-bottom: 0;
  }
  .qpair {
    display: flex;
    gap: 12px;
    align-items: flex-start;
  }
  .q-pg { width: 200px; }
  .ph {
    margin: 2px 0 0 6px;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: -0.01em;
  }
  .q-pg .it > i { border-radius: 5px; }
  .q-pg .it.on { background: color-mix(in srgb, var(--acc) 11%, var(--panel)); }
  .q-pg .it.on .ln b { color: var(--acc); }
  .sw {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 8px;
    padding: 8px 6px 2px;
    border-top: 0.5px solid var(--line);
    font-weight: 500;
  }
  .sw small {
    margin-left: 3px;
    font-size: 6.6px;
    font-weight: 400;
    color: var(--fg3);
  }
  .sw i {
    position: relative;
    width: 20px;
    height: 12px;
    border-radius: 999px;
    background: var(--acc);
  }
  .sw i::after {
    content: "";
    position: absolute;
    top: 1.5px;
    right: 1.5px;
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: #fff;
  }

  /* Glass: the window over a colourful desktop, frosted, and the slider that sets it. */
  .glass {
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: 280px;
  }
  .desk {
    padding: 16px;
    border-radius: 14px;
    background:
      radial-gradient(circle at 20% 25%, #b79cff, transparent 45%),
      radial-gradient(circle at 85% 30%, #ffb38a, transparent 45%),
      radial-gradient(circle at 55% 95%, #8fd6b0, transparent 50%),
      #e9e4f5;
  }
  .gwin {
    display: grid;
    grid-template-columns: 96px 1fr;
    border-radius: 10px;
    overflow: hidden;
    color: var(--fg);
    box-shadow: 0 0 0 0.5px rgb(255 255 255 / 0.6), 0 18px 34px -16px rgb(23 20 31 / 0.45);
  }
  .gside {
    padding: 8px 5px;
    background: rgb(244 244 245 / calc(1 - var(--g) * 0.85));
    -webkit-backdrop-filter: blur(12px) saturate(1.6);
    backdrop-filter: blur(12px) saturate(1.6);
  }
  .gside .lights { margin: 0 0 8px 4px; }
  .gside .q { height: 20px; font-size: 7.2px; }
  .gpage {
    display: flex;
    flex-direction: column;
    gap: 3px;
    padding: 12px 10px;
    background: rgb(255 255 255 / calc(1 - var(--g) * 0.6));
    -webkit-backdrop-filter: blur(12px) saturate(1.6);
    backdrop-filter: blur(12px) saturate(1.6);
  }
  .gpage .hero-c { width: 44px; height: 44px; margin-bottom: 4px; }
  .gpage b { font-size: 8.4px; font-weight: 700; }
  .gpage small { font-size: 6.6px; color: var(--fg3); }
  .bar {
    height: 5px;
    margin-top: 5px;
    border-radius: 3px;
    background: rgb(23 20 31 / 0.08);
  }
  .bar.short { width: 60%; }
  .slider {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 10px;
    border-radius: 10px;
    background: #fff;
    box-shadow: 0 0 0 0.5px rgb(0 0 0 / 0.1), 0 8px 18px -12px rgb(23 20 31 / 0.35);
    font-size: 7.8px;
    --acc: #9b5de5;
  }
  .slider b { font-weight: 500; }
  .slider small { font-size: 7.2px; color: #6b6b73; font-variant-numeric: tabular-nums; }
  .slider input {
    flex: 1;
    height: 14px;
    margin: 0;
    appearance: none;
    background: linear-gradient(var(--acc), var(--acc)) 0 50% / var(--v) 3px no-repeat, linear-gradient(rgb(0 0 0 / 0.1), rgb(0 0 0 / 0.1)) 0 50% / 100% 3px no-repeat;
    cursor: pointer;
  }
  .slider input::-webkit-slider-thumb {
    appearance: none;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 1px 4px rgb(23 20 31 / 0.35);
  }
  .slider input::-moz-range-thumb {
    width: 12px;
    height: 12px;
    border: 0;
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 1px 4px rgb(23 20 31 / 0.35);
  }
  .slider input:focus-visible { outline: 2px solid var(--acc); outline-offset: 3px; border-radius: 4px; }
  .slider small { min-width: 26px; text-align: right; }
  .slider input { min-width: 0; }

  /* Drag: the sidebar, an album's songs with two picked, the pair in flight to a playlist that lights up. */
  .drag {
    position: relative;
    display: flex;
    gap: 10px;
    align-items: flex-start;
  }
  .drag .sb { width: 150px; padding-top: 10px; }
  .drag .pg { width: 220px; }
  .drop .it {
    background: color-mix(in srgb, var(--acc) 12%, transparent);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--acc) 55%, transparent);
  }
  .tr.picked { background: color-mix(in srgb, var(--acc) 9%, var(--panel)); }
  .tr.picked .ln b { color: var(--acc); }
  .fly {
    position: absolute;
    left: 70px;
    top: 50px;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 4px 8px 4px 4px;
    border-radius: 8px;
    background: rgb(255 255 255 / 0.85);
    -webkit-backdrop-filter: blur(10px);
    backdrop-filter: blur(10px);
    box-shadow: 0 0 0 0.5px rgb(0 0 0 / 0.12), 0 14px 26px -10px rgb(23 20 31 / 0.45);
    rotate: -3deg;
    font-weight: 500;
    color: #111113;
    animation: hover-fly 2.8s ease-in-out infinite;
  }
  .fly i { width: 18px; height: 18px; border-radius: 4px; }
  .fly em {
    display: grid;
    place-items: center;
    min-width: 12px;
    height: 12px;
    padding: 0 3px;
    border-radius: 999px;
    background: #9b5de5;
    font-style: normal;
    font-size: 6.6px;
    font-weight: 700;
    color: #fff;
  }
  .arrow {
    position: absolute;
    right: -8px;
    bottom: -12px;
    width: 14px;
    height: 14px;
    fill: #111113 !important;
    stroke: #fff !important;
    stroke-width: 1.4 !important;
  }
  @keyframes hover-fly {
    50% { translate: 3px -3px; }
  }

  /* Motion: copy and controls on the left, covers trading places on the right. */
  .card.motion {
    min-height: 0;
    padding-bottom: 32px;
    display: grid;
    grid-template-columns: 1fr 1.2fr;
    align-items: center;
    gap: 32px;
  }
  .stage {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 6px;
    border-radius: 24px;
    background: rgb(255 255 255 / 0.7);
    box-shadow: 0 0 0 1px var(--line), 0 24px 48px -32px rgb(23 20 31 / 0.3);
  }
  .row {
    position: relative;
    height: 128px;
    border-radius: 18px;
    background:
      radial-gradient(ellipse 60% 80% at 50% 120%, rgb(124 77 255 / 0.1), transparent),
      #fbfaff;
  }
  .tile {
    position: absolute;
    top: 50%;
    left: 4%;
    width: 15.2%;
    aspect-ratio: 1;
    border-radius: 18%;
    box-shadow: 0 10px 20px -12px rgb(23 20 31 / 0.5);
    translate: calc(var(--x) * (100% + 28%)) -50%;
    transition-property: translate, scale, box-shadow;
    transition-timing-function: cubic-bezier(0.45, 0, 0.55, 1);
  }
  /* The pair trading places lifts off the row while it moves. */
  .tile.up {
    z-index: 1;
    scale: 1.08;
    box-shadow: 0 22px 32px -14px rgb(23 20 31 / 0.55);
  }
  .ctl {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 4px 6px 4px 14px;
    font-size: 13px;
  }
  .ctl-k {
    font-weight: 600;
    color: var(--ink-2);
  }
  .seg {
    display: flex;
    gap: 2px;
    margin-left: auto;
    padding: 3px;
    border-radius: 999px;
    background: rgb(23 20 31 / 0.06);
  }
  .seg button {
    padding: 5px 12px;
    border: 0;
    border-radius: 999px;
    background: none;
    font: inherit;
    font-weight: 600;
    color: var(--ink-3);
    cursor: pointer;
    transition: background 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;
  }
  .seg button:hover { color: var(--ink); }
  .seg button.on {
    background: #fff;
    color: var(--violet);
    box-shadow: 0 1px 3px rgb(23 20 31 / 0.15);
  }
  .seg button:focus-visible {
    outline: 2px solid var(--violet);
    outline-offset: 2px;
  }
  .ms {
    min-width: 52px;
    text-align: right;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    color: var(--ink-3);
  }
  .tag {
    margin: 0;
    font-size: 26px;
    font-weight: 800;
    letter-spacing: -0.03em;
    color: var(--tone);
  }
  .card p {
    margin: 10px 0 0;
    max-width: 40ch;
    font-size: 17px;
    line-height: 1.45;
    letter-spacing: -0.01em;
    color: var(--ink-2);
  }
  /* The drawing floats in the middle of the card's free space, a size up, lifted off the tint. */
  .art {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 32px 0 40px;
    /* The app's own type scale (lowkey-rs typography.rs, Regular) at 0.6 of its points; zoom brings it to ~0.78. */
    font-size: 8.4px;
    line-height: 1.3;
  }
  /* zoom, not scale, so it takes the room it shows; max-width keeps it inside the card once zoomed. */
  .art > * {
    zoom: 1.3;
    max-width: calc(100% / 1.3);
    transition: transform 0.6s cubic-bezier(0.22, 1, 0.36, 1), filter 0.6s ease;
  }
  .card:hover .art > * {
    transform: translateY(-6px) scale(1.02);
    filter: drop-shadow(0 18px 24px rgb(23 20 31 / 0.12));
  }

  /* The app's palettes (palettes.rs), each with an accent swatch; drawings read only these. */
  .t-white { --bg: #f4f4f5; --panel: #ffffff; --well: #ececef; --line: #e7e7ea; --fg: #111113; --fg2: #52525b; --fg3: #6b6b73; --acc: #9b5de5; }
  .t-mocha { --bg: #181825; --panel: #1e1e2e; --well: #313244; --line: #313244; --fg: #cdd6f4; --fg2: #bac2de; --fg3: #a6adc8; --acc: #7287fd; }
  .t-mint { --bg: #d6ece0; --panel: #f3faf6; --well: #e4f2ea; --line: #d3e6db; --fg: #23402f; --fg2: #44604f; --fg3: #5a7564; --acc: #2fa84f; }

  .art :global(svg) {
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .art i {
    display: block;
    flex: none;
  }
  /* Two lines, as the app's rows: name over its line. */
  .ln {
    display: flex;
    flex-direction: column;
    min-width: 0;
    gap: 1px;
  }
  .ln b,
  .ln small {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .ln b {
    font-weight: 500;
    color: var(--fg);
  }
  .ln small {
    font-size: 7.2px;
    color: var(--fg3);
  }

  .sb,
  .pg,
  .sb,
  .pg,
  .win {
    border-radius: 12px;
    box-shadow: 0 0 0 0.5px rgb(0 0 0 / 0.12), 0 2px 4px rgb(23 20 31 / 0.05), 0 28px 56px -22px rgb(23 20 31 / 0.4);
  }
  .lights {
    display: flex;
    gap: 4px;
  }
  .lights i {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #ff5f57;
  }
  .lights i:nth-child(2) { background: #febc2e; }
  .lights i:nth-child(3) { background: #28c840; }

  /* Sidebar: Home and Favorites as bare glyphs, a section name, rows of 40pt covers with two lines. */
  .sb {
    display: flex;
    flex-direction: column;
    width: 170px;
    padding: 8px 6px 10px;
    background: var(--bg);
    color: var(--fg);
  }
  .sb-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 2px 6px 8px;
  }
  .pal {
    font-size: 6.6px;
    font-weight: 600;
    color: var(--fg3);
  }
  .q {
    display: flex;
    align-items: center;
    gap: 7px;
    height: 23px;
    padding: 0 6px;
    border-radius: 7px;
    color: var(--fg2);
  }
  .q svg {
    width: 11px;
    height: 11px;
  }
  .q svg.fill { fill: currentColor; stroke: none; }
  .gap { height: 8px; }
  .chip {
    margin-right: 4px;
    padding: 0.5px 4px;
    border-radius: 4px;
    background: var(--well);
    font-style: normal;
    font-size: 7.2px;
    color: var(--fg2);
  }
  .q.on {
    background: var(--well);
    color: var(--fg);
    font-weight: 500;
  }
  .hd {
    display: flex;
    align-items: center;
    gap: 3px;
    padding: 12px 6px 4px;
    font-size: 6.6px;
    font-weight: 600;
    color: var(--fg3);
  }
  .hd svg {
    width: 10px;
    height: 10px;
  }
  .it {
    position: relative;
    display: flex;
    align-items: center;
    gap: 7px;
    height: 32px;
    padding: 0 6px;
    border-radius: 7px;
  }
  .it > i {
    width: 24px;
    height: 24px;
    border-radius: 6px;
  }
  .it > i.round {
    border-radius: 50%;
  }
  .tr.plays .ln b {
    color: var(--acc);
  }
  /* The app marks the playing row in the sidebar with a dot at its edge. */
  .it.plays::before {
    content: "";
    position: absolute;
    left: -3px;
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: var(--acc);
  }
  .it.on {
    background: var(--well);
  }
  /* What plays: the app's equalizer, three bars. */
  .eq {
    display: inline-flex;
    align-items: flex-end;
    gap: 1.5px;
    height: 9px;
  }
  .eq i {
    width: 2px;
    height: 100%;
    border-radius: 1px;
    background: var(--acc);
    animation: eq 0.9s ease-in-out infinite alternate;
  }
  .eq i:nth-child(2) { animation-delay: -0.3s; }
  .eq i:nth-child(3) { animation-delay: -0.6s; }
  .eq i:nth-child(4) { animation-delay: -0.15s; }
  @keyframes eq {
    from { scale: 1 0.3; }
  }
  .eq i { transform-origin: bottom; }

  /* Themes: the same sidebar in three palettes. */
  .sides {
    display: flex;
    gap: 12px;
    justify-content: center;
  }
  .sides .sb {
    width: 140px;
  }

  /* Library: violet pins at a row's end, a row lifted mid-drag. */
  .pin {
    width: 10px;
    height: 10px;
    margin-left: auto;
    color: var(--acc);
    fill: currentColor;
  }
  .it.held {
    background: rgb(255 255 255 / 0.8);
    backdrop-filter: blur(10px);
    box-shadow: 0 0 0 0.5px rgb(0 0 0 / 0.1), 0 10px 22px -8px rgb(23 20 31 / 0.35);
    translate: 12px -3px;
    z-index: 1;
  }

  /* Pages: the panel with the app's spacing. */
  .pg {
    width: 290px;
    padding: 10px;
    background: var(--panel);
    color: var(--fg);
    display: flex;
    flex-direction: column;
  }

  /* Tracklist: number, title over artist, duration; the playing row tinted, its number the equalizer. */
  .sort,
  .show {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 2px 0 8px 6px;
    font-size: 7.2px;
    font-weight: 500;
    color: var(--fg3);
  }
  .pick {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    padding: 4px 6px 4px 8px;
    border-radius: 6px;
    background: var(--well);
    font-size: 7.8px;
    color: var(--fg);
  }
  .pick svg { width: 8px; height: 8px; }
  .tr {
    display: grid;
    grid-template-columns: 16px 1fr auto;
    align-items: center;
    gap: 8px;
    height: 32px;
    padding: 0 8px 0 4px;
    border-radius: 7px;
  }
  .tr .n,
  .tr .d,
  .it .d {
    font-size: 7.2px;
    color: var(--fg3);
    font-variant-numeric: tabular-nums;
  }
  .it .d { margin-left: auto; }
  .tr .n {
    display: grid;
    place-items: center;
  }
  .tr.plays {
    background: color-mix(in srgb, var(--acc) 11%, var(--panel));
  }
  .liked {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  .ok {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--acc);
    color: #fff;
    stroke-width: 3.4;
  }
  .clip {
    display: block;
  }
  .glide {
    display: inline-block;
    animation: glide 7s ease-in-out infinite;
  }
  @keyframes glide {
    0%, 18% { translate: 0; }
    50%, 68% { translate: calc(-100% + 150px); }
    100% { translate: 0; }
  }

  /* Player: an album page, the frosted capsule over its foot (transport in the middle, thin lines). */
  .win {
    position: relative;
    width: 440px;
    height: 236px;
    padding: 30px 16px 0;
    background: linear-gradient(180deg, var(--wash), var(--panel) 62%);
    color: var(--fg);
    overflow: hidden;
  }
  .win > .lights {
    position: absolute;
    top: 9px;
    left: 11px;
  }
  .album {
    display: flex;
    align-items: center;
    gap: 14px;
    margin-bottom: 14px;
  }
  .hero-c {
    width: 66px;
    height: 66px;
    border-radius: 6px;
    box-shadow: 0 10px 20px -10px rgb(23 20 31 / 0.5);
  }
  .album .ln b {
    font-size: 17px;
    font-weight: 700;
    line-height: 1.2;
    letter-spacing: -0.02em;
  }
  .album .ln small em {
    font-style: normal;
    font-weight: 500;
    color: var(--fg);
  }
  .acts {
    display: flex;
    gap: 5px;
    margin-left: auto;
  }
  .rb {
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 2px 6px rgb(23 20 31 / 0.12);
  }
  .rb svg { width: 10px; height: 10px; }
  .rb.go {
    background: var(--acc);
    color: #fff;
  }
  .rb.go svg { fill: currentColor; stroke: none; }
  /* Floating, full width (Settings › Player › Width): inside the page's gutters, transport in the middle. */
  .capsule {
    position: absolute;
    left: 12px;
    right: 12px;
    bottom: 12px;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 5px 12px 5px 5px;
    border-radius: 12px;
    background: rgb(255 255 255 / 0.75);
    backdrop-filter: blur(14px) saturate(1.8);
    -webkit-backdrop-filter: blur(14px) saturate(1.8);
    box-shadow: 0 0 0 0.5px rgb(0 0 0 / 0.12), 0 12px 28px -10px rgb(23 20 31 / 0.4);
    white-space: nowrap;
  }
  .np {
    display: flex;
    align-items: center;
    gap: 7px;
    flex: 0 1 96px;
    min-width: 0;
  }
  .np i {
    width: 24px;
    height: 24px;
    border-radius: 6px;
  }
  .mid {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
  }
  .mid .line { width: 110px; }
  .tp .o { fill: none; stroke-width: 1.8; }
  .tp {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .tp svg {
    width: 11px;
    height: 11px;
    fill: currentColor;
    stroke-width: 1.5;
  }
  .tp .pp {
    width: 15px;
    height: 15px;
  }
  .vol {
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: 6.6px;
    color: var(--fg3);
    font-variant-numeric: tabular-nums;
  }
  .vol svg {
    width: 10px;
    height: 10px;
  }
  .line {
    width: 70px;
    height: 3px;
    border-radius: 2px;
    background: rgb(0 0 0 / 0.1);
    overflow: hidden;
  }
  .line.thin {
    width: 36px;
    height: 2px;
  }
  .line span {
    display: block;
    width: 40%;
    height: 100%;
    background: var(--acc);
  }
  .line.thin span {
    width: 70%;
  }

  /* Home: the line of the hour, what Home shows, the shortcuts as covers. */
  .home {
    width: 380px;
    padding: 16px 14px 14px;
    align-items: center;
  }
  .quip {
    font-size: 15px;
    font-weight: 700;
    letter-spacing: -0.02em;
  }
  .show { margin: 6px 0 12px; }
  .shelf-row {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 8px;
    width: 100%;
  }
  .tile-c {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }
  .tile-c i {
    aspect-ratio: 1;
    border-radius: 7px;
  }
  .tile-c small {
    font-size: 6.6px;
    color: var(--fg3);
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .tile-c b {
    margin-top: 2px;
    font-size: 7.8px;
    font-weight: 500;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  /* Search: the field, then results with their kind under the name (artists round). */
  .search .title {
    margin: 6px 0 0 6px;
    font-size: 15px;
    font-weight: 700;
    letter-spacing: -0.02em;
  }
  .for {
    margin: 1px 0 0 6px;
    font-size: 7.2px;
    color: var(--fg3);
  }
  .sec {
    margin: 8px 0 4px 6px;
    font-size: 9px;
    font-weight: 700;
  }
  .search .it.on {
    background: color-mix(in srgb, var(--acc) 11%, var(--panel));
  }
  .search .it.on .ln b { color: var(--acc); }
  .cv {
    display: grid;
    place-items: center;
    width: 24px;
    height: 24px;
    border-radius: 6px;
    background: var(--well);
  }
  .field {
    display: flex;
    align-items: center;
    gap: 6px;
    height: 28px;
    margin-bottom: 6px;
    padding: 0 9px;
    border-radius: 8px;
    background: var(--well);
    font-size: 7.8px;
  }
  .field svg {
    width: 11px;
    height: 11px;
    color: var(--fg3);
  }
  .caret {
    width: 1px;
    height: 12px;
    margin-left: -4px;
    background: var(--acc);
    animation: blink 1s steps(1) infinite;
  }
  @keyframes blink { 50% { opacity: 0; } }

  @media (max-width: 820px) {
    .card.motion,
    .card.wide { grid-template-columns: 1fr; }
    .qpair, .drag { flex-direction: column; }
    .card.wide > *, .card.motion > * { min-width: 0; }
    .ctl { flex-wrap: wrap; row-gap: 8px; }
  }
  /* Phones: the drawings a size down, one palette in Themes. */
  @media (max-width: 520px) {
    .card { padding: 28px 22px 0; }
    .art > * {
      zoom: 0.85;
      max-width: calc(100% / 0.85);
    }
    .sides .sb:not(:nth-child(2)) { display: none; }
    .win { width: 100%; }
    .acts { display: none; }
    .vol { display: none; }
    .grid { grid-template-columns: 1fr; }
    .w3, .w2 { grid-column: auto; }
    .card { min-height: 340px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .glide, .caret, .eq i, .fly { animation: none; }
    .tile { transition: none !important; }
  }
  /* Claims only Lowkey 1.0 makes good on: today's download is 0.x. */
  .in1 {
    margin-left: 8px;
    padding: 2px 9px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--violet) 12%, transparent);
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 0;
    color: var(--violet);
    vertical-align: 5px;
  }
</style>
