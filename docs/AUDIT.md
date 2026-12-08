# CampusLost Design and Copy Audit

Checked against `docs/DESIGN.md` across `client/src/` and `scripts/contrast.mjs`.

## Guardrail Checks

| # | Check | Status | Verified evidence in `client/src/` |
|---|-------|--------|--------------------------------------|
| 1 | Directional navy gradients limited to hero/panel/sidebar/stats surfaces; zero radial gradients | Pass | `rg -l "gradient" client/src`: `5` CSS files (`PageHero`, `AdminPortalLayout`, `Auth`, `AdminLogin`, `Home`); `rg -n "radial-gradient" client/src`: `0` hits |
| 2 | Consistent `lucide-react` icon library (`strokeWidth 1.75`) | Pass | `rg -l "lucide-react" client/src`: `24` files |
| 3 | Contoured cool-light canvas (`#F3F5F7`) with white (`#FFFFFF`) elevated cards/panels | Pass | `client/src/styles/tokens.css`, `client/src/styles/base.css` (`--bg: #F3F5F7`, static 4.5% SVG contours; `--card-surface: #FFFFFF`) |
| 4 | Single brand accent color (`--accent: #B93E0B`) plus semantic lost/found/status palette | Pass | `client/src/styles/tokens.css`, verified across `41/41` pairs in `scripts/contrast.mjs` (`>= 4.5:1`) |
| 5 | Soft elevation shadows (`--shadow-card`, `--shadow-card-hover`); zero hard offset `4px 4px 0` shadows | Pass | `rg -l "box-shadow" client/src`: `28` files; `rg -n "box-shadow:\s*[1-9]\d*px\s+[1-9]\d*px\s+0" client/src`: `0` hits |
| 6 | Campus Map border-radius tokens (`6px` / `10px` / `12px`) applied consistently | Pass | `rg -l "border-radius" client/src`: `42` files using `--radius-sm/md/lg` and pills/avatars |
| 7 | Subtle UI transitions (`150ms` / `200ms`) and `MapBackdrop` motion respecting `prefers-reduced-motion` | Pass | `rg -l "transition" client/src`: `26` files; `@keyframes` in `Skeleton.module.css` and `MapBackdrop.module.css` disabled under `prefers-reduced-motion` in `base.css` & module CSS |
| 8 | Zero liquid glass / `backdrop-filter` blur effects | Pass | `rg -l "backdrop-filter" client/src`: `0` hits |
| 9 | Zero emojis anywhere in UI or code | Pass | `rg -l "[\x{1F300}-\x{1FAFF}]" client/src`: `0` hits |
| 10 | Zero em dashes (`\u2014`) in UI copy | Pass | `rg -l "\u2014" client/src`: `0` hits |
| 11 | Zero banned font stacks (`Inter`, `Geist`, `Space Grotesk`, `system-ui`) | Pass | `rg -n "\b(Inter\|Space Grotesk\|Geist\|system-ui)\b" client/src`: `0` hits (`Bricolage Grotesque`, `Public Sans`, `IBM Plex Mono` imported via `@fontsource` in `main.jsx`) |
| 12 | Zero decorative colored left-border stripes | Pass | Only structural drawer border `border-left: 1px solid var(--card-border)` in `ReportDrawer.module.css` |
| 13 | Zero fake testimonials, invented stats, 3 pricing tiers, terminal windows, or 3 promo cards | Pass | `client/src/pages/Home.jsx` (`/api/demo/match` & `/api/stats/public` from MongoDB only) |
| 14 | Zero exclamation-mark marketing copy in JSX | Pass | `rg -n "\b[a-zA-Z0-9]+!" client/src/pages client/src/components`: `0` hits |
| 15 | Loading skeletons match each data layout | Pass | `client/src/components/skeletons/` (`ItemCardSkeleton`, `ItemRowSkeleton`, `ItemDetailSkeleton`, `MatchListSkeleton`, `ClaimSkeleton`, `TableSkeleton`) |
| 16 | Legal pages (`Terms of Service`, `Privacy Policy`) & `404` route present | Pass | `client/src/pages/Terms.jsx`, `client/src/pages/Privacy.jsx`, `client/src/pages/NotFound.jsx`, linked in `Footer.jsx` and `Register.jsx` |
| 17 | WCAG AA contrast verified across all token pairings | Pass | `node scripts/contrast.mjs`: `41/41` pairs pass (`>= 4.5:1`) |
