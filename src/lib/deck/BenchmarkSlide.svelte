<script lang="ts">
  import { onMount } from "svelte";

  let { methodOpen = $bindable(false) }: { methodOpen?: boolean } = $props();

  type Row = {
    label: string;
    value: string;
    /** Normalized bar length (0..1) relative to the chart's maximum. */
    ratio: number;
    tone: "primary" | "secondary" | "baseline";
  };

  type Chart = {
    id: string;
    title: string;
    icon: "gauge" | "cpu" | "bolt" | "gpu" | "threads" | "disk";
    rows: Row[];
  };

  // All values come directly from BENCHMARK.md (29 Nov 2026 · M4 Pro · macOS 27.3).
  const CHARTS: Chart[] = [
    {
      id: "memory",
      title: "Memory during playback",
      icon: "gauge",
      rows: [
        { label: "Lowkey", value: "434 MB", ratio: 434 / 1371, tone: "primary" },
        { label: "With visualizer", value: "505 MB", ratio: 505 / 1371, tone: "secondary" },
        { label: "Spotify", value: "1,371 MB", ratio: 1, tone: "baseline" },
      ],
    },
    {
      id: "cpu",
      title: "CPU (1 core)",
      icon: "cpu",
      rows: [
        { label: "Lowkey", value: "3.6–4.2%", ratio: 4.2 / 50.4, tone: "primary" },
        { label: "With visualizer", value: "33–36%", ratio: 36 / 50.4, tone: "secondary" },
        { label: "Spotify", value: "19.6–50.4%", ratio: 1, tone: "baseline" },
      ],
    },
    {
      id: "energy",
      title: "Energy impact",
      icon: "bolt",
      rows: [
        { label: "Lowkey", value: "4.2–4.5", ratio: 4.5 / 51, tone: "primary" },
        { label: "With visualizer", value: "34–38", ratio: 38 / 51, tone: "secondary" },
        { label: "Spotify", value: "21–51", ratio: 1, tone: "baseline" },
      ],
    },
    {
      id: "gpu",
      title: "GPU memory",
      icon: "gpu",
      rows: [
        { label: "Lowkey", value: "29 MB", ratio: 29 / 376, tone: "primary" },
        { label: "With visualizer", value: "161 MB", ratio: 161 / 376, tone: "secondary" },
        { label: "Spotify", value: "376 MB", ratio: 1, tone: "baseline" },
      ],
    },
    {
      id: "threads",
      title: "Threads at playback",
      icon: "threads",
      rows: [
        { label: "Lowkey", value: "58", ratio: 58 / 196, tone: "primary" },
        { label: "With visualizer", value: "62", ratio: 62 / 196, tone: "secondary" },
        { label: "Spotify", value: "196", ratio: 1, tone: "baseline" },
      ],
    },
    {
      id: "disk",
      title: "The app on disk",
      icon: "disk",
      rows: [
        { label: "Lowkey", value: "10.2 MB", ratio: 10.2 / 443, tone: "primary" },
        { label: "Spotify", value: "443 MB", ratio: 1, tone: "baseline" },
      ],
    },
  ];

  const LOWKEY_PROCS = [
    { name: "com.apple.WebKit.WebContent", role: "UI / JS", ram: "316 MB", cpu: "0.3–0.5%", threads: "6", power: "0.3–0.5" },
    { name: "soloist", role: "Spotify audio daemon", ram: "40 MB", cpu: "1.4–1.6%", threads: "18", power: "1.5–1.7" },
    { name: "Lowkey", role: "Rust / Tauri", ram: "38 MB", cpu: "1.9–2.2%", threads: "20", power: "2.2–2.4" },
    { name: "com.apple.WebKit.GPU", role: "Compositor / GPU", ram: "29 MB", cpu: "0.0%", threads: "6", power: "0.0" },
    { name: "com.apple.WebKit.Networking", role: "Networking", ram: "7.5 MB", cpu: "0.0%", threads: "4", power: "0.0" },
    { name: "soloist (crashpad-handler)", role: "Crash handler", ram: "3.8 MB", cpu: "0.0%", threads: "4", power: "0.0" },
  ];

  const LOWKEY_VIZ_PROCS = [
    { name: "com.apple.WebKit.WebContent", role: "UI / JS", ram: "255 MB", cpu: "20.2–22.2%", threads: "7", power: "20–22" },
    { name: "com.apple.WebKit.GPU", role: "Compositor / GPU", ram: "161 MB", cpu: "4.2–4.5%", threads: "7", power: "4.3–4.6" },
    { name: "Lowkey", role: "Rust / Tauri", ram: "45 MB", cpu: "6.7–7.6%", threads: "23", power: "7.5–9.5" },
    { name: "soloist", role: "Spotify audio daemon", ram: "32 MB", cpu: "1.4–1.7%", threads: "18", power: "1.7–2.2" },
    { name: "com.apple.WebKit.Networking", role: "Networking", ram: "8 MB", cpu: "0.0%", threads: "3", power: "0.0" },
    { name: "soloist (crashpad-handler)", role: "Crash handler", ram: "3.8 MB", cpu: "0.0%", threads: "4", power: "0.0" },
  ];

  const SPOTIFY_PROCS = [
    { name: "Spotify Helper (Renderer)", role: "Peak 585 MB", ram: "555 MB", cpu: "5.3–33.8%", threads: "30", power: "5.5–33.8" },
    { name: "Spotify Helper (GPU)", role: "GPU", ram: "376 MB", cpu: "10.9–14.0%", threads: "27", power: "11.3–15.0" },
    { name: "Spotify", role: "Main process", ram: "253 MB", cpu: "1.3–4.6%", threads: "80", power: "1.4–4.8" },
    { name: "Spotify Helper (CDM / DRM)", role: "DRM", ram: "87 MB", cpu: "0.0%", threads: "10", power: "0.0" },
    { name: "Spotify Helper (Network)", role: "Network", ram: "37 MB", cpu: "0.1–1.8%", threads: "21", power: "0.1–1.9" },
    { name: "Spotify Helper (Audio)", role: "Audio", ram: "24 MB", cpu: "0.0%", threads: "12", power: "0.0" },
    { name: "Spotify Helper (Storage)", role: "Storage", ram: "21 MB", cpu: "0.0%", threads: "12", power: "0.0" },
    { name: "Spotify Helper (crashpad)", role: "Crash handler", ram: "18 MB", cpu: "0.0%", threads: "4", power: "0.0" },
  ];

  const DISK_ROWS = [
    { location: "/Applications/*.app", lowkey: "10.2 MB", spotify: "443 MB" },
    { location: "~/Library/Application Support", lowkey: "39 MB", spotify: "64 MB" },
    { location: "~/Library/Caches", lowkey: "74 MB", spotify: "777 MB" },
    { location: "Total", lowkey: "~123 MB", spotify: "~1,284 MB", total: true },
  ];

  let secEl: HTMLElement | undefined = $state();
  let dialogEl: HTMLDialogElement | undefined = $state();
  let seen = $state(false);

  function openMethod() {
    methodOpen = true;
    dialogEl?.showModal();
  }

  function closeMethod() {
    methodOpen = false;
    if (dialogEl?.open) dialogEl.close();
  }

  function onDialogClick(e: MouseEvent) {
    if (e.target === dialogEl) closeMethod();
  }

  $effect(() => {
    document.documentElement.classList.toggle("method-open", methodOpen);
    return () => document.documentElement.classList.remove("method-open");
  });

  onMount(() => {
    if (!secEl || typeof IntersectionObserver === "undefined") {
      seen = true;
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          seen = true;
          io.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    io.observe(secEl);
    return () => io.disconnect();
  });
</script>

<section class="bench-sec" id="benchmark" bind:this={secEl} class:seen aria-labelledby="bench-title">
  <div class="wrap">
    <!-- Top header card -->
    <header class="card head-card">
      <div class="head-left">
        <span class="pill">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4.5 16.5a8.5 8.5 0 1 1 15 0" />
            <path d="M12 14 15.5 9.5" />
          </svg>
          <span>Measured</span>
        </span>
        <h2 id="bench-title">Weighed on the same Mac. Shorter is lighter.</h2>
      </div>

      <p class="meta">
        <span>29 Nov 2026 · Apple M4 Pro, 24 GB RAM, macOS 27.3 · active playback</span>
        <span>
          Lowkey 0.7 vs Spotify 1.3.9 · all helper processes ·
          <button type="button" class="method-btn" onclick={openMethod}>Method</button>
        </span>
      </p>
    </header>

    <!-- Bottom benchmark grid card -->
    <div class="card grid-card">
      <div class="charts">
        {#each CHARTS as chart, ci (chart.id)}
          <div class="chart">
            <h3 class="chart-head">
              <svg class="ic" viewBox="0 0 24 24" aria-hidden="true">
                {#if chart.icon === "gauge"}
                  <path d="M4.5 16.5a8.5 8.5 0 1 1 15 0" />
                  <path d="M12 14 15.5 9.5" />
                {:else if chart.icon === "cpu"}
                  <rect x="6" y="6" width="12" height="12" rx="2" />
                  <rect x="9.5" y="9.5" width="5" height="5" rx="0.5" />
                  <path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3" />
                {:else if chart.icon === "bolt"}
                  <path d="M13 2.5 5.5 13h6l-1 8.5L18.5 11h-6l.5-8.5z" />
                {:else if chart.icon === "gpu"}
                  <path d="m12 3 9 4.5-9 4.5-9-4.5L12 3z" />
                  <path d="m3 12 9 4.5 9-4.5" />
                  <path d="m3 16.5 9 4.5 9-4.5" />
                {:else if chart.icon === "threads"}
                  <path d="M4 7h16M4 12h16M4 17h16" />
                  <circle cx="9" cy="7" r="1.5" />
                  <circle cx="15" cy="12" r="1.5" />
                  <circle cx="11" cy="17" r="1.5" />
                {:else}
                  <path d="M12 3 4 7.2v9.6L12 21l8-4.2V7.2L12 3z" />
                  <path d="M4 7.2 12 11.5l8-4.3M12 11.5V21" />
                {/if}
              </svg>
              <span>{chart.title}</span>
            </h3>

            <ul class="rows">
              {#each chart.rows as row, ri (row.label)}
                <li class="row" class:primary={row.tone === "primary"}>
                  <span class="name">{row.label}</span>
                  <span class="track" aria-hidden="true">
                    <span
                      class="fill {row.tone}"
                      style:--pct="{Math.max(row.ratio * 100, 0)}%"
                      style:--delay="{ci * 45 + ri * 40}ms"
                    ></span>
                  </span>
                  <span class="val">{row.value}</span>
                </li>
              {/each}
            </ul>
          </div>
        {/each}
      </div>

      <footer class="card-foot">
        <span><strong>43×</strong> smaller app</span>
        <i aria-hidden="true"></i>
        <span><strong>10×</strong> less total disk (123 MB vs 1,284 MB with cache)</span>
        <i aria-hidden="true"></i>
        <span><strong>6</strong> processes vs 8</span>
        <i aria-hidden="true"></i>
        <span><strong>~6</strong> idle wakeups/s (0 on WebKit)</span>
      </footer>
    </div>
  </div>
</section>

<dialog
  class="method-dialog"
  bind:this={dialogEl}
  aria-labelledby="method-title"
  onclose={() => (methodOpen = false)}
  onclick={onDialogClick}
>
  <div class="dialog-sheet">
    <header class="dialog-head">
      <div>
        <h3 id="method-title">Benchmark methodology</h3>
        <p>29 Nov 2026 · Apple M4 Pro, 24 GB RAM, macOS 27.3 (26C5035r)</p>
      </div>
      <button type="button" class="close-btn" onclick={closeMethod} aria-label="Close methodology">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </button>
    </header>

    <div class="dialog-body">
      <div class="method-notes">
        <p>
          <strong>Versions tested:</strong> Lowkey 0.7 (release build <code>/Applications/Lowkey.app</code>, Soloist
          <code>1.3.10.66</code>) vs Spotify <code>1.3.9.2055</code> (<code>/Applications/Spotify.app</code>).
        </p>
        <p>
          <strong>How it was measured:</strong> Every process belonging to each app was counted during active playback,
          including WebKit and Chromium XPC / helper processes. Memory uses macOS <code>footprint</code>
          (<code>PhysFootprint</code>, matching Activity Monitor’s Memory column). CPU, threads, energy impact, and idle
          wakeups were sampled with <code>top -l 5 -s 1</code>. Disk usage was measured with <code>du</code> across
          <code>.app</code>, <code>Application Support</code>, and <code>Caches</code> and converted to Finder decimal MB
          (base 1000).
        </p>
      </div>

      <section class="tbl-block">
        <h4>Lowkey 0.7 — without visualizer <span>6 processes · ~434 MB · 3.6–4.2% CPU · 58 threads</span></h4>
        <div class="tbl-wrap">
          <table>
            <thead>
              <tr>
                <th>Process</th>
                <th>RAM</th>
                <th>CPU</th>
                <th>Threads</th>
                <th>Power</th>
              </tr>
            </thead>
            <tbody>
              {#each LOWKEY_PROCS as p (p.name)}
                <tr>
                  <td><code>{p.name}</code> <span class="role">{p.role}</span></td>
                  <td>{p.ram}</td>
                  <td>{p.cpu}</td>
                  <td>{p.threads}</td>
                  <td>{p.power}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        <p class="tbl-note">Delta idle wakeups during playback: ~6 wakeups/s total (0 wakeups/s on WebKit processes).</p>
      </section>

      <section class="tbl-block">
        <h4>Lowkey 0.7 — with visualizer on <span>6 processes · ~505 MB · 33–36% CPU · 62 threads</span></h4>
        <div class="tbl-wrap">
          <table>
            <thead>
              <tr>
                <th>Process</th>
                <th>RAM</th>
                <th>CPU</th>
                <th>Threads</th>
                <th>Power</th>
              </tr>
            </thead>
            <tbody>
              {#each LOWKEY_VIZ_PROCS as p (p.name)}
                <tr>
                  <td><code>{p.name}</code> <span class="role">{p.role}</span></td>
                  <td>{p.ram}</td>
                  <td>{p.cpu}</td>
                  <td>{p.threads}</td>
                  <td>{p.power}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        <p class="tbl-note">
          Higher CPU with the visualizer enabled comes from the CoreAudio process tap, streaming ~60 frames/s over a
          Tauri channel, and redrawing the live spectrum.
        </p>
      </section>

      <section class="tbl-block">
        <h4>Spotify 1.3.9.2055 <span>8 processes · ~1,371 MB · 19.6–50.4% CPU · 196 threads</span></h4>
        <div class="tbl-wrap">
          <table>
            <thead>
              <tr>
                <th>Process</th>
                <th>RAM</th>
                <th>CPU</th>
                <th>Threads</th>
                <th>Power</th>
              </tr>
            </thead>
            <tbody>
              {#each SPOTIFY_PROCS as p (p.name)}
                <tr>
                  <td><code>{p.name}</code> <span class="role">{p.role}</span></td>
                  <td>{p.ram}</td>
                  <td>{p.cpu}</td>
                  <td>{p.threads}</td>
                  <td>{p.power}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </section>

      <section class="tbl-block">
        <h4>Disk footprint <span>10× less total space</span></h4>
        <div class="tbl-wrap">
          <table>
            <thead>
              <tr>
                <th>Location</th>
                <th>Lowkey 0.7</th>
                <th>Spotify 1.3.9</th>
              </tr>
            </thead>
            <tbody>
              {#each DISK_ROWS as d (d.location)}
                <tr class:total={d.total}>
                  <td>{d.location}</td>
                  <td>{d.lowkey}</td>
                  <td>{d.spotify}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  </div>
</dialog>

<style>
  :global(html.method-open),
  :global(html.method-open body) {
    overflow: hidden;
    overscroll-behavior: none;
  }

  .bench-sec {
    padding: clamp(28px, 5vh, 72px) var(--gut);
  }

  .wrap {
    width: 100%;
    max-width: calc(var(--page) + 120px);
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  /* Two calm stacked cards in Lowkey's own panel/surface language */
  .card {
    background: var(--glass);
    -webkit-backdrop-filter: var(--glass-blur);
    backdrop-filter: var(--glass-blur);
    border-radius: var(--radius-card);
    box-shadow: var(--card-shadow);
    color: var(--fg);
  }

  /* ——— Top header card ——— */
  .head-card {
    padding: clamp(20px, 2.6vw, 28px) clamp(22px, 3vw, 34px);
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px 28px;
  }

  .head-left {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }

  .pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 26px;
    padding: 0 10px 0 8px;
    border-radius: var(--radius-pill);
    background: var(--surface);
    box-shadow: 0 0 0 0.5px var(--border);
    font-size: 12px;
    font-weight: 500;
    color: var(--fg-2);
    letter-spacing: -0.005em;
  }

  .pill svg {
    width: 13px;
    height: 13px;
    fill: none;
    stroke: var(--accent);
    stroke-width: 1.9;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .head-card h2 {
    margin: 0;
    font-size: clamp(22px, 2.2vw, 28px);
    font-weight: 660;
    line-height: 1.16;
    letter-spacing: -0.028em;
    color: var(--fg);
    text-wrap: balance;
  }

  .meta {
    margin: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 3px;
    font-size: 12.5px;
    line-height: 1.45;
    color: var(--fg-3);
    text-align: right;
    letter-spacing: -0.004em;
  }

  .method-btn {
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    font-weight: 560;
    color: var(--fg);
    cursor: pointer;
    transition: color 0.15s ease;
  }
  .method-btn:hover {
    color: var(--accent);
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  /* ——— Bottom benchmark grid card ——— */
  .grid-card {
    padding: clamp(24px, 3vw, 34px) clamp(22px, 3vw, 34px) clamp(18px, 2.4vw, 24px);
  }

  .charts {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: clamp(26px, 3.2vh, 38px) clamp(28px, 3.4vw, 46px);
  }

  .chart {
    min-width: 0;
  }

  .chart-head {
    margin: 0 0 14px;
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 13.5px;
    font-weight: 620;
    line-height: 1.3;
    letter-spacing: -0.012em;
    color: var(--fg);
  }

  .chart-head .ic {
    width: 14.5px;
    height: 14.5px;
    flex: none;
    fill: none;
    stroke: var(--fg-2);
    stroke-width: 1.75;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .rows {
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .row {
    display: grid;
    grid-template-columns: 96px minmax(0, 1fr) 80px;
    align-items: center;
    gap: 10px;
    font-size: 12.5px;
    line-height: 1.25;
    letter-spacing: -0.006em;
  }

  .name {
    color: var(--fg-2);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .val {
    color: var(--fg-2);
    text-align: right;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .row.primary .name,
  .row.primary .val {
    color: var(--fg);
    font-weight: 620;
  }

  .track {
    position: relative;
    height: 7px;
    border-radius: var(--radius-pill);
    background: var(--surface-recessed);
    overflow: hidden;
  }

  .fill {
    display: block;
    height: 100%;
    width: var(--pct);
    min-width: 6px;
    border-radius: var(--radius-pill);
    transform-origin: left center;
    transform: scaleX(0);
    transition: transform 0.72s var(--e) var(--delay, 0ms);
  }

  .bench-sec.seen .fill {
    transform: scaleX(1);
  }

  .fill.primary {
    background: var(--accent);
  }

  .fill.secondary {
    background: color-mix(in srgb, var(--accent) 44%, var(--surface-recessed));
  }

  .fill.baseline {
    background: color-mix(in srgb, var(--fg) 22%, transparent);
  }

  /* Quiet summary strip along the bottom of the grid card */
  .card-foot {
    margin-top: clamp(22px, 2.8vh, 30px);
    padding-top: 14px;
    border-top: 0.5px solid var(--border);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 6px 12px;
    font-size: 12px;
    color: var(--fg-3);
    font-variant-numeric: tabular-nums;
  }

  .card-foot strong {
    color: var(--fg);
    font-weight: 600;
  }

  .card-foot i {
    width: 2.5px;
    height: 2.5px;
    border-radius: 50%;
    background: var(--fg-3);
    opacity: 0.5;
    display: block;
  }

  /* ——— Methodology dialog ——— */
  .method-dialog {
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--fg);
    max-width: min(740px, calc(100vw - 32px));
    max-height: min(82svh, 760px);
    width: 100%;
    margin: auto;
    overflow: visible;
  }

  .method-dialog::backdrop {
    background: rgb(10 10 14 / 0.48);
    -webkit-backdrop-filter: blur(8px);
    backdrop-filter: blur(8px);
  }

  .dialog-sheet {
    display: flex;
    flex-direction: column;
    max-height: min(82svh, 760px);
    border-radius: var(--radius-card);
    background: var(--panel);
    box-shadow: var(--card-shadow), 0 24px 64px -18px rgb(0 0 0 / 0.36);
    overflow: hidden;
  }

  .dialog-head {
    padding: 20px 24px 16px;
    border-bottom: 0.5px solid var(--border);
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
    flex: none;
  }

  .dialog-head h3 {
    margin: 0;
    font-size: 17px;
    font-weight: 640;
    letter-spacing: -0.02em;
    color: var(--fg);
  }

  .dialog-head p {
    margin: 4px 0 0;
    font-size: 12.5px;
    color: var(--fg-3);
  }

  .close-btn {
    width: 28px;
    height: 28px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: var(--surface);
    color: var(--fg-2);
    display: grid;
    place-items: center;
    cursor: pointer;
    flex: none;
    transition: background 0.15s ease, color 0.15s ease;
  }
  .close-btn:hover {
    background: var(--surface-hover);
    color: var(--fg);
  }
  .close-btn svg {
    width: 13px;
    height: 13px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
  }

  .dialog-body {
    padding: 18px 24px 24px;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 20px;
    -webkit-user-select: text;
    user-select: text;
  }

  .method-notes {
    display: flex;
    flex-direction: column;
    gap: 8px;
    font-size: 13px;
    line-height: 1.55;
    color: var(--fg-2);
  }

  .method-notes p {
    margin: 0;
  }

  .method-notes strong {
    color: var(--fg);
    font-weight: 600;
  }

  .dialog-body code {
    font-family: ui-monospace, "SF Mono", SFMono-Regular, Menlo, monospace;
    font-size: 11.5px;
    padding: 1px 5px;
    border-radius: 5px;
    background: var(--surface);
    color: var(--fg);
  }

  .tbl-block h4 {
    margin: 0 0 8px;
    font-size: 13px;
    font-weight: 620;
    color: var(--fg);
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 4px 12px;
  }

  .tbl-block h4 span {
    font-size: 12px;
    font-weight: 450;
    color: var(--fg-3);
    font-variant-numeric: tabular-nums;
  }

  .tbl-wrap {
    border-radius: var(--radius-inner);
    background: var(--surface);
    box-shadow: 0 0 0 0.5px var(--border);
    overflow-x: auto;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }

  th,
  td {
    padding: 7px 10px;
    text-align: right;
    white-space: nowrap;
  }

  th:first-child,
  td:first-child {
    text-align: left;
  }

  th {
    font-weight: 560;
    color: var(--fg-3);
    border-bottom: 0.5px solid var(--border);
  }

  td {
    color: var(--fg-2);
    border-top: 0.5px solid var(--border);
  }

  tbody tr:first-child td {
    border-top: 0;
  }

  tbody tr.total td {
    font-weight: 620;
    color: var(--fg);
  }

  .role {
    color: var(--fg-3);
    margin-left: 4px;
  }

  .tbl-note {
    margin: 7px 0 0;
    font-size: 12px;
    line-height: 1.45;
    color: var(--fg-3);
  }

  @media (max-width: 980px) {
    .head-card {
      align-items: flex-start;
    }
    .meta {
      align-items: flex-start;
      text-align: left;
    }
    .charts {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (max-width: 640px) {
    .charts {
      grid-template-columns: 1fr;
      gap: 22px;
    }
    .row {
      grid-template-columns: 96px minmax(0, 1fr) 78px;
    }
    .card-foot {
      justify-content: flex-start;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .fill {
      transform: scaleX(1);
      transition: none;
    }
  }
</style>
