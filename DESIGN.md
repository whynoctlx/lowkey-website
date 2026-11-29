---
name: Lowkey
description: Spotify, quieter. The site in the app's own native Mac look, presenting a native, lightweight Spotify desktop player.
colors:
  bg: "#f4f4f5"
  panel: "#ffffff"
  fg: "#111113"
  fg-2: "#52525b"
  fg-3: "#6b6b73"
  border: "#e7e7ea"
  border-strong: "#d4d4d8"
  accent: "#9b5de5"
  on-accent: "#ffffff"
typography:
  display:
    fontFamily: "-apple-system, BlinkMacSystemFont, SF Pro Text, SF Pro, system-ui, sans-serif"
    fontSize: "clamp(44px, 6.2vw, 80px)"
    fontWeight: 700
    lineHeight: 1.04
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "-apple-system, BlinkMacSystemFont, SF Pro Text, SF Pro, system-ui, sans-serif"
    fontSize: "clamp(30px, 3vw, 44px)"
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: "-0.022em"
  figure:
    fontFamily: "-apple-system, BlinkMacSystemFont, SF Pro Text, SF Pro, system-ui, sans-serif"
    fontSize: "clamp(20px, 1.8vw, 26px)"
    fontWeight: 700
    letterSpacing: "-0.02em"
    fontFeature: "tnum"
  lead:
    fontFamily: "-apple-system, BlinkMacSystemFont, SF Pro Text, SF Pro, system-ui, sans-serif"
    fontSize: "clamp(17px, 1.4vw, 21px)"
    fontWeight: 400
    lineHeight: 1.42
    letterSpacing: "-0.01em"
  body:
    fontFamily: "-apple-system, BlinkMacSystemFont, SF Pro Text, SF Pro, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.47
    letterSpacing: "-0.008em"
  label:
    fontFamily: "-apple-system, BlinkMacSystemFont, SF Pro Text, SF Pro, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 500
  button:
    fontFamily: "-apple-system, BlinkMacSystemFont, SF Pro Text, SF Pro, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 500
    letterSpacing: "-0.01em"
  mark:
    fontFamily: "-apple-system, BlinkMacSystemFont, SF Pro Text, SF Pro, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    letterSpacing: "-0.01em"
rounded:
  sm: "6px"
  md: "10px"
  lg: "12px"
  full: "999px"
spacing:
  sp-1: "4px"
  sp-2: "8px"
  sp-3: "12px"
  sp-4: "16px"
  sp-5: "24px"
  sp-6: "32px"
  sp-7: "48px"
  gutter: "clamp(16px, 3.2vw, 48px)"
  column: "min(30vw, 400px)"
  bar: "52px"
components:
  button-raised:
    background: "{colors.accent} gradient (--raised)"
    textColor: "{colors.on-accent}"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    padding: "0 24px"
    height: "40px"
  button-neutral:
    background: "glass (--raised-n)"
    textColor: "{colors.fg}"
    typography: "{typography.button}"
    rounded: "{rounded.md}"
    padding: "0 24px"
    height: "40px"
  button-small:
    background: "{colors.accent} gradient (--raised)"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.sm}"
    padding: "0 12px"
    height: "28px"
  back-to-top:
    background: "glass (--raised-n)"
    textColor: "{colors.fg-2}"
    rounded: "{rounded.full}"
    size: "36px"
  grouped-list:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.md}"
  footer:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.fg-3}"
---

# Design System: Lowkey

## Overview

**Creative North Star: "The App, Opened Up"**

The site wears the app's own native Mac look: the system font (SF Pro), the app's neutrals and purple accent, glass bars, raised buttons and grouped lists like System Settings. Site and live demo window read as one product, not a sleeve around it.

The page is a presentation, one chapter per screen. The sun-and-sea horizon from the Lowkey icon opens and closes it (hero and close). Between them the live demo window sits on a fixed stage right of the copy and plays one act per chapter; the camera glides in on what the chapter is about.

Light and dark are both first-class: every token flips under `prefers-color-scheme: dark`.

**Key Characteristics:**
- SF Pro via the system stack only; no web fonts.
- Tokens copied from the app (src/lib/app/app.css): same neutrals, accent, glass, raised edges.
- 4px spacing scale (`--sp-1`..`--sp-7`), radii 6 / 10 / 12.
- Glass toolbar and chapter rail, raised accent primary, neutral raised secondary.
- Grouped lists on a panel with inset hairlines.
- Two curves: `--e` (app ease-out) for arrivals and UI, `--glide` for the stage and camera.

## Colors

### Accent
- **Accent** (`--accent`): #9b5de5, dark #b48af0. Primary button fill (as the `--raised` gradient), the bar's Download, the current rail tick, Lowkey's size figure and bar, step numerals (on a 14% wash), the live caption dot, the note link. `--on-accent` is #fff, dark #141416.

### Neutral
- **bg** #f4f4f5 / #0b0b0c: page ground.
- **panel** #fff / #141416: grouped lists, footer; base of `--glass`.
- **fg** #111113 / #ededef: headings, primary text.
- **fg-2** #52525b / #a1a1aa: body copy, nav links, list notes.
- **fg-3** #6b6b73 / #82828c: fine print, captions, idle hover ticks.
- **border** #e7e7ea / #232327 and **border-strong** #d4d4d8 / #323238: hairlines (0.5px), idle rail ticks, list outline.
- **glass**: panel at 72% (dark 66%) with `blur(24px) saturate(1.6)`.

### The Horizon's own palette
The Sky component keeps the icon's colours: sky #f8f8fa to #e6e7f2, sea #dcdeec to #eeeff3, indigo sun #8a93e6 to #434a9c, bands rgb(94 106 210). Night: sky #0e1016 to #23263b, sea #141624 to #0c0d12, pale sun #f6f6fa to #a2a8dc, bands rgb(222 225 255). These live only in the horizon.

### Named Rules
**One Accent Rule.** Purple is the only accent and marks action or Lowkey itself. Never a second hue in the site layer.

**Same Tokens Rule.** A site colour comes from the app's token set. If the app changes a token, the site follows.

## Typography

**Font:** `-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro", system-ui, "Helvetica Neue", sans-serif`. Elsewhere than Apple platforms it falls back to the system UI font.

### Hierarchy
- **Display** (700, clamp(44px, 6.2vw, 80px), 1.04, -0.03em): hero title only.
- **Headline** (700, clamp(30px, 3vw, 44px), 1.08, -0.022em): one per chapter; 28px at 860px and below.
- **Lead** (400, clamp(17px, 1.4vw, 21px), 1.42): hero paragraph, max 42ch.
- **Body** (400, 17px, 1.47, -0.008em): chapter paragraph in fg-2, max 40ch; 16px narrow.
- **Figure** (700, clamp(20px, 1.8vw, 26px), tabular): size values.
- **List text**: step names 15px/600, fact terms 13px/600, notes 13px fg-2.
- **Label** (500, 13px): nav links, rail chapter name, footer links, the demo note.
- **Fine** (12px fg-3): platform line, captions, disclaimer.
- **Mark** (600, 15px): the "Lowkey" wordmark, sentence case.

### Named Rules
**Sentence Case Rule.** No tracked uppercase labels. Everything reads like macOS UI: sentence case, slight negative tracking on large sizes.

## Layout

A 52px glass toolbar (48px narrow) spans the top, transparent while the hero is on screen. Each chapter is a full screen (100svh, min 520px) with 88px top and 64px bottom padding; copy sits in a left column of min(30vw, 400px). The stage holds the window right of that column. In the hero the window rises out of the sea; in the close it sinks below the fold.

Rhythm inside a column: 16px headline to body (24px for the hero lead), 32px to a list or button row, 8-12px between buttons and to fine print.

On desktop (min-width 861px, min-height 680px, fine pointer) one wheel gesture, arrow or space moves one chapter. Elsewhere the page scrolls natively with snap per chapter.

At 860px and below the window moves to the top (40svh) and copy runs beneath; nav links and the rail hide. At 560px and below buttons go full width.

## Elevation & Depth

- **Window** (`--window`): 0.5px edge ring, short contact shadow, 28px/64px soft drop. The demo window only.
- **Raised** (`--raised-edge`, `--raised-n-edge`): top highlight, 0.5px edge, 1px and 4/10px drops, as in the app's buttons.
- **Glass**: toolbar (when scrolled) and rail, with a 0.5px border-strong ring.
- **Grouped list**: 0.5px border-strong ring plus a 1px faint drop.

## Components

### Buttons
- **Primary:** 40px tall, radius 10, 24px side padding, 15px/500, 16px stroked download glyph. `--raised` accent gradient, `--raised-edge`. Hover brightens (filter), press scales 0.98.
- **Secondary:** same shape on `--raised-n` (glass) with `--raised-n-edge`, fg text.
- **Small (toolbar):** 28px, radius 6, 12px padding, raised accent.
- **Focus:** 2px accent outline, 2-3px offset, on everything focusable.

### Toolbar
Wordmark left (returns to chapter one), "Live demo" link and small Download right. Glass with a hairline once past the hero.

### Chapter Rail
Glass capsule, fixed bottom-left, 36px tall. One tick per chapter: 3px wide, radius 2, 8px idle (border-strong), 12px on hover (fg-3), 18px current (accent). Then chapter number (fg-3, tabular) and name (13px/500). Hidden on the hero and close.

### Back to Top
36px round, neutral raised, 15px arrow; rises 8px and fades in after the hero.

### Grouped Lists (sizes, facts, steps)
A panel with radius 10, 0.5px outline, rows split by inset hairlines (the first column isn't crossed, like System Settings). Sizes draw a 4px rounded bar per row; Lowkey's in accent. Steps put the numeral in a 24px accent-washed circle.

### Footer
Panel band with a hairline on top: 13px/500 links in fg-2, then 12px/1.5 disclaimer in fg-3.

### Horizon (Sky)
The icon made real behind the hero and close: sky gradient, a sun clipped at the horizon and cut by haze stripes, a halo, reflection bands narrowing toward the viewer. Its colours are its own. Animations stop under reduced motion.

### Live Demo Window
The real app at `/demo?embed` in an inert iframe (no focus, no pointer), driven from the page. Radius 12, `--window` shadow. A highlight ring (radius 10, accent) marks what's pressed; a caption under the window says what's happening, with a pulsing accent dot.

## Motion

- **Arrivals** (`--e`, cubic-bezier(0.22, 1, 0.36, 1)): chapter copy fades in, rises 12px and unblurs from 4px (opacity and blur 0.9s, translate 1.1s), staggered 90ms after 100ms.
- **Stage and camera** (`--glide`, cubic-bezier(0.45, 0, 0.2, 1)): stage 1.4s, camera zoom 1.2s, the highlight ring 0.6s (instant while it follows a drag).
- **Pointer** in the demo: a Mac arrow glides to each target (`--snap`, cubic-bezier(0.32, 0.72, 0, 1), 0.7s), dips on the click and sends an accent ripple (0.6s); the pressed control scales 0.95 over 480ms. The camera follows on `--snap` over 0.85s. Act pauses run at 0.7× (`PACE`).
- **Status** under the window: an accent "Playing" pill with a live equaliser while an act plays; a neutral raised "Replay" (or "Play" after a jump) once it has ended.
- **Captions:** the new one rises 4px and fades in (450ms, 120ms delay); the old one fades out in 160ms.
- Reduced motion removes the reveal, bars, stage glide, camera and paging animation.

## Do's and Don'ts

### Do:
- **Do** take colours, radii, glass and shadows from the app's tokens.
- **Do** set type in the system stack, bold and tight for headings, 17px/1.47 for body.
- **Do** space on the 4px scale.
- **Do** group related rows in a panel with inset hairlines.
- **Do** give every new token a dark counterpart.
- **Do** keep one chapter per screen, copy left, window on the stage.

### Don't:
- **Don't** load a web font.
- **Don't** add a second accent or sample colours from covers.
- **Don't** use tracked uppercase labels or kickers above headlines.
- **Don't** let the demo window take focus or pointer input; it's a performance.
- **Don't** give anything but the demo window the `--window` shadow.
