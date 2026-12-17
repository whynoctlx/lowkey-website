---
name: Lowkey
description: Spotify, quieter. A light, warm-paper site with dusk light from the Lowkey icon, presenting a native, lightweight Spotify player for the Mac.
colors:
  paper: "#fbf8f4"
  ink: "#17141f"
  ink-2: "#5c566a"
  ink-3: "#8f889c"
  line: "rgb(23 20 31 / 0.08)"
  violet: "#7c4dff"
  pink: "#ff4fa3"
  peach: "#ff9a62"
  rose: "#e2477d"
  live: "#2fa84f"
  web: "#c2185b"
gradients:
  dusk: "linear-gradient(100deg, #7c4dff, #ff4fa3 55%, #ff9a62)"
typography:
  family: "-apple-system, BlinkMacSystemFont, SF Pro Text, system-ui, sans-serif"
  display:
    fontSize: "clamp(56px, 9vw, 120px)"
    fontWeight: 800
    lineHeight: 0.98
    letterSpacing: "-0.05em"
  headline:
    fontSize: "clamp(40px, 5.6vw, 76px)"
    fontWeight: 800
    lineHeight: 1.02
    letterSpacing: "-0.045em"
  doc-title:
    fontSize: "clamp(44px, 6vw, 76px)"
    fontWeight: 800
    lineHeight: 1.02
    letterSpacing: "-0.045em"
  lead:
    fontSize: "clamp(18px, 1.6vw, 22px)"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "-0.012em"
  prose:
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.72
  figure:
    fontSize: "clamp(44px, 5vw, 64px)"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.045em"
  eyebrow:
    fontSize: "14px"
    fontWeight: 600
  button:
    fontSize: "17px"
    fontWeight: 600
    letterSpacing: "-0.01em"
  fine:
    fontSize: "13px"
    fontWeight: 500
rounded:
  icon: "4px"
  window: "14px"
  qa: "20px"
  panel: "28px"
  panel-lg: "32px"
  cta: "clamp(28px, 4vw, 44px)"
  pill: "999px"
spacing:
  gutter: "clamp(20px, 5vw, 56px)"
  page: "1080px"
  panel-max: "1180px"
  chapter-pad: "clamp(80px, 12vh, 140px) 20px"
  head-gap: "56px"
motion:
  ease: "cubic-bezier(0.22, 1, 0.36, 1)"
components:
  button-ink:
    background: "{colors.ink}"
    textColor: "#ffffff"
    rounded: "{rounded.pill}"
    height: "52px"
    padding: "0 28px"
  button-ghost:
    background: "transparent, 1px inset ring rgb(23 20 31 / 0.14)"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    height: "52px"
    padding: "0 28px"
  eyebrow:
    background: "rgb(255 255 255 / 0.7), 1px {colors.line} ring"
    textColor: "{colors.violet}"
    rounded: "{rounded.pill}"
    padding: "6px 14px"
  panel:
    background: "{colors.line} (the 1px gaps), cells rgb(255 255 255 / 0.82–0.85)"
    rounded: "{rounded.panel}"
    shadow: "0 0 0 1px {colors.line}, 0 40px 80px -50px rgb(23 20 31 / 0.3)"
  footer:
    textColor: "{colors.ink-2}, hover/current {colors.violet}"
---

# Design System: Lowkey

## Overview

**Creative North Star: "Quiet paper at dusk"**

Every page sits on warm paper (#fbf8f4) in deep ink, lit by soft pools of the dusk colours from the Lowkey icon's sunset: violet, pink and peach. The one loud thing is the dusk gradient, and it only ever fills a few words of a headline. Everything else is calm: hairlines, white panels, plenty of room.

The home page (`Presentation.svelte`) is a long scroll of full-screen chapters: hero, Lowkey vs Spotify, features, under the hood, privacy, Lowkey 1.0, and a closing download card with the FAQ. The changelogs, privacy and terms share one reading frame (`DocShell.svelte`), and the `?<Spotify link>` handoff is a single card (`HandoffPage.svelte`). All of them end on the same footer (`Footer.svelte`).

The app itself never appears. Where a page shows it, it's a small hand-drawn HTML mock in the app's own palettes (`V1Features.svelte`, `V1Compare.svelte`), with made-up music.

**Light only, on purpose.** There is no dark mode: no dark tokens, `color-scheme: light`, one `theme-color` (paper).

**Key characteristics:**
- System font (SF Pro) only; no web fonts.
- Page palettes are local to each page (`--paper`, `--ink…`, `--violet` on `.v1`; re-pointed `--bg`, `--fg…`, `--accent` on `.doc` and `.handoff`). `src/app.css` holds the base reset, global tokens and `.wordmark`.
- Big, heavy, tightly tracked headlines (800, -0.045em) against light body copy in ink-2.
- Panels cut into cells by 1px hairline gaps, never boxed cards with gaps between them.
- Background light: radial gradient pools plus a faint 24px dot grid, both masked so they fade out before a section's edge.
- One curve, `cubic-bezier(0.22, 1, 0.36, 1)`, for arrivals, hovers and opening.

## Colors

### Ink and paper
- **paper** #fbf8f4: page ground on every page (`body:has(.v1)` too, so overscroll matches).
- **ink** #17141f: headlines, primary text, the Download button.
- **ink-2** #5c566a: body copy, leads, footer links.
- **ink-3** #8f889c: fine print, captions, measured notes, FAQ numerals, footer disclaimer.
- **line** rgb(23 20 31 / 0.08): hairlines, panel gaps, rings round pills and cards.

### Dusk
- **violet** #7c4dff: the accent. Eyebrows, links, focus outlines, icons, the open FAQ item, Lowkey's side of a comparison, footer hover.
- **pink** #ff4fa3 and **peach** #ff9a62: only in the dusk gradient and the background light pools. Peach chapters (`.chapter.peach`) switch the eyebrow and check marks to **rose** #e2477d.
- **dusk** gradient (100deg, violet → pink 55% → peach): clipped to text with `.grad` on one phrase per headline ("Just quieter.", "Not for long.", "lowkey."), on big figures and on the "next" Activity Monitor's version pill.

### Signals
- **live** #2fa84f: the dot in the release pill above the hero headline.
- **web** #c2185b on a 8% pink wash: Activity Monitor rows that are part of a web browser.
- Window lights #ff5f57 / #febc2e / #28c840 in the drawn macOS title bars.

### Named rules
**One accent rule.** Violet is the only UI accent. Pink and peach exist only as light and inside the dusk gradient.

**Gradient on words, not surfaces.** The dusk gradient fills text and tiny pills. Surfaces get it only as faint radial light (≤ 0.42 alpha, masked).

## Typography

**Font:** `-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif`. `src/app.css` sets a slightly longer stack for `body` (adds SF Pro Display and Helvetica Neue).

### Hierarchy
- **Display** (800, clamp(56px, 9vw, 120px), 0.98, -0.05em): the hero headline only.
- **Headline** (800, clamp(40px, 5.6vw, 76px), 1.02, -0.045em, `text-wrap: balance`): one per chapter. The closing card's is larger, clamp(48px, 7vw, 96px).
- **Doc title** (800, clamp(44px, 6vw, 76px)): changelogs, privacy, terms.
- **Lead / sub** (400, clamp(18px, 1.6vw, 22px), 1.45, ink-2, max 36ch, balanced): under hero and chapter headlines.
- **Figure** (800, clamp(44px, 5vw, 64px), 1, -0.045em): the "3×", "4–12×", "0" wins; tabular numerals for versions and counts.
- **Card title** (700–800, 18–26px, -0.01 to -0.03em): wins, privacy cells, legal section titles, changelog titles.
- **Body** (400, 14.5–17px, 1.45–1.55, ink-2): cell copy, FAQ answers.
- **Prose** (400, 17px, 1.72, ink-2, max 68ch, `hanging-punctuation: first`): legal text and release notes; h2 24px/650 in ink.
- **Eyebrow** (600, 14px, violet): sentence case, in a pill.
- **Fine** (500, 13px, ink-2 or ink-3): requirements row, measured notes, footer disclaimer, terms note (12px).

### Uppercase
Tracked uppercase is rare and small: `.wordmark` (600, 0.18em, the "lowkey" name on the handoff card), DocShell's rail label and prose h3/h4 (11.5–12px, 0.06–0.08em, ink-3), and the "Spotify / Lowkey" labels inside comparison drawings (10px, 0.04em). Headlines and eyebrows stay sentence case.

## Layout

The home page scrolls freely with `scroll-snap-type: y proximity`. Each chapter is a full screen (`min-height: 100svh`), centred, with clamp(80px, 12vh, 140px) vertical padding and a 56px gap from the heading block to its content. Content panels top out at 1180px (features 1120px, Activity Monitors 1280px).

The hero is a grid: release pill, headline, lead, two buttons, a requirements row and a terms note centred in the middle; three plain reasons sit at its foot, split by space, not boxes.

The closing chapter snaps to its end and holds one white card (max 1180px, radius clamp(28px, 4vw, 44px)) with the download, the download count and a two-column FAQ (sticky heading left, answers right; one column at 820px and below), then the footer.

DocShell pages: content up to `--page` (1080px) inside `--gut` padding, a centred header (eyebrow, title, lede, meta pills), then a white panel. Legal sections are a two-column grid (sticky numbered title, text up to 64ch), one column at 820px and below.

Breakpoints are per component: 1100px (Activity Monitors stack), 1000px (privacy to 2 columns), 820px (wins, FAQ, legal stack), 760px (hero reasons stack), 520px (privacy to 1 column, tighter FAQ), 480px (Activity Monitor title hides).

## Elevation & depth

Flat paper with one kind of lift: a 1px `line` ring plus a long, soft, low-alpha drop.
- **Panel:** `0 0 0 1px line, 0 40px 80px -50px rgb(23 20 31 / 0.3)`.
- **Violet lift** (Lowkey's own things: the CTA card, the switch panel, the "next" Activity Monitor, the open FAQ item): the same shape tinted `rgb(124 77 255 / 0.35–0.45)`.
- **Download button:** `0 10px 24px -14px rgb(23 20 31 / 0.6)`.
- **Chips** (`stays`): `0 0 0 1px line, 0 8px 18px -12px rgb(23 20 31 / 0.25)`.
- **Background light:** absolutely placed pools behind content (`z-index: -1`, `isolation: isolate` on the section), plain gradients with no blur filter, so they are cheap to animate.

## Components

### Buttons
- **Ink (primary):** 52px, pill, 0 28px, 17px/600, ink fill, white text, 18px stroked download glyph. Hover lifts 2px and the glyph drops 2px; press scales 0.97. Handoff uses a 50px version.
- **Ghost (secondary):** same shape, transparent with a 1px inset ring, an arrow after the label that nudges 3px on hover.
- **Focus:** 3px violet outline, 3px offset. Elsewhere 2px violet.

### Pills
Eyebrow, release pill, CTA kicker and handoff kind share one shape: 6px 14px, pill, white at 70%, 1px line ring, 14px/600. The release pill carries the green live dot and turns violet on hover.

### Hairline panels
The comparison (`.cmp`, 4 columns), features (`.grid`, 5 columns with 2/3/5-wide cards), wins, privacy and the legal document are one rounded panel whose `background` is the line colour and whose cells sit 1px apart. Cells are white at 82–85% and go fully white on hover. Feature cards fade to their own tint at the foot (violet, peach, mint, sky, butter, rose).

### Comparison cells (`V1Compare`)
Label (13px/600 violet), one sentence, then a drawing pinned to the cell's foot: Spotify's half greyscale at 60% opacity, a dashed divider, Lowkey's half in colour on a faint violet glow. The "old" set compares Lowkey 0.x with 1.0.

### Activity Monitors
Three drawn macOS windows (radius 14, traffic lights, version pill, engine tag) listing real processes; browser rows in the web pink, a usage strip and a big process count underneath. The last ("next") one has the violet lift, a dusk version pill and a dusk count.

### FAQ
Cards (radius 20, ink at 2.5%) with a numeral, the question and a plus that rotates into a minus. One open at a time; the open card turns white with the violet lift and its answer opens by animating `grid-template-rows` 0fr → 1fr while the text fades and rises 6px.

### DocShell
Paper with the dusk light and dot grid in the top 720px. Header pills, a meta row of 28px pills (`.hot` in a 14% violet wash), a sticky 200px rail beside the prose on changelog detail pages, and a white panel (radius 32) for the content. The changelog list is one whole-card link per release: big version number, title, summary, tag pills and an arrow that slides 4px on hover; the latest has a faint violet light.

### Handoff card
Max 380px, radius 24, white at 90%, a light panel shadow, on the dusk light. The mark in a 48px tile (breathes while opening), a 26px/700 headline, the item kind in ink-3 ("Song from Spotify"), one 46px ink button and "Open in Spotify instead" as a plain text link. If the app didn't take the link, a hint slides open under a hairline with a violet Download link. `/handoff` shows it with a sample song and opens nothing (`test` prop).

### Footer
Centred, own fixed colours (so it looks the same on any page): 14px/600 links in ink-2, violet on hover and for the current page, Home hidden on the home page, then the 13px ink-3 line "Unofficial, not affiliated with Spotify AB."

### Scroll hint
Fixed bottom right: "Scroll to explore" in 13px ink-3 beside a 36px hairline with a violet dot gliding down it. Shows 0.8s after load, hides once the closing chapter is in view.

## Motion

- **Hero entrance:** each item fades in, rises 18px and unblurs from 8px over 1s, staggered 100/180/260/340ms; the reasons follow at 420ms.
- **Scroll arrivals:** `.rise` elements fade in and rise 24px (opacity 1s, translate 1.1s) when 15% visible, once. Comparison cells stagger 60ms.
- **Light:** background pools drift (translate 4%/6%, scale 1.08) over 16–24s, alternating.
- **Page to page:** a 0.28s view-transition cross-fade where supported.
- **Drawings** loop their own small animations (gliding titles, sliding covers, equalisers) inside the feature and comparison cells.
- **Reduced motion:** no drift, no entrance, `.rise` shown at once, no smooth scroll, FAQ opens without transition, drawings stop.

## Do's and Don'ts

### Do
- **Do** keep every page light, on paper, in ink.
- **Do** put the dusk gradient on one phrase per headline, no more.
- **Do** build groups as one hairline panel, not separate cards.
- **Do** fade background light out before a section's edge, so sections meet on plain paper.
- **Do** keep claims measured and dated ("Lowkey 0.7 and Spotify 1.3.9, … Mac mini M4 Pro").
- **Do** draw the app in HTML with its own palettes and made-up music.

### Don't
- **Don't** load a web font.
- **Don't** add a second UI accent; pink and peach are light, not buttons.
- **Don't** use blur filters for background light.
- **Don't** show real screenshots, invented testimonials or user counts.
- **Don't** add a dark mode to a page without first giving every page-local token a dark counterpart.
