# Bifrost design system (AP-09.1D; supersedes the AP-09.1 set, which superseded AP-03A)

Bifrost uses two themes from one system:
- **Obsidian Hall** (dark, the default): near-black rather than blue, obsidian and charcoal surfaces, celestial
  gold, starlight-ivory text and silver-grey secondary text.
- **Daylight Hall** (light): ivory, porcelain, stone and champagne, with antique gold and deep bronze accents and
  near-black type.

The identity combines the AP-09.1R Asgard Hall, Valhalla and Aurora directions with Stave's information architecture.
The brand itself (logo, colour roles, type, voice, imagery, motion, provenance and the naming check) is in
[brand/brand-guidelines.md](brand-guidelines.md).

Source of truth:
- `frontend/src/styles/tokens.css`: tokens.
- `base.css`, `components.css`, `shell.css` and `brand.css`: the shared layer.
- `discover.css`, `profile.css` and `workspace.css`: the AP-09.1D screen groups.
- `pages.css`, `planner.css`, `research.css`, `compare.css` and `country.css`: legacy page sheets. Parts of them are
  overridden by the group sheets; cleaning out the dead rules is a deferred refinement (see `docs/checkpoint-ap091d.md`).

The `--ap-` prefix is a stable namespace, so saved preferences and component styles carried over.

History: AP-03A (D-76) replaced the Motus-derived styling, and no Motus asset is used. AP-09.1 introduced the Bifrost
name and the "Scandinavian Editorial / Nordic Aurora" themes. AP-09.1D replaced those with the current identity.

## 1. Principles

| Principle | Where it shows |
|---|---|
| A status is never colour alone | `StatusIndicator` uses colour, icon and word together. Flags always carry the country name. |
| Unknown is never zero | "Not captured" and "not stated" are words, never 0 or "no". A date without a published time is never given one. An ambiguous time zone is never converted (`zoneNote`). |
| Brand, semantic and data colours are separate | Gold (`--ap-accent`) means "act here" or "you are here". Gilt (`--ap-gold-*`) is decoration only. Aurora (`--ap-aurora-*`) appears only in brand moments. Status uses `--ap-ok/caution/problem/info`. Charts use the teal data ramp `--ap-data-*`. |
| One bold place | The welcome band's celestial vault on the Overview. Data-heavy areas carry no decoration. |
| One orchestrated motion moment | The vault ribs draw once per page load. Everything else answers an action in 120 to 200 ms. Nothing loops, and everything is static under reduced motion. |
| Fewer boxes | One panel level per region, with rows separated by hairlines, not nested cards. Badges only for states that change. Explanatory copy once per page. |
| Display face for titles only | Cormorant Garamond for h1, the welcome headline and a few h2s. Everything you read as data is in Hanken Grotesk with tabular figures (`.num`). |
| Concentric radii | Marker 4, control 8, panel 12, overlay 16, pill 999. Tighter than AP-09.1, for an architectural feel. |
| Your plan leads, the catalogue follows | A returning visitor sees "Today and this week" first. The catalogue overview folds below. |
| Hover is an enhancement | `:hover` only inside `@media (hover: hover) and (pointer: fine)`. Every pressable control has an `:active` state. |

## 2. Tokens

### 2.1 Colour

| Token | Light (Daylight Hall) | Dark (Obsidian Hall) | Use |
|---|---|---|---|
| `--ap-bg` | `#F4F0E6` ivory | `#0B0B0D` near-black | Page |
| `--ap-surface` | `#FFFDF8` porcelain | `#141416` obsidian | Panels, rows, tab bar |
| `--ap-surface-sunken` | `#EDE6D7` stone | `#0F0F11` | Insets, table headers |
| `--ap-surface-raised` | `#FFFFFF` | `#1B1B1E` charcoal | Popovers, palette, sheets |
| `--ap-nav-bg` | `#F9F6EE` | `#0E0E10` | Sidebar |
| `--ap-text` | `#1D1810` | `#F1EBDD` starlight ivory | Body text |
| `--ap-text-muted` | `#564C3C` | `#ACA79D` silver-grey | Secondary text |
| `--ap-text-faint` | `#645946` | `#9A958C` | Tertiary text |
| `--ap-border` | `#E0D6C2` | `#2A2824` | Hairlines |
| `--ap-border-strong` | `#857C6B` | `#6F6B63` | Control boundaries (at least 3:1) |
| `--ap-accent` / `-hover` | `#7A5A1E` antique gold / `#5C4313` | `#D8B862` celestial gold / `#E9CD84` | Primary actions, current location, links |
| `--ap-accent-soft` / `-ink` | `#F1E6CB` champagne / `#6B4E17` | `#29231A` / `#E3C676` | Selected backgrounds and their text |
| `--ap-on-accent` | `#FFFDF8` | `#17120A` | Text on gold buttons |
| `--ap-focus` | `#7A5A1E` | `#E3C676` | 2 px focus ring |
| `--ap-ok` / `caution` / `problem` / `info` | `#2B6A43` / `#94500C` / `#A3332A` / `#2D5888` | `#7CCB98` / `#E9AE5B` / `#F2897C` / `#8DB7E8` | Status (each with `-soft` and `-ink`) |
| `--ap-gold-deco` / `--ap-gold-line` | `#B8913F` / `#D3BA86` | `#C9A458` / `#5A4C30` | Decorative gilt and rules (never interactive) |
| `--ap-aurora-1/2/3` | `#0E8F6C` `#1A73AE` `#5B45DE` | `#3FD6A6` `#4BB8E8` `#8B7CF6` | Brand moments only |
| `--ap-hero-bg` | gradient `#FFFDF7` → `#F1E8D6` | radial `#161C2E` → `#0E1120` → `#0B0B0D` | Welcome band (the only midnight undertone) |
| `--ap-data-1..4` | `#1F4E5F` `#3D7487` `#7FA6B3` `#C4D6DC` | `#A9D3DF` `#6FA7B8` `#3F7182` `#24434D` | Sequential teal ramp for charts |
| `--ap-data-unknown` | `#CFC8BA` | `#4A4740` | "Not captured" in charts |
| `--ap-chart-bar` | data-1 | data-2 | Single-series bars |

Dark mode is a selection of its own values, not an inversion. Light surfaces use one warm shadow (`--ap-shadow-1`).
Dark surfaces rely on borders.

### 2.2 Contrast

Every text and control pair in both themes is checked by `frontend/src/styles/tokens.test.ts` (132 assertions), which
parses `tokens.css` itself. Selected values (WCAG 2.x formula), shown as light / dark:

| Pair | Light | Dark |
|---|---|---|
| `text` on `bg` / `surface` / `sunken` | 15.50 / 17.35 / 14.20 | 16.54 / 15.48 / 16.11 |
| `muted` on `bg` / `surface` / `sunken` | 7.40 / 8.28 / 6.77 | 8.21 / 7.68 / 8.00 |
| `faint` on `bg` / `surface` / `sunken` | 6.03 / 6.75 / 5.52 | 6.60 / 6.18 / 6.43 |
| `accent` on `bg` / `surface` | 5.58 / 6.24 | 10.26 / 9.60 |
| `on-accent` on `accent` | 6.24 | 9.72 |
| `accent-ink` on `accent-soft` | 6.20 | 9.34 |
| `ok` / `caution` / `problem` / `info` on their `-soft` | 5.48 / 5.19 / 5.54 / 6.05 | 8.20 / 7.88 / 6.65 / 7.76 |
| `border-strong` on `bg` / `surface` (non-text) | 3.62 / 4.06 | 3.71 / 3.47 |
| `focus` on `bg` (non-text) | 5.58 | 11.80 |
| `data-1` on `surface` (non-text) | 8.93 | 11.45 |

Decorative gilt lines and the aurora are not text and carry no meaning, so they are exempt.

### 2.3 Typography

| Role | Face | Size / weight |
|---|---|---|
| Interface, body, labels, tables, card titles, figures | Hanken Grotesk Variable | 15 px body (`--ap-text-md`). Scale 12 / 13 / 15 / 17 / 20 / 26 / 34. Headings 650, strong 620. Body leading 1.55. |
| Page titles (h1) | Cormorant Garamond 600 | 40 px (`--ap-display-lg`), 28 px on phones |
| Welcome headline | Cormorant Garamond 600 | `clamp(36px, 3.6vw + 14px, 58px)` |
| Section headings (h2, where few) | Cormorant Garamond 600 | 28 / 22 px (`--ap-display-md/sm`) |
| Wordmark | Cormorant Garamond 600 | 25 px in the sidebar |
| Figures | Hanken `tabular-nums lining-nums` via `.num` | dates, money, scores, counts |

- Both families are vendored in `frontend/src/assets/fonts/` (woff2, Latin and Latin Extended subsets with
  `unicode-range`) with their OFL licences. There is no font CDN. The build preloads the two Latin files every page
  uses (Hanken variable, 34 kB, and Cormorant 600, 22 kB), and adds both licence texts to
  `third-party-licenses.txt`.
- Display sizes are set larger than sans equivalents because Cormorant's x-height is small.
- Greek and Arabic evidence text falls back to the platform UI font.
- Sentence case everywhere. No all-caps labels or tracked-out eyebrows.

### 2.4 Space, radius, size, motion, elevation, layers

| Group | Values |
|---|---|
| Space (4 px base) | `--ap-space-1`…`16` = 4, 8, 12, 16, 20, 24, 32, 40, 48, 64. Page gutter 32 / 24 / 16 px (desktop / tablet / phone). |
| Radius | marker 4, control 8, panel 12, overlay 16, pill 999 |
| Sizes | header 60 (52 on phones); sidebar 248, rail 72; tab bar 64; control 38 (44 under `pointer: coarse`); minimum target 44; content max 1320; reading max 760; explorer rail 272 |
| Motion | `--ap-ease` `(0.2,0,0,1)`, `--ap-ease-out` `(0.23,1,0.32,1)`, `--ap-ease-in-out` `(0.65,0,0.35,1)`. Durations 120 / 180 / 260 ms; the brand moment is 1.1 s for the ribs and 0.8 s for the stars. |
| Elevation | `--ap-shadow-1` (light only), `--ap-shadow-overlay` (palette, sheets, popovers) |
| Layers | sticky 20, nav 30, popover 40, dialog 50 |

- Under `prefers-reduced-motion: reduce` every animation and transition is removed. That includes the welcome band
  and the nav-group fold.
- The header is translucent with `backdrop-filter`. It falls back to solid when that is unsupported, under
  `prefers-reduced-transparency`, and under forced colours. Forced-colours mode hides the welcome art.
- `html` carries `scroll-padding-top` (header) and, on phones, `scroll-padding-bottom` (tab bar), satisfying WCAG 2.2
  SC 2.4.11.

### 2.5 Breakpoints and shell

| Width | Layout |
|---|---|
| ≥ 1280 px | Full sidebar with groups (Workspace, Discover, Decide, Apply) and Settings at the foot. Each group heading folds its group, stored as `ap-nav-folded`. A folded group holding the current page shows a gold point. The sidebar collapses to a rail with the button beside the logo, stored as `ap-nav-collapsed`. The header has breadcrumbs, search (Ctrl+K or "/"), the snapshot date and the theme control. |
| 1024–1279 px | As above. The breadcrumb drops its group crumb and the header drops the snapshot note. |
| 768–1023 px | Icon rail only, with tooltips. Group labels become hairline dividers. |
| < 768 px | Compact header (symbol, page name, search, theme). A sub-nav row lists the pages of the current group. A bottom bar has five group tabs (Overview, Discover, Decide, Apply, Settings), which land on the group's first page and stay marked inside it (`aria-current="true"`, or `"page"` on the landing page). The AP-09.1 "More" sheet is gone. |

Explorer and profile screens add their own widths: the explorer gets list and detail at 1100 px of content and a
side-sheet preview from 860 px; profiles get a sticky "On this page" from 1024 px and the "My plan" side panel from
1180 px.

## 3. Theme

`useTheme` stores the preference (`light`, `dark` or `system`) under `ioe-theme-preference`, a key unchanged since
AP-01, and sets `data-theme` on `<html>`.

**The default stays dark (D-108).** `public/theme-init.js` (an external script, so the CSP needs no inline exception)
applies the saved preference or the dark default before first paint. The default is never written to storage.
`system` follows `prefers-color-scheme` live. The `theme-color` meta tags follow the chosen theme.

The control is a three-option segmented radio group (Light, Dark, System) in the header at every width.

## 4. Component inventory

All components live in `frontend/src/components/`.

| Component | File | Notes |
|---|---|---|
| Button, IconButton | `Button.tsx` | Variants: primary, secondary, ghost, danger. Sizes: sm, md. Icon-only buttons need a `label` (the accessible name). |
| Search input | `SearchInput.tsx` | Labelled `type=search`, leading icon, clear button, `enterKeyHint="search"`. |
| Searchable multi-select | `ui/MultiSelect.tsx` | The trigger shows a selected count. The popover has a filter box (`role=combobox` with `aria-activedescendant`) driving a multi-select listbox. Enter toggles; Escape closes and returns focus. Clear and Done actions. **AP-03B:** optional per-option `description`; `panelWidth`; `searchable={false}` for short fixed lists (the listbox takes focus and the arrow keys); the horizontal position is clamped inside the viewport (16 px margins); the list height fits the space actually available and opens upwards when there is clearly more room above, keeping clear of the sticky header and the mobile tab bar. Zero counts are dimmed, not hidden. |
| Filter chips | `ui/FilterChip.tsx` | `ToggleChip` (`aria-pressed` plus a check icon) and `RemovableChip` ("Remove filter: X"). |
| Segmented control | `ui/SegmentedControl.tsx` | `role=radiogroup` with roving tabindex; arrows, Home and End move between options. |
| Status indicator | `ui/StatusIndicator.tsx` | Tones: ok, caution, problem, info, neutral, accent; always icon plus text. Evidence wording comes from `data/evidence.ts` and never upgrades an unknown class. |
| Research depth | `ResearchDepth.tsx` | "Researched in depth" or "Catalogue entry". This replaces "Assessed" (D-72). |
| Country flag | `ui/CountryFlag.tsx` + `data/countries.ts` | Locally bundled SVG flags (25 imported). Name and compact (ISO) modes; ISO-code tile fallback; a globe for joint programmes; "Country not recorded" for blanks. Qualifiers such as "(unconfirmed)" are kept. |
| Date marker | `ui/DateMarker.tsx` | The signature "tear-off" calendar tile: month band, perforation seam, bold Schibsted Grotesk day (Space Grotesk before AP-09.1). The full date is always present as text. |
| Deadline display | `DeadlineDisplay.tsx` | Date marker, purpose, published time, days-left status, and an "Unverified" status where it applies. |
| Data table | `ui/DataTable.tsx` | Focusable, labelled scroll region; caption; `th scope`; row headers; sortable headers with `aria-sort`; nulls sort last; sticky header; tabular numerals. Sorting applies before paging. |
| Tooltip | `ui/Tooltip.tsx` | Hover and focus, Escape to dismiss; fixed positioning so the rail cannot clip it. Used for collapsed-rail labels, which also keep `aria-label`. |
| Evidence popover | `ui/EvidencePopover.tsx` | Non-modal "Where did this come from?" panel: evidence class, date checked, official source links (new tab, announced), catalogue reference. Escape or an outside click closes it. |
| Sheet / dialog | `ui/Sheet.tsx` | Native `<dialog>` with `showModal`: platform focus trap, Escape and inert background. Bottom, centre and (AP-03B) side-drawer placements; optional subtitle; backdrop click closes; safe-area padding. |
| Skeleton | `ui/Skeleton.tsx` | Content-shaped placeholders used by `LoadingState`. |
| Empty, error and loading states | `EmptyState.tsx`, `ErrorState.tsx`, `LoadingState.tsx` | Icon, title and message, with an optional action (e.g. "Clear all filters"). The error state uses `role=alert`. |
| Coverage bars | `CoverageBars.tsx` | Ordered horizontal bars for the funding-coverage mix. It is a real table, so it serves as its own table view. Count at the bar tip; share on hover or focus, and always in screen-reader text. **AP-03B:** each category name links to Programmes filtered to it; the tooltip and screen-reader text add the number of unique programmes. |
| Deadline row (AP-03B) | `DeadlineItem.tsx` | One row shared by the Overview, the agenda and the selected-day panel: name (+n more), flags and institution, category, published time and zone or "No closing time published", funding round, linked coverage, days remaining, evidence status, a "Sources conflict" badge and the evidence popover. The title can be rendered as a link or a button. |
| Deadline details (AP-03B) | `DeadlineDetail.tsx` | Content of the side drawer (desktop) or bottom sheet (mobile). Sections: Applies to; When (as published, your time, days remaining, intake, unrecognised-zone and qualified-zone notes); Funding (round explained, linked relationships, "not an award"); Evidence (each claim, check date and source link, recorded wording); a registered-conflict callout with a jump to the other date; per-event .ics download. |
| Calendar page (AP-03B) | `pages/Calendar.tsx` | Summary strip (next 7 days, next 30 days, upcoming, passed). Filters: type, country, institution, funding round, linked coverage, evidence (including "Official sources conflict"), date range, search. On mobile the filters sit behind a "Filters (n)" disclosure. Month view: Monday-first 6×7 table with a caption, day buttons whose names include the event count, up to 3 pills per day and "+n more"; below 768 px the grid becomes a compact date picker with per-day counts. Agenda view: grouped by date, upcoming by default, "Show earlier deadlines", paged in 40s. Export of the upcoming filtered set as .ics. |
| Filter engine (AP-03B) | `data/filtering.ts`, `data/programmeFilters.ts`, `data/deadlines.ts` | Facets with OR-within / AND-between semantics and faceted counts (D-78); the programme coverage and institution facets (D-79, D-83); deadline categories, time labels and ICS (D-80 to D-82). URL state: `hooks/useQueryState.ts`. |
| Programme card | `ProgrammeCard.tsx` | One card per programme: title, institution, research depth, flags, next deadline, English line (MOI only when a private file is loaded), documents, funding-route disclosure, official link. |
| Panels, callouts, KPI band | CSS (`.ap-panel`, `.ap-callout`, `.ap-band`) | — |
| Bifrost mark and logo (AP-09.1) | `brand/BifrostMark.tsx` | `BifrostMark` (the three-band bridge symbol, aurora tokens, optional mono) and `BifrostLogo` (symbol plus live wordmark). Replaced `AppMark.tsx` (compass). |
| Welcome hero (AP-09.1) | `brand/WelcomeHero.tsx` | Polar-night band with the aurora bridge drawing; full (empty planner) and compact "This week" variants. The h1 stays the page name. |
| Search palette (AP-09.1) | `search/CommandPalette.tsx`, `search/searchIndex.ts` | Native dialog, combobox and listbox; Ctrl/Cmd+K, "/" and the header button; diacritic-insensitive; built only when opened. |
| Time-zone picker (AP-09.1) | `TimeZonePicker.tsx`, `hooks/useDisplayTimeZone.ts` | Chooses the zone for the "Your time" line only; published times and date-only values never change. Stored as `bifrost-display-timezone`. |
| Tabs (AP-05) | `ui/Tabs.tsx` | `role=tablist` with roving tabindex; the selected tab is kept in `?tab=` so a profile tab can be linked. Tabs take an optional trailing marker; programme profiles use it to show "GAP" on areas with no captured facts. |
| Form fields (AP-04) | `ui/Form.tsx` | `TextField`, `SelectField`, `FormGrid`: visible labels, "(required)" in the label text, hints and errors tied with `aria-describedby`. Enum options are humanised by `ui/choices.ts`. |
| Fact list (AP-05) | `FactList.tsx` (`FactList`, `Gap`) | Evidence-backed facts per area, each with its evidence popover. "Not captured" (`.ap-gap`) is never worded as "no". |
| Funding components (AP-05) | `FundingComponents.tsx` | Tuition, living support (fixed allowance / none / not stated / amount not stated), travel and other benefits per route; "full-cost" never implies living costs are fully covered. |
| Shortlist button (AP-04) | `planner/ShortlistButton.tsx` | `aria-pressed`; accessible name "Shortlist X" / "Shortlisted X". Shown on cards, the table and profiles. |
| Action notice (AP-04) | `planner/ActionNotice.tsx` | `role=status` confirmation after every save, delete, merge or restore ("Stage changed to Preparing."). Problems use the problem tone and say that nothing was changed. |
| Planner gate (AP-04) | `planner/PlannerGate.tsx` | Loading, unavailable ("Personal planner unavailable in this browser mode") and ready states, so the catalogue keeps working without IndexedDB. |
| Personal dashboard (AP-06) | `planner/PersonalDashboard.tsx` | Overview onboarding ("Start your own planner") for an empty planner; otherwise the "My planner" region: four stats, active applications with stage, official dates for my opportunities (each with what is due), and my own dates. |
| Opportunity workspace (AP-04) | `planner/OpportunityWorkspace.tsx` | The profile's "My workspace" tab: shortlist details, funding routes, compare flag, "Start an application record", eligibility review. |
| Eligibility review (AP-06) | `planner/EligibilityReview.tsx` | Suggestions (computed) and saved reviews (the user's) shown apart; 7 statuses with tones in `planner/tones.ts`; basis text; never a probability. |
| Task, expense and referee-request lists (AP-06) | `planner/TaskList.tsx`, `planner/ExpenseList.tsx`, `planner/RefereeRequestList.tsx` | Shared by the standalone pages and the application tabs. Expenses validate decimals and ISO currency codes and total per currency. |
| Backup reminder (AP-04) | `planner/BackupReminder.tsx` | Dismissible caution banner at the top of main when data has changed since the last backup and the interval has passed. |

Shell: `layouts/AppShell.tsx` and `layouts/navigation.ts`.

- **AP-09.1D:** grouped, foldable sidebar (Workspace: Overview, Calendar, Tasks; Discover: Programmes, Scholarships, Countries, Research; Decide: Shortlist, Compare; Apply: Applications, Documents, Referees, Finances) plus Settings (My profile, Backup and restore, Data & privacy, About Bifrost). Earlier grouping: AP-04/05/06 brief section 7, D-98. All routes are unchanged; only Compare moved group.
- Breadcrumbs add the parent page for detail routes (Programmes > profile, Applications > application).
- Detail and planner pages are lazy-loaded behind a `Suspense` "Loading page" state (D-99).
- Skip link; breadcrumbs with `aria-current`.
- Snapshot date and theme control in the header.
- On route change, focus moves to `<main>` and the document title updates.
- Mobile: five group tabs plus a sub-nav for the current group (AP-09.1D; the More sheet was removed).
- Planned routes are generated from the navigation config, so the menu and the routes cannot drift apart. After AP-06 no item is planned (D-103).
- A `*` route renders `NotFound`.

## 5. Branding

**AP-09.1D: the identity is now the starlit vault in gold, ivory and obsidian; see the brand guidelines.** AP-09.1 named the app Bifrost, "Bridge to your future". The full identity (symbol, wordmark, lockups, colour, type, voice, motion, provenance and the naming check) is in [brand/brand-guidelines.md](brand-guidelines.md). The assets are generated by `scripts/build_brand_assets.py` into `docs/brand/assets/` and `frontend/public/` (favicons, touch and PWA icons, `manifest.webmanifest`). `frontend/public/brand/mark.svg` was retired. The name still needs the owner's clearance before any publication (see the handoff).

The rest of this section records the AP-01 identity it replaced.

The app was named **"Application Planner"**. It is descriptive, and no brand was invented.

| Asset | File |
|---|---|
| Concept A: compass (**chosen**) | `docs/brand/concept-a-compass.svg`, also `frontend/public/brand/mark.svg` |
| Concept B: meridian globe | `docs/brand/concept-b-meridian.svg` |
| Concept C: calendar route | `docs/brand/concept-c-calendar-route.svg` |
| Favicon | `frontend/public/favicon.svg`: concept A simplified for 16px (ring and ticks dropped, needle widened, pivot in tile colour) |
| Fallbacks | `favicon-32.png`, `favicon-16.png`, `apple-touch-icon.png` (180px, full mark), rendered from the SVGs |
| Legibility check | `docs/brand/logo-concepts-sheet.png` (16, 32, 64 and 128px on light and dark); `docs/brand/favicon-pixel-check.png` (the real 16 and 32px rasters, magnified, plus a 1× dark tab strip) |

The first favicon draft lost its needle at 16px behind the amber pivot. It was redrawn with a wider needle and a tile-coloured pivot, then re-checked.

Metadata:

- title "Application Planner · Postgraduate programmes and scholarships";
- a meta description;
- `robots noindex, nofollow` (a private planner);
- `color-scheme` and `theme-color` per scheme;
- `viewport-fit=cover` and `interactive-widget=resizes-content`;
- all asset paths are relative.

## 6. Dependencies and licensing

| Package | Version | Licence | Why it is needed |
|---|---|---|---|
| `lucide-react` | 1.96.0 | ISC | Icon set; tree-shaken, so only the imported icons ship |
| Hanken Grotesk (vendored woff2, not an npm package) | Fontsource build, variable | OFL-1.1 | Interface face (AP-09.1D; replaced `@fontsource-variable/schibsted-grotesk`, now uninstalled) |
| Cormorant Garamond (vendored woff2) | Fontsource build, 500/600/700 and 500 italic | OFL-1.1 | Display face (AP-09.1D; replaced `@fontsource-variable/newsreader`, now uninstalled) |
| `country-flag-icons` | 1.6.20 | MIT | Local SVG flags; 25 named imports |

There is no UI framework, CSS framework, chart library or animation library.

| `idb` | 8.0.4 | ISC | IndexedDB promises and typed stores for the personal planner (AP-04, D-85) |
| `fake-indexeddb` (dev only) | 6.2.9 | Apache-2.0 | IndexedDB in Vitest; never shipped |

| `@playwright/test` (dev only) | 1.64.1 | Apache-2.0 | AP-09.1 browser tests (smoke, flows, axe, visual, perf, tasks); `playwright-core` pinned by `overrides` |
| `@axe-core/playwright` (dev only) | 4.14.1 | MPL-2.0 | AP-09.1 WCAG 2.2 AA checks in the browser tests; never shipped |

Bundle size after AP-09.1D: main chunk 530.93 kB of JavaScript (160.8 kB gzipped; +27.5 kB over AP-09.1, mainly the shared explorer and shell code) and 188.5 kB of CSS (29.8 kB gzipped; this includes legacy page rules awaiting clean-up). Fonts preloaded on a typical route: 56 kB, down from 99 kB.

Bundle size after AP-09.1: main chunk 503.41 kB of JavaScript (155.29 kB gzipped), up from 486.86 kB (search palette, hero, time-zone picker). Fonts loaded on a typical route: 99 kB, up from 73 kB.

**AP-03B added no dependency.** The calendar grid, filtering, time-zone display and ICS export are written in plain TypeScript (no calendar, date or chart library; time zones use the browser's built-in `Intl`).

Bundle size after AP-04/05/06: main chunk 454.97 kB of JavaScript (140.80 kB gzipped) plus 26 lazy page chunks (0.1-19.6 kB each), and 78.27 kB of CSS (13.39 kB gzipped). Without lazy loading the main chunk was about 583 kB. Bundle size after AP-03B: 382.7 kB of JavaScript (117.3 kB gzipped) and 58.6 kB of CSS (10.7 kB gzipped). After AP-03A it was 340 kB JS (105.5 kB gzipped) and 46.9 kB CSS (8.9 kB gzipped). The font files carry `unicode-range`, so a browser downloads only the subsets a page needs.

## 7. Mobile (Skills R09 "mobile-native", applied)

| Rule | How it is applied |
|---|---|
| No tap flash | `-webkit-tap-highlight-color: transparent` |
| No font inflation | `text-size-adjust: 100%` |
| Fast taps | `touch-action: manipulation` on controls |
| No accidental text selection | `user-select: none` on controls only, never on content |
| Gated hover | All hover rules inside `(hover: hover) and (pointer: fine)` |
| Viewport height | `100dvh` for the shell |
| No input zoom on iOS | 16px inputs under `pointer: coarse`. Zoom is never disabled. |
| Scroll containment | `overscroll-behavior: contain` on the sheet, listbox, nav and table region. The root keeps the default so pull-to-refresh still works on this document-style app. |
| Notches and home indicator | `viewport-fit=cover` with `env(safe-area-inset-*)` on the header, tab bar and sheet |
| Browser chrome colour | `theme-color` per scheme, kept in sync with the in-app theme |
| Touch targets | One rule (D-120): every interactive control is at least 44 × 44 px under `pointer: coarse` (`--ap-target-min`), including chips, chip removal, segments, page tabs and the search clear button. The AP-03A 40 px exception for chips, segments and tabs is withdrawn. Fine pointers keep compact desktop sizes. Measured values are in the AP-07/08 report. |

**Needs a real phone.** These were checked in Chromium mobile emulation only:

- sticky hover;
- tap delay;
- safe-area insets;
- the software keyboard and `dvh`.

R09 itself says emulation cannot prove them.

## 8. AP-03B refinements

- **Calendar pills** use the accent tint. Unconfirmed or unresolved dates use caution; a planning target uses info with a dashed edge; a registered conflict uses problem plus an icon. Colour is never the only signal: the evidence status is in words in every row and in the drawer.
- **Out-of-month days** use the muted text colour. The faint colour measured 4.07:1 on the sunken background and was changed.
- **Six-tile KPI band:** 6 columns from 1280 px, 3 from 900 px, 2 below.
- **Deadline rows without a date tile** (agenda, selected day) use a two-column grid, collapsing to one column below 560 px.
- **Dates** are written "15 Jan 2027" everywhere in the app. The native date-range inputs show the browser's own locale format; this is a platform control and is left unchanged.


## 9. AP-04/05/06 additions

All new styles are in `frontend/src/styles/planner.css`, imported after `pages.css`. They use tokens only (no new colours). Under forced colors, personal items, gaps, eligibility items and sub-panels get a `CanvasText` border and meter fills use `Highlight`.

- **Compact advanced filters:** "More filters" is a `<details>` disclosure (`.ap-more-filters`) with a count badge; it opens automatically when an advanced filter is active. A note states that "Not captured" never means "no".
- **Profile layout:** header, tabs, then per-area panels (`.ap-facts`, `.ap-fact`, `.ap-kv`). Gaps (`.ap-gap`) use muted text and a dashed edge, never the problem tone.
- **Readiness meter** (`.ap-readiness`, `.ap-meter`): one bar per area with "k of n" in text beside it; the percentage is always next to its denominator sentence.
- **Personal items in the calendar** (`.ap-own`, `.ap-ownlist`, `.ap-cal__own`): the accent-soft tint and a dashed accent edge, distinct from the solid catalogue pills, with "My preparation target" in words; month cells add ", N of your own" to their accessible names.
- **Compact planner tables** (`.ap-table-wrap`, `.ap-table--compact`): the wrapper scrolls horizontally and is `position: relative`, so visually hidden header labels cannot widen the page (found at 390 px in the browser review); sub-labels stack under the row name and status text wraps instead of truncating.
- **Danger zone** (`.ap-danger-zone`): reset needs the typed phrase "delete my planner data"; the button stays disabled until it matches.
- **Restore preview** (`.ap-preview`, `.ap-merge-choices`): per-store counts and the merge summary ("n new, n identical, n different, n likely duplicate") before anything is written.


## 10. AP-07/08 additions

All new styles are in `frontend/src/styles/planner.css` and use existing tokens.

- **Grouped advanced filters:** fieldsets per group (Programme and dates, English language, Sports relevance, Costs and funding, Research coverage, My planner) with a coverage note beside the English and sports groups (for example "structured English tests or routes are captured for 36 of 431 programmes").
- **Sports tags** (`.ap-sports-tag`): dedicated and technical-pathway programmes use the accent tint; lead-list programmes use a dashed, muted tag so they read as weaker.
- **Structured claims** (`.ap-fact__kv`, `.ap-fact__items`, `.ap-original`): labelled parts as a definition list or list items, and an "Original wording" disclosure. Batch prefixes move to a "Research batch" meta tag.
- **Financial cards** (`.ap-fincards`, `.ap-fincard`): stated (solid), none (solid, "Not covered") and unknown (dashed, muted "Not captured"). Unknown never looks like a negative.
- **Scenario cards** (`.ap-scenario`, `.ap-basis`): each value carries a basis badge (Verified, Assumption, Estimate, Unknown); "Potential scholarship: not awarded" uses the caution tone with an icon; the remaining gap is shown only when nothing is unknown.
- **Compare** (`.ap-compare`): sticky row labels and column headings; section header rows; `.ap-cell-unknown` for "Not captured"; names wrap.
- **Private panels** (`.ap-panel--private`): dashed edge and a lock icon for the private English review.
- **Catalogue summary on Overview** (`.ap-catalogue-summary`): a `<details>` disclosure, open only when the planner is empty.
- **Country cards** (`.ap-countrycard`): flag, name, counts, verified-fact coverage, missing core topics as muted text; a Compare toggle (`aria-pressed`). Country pages use topic sections with "Secondary source" and "Check date over 120 days old" badges.

## 11. AP-07.1 additions

- **ExpandableList** (`components/ui/ExpandableList.tsx`):
  - shows the first items (default 8) and folds the rest into a native `<details>` ("Show N more … (all M)");
  - every item stays in the DOM, so nothing is truncated;
  - used for country university lists and multi-country programmes.
- **DocumentRequirements** (`components/DocumentRequirements.tsx`):
  - a compact status list grouped by state (Required, Conditional, Optional, Not required, Not established, then any unknown status as recorded);
  - each state has an icon, a label and a count;
  - "Not established" carries its note ("not the same as optional or not required");
  - labels wrap; nothing is ellipsised.
- **English sections** (`data/englishSections.ts`, rendered by `ClaimBody`):
  - DOT-05 English statements appear as labelled sections, with a left rule and the label in small uppercase muted text;
  - original wording and evidence are one click away.
- **Country figures** (`.ap-countcounts`):
  - four label/value cards, each with its own denominator ("21 of 27") and a one-line definition.
- **Applied filter chips:**
  - wrap inside the chip on narrow screens (max-width 100%, radius 16 px);
  - the remove button keeps its 44 px coarse-pointer target.
- **Explicit zero:**
  - a stated zero fee reads "No application fee (stated by the source, CLM-…)";
  - "Not captured" is reserved for unknown values.

## 12. AP-09 additions

Visual identity, the dark default and the existing components are unchanged. All new components use the existing tokens (`--ap-space-*`, `--ap-border`, `StatusIndicator` tones), and tone is never the only signal.

- **ResearchBlock** (`components/research/ResearchParts.tsx`):
  - a native `<details>`/`<summary>` section with a title, a count badge and an optional caution note;
  - the first block (admission requirements) is open, the others are collapsed (progressive disclosure for long evidence);
  - companion parts: `SourceLinks` (domain names, `safeHref`), `Provenance` (check date, status, sources), `RecordList` (generic labelled records; legal status as its own chip), `DeadlineEvidenceTable` (decision labels: "Added to the calendar", "Corroborates a calendar deadline", "Same date as a calendar deadline", "Evidence only (not a calendar deadline)"), and `CorrectionList`.
- **Research detail tab** on programme and scholarship profiles; **Country research (DOT-09)** panel on country pages:
  - research-only country pages for countries without catalogue programmes;
  - identity notices (possible duplicate, grouped record) as a caution callout in the profile header and the tab.
- **Amounts** (`ProgrammeResearch` `money()`): exact amounts, ranges ("EUR 250 to 500 (range)"), alternative amounts, parts per period and wording "(as stated)". "Amount not published" is shown only when nothing is published. Proof of funds is always shown in its own currency.
- **Research explorer** (`/research`, nav "Research"): coverage tiles (`.ap-rcoverage`), a search box, toggle chips for kind of evidence and "Student access stated by the source", and a paged list. A caution callout says that evidence is context only, never a guarantee, and that nothing is ranked.
- **Public summary label** (`SummaryBasis`, `.ap-fact__basis`): "Public summary of a longer source passage. Figures, dates and conditions are kept; the exact wording is only on the official page." The expandable original becomes "Summary as one paragraph".
- **Research facets** in the programme explorer ("Research evidence (DOT-06 to DOT-10)" group) and a "Research evidence" section in Compare. Missing research reads "No research evidence" or "Not captured", never a negative value.
- **Calendar categories:** "Institutional nomination", "Admission acceptance", "Entrance exam", "English results" and "Post-admission". ICS events carry `CATEGORIES`.
- **Research relevance with a summarised statement:** when a DOT-05 statement is published as a public summary, the panel shows "Documented pathway (public summary)" with the summary note, in place of the labelled segment rows. The statement is not repeated in a disclosure.
- **Private readiness workspace** (synthetic data in tests and screenshots only):
  - `ReadinessTracker`: a summary of states as `StatusIndicator` chips, a row list, and an inline form with area, state (with a one-line hint per state), evidence-document checkboxes and basis. "Satisfied, with evidence" cannot be saved without a linked document; the reason is shown, not just a disabled button. Classes are `.ap-reqcheck*`, because `.ap-readiness` already belongs to the AP-04 preparation-readiness panel.
  - `CoursesPanel`: courses with native credits, per-system totals, and mapping chips (your mapping, confirmed or not accepted by the institution).
  - Employment rows show certified figures. The footer lists overlapping roles and states why their figures are not added.

## 13. AP-09.1 Bifrost additions

| Addition | Where |
|---|---|
| Bifrost symbol and lockup (theme-aware bands) | `components/brand/BifrostMark.tsx` |
| Welcome band with the aurora bridge; compact "This week" variant for returning visitors | `components/brand/WelcomeHero.tsx`, `styles/brand.css` |
| This week: overdue first, then the next seven days, from your own dated records and the official dates of your opportunities | `planner/weeklyFocus.ts` (unit-tested), `components/planner/PersonalDashboard.tsx` |
| Global search (Ctrl+K, ⌘K or /): a native modal dialog with the ARIA combobox pattern; diacritic-insensitive; pages, countries, programmes, scholarship schemes and institutions; memory only | `components/search/` (ranking unit-tested; browser test in `e2e/features.spec.ts`) |
| "Your time" zone preference (browser-local; changes only the converted line; published times and date-only deadlines unchanged) | `hooks/useDisplayTimeZone.ts`, `components/TimeZonePicker.tsx` |
| Mobile filter disclosure on Explore programmes | `pages/ExploreProgrammes.tsx`, `styles/brand.css` |
| Money terms (expenses, proof of funds, tuition waiver, stipend or benefits) | `pages/Finances.tsx` |
| About Bifrost (scope, limits, shortcuts, credits) | `pages/AboutBifrost.tsx`, route `/settings/about` |
| Compare, country pages, Research explorer refinements | see `docs/checkpoint-ap091.md` |

## 14. AP-09.1D additions (identity, Stave IA, discovery, profiles, workspace)

Built by the lead and three work packages under a shared brief (`docs/ap091d/implementation-brief.md`). Promoting the
group components below into the shared layer is a deferred refinement; for now each lives with its screen group.

| Component | File | Notes |
|---|---|---|
| Bifrost mark and logo | `brand/BifrostMark.tsx`, `brand/geometry.ts` | The starlit vault: an outer gilt arch, an inner bronze rib, a horizon and an eight-point star. Colours come from `--ap-mark-outer/inner/star`; `mono` uses currentColor. |
| Welcome hero | `brand/WelcomeHero.tsx` | The celestial vault: six concentric ribs (`pathLength` draw, staggered 90 ms) and eight fixed stars, plus an aurora curtain in the dark theme only. Optional `aside` (used for "Today and this week"). Plays once per load. |
| Sidebar groups | `layouts/AppShell.tsx` (`SideNavGroup`) | Heading button with `aria-expanded`; folded bodies are `inert`; the fold animates `grid-template-rows`. |
| Group sub-nav and tabs | `layouts/AppShell.tsx`, `navigation.ts` (`ALL_GROUPS`, `groupFor`, `isItemActive`) | Phone navigation by group. |
| Explorer parts | `components/discover/*` (`FacetGroup`, `AppliedFilters`, `NoResults`, `ResultsBar`, `FilterSheet`, `CompareTray`, `ProgrammePreview`, `useElementWidth`), `data/discoverView.ts` | Facets with live counts (zero dimmed, not hidden); chips with Clear all; a no-results state naming the most restrictive filter; quick look in a pane (`?preview=`), a side sheet or a bottom sheet; the filter rail folds while a preview is open; Comfortable/Compact density (`?density=`); a URL-only compare tray (`?compare=`, at most 4) linking to `/compare?ids=`. |
| Result row | `ProgrammeCard.tsx` | Name (2 lines), institution, place (multi-country never assigned to one country), depth inline, then Funding, Next deadline (`DeadlineDisplay variant="cell"`) and English columns; Shortlist, Compare and Quick look. |
| Profile template | `components/profile/*` (`ProfileShell`: header, `KeyFactsStrip`, `OnThisPage`, `ProfileSection`, `KvRows`, `NotCaptured`; `sectionNav`; `DeadlineTimeline`; `FundingRoutesTable`; `SourceList`; `MyPlan`; `LoadWhenNear`), `data/profileView.ts` | One scrolling page per profile, replacing tabs. Old `?tab=` links map to section anchors. Critical conditions, conflicts and time-zone notes are never folded. Internal ids sit in a quiet "Source details". |
| Workspace parts | `components/workspace/*` (`DateCell`, `OverviewWeek`), `data/workspaceView.ts` | "Today and this week" (Overdue, Today, This week, Coming up); agenda rows led by the published time and zone; "To prepare" lists built from recorded statuses only. |
| Ambiguous zone display | `data/deadlines.ts` (`timeStatus` "ambiguous-zone", `zoneNoteSentence`), `DeadlineDetail.tsx` | When the generator withheld a conversion, the published time is shown with the reason and the advice to confirm on the official page. Exports fall back to an all-day event. |

Copy changes: "My workspace" became **My plan**. The internal batch labels (DOT-05 to DOT-10) were removed from
interface text, so labels read "Sports relevance", "Research and careers", "Immigration and work research" and
"Research evidence". The ids remain in exported data and in source details.
