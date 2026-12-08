Direction: "Campus Map", a calm, structured, trustworthy lost-and-found board for the Atria campus. Deep navy hero and footer bands (--navy-900, --navy-800) with subtle topographic contour lines anchor crisp white elevated content panels (#FFFFFF) over a cool light canvas (--bg #F3F5F7) patterned with static low-opacity navy contour lines. Browse uses equal-height cards so people spot their item visually first; detailed metadata lives on the item detail page.

Colors (CSS variables in src/styles/tokens.css; no other colors anywhere):
  --bg #F3F5F7 (cool light canvas background with static fixed 4.5% navy contour SVG pattern; never pure white, never beige or cream)
  --navy-900 #0F1B2D (hero base, footer surface, dark map brand panels; also fades gently at 6% for 96px below every hero into --bg)
  --navy-800 #16263D (secondary navy stop in hero gradient and auth brand panels)
  --navy-ink #FFFFFF (primary text on --navy-900 and --navy-800)
  --navy-ink-2 #C2CDDB (secondary/muted text on --navy-900 and --navy-800; WCAG AA >= 4.5:1)
  --navy-border rgba(255, 255, 255, 0.16) (dividers and secondary button borders on dark navy)
  --surface #F6F7F7 (secondary panels, table wells, and neutral form controls)
  --card-surface #FFFFFF (floating content panels, item cards, auth cards, filter panel)
  --card-border #DDE1E5 (1px light card border; darkens to --ink-2 on hover)
  --surface-hover #E6E9EC (row and control hover background tint)
  --tile-bg #E5E9EC (category/empty-state icon tile background)
  --skeleton #DCE0E3 (flat loading skeleton block fill)
  --ink #15202B (primary text on light surfaces, active tab underline)
  --ink-hover #243444
  --ink-2 #4A5561 (secondary text on light surfaces)
  --rule #C6CCD1 (1px borders on inputs, buttons, and dividers)
  --accent #B93E0B (signal orange: primary buttons, logo mark, input focus ring, and subtle MapBackdrop pin dots)
  --accent-hover #963108
  --accent-ink #FFFFFF (text on accent)
  --lost-tint #F9E5E3, --found-tint #E2F0E9 (soft pill backgrounds for Lost and Found type pills)
  Category placeholder tints (all muted, WCAG AA >= 4.5:1 with paired icon color):
  --tint-slate #E7EAED / --tint-slate-ink #3D4852 (sensitive items with Lock icon)
  --tint-blue #E5EDF6 / --tint-blue-ink #1F4E8C (umbrella, spectacles, watch-jewellery)
  --tint-teal #E2F0EE / --tint-teal-ink #175C54 (water-bottle, clothing)
  --tint-amber #F5ECD9 / --tint-amber-ink #7A4F00 (books-notes, bag)
  --tint-sage #E6EFE9 / --tint-sage-ink #1E6B47 (earphones, charger, calculator, other)
  Status colors:
  - Lost and Found report type pills use colored text on their soft tint fill (--lost on --lost-tint, --found on --found-tint) inside lists and detail facts; Browse card image overlay chips use solid brand orange (--accent #B93E0B) for Lost and solid green (--found #1E6B47) for Found with white text (--accent-ink #FFFFFF).
  - Lifecycle status (Matched, Claim pending, Returned, Closed, Expired) uses a small colored dot plus text, not a boxed badge; Open is hidden on Browse cards because it is the default.
  --lost #A1271B, --found #1E6B47, --matched #1F4E8C, --pending #8A5A00, --returned #4A5561

Typography:
- Headings (h1 through h4, display wordmark): Bricolage Grotesque (600, 700 via @fontsource/bricolage-grotesque).
- Body, controls, pagination buttons, and dates: Public Sans (400, 600, 700 via @fontsource/public-sans).
- Reference codes and metric counts only: IBM Plex Mono (500 via @fontsource/ibm-plex-mono).
- Sizes: 13 / 15 / 17 (body) / 21 / 28 / 48 px; h1 is 48px on desktop, drops to 34px at <= 640px, with letter-spacing -0.02em.
- Line height 1.5 for body, 1.15 to 1.2 for headings. Max text width 68ch. Headings in sentence case.

Shape & Elevation:
- Border radius: 12px (--radius-lg) on cards, floating overlapping panels, and card media frames; 10px (--radius-md) on inputs, selects, buttons, chips, and compact rows; 6px (--radius-sm) on small status pills and count badges.
- Soft elevation shadows allowed on cards and overlapping panels:
  --shadow-card: 0 1px 2px rgba(15, 27, 45, 0.06), 0 4px 12px rgba(15, 27, 45, 0.04)
  --shadow-card-hover: 0 4px 10px rgba(15, 27, 45, 0.08), 0 12px 24px rgba(15, 27, 45, 0.06)

Backgrounds, Layout Shell & Hero Band:
- Page Canvas: --bg (#F3F5F7) carries a fixed, static SVG topographic contour background in --navy-900 (#0F1B2D) at 4.5% opacity (no animation), so cards and panels sit crisply in white (#FFFFFF) on top.
- Header: transparent over the navy hero band with white text; transitions over 150ms to solid white (#FFFFFF) with dark text and a bottom border after scrolling 8px. Left cluster holds the CampusLost logo plus text links ("Browse", "My reports" when signed in, and "Admin" for admins) with subtle active underlines; right cluster holds the notification bell dropdown, one filled orange "Report item" dropdown button ("I lost something" / "I found something"), and the initials account menu (or plain "Log in" link when signed out). Under 768px, shows logo, bell, and a menu button opening a full-width drawer.
- Navy Hero Band: present on every page (Home ~280px hero body, inner pages ~180px hero body, plus header offset). Uses --navy-900 to --navy-800 directional gradient with <MapBackdrop /> (smooth 1px white topographic contour strokes at 6 to 10% opacity plus 3 small softly pulsing --accent pin dots positioned in the right half of the hero below the header bar). Beneath every hero band, a 96px soft vertical fade from rgba(15, 27, 45, 0.06) into --bg blends the dark hero smoothly into the page.
- Overlapping Content Panel: primary white content panels overlap the navy hero band by 48px (negative margin) within the 1120px container so search bars, forms, and tabs float cleanly over the navy band.
- Admin Portal: standalone compact left navy sidebar (248px, --navy-900 to --navy-800 gradient with subtle contour lines, no pins) and full-width --bg content workspace with 12px white table/metric cards. Sections: Dashboard (5 clickable metrics, Needs attention queue including >7d desk items, Recent activity), Reports (multi-filter, sortable, bulk actions, slide-over inspection drawer), Claims (status tabs + side-by-side proof comparison), Security desk (walk-in logging, USN + ID verified handover dialog, >7d aging highlight), Flagged items, Users (role/status filters, reports count, overflow actions), Activity log, and Settings (retention purge).
- Footer: --navy-900 surface with white and muted (--navy-ink-2) text in 3 short columns (CampusLost blurb, Links, Security desk hours: Admin building, Mon-Sat 9:00-17:00).

Spacing scale: 4, 8, 12, 16, 24, 32, 48, 64 px. Page max width 1120px, content left-aligned, generous whitespace.

Motion:
- MapBackdrop contour lines in hero bands drift via CSS transform translate (40s to 60s, infinite, alternate) and hero map pins pulse softly; canvas background contours remain completely static.
- Header scroll fill transition: 150ms ease.
- Browse cards: hover lifts 3px, deepens shadow to --shadow-card-hover, and zooms media 1.03 over 200ms; initial card entrance fades up with a 40ms stagger (max 12 cards, 300ms each).
- All animations, transforms, and skeleton pulses are disabled under prefers-reduced-motion: reduce.

Focus:
- Use :focus-visible strictly (never :focus on links, nav tabs, or buttons after mouse clicks). Form inputs, selects, and textareas show a clear 2px solid var(--accent) :focus-visible outline with 2px offset. General interactive controls show a 2px solid :focus-visible outline (--ink on light, --navy-ink on dark navy) with 2px offset.

Icons: lucide-react icons (strokeWidth 1.75, currentColor) for category tiles/cards (40px in Browse empty/sensitive media frames, 20px in compact tiles), empty-state icon tiles, sensitive lock indicators, password visibility toggles, and UI controls, plus the Tag logo mark.

Lists, Forms & Browse Grid:
- Browse displays an equal-height responsive grid (grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)), align-items: stretch, 24px gap, no overflow past 1120px). Inside each flex-column card, the meta and status pin cleanly to the bottom. Each card shows only: 3:2 media frame with overlaid Lost/Found pill, title (17px semibold, max 2 lines), one truncated muted line ("Zone, floor · relative date"), and a small "Matched" or "Claim pending" label when active. Type filter tabs order All | Lost | Found, and Campus location options group Indoor buildings separately from Gates & grounds. Reference code, color/brand, custody, category name, and the detailed sensitive-items note live on the item detail page.
- Report lost / found pages use a single focused column (max 760px) with a collapsible "How it works" bar and a 3-step form ("1 What · 2 Where & when · 3 Photo & submit"): Step 1 uses icon category tiles (same icons/tints as Browse cards), title/description with live character counters, and optional Color/Brand side by side; Step 2 uses a searchable grouped location dropdown, quick date buttons (Today, Yesterday, Pick a date), and Found-only custody cards + hidden verification detail; Step 3 uses drag-and-drop photo upload, an editable summary, and sticky mobile Back/Next/Submit actions. Security desk hours show on Step 2 (Found) and Step 3.
- Compact lists on Home and Student portal use clickable rows (56px icon/photo tile on the left, text on the right, 1px var(--card-border) dividers).

Auth Pages (Login, Admin Login & Register):
- Two-column split panel on desktop (single column on mobile): left side is a navy --navy-900 / --navy-800 MapBackdrop panel; right side is the white form card with 48px inputs, clear accent focus rings, and a password show/hide toggle.

Locations: always written as "Zone label, floor label", e.g. "Library, 3rd floor" or "Front gate". When the zone is "other", show the location detail text instead of "Other".

Images: fixed 3:2 frames on Browse cards (4:3 on detail gallery) with object-fit cover, explicit width and height, loading="lazy". On Browse cards, missing photos show a 40px category icon on its soft category tint overlaid with faint contour lines from MapBackdrop, and sensitive items show their category icon on soft grey (--tint-slate) paired with a small corner "Photo hidden" lock badge. On detail pages, sensitive items show a placeholder with "Photo hidden to protect the owner".

Loading & Empty States: every data view has a skeleton that mirrors its real layout (ItemCardSkeleton for Browse, ItemRowSkeleton, ItemDetailSkeleton, MatchListSkeleton, ClaimSkeleton, TableSkeleton). Flat blocks in #DCE0E3, slow opacity pulse, no gradient shimmer. Error state: one plain sentence and a "Try again" button. Empty state: white card with icon tile, one plain sentence, and a primary action button.

Copy: short, plain, specific to the Atria campus. Write like a helpful notice on a board.

BANNED (check before finishing any page):
- harsh gradients; radial glowing orbs; dot grids; liquid glass, blur or frosted effects
- sparkle icons; emojis anywhere (UI, code comments, console logs)
- pure #FFFFFF full-page backgrounds (only elevated cards/panels use --card-surface #FFFFFF on top of contoured --bg #F3F5F7); beige or cream backgrounds; purple, violet, indigo; neon colors; rainbow coloring (more than one accent); unsemantic pastel fills
- hard zero-blur block shadows (e.g. 4px 4px 0); colored left-border stripes
- three promotional feature cards in a row; bento grids; terminal windows; pricing tiers; fake testimonials or invented numbers
- Inter, Geist, Space Grotesk, or system-ui as the visible display or body font
- em dashes in any UI text; "It's not X, it's Y" phrasing; small all-caps labels above headings; a headline with one word in italic or a different color; exclamation-mark marketing copy
- checkmark bullet lists; animated arrows
