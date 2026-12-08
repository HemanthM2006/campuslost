# CampusLost Design and Copy Audit

Checked against `docs/DESIGN.md` across `client/src/`.

## 30 Core Rules

| # | Rule | Status | File(s) checked |
|---|------|--------|-----------------|
| 1 | No harsh or decorative gradients | Pass | `client/src/` (grep `gradient`: 0 hits) |
| 2 | No Lucide icons | Pass | `client/src/components/icons/`, `client/package.json` (grep `lucide`: 0 hits) |
| 3 | No pure white (`#FFFFFF`) page background | Pass | `client/src/styles/tokens.css`, `client/src/styles/base.css` (`--bg: #ECEEEF`) |
| 4 | No rainbow coloring (single accent only) | Pass | `client/src/styles/tokens.css` (`--accent: #B93E0B` only) |
| 5 | No drop shadows | Pass | `client/src/` (grep `box-shadow`: 0 hits) |
| 6 | No 3 feature cards in a row | Pass | `client/src/pages/Home.jsx`, `client/src/pages/Browse.jsx` |
| 7 | No emojis anywhere | Pass | `client/src/` (Unicode pictographic regex: 0 hits) |
| 8 | No liquid glass / blur / frosted effects | Pass | `client/src/components/ui/ConfirmDialog.module.css`, `client/src/` |
| 9 | No em dashes in UI text | Pass | `client/src/` (grep `\u2014`: 0 hits) |
| 10 | No Inter / Geist / Space Grotesk fonts | Pass | `client/src/main.jsx`, `client/src/styles/tokens.css` (grep: 0 hits) |
| 11 | No colored left-border stripes | Fixed | `client/src/pages/Home.module.css` (replaced `border-left` divider with `border-right` on first pane; grep `border-left:\s*[1-9]`: 0 hits) |
| 12 | No fake testimonials or invented numbers | Pass | `client/src/pages/Home.jsx` (stats from `/api/stats/public` only) |
| 13 | No bento grids | Pass | `client/src/components/items/ItemList.jsx`, `client/src/pages/Home.jsx` |
| 14 | No terminal windows | Pass | `client/src/pages/Home.jsx` |
| 15 | No "It's not X, it's Y" copy | Pass | `client/src/pages/`, `client/src/components/` |
| 16 | No checkmark bullet lists | Pass | `client/src/pages/Home.jsx`, `client/src/pages/Terms.jsx`, `client/src/pages/Privacy.jsx` |
| 17 | No 3 pricing tiers | Pass | `client/src/pages/Home.jsx` |
| 18 | Real product demo present | Pass | `client/src/pages/Home.jsx` (live `GET /api/demo/match` with `MatchBreakdown`) |
| 19 | No soft corner radius (`border-radius: 0`) | Pass | `client/src/styles/base.css`, `client/src/` (grep `border-radius:(?!\s*0)`: 0 hits) |
| 20 | No purple and black scheme | Pass | `client/src/styles/tokens.css` |
| 21 | Skeleton loaders present on data views | Pass | `client/src/components/skeletons/` (`ItemRowSkeleton`, `ItemDetailSkeleton`, `MatchListSkeleton`, `ClaimSkeleton`, `TableSkeleton`) |
| 22 | No radial orbs | Pass | `client/src/` |
| 23 | No dot grids | Pass | `client/src/` |
| 24 | No sparkle icons | Pass | `client/src/components/icons/` (8 utility icons only) |
| 25 | No animated arrows | Pass | `client/src/components/icons/ChevronRight.jsx`, `client/src/` |
| 26 | Terms of Service page present | Pass | `client/src/pages/Terms.jsx`, `client/src/components/layout/Footer.jsx`, `client/src/pages/Register.jsx` |
| 27 | Privacy Policy page present | Pass | `client/src/pages/Privacy.jsx`, `client/src/components/layout/Footer.jsx`, `client/src/pages/Register.jsx` |
| 28 | No hover animations / transitions | Pass | `client/src/` (grep `transition`: 0 hits) |
| 29 | No neon colors | Pass | `client/src/styles/tokens.css` |
| 30 | No basic pastel fill colors | Pass | `client/src/components/ui/StatusLabel.module.css` (`background-color: transparent`) |

## 7 Extra DESIGN.md Bans

| # | Extra rule | Status | File(s) checked |
|---|------------|--------|-----------------|
| 31 | No beige or cream backgrounds | Pass | `client/src/styles/tokens.css` (`#ECEEEF`, `#F6F7F7`) |
| 32 | No `system-ui` as visible font | Pass | `client/src/main.jsx`, `client/src/styles/tokens.css` (`Public Sans`, `IBM Plex Mono`) |
| 33 | No small all-caps labels above headings | Pass | `client/src/pages/` |
| 34 | No headline with one word italic or different color | Pass | `client/src/pages/Home.jsx`, `client/src/pages/` |
| 35 | No exclamation-mark marketing copy | Pass | `client/src/` (0 `!` in JSX copy) |
| 36 | No filled status chips (colored text + 1px border only) | Pass | `client/src/components/ui/StatusLabel.module.css` |
| 37 | No scroll effects; skeleton pulse respects `prefers-reduced-motion` | Pass | `client/src/components/skeletons/Skeleton.module.css` |
