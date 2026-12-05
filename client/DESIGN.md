---
version: 1
name: Harvee ELP
description: "Design spec for the Harvee E-learning client: friendly, bright, readable, accessible."
inspiredBy: "https://www.designmd.co/d/duolingo"

colors:
  primary: "#58cc02" # button fill, progress, brand accents
  primary-shadow: "#58a700" # decorative 4px bottom border of primary buttons only
  on-primary: "#132a00" # label on primary fill (7.40:1)
  primary-strong: "#2b7a0b" # links, focus ring, green text on white (5.40:1)
  background: "#ffffff"
  surface-muted: "#f7f7f7"
  border: "#e5e5e5"
  text: "#3c3c3c" # 11.03:1 on white
  text-muted: "#6b6b6b" # 5.33:1 on white
  accent: "#1cb0f6" # decoration only (2.44:1, never text)
  success-surface: "#d7ffb8"
  success-border: "#58cc02"
  success-text: "#2b7a0b" # 4.85:1 on success-surface
  error-surface: "#ffdfe0"
  error: "#c81e1e" # border and text (5.74:1 on white, 4.61:1 on error-surface); destructive fill with white text
  warning: "#ffc800" # fill, with text #3c3c3c (7.10:1)
  info-text: "#0a6fa8" # 5.45:1 on white
  disabled-fill: "#e5e5e5"
  disabled-text: "#6b6b6b"

typography:
  fontFamily: "Nunito, ui-sans-serif, system-ui, sans-serif"
  fontSource: "Google Fonts CDN <link> (weights 500, 600, 700, 800)"
  body: { fontSize: 16px, lineHeight: 1.5, fontWeight: 500 }
  small: { fontSize: 14px, lineHeight: 1.45, fontWeight: 600 }
  h3: { fontSize: 20px, lineHeight: 1.3, fontWeight: 700 }
  h2: { fontSize: 24px, lineHeight: 1.25, fontWeight: 800 }
  h1: { fontSize: 32px, lineHeight: 1.2, fontWeight: 800 }
  label: { fontSize: 15px, fontWeight: 700, textTransform: uppercase, letterSpacing: 0.8px }

spacing: "Tailwind default 4px scale (use 8, 12, 16, 20, 24, 32)"

radius:
  control: 12px # buttons, inputs, answer option tiles
  card: 16px
  badge: 9999px

motion:
  fast: "150ms ease-out" # hover, press
  panel: "200ms ease-out" # dialogs, sheets
  reducedMotion: "all transitions off under prefers-reduced-motion"

breakpoints: "Tailwind defaults (sm 640, md 768, lg 1024), mobile first"

theme: light only
---

# Harvee ELP design spec

> **Credit.** Inspired by the [Duolingo DESIGN.md from designmd.co](https://www.designmd.co/d/duolingo).
> This project is not affiliated with Duolingo. No Duolingo name, logo, mascot, font or other asset is used in the app.
> The original file is kept unedited in [`DESIGN.source.md`](DESIGN.source.md). This file is the spec the client follows; the table at the end lists every change and why.

The look: bright and friendly, bold rounded type, chunky "pressable" buttons, lots of white space. Every colour pairing used for text passes WCAG AA (ratios below were computed with the WCAG relative-luminance formula, not estimated).

## 1. Colours

| Role | Value | Use | Contrast |
|---|---|---|---|
| Primary | `#58cc02` | Primary button fill, progress bars, selected-option border | n/a (fill) |
| On primary | `#132a00` | Label on primary fill | 7.40:1 |
| Primary strong | `#2b7a0b` | Links, focus ring, green text on white | 5.40:1 (white on it, and it on white) |
| Primary shadow | `#58a700` | 4px bottom border of primary buttons (decorative) | n/a |
| Text | `#3c3c3c` | All body text | 11.03:1 on white |
| Text muted | `#6b6b6b` | Secondary text, hints | 5.33:1 on white |
| Border | `#e5e5e5` | Card and input borders, secondary button border | n/a |
| Accent | `#1cb0f6` | Decoration only (illustration, badges with dark text) | 2.44:1, never used for text |

Mapped onto the CSS variables that shadcn/ReUI components read (`--primary`, `--primary-foreground`, `--destructive`, `--success`, `--warning`, `--info`, ...) in `src/index.css`.

### Semantic colours

| State | Surface | Border | Text | Contrast |
|---|---|---|---|---|
| Success / correct | `#d7ffb8` | `#58cc02` | `#2b7a0b` | 4.85:1 |
| Error / incorrect | `#ffdfe0` | `#c81e1e` | `#c81e1e` | 4.61:1 on surface, 5.74:1 on white |
| Warning (timer under 1 min, unsaved answers) | `#ffc800` | n/a | `#3c3c3c` | 7.10:1 |
| Info | white or tint | n/a | `#0a6fa8` | 5.45:1 on white |

Colour is never the only signal: every state also has an icon and a text label.

## 2. Typography

Font: **Nunito** (open licence) from the Google Fonts CDN, weights 500/600/700/800, falling back to `ui-sans-serif, system-ui, sans-serif`.

| Style | Size / line height | Weight | Tailwind |
|---|---|---|---|
| h1 | 32px / 1.2 | 800 | `text-4xl` (set to 32px) |
| h2 | 24px / 1.25 | 800 | `text-2xl` |
| h3 | 20px / 1.3 | 700 | `text-xl` |
| Body | 16px / 1.5 | 500 | `text-base` |
| Small | 14px / 1.45 | 600 | `text-sm` |
| Button and eyebrow label | 15px | 700, uppercase, 0.8px tracking | custom utility |

## 3. Buttons

- 12px radius, minimum height 48px (touch target 44px or more), horizontal padding 16 to 24px.
- **Pressable:** a 4px bottom border in a darker shade. On `:active` the border collapses to 0 and the button moves down 4px. No movement under reduced motion.
- Variants:

| Variant | Fill | Label | Bottom border |
|---|---|---|---|
| Primary | `#58cc02` | `#132a00` | `#58a700` |
| Secondary | `#ffffff`, 2px `#e5e5e5` border | `#3c3c3c` | `#e5e5e5` |
| Destructive | `#c81e1e` | `#ffffff` (5.74:1) | darker red |
| Ghost | transparent | `#2b7a0b` | none |

- Disabled: `#e5e5e5` fill, `#6b6b6b` label, no bottom border, `aria-disabled`. (4.23:1; WCAG exempts disabled controls, and the state is also shown by the flat shape.)
- Focus: 2px `#2b7a0b` ring, 2px offset, on every interactive element (`:focus-visible`).

## 4. Layout and motion

- Spacing: Tailwind's default 4px scale, using 8, 12, 16, 20, 24 and 32.
- Radius: 12px controls and answer tiles, 16px cards, pill badges.
- Cards: white, 2px `#e5e5e5` border, 16px radius, no heavy shadow.
- Motion: 150ms ease-out for hover and press, 200ms ease-out for dialogs and sheets. Everything off under `prefers-reduced-motion`.
- Breakpoints: Tailwind defaults, mobile first. Navigation collapses to a sheet below `md`.
- Light theme only.

## 5. Answer options and states

| State | Look |
|---|---|
| Default | White tile, 2px `#e5e5e5` border, letter key badge (A, B, C...) |
| Hover | `#f7f7f7` surface |
| Selected (taking) | 2px `#58cc02` border, `#d7ffb8` tint, filled radio dot |
| Disabled (time up, submitting) | Muted text, no hover |
| Review: correct answer | Success surface and border, check icon, label "Correct answer" |
| Review: student's wrong answer | Error surface and border, cross icon, label "Your answer" |
| Review: student's correct answer | Success styling, labels "Your answer" and "Correct answer" |
| Review: unanswered | Neutral, label "No answer" on the question |

## 6. Accessibility

- Every text pairing above passes AA; the table values are the computed ratios.
- Visible focus ring on every interactive element; keyboard use everywhere (Radix primitives).
- Touch targets 44px or more.
- Never colour alone: icons and text labels accompany every state.
- Timer: `role="timer"`; screen readers hear polite announcements only at 5 minutes, 1 minute and 30 seconds left.
- Respect `prefers-reduced-motion`.

## Changes from the source

| Source says | This spec | Why |
|---|---|---|
| `name: Duolingo`, `sourceUrl: duolingo.com` | `name: Harvee ELP`, credit link | The app must not use the Duolingo name; it is "inspired by" only |
| White (`#ffffff`) text on primary `#58cc02` | `#132a00` label on `#58cc02` | White on `#58cc02` is 2.09:1 and fails AA; the new label is 7.40:1 |
| Prose: on-primary `#ffffff` is "near-black" | Corrected | `#ffffff` is white; the prose contradicted its token |
| Prose: background `#ffffff` is "pale sky-blue" | Background is white | The prose contradicted its token |
| Contrast: text on background "~18:1" | 11.03:1 | Recomputed (the source used wrong RGB values) |
| Contrast: `#3c3c3c` on `#58cc02` "~9:1" | 5.28:1 (not used for labels) | Recomputed |
| Muted text `#777777` "~3.5:1" | `#6b6b6b` (5.33:1) | `#777777` is really 4.48:1, just under AA |
| Accent `#1cb0f6` "~2:1" | 2.44:1, decoration only | Recomputed; never used for text |
| No success, error or warning tokens | Semantic colours table | Needed for correct/incorrect answers, errors and the timer |
| Font `duolingo-sans` | Nunito (Google Fonts) | `duolingo-sans` is proprietary |
| Body 13px, weight 700, line height 1.23 | 16px, weight 500, 1.5 | 13px bold with tight leading is hard to read |
| Display 15px, heading 14px | h1 32, h2 24, h3 20 | The source scale had almost no hierarchy |
| 0.8px tracking on display and headings | 0.8px tracking on uppercase labels only | Keeps the signature where it helps |
| No button spec | Pressable button spec (section 3) | Missing |
| 10px spacing grid, scale [10, 20] | Tailwind 4px scale | Fits Tailwind; the source scale had two values |
| Radius 12px, prose mentions 2px | 12 controls, 16 cards, pill badges | Clear roles |
| Motion "ease" in tokens, "linear" in prose, 300ms everywhere | 150ms / 200ms ease-out, reduced motion respected | Contradiction resolved; faster feedback |
| Nine breakpoints (400 to 1280px) | Tailwind defaults | The odd values came from scraping, not design |
| No dark mode | Light only (stated) | Out of scope; listed as a known limitation |
