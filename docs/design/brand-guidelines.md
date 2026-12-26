# Bifrost brand guidelines

**Bifrost: Bridge to your future.** A private planner for researched postgraduate programmes, scholarship schemes and deadlines.

Identity version 2, AP-09.1D (26 Dec 2026). It replaces the AP-09.1 aurora-band identity, which is archived in
`archive/ap091-aurora-bands/`. All artwork is original to this project and is generated from code by
`scripts/build_brand_assets.py`, so every file can be rebuilt exactly. **Every file in `assets/` is current.
Nothing in `archive/` is.**

## 1. Idea

A bridge from where you are to where you want to study, drawn as architecture rather than as myth. In Norse myth
Bifröst links two worlds; Bifrost keeps only that idea: no gods, runes, hammers, Viking ornament, fictional
architecture, or anything from film or comics.

The direction combines three AP-09.1R studies:
- **Asgard Hall:** architectural calm, porcelain and ivory, antique gold.
- **Valhalla:** warm gilt detail and gravitas.
- **Aurora:** celestial colour, used sparingly.

**Stave** supplies the information architecture and usability principles. The result should read as mature, quiet
and exact: a well-made research instrument with Nordic restraint.

**The symbol is the starlit vault.** Two concentric arches stand on one horizon: an outer gilt arch and an inner
bronze rib. An eight-point star hangs in the vault between them.

- The arches are a bridge seen end-on, and also a doorway into a hall. Several ribs sharing one span suggest many
  starting points with one direction.
- The star is the destination, the one fixed point you navigate by.
- It stays recognisable at 16 px and in a single colour, and it does not depend on the letter B.

Considered and set aside in AP-09.1R and AP-09.1D:
- the "B of two arches" monogram, which only works with the name;
- the archived compass concepts (AP-01) and the aurora bands (AP-09.1).

## 2. Asset set (`docs/brand/assets/`)

| File | Use |
|---|---|
| `bifrost-primary-{light,dark,gold,mono}.svg` | Symbol, wordmark and tagline. The first choice for documents and the About page. |
| `bifrost-horizontal-{light,dark,gold,mono}.svg` | Symbol and wordmark. Headers and narrow spaces. |
| `bifrost-wordmark-{light,dark,gold,mono}.svg` | Wordmark alone, where the symbol already appears nearby. |
| `bifrost-symbol-{light,dark,gold,mono}.svg` | Symbol alone (64-unit grid). Avatars, and favicons on a known background. |
| `bifrost-symbol-aurora.svg` | Symbol with the aurora inner rib. Brand moments only (welcome band, social card). |
| `bifrost-compact-{dark,light,mono}.svg` | Symbol on a rounded tile. The compact navigation logo and app icons. |
| `bifrost-favicon.svg`, `favicon-16.png`, `favicon-32.png` | Tab icon on an obsidian tile, with heavier strokes and a larger star so it holds at 16 px. |
| `apple-touch-icon.png` (180), `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | Home-screen icons. The maskable icon keeps the artwork inside the central 80% safe zone. |
| `social-card.png` (1200 × 630) | Link preview artwork for a future publication. It is kept here only and is not shipped with the site, which is private and `noindex` and carries no link-preview tags. |

- `light` is for ivory or porcelain backgrounds: antique gold `#7A5A1E` and gilt `#B8913F`, with near-black type.
- `dark` is for obsidian backgrounds: celestial gold `#D8B862`, bronze `#9C7A3C`, a starlight star `#F2D99A` and
  starlight-ivory type.
- `gold` is a single gilt colour for print and engraving-style uses on dark or light grounds.
- `mono` uses `currentColor`. Use it for single-colour contexts and forced-colour modes.

The favicon pixel check is `docs/brand/favicon-pixel-check.png`, regenerated with the assets.

In the app, the symbol is `frontend/src/components/brand/BifrostMark.tsx` (`BifrostMark`, `BifrostLogo`). It uses the
same geometry as the generator and takes its colours from `--ap-mark-outer/inner/star`. The in-app wordmark is live
text in Cormorant Garamond 600.

## 3. Construction and clear space

- Symbol grid: 64 × 64 units.
  - Outer arch: `M9 47 V40 A23 23 0 0 1 55 40 V47`, stroke 4.4.
  - Inner rib: `M20 47 V42 A12 12 0 0 1 44 42 V47`, stroke 2.6.
  - Horizon: `M4 47 H60`, stroke 3.4, round caps.
  - Star: eight points at (32, 24), radius 3.5, inner ratio 0.42.
- The favicon uses its own heavier cut, defined in the generator: strokes 6.5 and 5, and the star at radius 7.
- Clear space around any logo: at least the height of the wordmark's "B" cap.
- Minimum sizes:
  - symbol: 16 px (the favicon cut below 24 px);
  - horizontal lockup: 96 px wide;
  - primary lockup: 160 px wide.
- Do not:
  - stretch or rotate the symbol;
  - separate the star from the vault;
  - recolour the ribs independently outside the defined variants;
  - add glows, bevels or shadows;
  - set the wordmark in another font;
  - add an ö.

## 4. Colour

Brand colours are separate from semantic colours (status) and data colours (charts). Tokens live in
`frontend/src/styles/tokens.css`. Contrast for every text and control pair in both themes is unit-tested
(`tokens.test.ts`) and listed in `docs/design-system.md`.

| Role | Light, "Daylight Hall" | Dark, "Obsidian Hall" (default) |
|---|---|---|
| Page | ivory `#F4F0E6` | near-black `#0B0B0D` |
| Surface | porcelain `#FFFDF8` | obsidian `#141416` |
| Sunken / raised | stone `#EDE6D7` / white `#FFFFFF` | `#0F0F11` / charcoal `#1B1B1E` |
| Text | near-black `#1D1810` | starlight ivory `#F1EBDD` |
| Secondary text | bronze-grey `#564C3C` | silver-grey `#ACA79D` |
| Accent (primary action, current place, focus) | antique gold `#7A5A1E` | celestial gold `#D8B862` |
| Accent soft (selected backgrounds) | champagne `#F1E6CB` | `#29231A` |
| Decorative gilt and hairline | `#B8913F` / `#D3BA86` | `#C9A458` / `#5A4C30` |
| Aurora (brand moments only) | `#0E8F6C` `#1A73AE` `#5B45DE` | `#3FD6A6` `#4BB8E8` `#8B7CF6` |

Rules:
- **Gold means "act here" or "you are here".** Decorative gilt (`--ap-gold-deco`, `--ap-gold-line`) never marks
  something as clickable.
- **Aurora is identity, never meaning.** It appears only in the welcome band (dark theme), the aurora symbol and the
  social card. It is never used in data-heavy areas, for status, or for text.
- Status uses `--ap-ok`, `--ap-caution`, `--ap-problem` and `--ap-info`, always with an icon or a word.
- Charts use the teal data ramp `--ap-data-1..4`, with `--ap-data-unknown` for "not captured". It is distinct from
  both gold and the status colours.

## 5. Typography

- **Cormorant Garamond** (500, 600, 700 and 500 italic; SIL OFL 1.1) is the display face. It is used for page
  titles, the welcome headline, a few section headings and the wordmark (600). Its high-contrast forms carry the
  architectural, engraved quality.
- **Hanken Grotesk** (variable; SIL OFL 1.1) is the interface face: body text, labels, tables, controls, card
  titles and all figures. It is clear and neutral, with good tabular lining numerals (`.num`).
- Both fonts are vendored in `frontend/src/assets/fonts/` (Latin and Latin Extended subsets) with their licences,
  and are served from the site itself. There is no font CDN. The build's `third-party-licenses.txt` includes both
  licence texts.
- Greek, Arabic and other scripts that appear in catalogue evidence fall back to the platform UI font.
- Sentence case throughout. No all-caps labels or tracked-out eyebrows.

## 6. Voice

Plain, calm and exact. Sentence case. Say what is known and what is not. Never promise eligibility, funding,
admission or immigration outcomes. Prefer "not stated" or "not captured" over a blank, and never write 0 for
unknown.

## 7. Imagery, illustration, icons and motion

- **Illustration:** the celestial vault in the Overview welcome band. Six concentric gilt ribs rise from a horizon on
  the right, under a few fixed stars. In the dark theme a faint aurora curtain sits behind them. The art is masked
  away from the text on phones and hidden in forced-colours mode. There is no stock photography, no people imagery
  and no decoration in data-heavy areas.
- **Icons:** Lucide at 16, 18 or 20 px, stroke 2, in text colour, always beside a word or with an accessible name.
  Emojis are not used as icons. Flags always appear with the country name.
- **Motion:** one brand moment. On the first Overview view of a page load, the ribs draw themselves (1.1 s, 90 ms
  stagger) and the stars fade in (0.8 s, after 0.7 s). It does not replay. Everything else answers an action in
  120 to 200 ms: navigation group folding, drawers, panels, tabs, the theme change, shortlisting, task completion and
  loading. There is no bouncing, no entrance animation on lists, no moving background and no glow. Nothing loops.
  Under `prefers-reduced-motion`, nothing moves.

## 8. Provenance and rights

- The symbol, tile, favicon, illustration and social card are original vector artwork made for this project in
  AP-09.1D. Their geometry lives in `scripts/build_brand_assets.py`, `BifrostMark.tsx` and `WelcomeHero.tsx`.
- The wordmark and tagline are Cormorant Garamond and Hanken Grotesk glyphs, outlined to paths by the generator
  using fontTools. The SIL OFL 1.1 permits using a font's glyphs in a logo, and no font software is embedded in the
  SVGs.
- No third-party logo, trademark, mythological artwork, fictional architecture or film imagery was used or traced.

## 9. Naming check (desk research, 25 Dec 2026; not legal advice)

"Bifrost" is a common mythological word and is already used widely. This was checked by web search only. No account, organisation or domain was created or reserved.

| Use | Relevance |
|---|---|
| **Bifröst University** (Iceland) | **The highest confusion risk.** It is a real university in the same sector that this planner catalogues. |
| BifrostConnect ApS: registered US mark BIFROST, class 9 (2024) | Registered software and hardware mark. |
| Bifrost AI, Inc.: BIFROST LIVE (registered, class 42) and several pending BIFROST-prefixed marks | Active trademark owner in software services. |
| Maxim AI's open-source "Bifrost" LLM gateway (`maximhq/bifrost`), Bifrost Finance (Polkadot), Bifrost Network, `matrix-bifrost`, `nais/bifrost` and others | The GitHub name space is crowded. A bare `bifrost` organisation name is unlikely to be available. |
| Marvel's depiction of the Bifrost bridge (Thor) | The myth is public domain. Marvel's visual depiction is not. Bifrost's artwork does not resemble it. |

Recommendation for the owner, before any publication:
- Keep "Bifrost" as the product name inside the app.
- Clear the name properly (a trademark search in the relevant classes and jurisdictions) before public launch.
- Consider a qualified public identity such as "Bifrost Planner" for any repository, organisation or domain.
- The About page already states that Bifrost has no connection to any company, university or product with a similar name.

This is an owner decision and is recorded as open in `docs/ap091-handoff.md`.
