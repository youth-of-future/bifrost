> **Historical copy (REL-01.2, 26 December 2026).** The AP-09.1 brand guidelines, extracted from the local AP-09.1 review package (original sha256 `20442b5c7eeca4cc…`, 8,334 bytes). Superseded by [the current guidelines](../../../../docs/design/brand-guidelines.md). One change from the original: the owner's first name is replaced by "the owner".

# Bifrost brand guidelines

**Bifrost: Bridge to your future.** A private planner for researched postgraduate programmes, scholarship schemes and deadlines.

Created in AP-09.1 (25 Dec 2026). All artwork is original to this project and is generated from code by `scripts/build_brand_assets.py`, so every file can be rebuilt exactly.

## 1. Idea

A bridge from where you are to where you want to study. In Norse myth, Bifröst is the bridge between two worlds. Bifrost uses only that idea: no gods, runes, hammers, Viking ornament or anything from film or comics.

The **symbol** is three aurora bands. They rise from separate points on the ground and level out together onto higher ground. That makes it a bridge onto a landing, not a rainbow arch, and it reads as several starting points sharing one direction. It stays recognisable at 16 px and in a single colour.

Alternatives explored and rejected (renders were reviewed during AP-09.1):
- a symmetric banded arch: read as a generic rainbow or a lowercase "r";
- a B monogram with bridge bowls: generic;
- an arch over a gap: read as a magnet or a doorway;
- converging bands into a destination dot: read as a comet or sparkler.

## 2. Asset set (`docs/brand/assets/`)

| File | Use |
|---|---|
| `bifrost-primary-{light,dark,mono}.svg` | Symbol, wordmark and tagline. The first choice for documents and the About page. |
| `bifrost-horizontal-{light,dark,mono}.svg` | Symbol and wordmark. Headers and narrow spaces. |
| `bifrost-wordmark-{light,dark,mono}.svg` | Wordmark alone, where the symbol already appears nearby. |
| `bifrost-symbol-{light,dark,mono}.svg` | Symbol alone (64-unit grid). Avatars and favicons on a known background. |
| `bifrost-compact-{dark,light,mono}.svg` | Symbol on a rounded tile. App icons. |
| `bifrost-favicon.svg`, `favicon-16.png`, `favicon-32.png` | Tab icon: two bands, drawn heavier so it holds at 16 px. |
| `apple-touch-icon.png` (180), `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | Home-screen icons. The maskable icon keeps the artwork inside the central 80% safe zone. |

- `light` means for light backgrounds (the deeper aurora steps and fjord-ink text).
- `dark` means for dark backgrounds (the bright aurora steps and frost text).
- `mono` uses `currentColor`, so it takes the colour of the surrounding text. Use it for print, single-colour contexts and forced-colour modes.

In the app, the symbol is the React component `frontend/src/components/brand/BifrostMark.tsx`. It has the same geometry as the generator and takes its colours from the theme tokens. The wordmark in the app is live text.

## 3. Construction and clear space

- Symbol grid: 64 × 64 units, strokes 5.5 units with round caps, band spacing 8 units. The tile and favicon versions use their own heavier geometry, defined in the generator.
- Clear space around any logo: at least the height of the wordmark's "B" cap.
- Minimum sizes:
  - symbol: 16 px, using the two-band favicon version below 24 px;
  - horizontal lockup: 96 px wide;
  - primary lockup: 160 px wide.
- Do not:
  - stretch, rotate or re-colour individual bands;
  - put the colour symbol on a busy photo;
  - add effects other than the welcome-band glow;
  - set the wordmark in another font;
  - add an ö.

## 4. Colour

| Name | Light (snow) | Dark (polar night) | Role |
|---|---|---|---|
| Fjord ink / frost | `#0F1B2D` | `#E8EEF6` | Text and wordmark |
| Snow paper / polar night | `#F4F6F5` | `#0A1120` | Page background |
| Fjord blue / glacier | `#2546B8` | `#8CC0FF` | The only interactive colour (links, primary buttons, focus) |
| Aurora green | `#0E9F76` | `#34D8A6` | Brand band 1 (decorative) |
| Aurora cyan | `#1A7FC1` | `#2EB0E8` | Brand band 2 (decorative) |
| Aurora violet | `#5B45DE` | `#7A6BF5` | Brand band 3 (decorative) |

Rules:
- **Aurora colours are identity, never meaning.** They never show status, never mark something as clickable, and are never used for body text.
- Status uses the separate semantic set (`--ap-ok`, `--ap-caution`, `--ap-problem`, `--ap-info`, `--ap-neutral`), always with an icon or a word.
- Contrast for every text and surface pair in both themes is in `docs/design-system.md` §3. The light-theme aurora green on snow is about 3.1:1. That is acceptable only because the aurora colours are decorative and logos are exempt from WCAG contrast requirements.

## 5. Typography

- **Schibsted Grotesk** (variable, weights 400–900, SIL OFL 1.1): interface, headings, numbers and the wordmark (650, tracking −2%). Schibsted is a Nordic media company, which suits the Scandinavian editorial voice.
- **Newsreader** (variable with optical sizes, SIL OFL 1.1): page titles and the welcome headline only.
- Both fonts are served from the site itself. There is no font CDN.
- Schibsted's tabular-figures feature also widens `, . : ;`. Use tabular figures only where an element holds a number on its own (`.ap-tabular`, `td.num`, `th.num`, `dd.num`), never on running text.
- Neither font covers Greek or Arabic. Those scripts, which appear in some catalogue evidence, fall back to the platform's UI font (Segoe UI, SF or Roboto, all of which cover both).

## 6. Voice

Plain, calm and exact. Sentence case. Say what is known and what is not. Never promise eligibility, funding, admission or immigration outcomes. Prefer "not stated" or "not captured" over a blank, and never write 0 for unknown.

## 7. Imagery, illustration, icons and motion

- **Illustration:** the aurora bridge, drawn large on polar night in the Overview's welcome band. There is no stock photography and no people imagery.
- **Icons:** Lucide at 16, 18 or 20 px, stroke 2, in text colour. Icons always sit next to a word or an accessible name.
- **Motion:** one orchestrated moment. The bridge draws itself once per page load when the Overview opens (bands 1.15 s with 140 ms stagger, the glow fading in over 1.6 s). Returning to the Overview later does not replay it. The text is never animated.
  - Everything else is a state change of 120–260 ms (`--ap-dur-*`).
  - Keyboard-triggered surfaces, such as the search palette, open without animation.
  - Nothing loops, so no pause control is needed (WCAG 2.2.2).
  - Under `prefers-reduced-motion`, nothing moves.

## 8. Provenance and rights

- Symbol, tile, favicon and illustration: original vector artwork made for this project in AP-09.1. Geometry lives in `scripts/build_brand_assets.py` and `BifrostMark.tsx`.
- Wordmark and tagline: Schibsted Grotesk glyphs, outlined to paths by the generator using fontTools. The SIL OFL 1.1 permits using a font's glyphs in a logo. No font software is embedded in the SVGs.
- No third-party logo, trademark, mythological artwork or film imagery was used or traced.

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
