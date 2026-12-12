---
name: "Tania"
description: "Swiss-grid B2B AI workspace design system with ultra-light alabaster surfaces, 1px hairline borders, liquid glass translucency, and restrained emerald/amber semantic accents."
---

## Overview

**Tania** is a precision-engineered B2B AI operations and financial intelligence workspace built for finance leads, controllers, and operations teams. The interface pairs Swiss International Typographic Style—strict hairline grid alignment, generous whitespace, and tabular numerals—with subtle Apple-style liquid glass translucency on floating navigation and status bars.

The visual language balances **Minimalism** and **Glassmorphism**: an ultra-light alabaster and cool-gray canvas keeps attention on executive dashboards, document audits, customer care threads, and voice transcriptions, while translucent frosted overlays (`backdrop-blur`) create quiet spatial separation without heavy drop shadows.

## Colors

The palette is anchored in high-contrast deep slate ink (`#0F172A`) on an ultra-light alabaster/cool-gray canvas (`#F7F8FA`), with crisp `#E2E5EA` hairline borders. Semantic accents are strictly restrained: **Emerald** signals active security shields, verified OCR extractions, and positive variance; **Amber** flags exceptions such as VAT mismatches.

- **Primary:** Deep slate ink (`#0F172A` in light mode) for primary actions, active states, and high-contrast headings.
- **Surfaces:** Alabaster (`#F7F8FA`) base canvas stepping cleanly to pure white (`#FFFFFF`) data cards and cool-gray (`#F1F3F6`) secondary panels.
- **Semantic Accents:** Emerald (`#059669`) for PII Shield and verified states; Amber (`#D97706`) for VAT mismatch and review flags.

```yaml
colors:
  emerald: "#059669"
  on-emerald: "#1C1C1C"
  emerald-container: "#ECFDF5"
  on-emerald-container: "#065F46"
  amber: "#D97706"
  on-amber: "#2A2A2A"
  amber-container: "#FFFBEB"
  on-amber-container: "#92400E"
  light:
    primary: "#0F172A"
    on-primary: "#FFFFFF"
    primary-container: "#E2E8F0"
    on-primary-container: "#0F172A"
    secondary: "#475569"
    on-secondary: "#FFFFFF"
    secondary-container: "#F1F5F9"
    on-secondary-container: "#334155"
    tertiary: "#059669"
    on-tertiary: "#1C1C1C"
    tertiary-container: "#ECFDF5"
    on-tertiary-container: "#065F46"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#F7F8FA"
    on-background: "#0F172A"
    surface: "#F7F8FA"
    surface-dim: "#E8EAEE"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F1F3F6"
    surface-container: "#EAECEF"
    surface-container-high: "#E2E5EA"
    surface-container-highest: "#D8DCE3"
    on-surface: "#0F172A"
    surface-variant: "#E2E5EA"
    on-surface-variant: "#475569"
    outline: "#64748B"
    outline-variant: "#E2E5EA"
    inverse-surface: "#1E293B"
    inverse-on-surface: "#F8FAFC"
    inverse-primary: "#BEC6E0"
  dark:
    primary: "#BEC6E0"
    on-primary: "#1E293B"
    primary-container: "#0F172A"
    on-primary-container: "#E2E8F0"
    secondary: "#C4C6D1"
    on-secondary: "#2D3039"
    secondary-container: "#334155"
    on-secondary-container: "#E2E8F0"
    tertiary: "#34D399"
    on-tertiary: "#064E3B"
    tertiary-container: "#065F46"
    on-tertiary-container: "#A7F3D0"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#111317"
    on-background: "#F1F5F9"
    surface: "#111317"
    surface-dim: "#111317"
    surface-bright: "#1E222A"
    surface-container-lowest: "#0C0E12"
    surface-container-low: "#171A20"
    surface-container: "#1D2128"
    surface-container-high: "#252A33"
    surface-container-highest: "#2E3440"
    on-surface: "#F1F5F9"
    surface-variant: "#2E3440"
    on-surface-variant: "#94A3B8"
    outline: "#64748B"
    outline-variant: "#2E3440"
    inverse-surface: "#F1F5F9"
    inverse-on-surface: "#1E293B"
    inverse-primary: "#0F172A"
```

## Typography

Tania uses a Swiss grotesque and humanist sans pairing from Google Fonts: **Schibsted Grotesk** for display KPIs, column headers, and section titles; **Commissioner** for conversational AI threads, table cells, and UI controls; and **Source Code Pro** for invoice IDs, tax codes, and masked PII tokens. Every financial figure, percentage, and timestamp uses `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Schibsted Grotesk"
    fontSize: 36px
    fontWeight: 600
    lineHeight: 40px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Schibsted Grotesk"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Schibsted Grotesk"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 30px
    letterSpacing: -0.4px
  headline-md:
    fontFamily: "Schibsted Grotesk"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.2px
  headline-sm:
    fontFamily: "Schibsted Grotesk"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: -0.1px
  title-md:
    fontFamily: "Commissioner"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Commissioner"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Commissioner"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Commissioner"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Commissioner"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  label-md:
    fontFamily: "Commissioner"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Commissioner"
    fontSize: 10px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.4px
  mono-md:
    fontFamily: "Source Code Pro"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "Source Code Pro"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0px
```

## Layout & Spacing

The desktop workspace uses a **3-column Fluid Grid** optimized for 16:9 viewports (`1280px` and above) across four extensions (**Dashboard**, **Audit**, **Customer Care**, and **Transcribe**):
1. **Left Sidebar (`240px`–`260px`)**: Frosted translucent navigation rail with organization switcher, Extensions status list, and shared workspace files.
2. **Center Work Column (`minmax(360px, 1fr)`)**: Focused AI thread, support queue, or recording transcript with sticky frosted status bar (`PII Shield Active`), citation chips, and floating composer or playback dock.
3. **Right Live Canvas (`minmax(460px, 1.35fr)`)**: Crisp Swiss-grid workspace canvas adapting to each extension—executive KPIs and charts in **Dashboard**, revised document inspection and invoice ledger in **Audit**, ticket details and SLA metrics in **Customer Care**, and speaker/action-item extraction in **Transcribe**.

Spacing follows a strict `4px` base grid (`4px`, `8px`, `12px`, `16px`, `20px`, `24px`, `32px`).

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 32px
  page-margin: 20px
```

## Elevation & Depth

Hierarchy is established through **1px hairline borders** (`outline-variant`), subtle tonal stepping (`surface` → `surface-container-lowest`), and **Apple-style liquid glass translucency** (`bg-white/75 backdrop-blur-md`) on floating status bars, the left translucent sidebar, and the floating chat composer. Heavy drop shadows are avoided; only floating glass bars may use a whisper-soft `0 1px 2px rgba(15, 23, 42, 0.04)` hairline shadow.

## Shapes

Corner radii are crisp and architectural, keeping cards sharp enough for Swiss grid precision while softening interactive pills and glass overlays.

```yaml
rounded:
  xs: 4px
  sm: 6px
  DEFAULT: 8px
  md: 10px
  lg: 12px
  xl: 16px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are crisp, immediate, and understated. Interactive hover states and citation chip highlights settle within `120ms`. Nothing loops or bounces.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Direct, analytical, and verifiable. Every AI claim links to an inline source citation chip.
- **Capitalisation:** Sentence case for headings, buttons, and table headers; uppercase reserved strictly for currency codes (`MKD`, `VAT`) and compact micro-labels.
- **Numbers & Currency:** Always format Macedonian Denar as `1,240,500 MKD` or `MKD 1,240,500` consistently with `tabular-nums`. Dates use ISO-short format (`12 Dec 2026`).
- **Status labels:** Concise 1–3 word pills (`Active`, `Connected`, `VAT Mismatch`, `Verified`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
