---
name: CampusLost (Campus Map)
description: Calm, structured lost-and-found notice board and verified Security desk handover platform for the Atria campus.
colors:
  canvas: "#F3F5F7"
  navy-hero: "#0F1B2D"
  navy-panel: "#16263D"
  surface: "#F6F7F7"
  card-surface: "#FFFFFF"
  card-border: "#DDE1E5"
  surface-hover: "#E6E9EC"
  tile-bg: "#E5E9EC"
  skeleton: "#DCE0E3"
  ink: "#15202B"
  ink-muted: "#4A5561"
  rule: "#C6CCD1"
  accent: "#B93E0B"
  accent-hover: "#963108"
  accent-ink: "#FFFFFF"
  lost: "#A1271B"
  lost-tint: "#F9E5E3"
  found: "#1E6B47"
  found-tint: "#E2F0E9"
  matched: "#1F4E8C"
  pending: "#8A5A00"
  returned: "#4A5561"
  tint-slate: "#E7EAED"
  tint-slate-ink: "#3D4852"
  tint-blue: "#E5EDF6"
  tint-blue-ink: "#1F4E8C"
  tint-teal: "#E2F0EE"
  tint-teal-ink: "#175C54"
  tint-amber: "#F5ECD9"
  tint-amber-ink: "#7A4F00"
  tint-sage: "#E6EFE9"
  tint-sage-ink: "#1E6B47"
typography:
  display:
    fontFamily: "'Bricolage Grotesque', sans-serif"
    fontSize: "48px"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "'Bricolage Grotesque', sans-serif"
    fontSize: "28px"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.015em"
  title:
    fontFamily: "'Bricolage Grotesque', sans-serif"
    fontSize: "21px"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.01em"
  body:
    fontFamily: "'Public Sans', sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "'Public Sans', sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.4
  mono:
    fontFamily: "'IBM Plex Mono', monospace"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.4
rounded:
  sm: "8px"
  md: "12px"
  lg: "18px"
  xl: "24px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  base: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "48px"
  3xl: "64px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-ink}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
  button-primary-hover:
    backgroundColor: "{colors.accent-hover}"
  button-secondary:
    backgroundColor: "{colors.card-surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
  card:
    backgroundColor: "{colors.card-surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "12px"
---

# Design System: CampusLost ("Campus Map")

## Overview

**Creative North Star: "The Campus Notice Board on a Blueprint"**

CampusLost uses the "Campus Map" design system across every public, student, and Security desk surface. Deep navy hero and navigation landmarks (`#0F1B2D` to `#16263D`) overlaid with slow-drifting topographic SVG contour lines ground elevated white (`#FFFFFF`) panels and cards above a cool `#F3F5F7` canvas patterned with static 4.5% opacity navy contours.

One signal orange (`#B93E0B`) serves as the single interactive brand accent across buttons, focus rings, logo marks, and map pin accents. Copy reads like a helpful campus notice board: plain, specific to Atria landmarks, and free of hype or promotional filler.

## Colors

The palette pairs high-contrast ink neutrals with deep campus navy landmarks, signal orange primary actions, and five muted WCAG AA (`>= 4.5:1`) category placeholder tints verified in `scripts/contrast.mjs` (`41/41` token pairs).

### Primary
- **Signal Orange** (`--accent` `#B93E0B`, hover `--accent-hover` `#963108`, ink `--accent-ink` `#FFFFFF`): Primary action buttons, input/textarea/select focus rings, `Tag` brand mark, unread notification pill, and active wizard step numbers.
- **Deep Campus Navy** (`--navy-900` `#0F1B2D`, `--navy-800` `#16263D`, ink `--navy-ink` `#FFFFFF`, muted `--navy-ink-2` `#C2CDDB`): Directional `160deg`–`175deg` hero bands, split auth brand panels, Admin portal sidebar, public return stats banner, and footer.

### Semantic & Category Tints
- **Lost & Found Chips**: Solid `--accent` (`#B93E0B`) + white text on Lost browse card overlays (`5.59:1`), `--found` (`#1E6B47`) + white text on Found browse card overlays (`6.46:1`), and soft tint pills (`--lost` on `--lost-tint` `#F9E5E3`, `--found` on `--found-tint` `#E2F0E9`) inline in tables and detail facts.
- **Lifecycle Statuses**: Small `6px` dot + label using `--found` (`#1E6B47`), `--matched` (`#1F4E8C`), `--pending` (`#8A5A00`), `--returned` (`#4A5561`), and `--lost` (`#A1271B`).
- **Category Icon Tints**: `--tint-slate` (`#E7EAED` / `#3D4852`) for sensitive items, `--tint-blue` (`#E5EDF6` / `#1F4E8C`), `--tint-teal` (`#E2F0EE` / `#175C54`), `--tint-amber` (`#F5ECD9` / `#7A4F00`), and `--tint-sage` (`#E6EFE9` / `#1E6B47`).

### Neutral
- **Canvas** (`--bg` `#F3F5F7`): Page background with static fixed 4.5% navy SVG contour pattern.
- **Surfaces & Borders**: White elevated panels (`--card-surface` `#FFFFFF`), recessed wells (`--surface` `#F6F7F7`), hover tint (`--surface-hover` `#E6E9EC`), subtle card borders (`--card-border` `#DDE1E5`), control borders (`--rule` `#C6CCD1`), primary ink (`--ink` `#15202B`), and secondary ink (`--ink-2` `#4A5561`).

## Typography

**Display Font:** `Bricolage Grotesque` (`600`, `700` via `@fontsource/bricolage-grotesque`)
**Body Font:** `Public Sans` (`400`, `600`, `700` via `@fontsource/public-sans`)
**Code / RefCode Font:** `IBM Plex Mono` (`500` via `@fontsource/ibm-plex-mono`)

### Hierarchy
- **Display `h1`**: `48px` desktop (`34px` at `<= 640px`), `700`, `1.15` line-height, `-0.02em` letter-spacing.
- **Headline `h2`**: `28px`, `700`, `1.15`, `-0.015em` (`--text-xl`; used as top title inside the dense Admin workspace).
- **Title `h3`**: `21px`, `700`, `1.15`, `-0.01em`.
- **Body**: `17px`, `400`, `1.5` line-height, `68ch` measure cap in prose (`15px` `--text-sm` for dense controls/tables, `13px` `--text-xs` for metadata and dates).
- **Mono**: Strictly reference codes (`CL-YYYY-NNNN`), USN identifiers, unread counts, and Admin numeric summaries — never prose dates.

## Layout

- **Max container width**: `1120px` (`--max-width`) centered across public and student pages, with overlapping primary white panels pulled `-48px` (`--space-7`) over the bottom of each navy `PageHero` band and a `96px` soft vertical navy fade (`rgba(15, 27, 45, 0.06)` to transparent).
- **Spacing scale**: `4`, `8`, `12`, `16`, `24`, `32`, `48`, `64` px (`--space-1`..`--space-8`).
- **Browse responsive adaptation**: Desktop and tablet (`> 640px`) display an equal-height card grid (`repeat(auto-fill, minmax(min(300px, 100%), 1fr))`, `24px` gap). Below `640px`, Browse switches automatically to compact single-screen `ItemRow` lists inside a white card panel.
- **Admin workspace**: Sticky `248px` left navy sidebar paired with a fluid full-width workspace (`padding: 24px 32px 48px`) and single-row desktop toolbars.

## Elevation & Depth

Surfaces sit cleanly in three tiers: the patterned `#F3F5F7` canvas, soft-shadowed `#FFFFFF` primary panels/cards, and `#F6F7F7` recessed inner wells. Native `<dialog>` drawers and modals use `rgba(15, 27, 45, 0.48)` backdrops with zero blur or glassmorphism.

### Shadow Vocabulary
- **`--shadow-card`**: `0 1px 2px rgba(15, 27, 45, 0.06), 0 4px 12px rgba(15, 27, 45, 0.04)`
- **`--shadow-card-hover`**: `0 4px 10px rgba(15, 27, 45, 0.08), 0 12px 24px rgba(15, 27, 45, 0.06)`

## Shapes

- **Cards and floating panels**: `18px` (`--radius-lg`); Home section cards and the floating search panel use `24px` (`--radius-xl`).
- **Inputs, selects, buttons, filter chips, category tiles, card photo frames, and compact rows**: `12px` (`--radius-md`).
- **Status pills, small badges, and overflow buttons**: `8px` (`--radius-sm`).

## Components

### Buttons
- **Shape**: `12px` radius (`--radius-md`), `48px` min-height (`36px` `.sm` desktop, `44px` mobile), `150ms ease` transitions.
- **Variants**: `.primary` (`#B93E0B` fill, `#FFFFFF` text), `.secondary` (`#FFFFFF` fill, `1px solid #C6CCD1`), `.ghost` (transparent, `1px solid #C6CCD1`), `.danger` (transparent, `1px solid #A1271B` text/border).

### Cards (`ItemCard`) & Compact Rows (`ItemRow`)
- **Card media**: Items with photos show a full `3:2` cropped `object-fit: cover` frame; items without photos show a compact `76px` soft-tinted category icon band overlaid with faint static contours so no large empty square wastes vertical space.
- **Privacy enforcement**: When `item.detailsHidden` is `true` (sensitive items viewed by strangers), photos, description, color, and brand are omitted and replaced with `"Details hidden for security. Claim with proof of ownership at the Security desk."`, and reporter names shorten to `"First L."`.
- **Consistency**: Every card displays its `StatusLabel` (including `Open`) and pins the truncated `"Zone, floor · relative date"` + status baseline cleanly to the card bottom, rendering immediately with no staggered reveal.

### Navigation (`Header`)
- Transitions over `150ms` from transparent white-text over hero bands to solid `#FFFFFF` with `1px` bottom border after `8px` scroll.
- Left cluster: `CampusLost` logo + `40px` links (`Browse`, `My reports` when signed in, `Admin` for admins) with subtle active bottom underline.
- Right cluster: `40px` notification bell popover (60s visibility-aware unread polling), single orange `Report item` dropdown (`I lost something` / `I found something`), and `40px` initials avatar menu (or plain `Log in` link when signed out). Below `768px`, shows logo, bell, and menu drawer toggle.

### Report Form (`ItemForm`)
- Focused `760px` card with collapsible `"How it works"` bar and 3 validated steps (`1 What · 2 Where & when · 3 Photo & submit`), live character counters instead of `"max N characters"` copy, `(optional)` markers only on optional fields, icon tile category grid, searchable grouped campus location combobox, quick date presets (`Today`, `Yesterday`, `Pick a date`), drag-and-drop `ImagePicker` (create mode), and sticky mobile footer actions.
- Reuse mode supports `/items/:id/edit` with locked report type and read-only existing photos.

### Motion & Backdrop (`MapBackdrop`)
- Hero and auth panels feature slow-drifting topographic SVG contour layers (`48s` / `56s` `translate3d`, alternate) and subtle orange map pin pulses positioned away from the header logo; disabled globally under `prefers-reduced-motion: reduce`.

## Do's and Don'ts

### Do:
- **Do** keep `scripts/contrast.mjs` passing across every foreground/background token pair (`>= 4.5:1`).
- **Do** preserve `:focus-visible` outlines (`2px solid --accent` on form fields, `--ink` on light controls, `--navy-ink` on navy controls) and `:focus:not(:focus-visible) { outline: none }`.
- **Do** format locations consistently via `MetaContext.formatLocation` (`"Zone label, floor label"` or location detail when `other`).

### Don't:
- **Don't** add gradients outside the documented `--navy-900` -> `--navy-800` directional hero/panel/sidebar/stats surfaces, and never use radial gradients or `backdrop-filter` glass blur.
- **Don't** add em dashes, emojis, exclamation-mark marketing copy, banned font stacks (`Inter`, `Space Grotesk`, `Geist`, `system-ui`), or staggered card reveal animations.

## Visual polish layer (Dec 2026)

- **Depth**: Layered, softer shadows (`--shadow-card`, `--shadow-card-hover`, `--shadow-elevated`, `--shadow-lg`) with negative spread for a floating feel.
- **Navy surfaces**: `--gradient-navy` adds a soft blue glow (top right) and orange glow (bottom left) to the hero bands, auth brand panels, and stats banner. All text pairs stay above `7:1` at the glow peaks.
- **Primary actions**: `--gradient-accent` / `--gradient-accent-hover` (every stop `>= 4.8:1` with white text) plus `--glow-accent` on hover.
- **Glass**: The scrolled header and Home search panel use translucent white with `backdrop-filter` blur, falling back to solid white where unsupported.
- **Focus**: Inputs, selects, date fields, textareas, and the location picker add a soft `--ring-focus` halo alongside the existing `2px` accent outline.
- **Canvas**: Faint blue and orange radial washes sit over the contour pattern; `<main>` fades in on route change (opacity only, disabled under reduced motion).
- **Tabs**: Student portal tabs (`Tabs.jsx`) and Admin section tabs use a segmented control: recessed `--surface` track, white raised active segment, and pill count badges (orange on the active tab). The student track scrolls sideways on small screens.
- **Status pills**: Fully rounded (`--radius-pill`) with a faint inset ring; lifecycle dots have a soft halo.
- **Stat tiles**: Student summary tiles and Admin dashboard metric cards are buttons with a tinted icon badge and a matching gradient wash (amber, blue, teal, and Lost/Found tints). Student tiles jump to their tab.
- **Wizard stepper**: The active step is a raised pill with an orange-gradient number. Completed steps show a green check, and the progress bar has an orange glow.
- **Admin portal**: The sidebar has corner glows and an orange-gradient active item. Tables sit in a rounded bordered frame with uppercase column headers, and hovering a clickable row shows an orange edge.
- **Empty states**: Centered, with a haloed circular icon badge.
