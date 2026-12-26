"""AP-09.1D Bifrost: build the brand asset set from code, so every logo file is reproducible.

Final mark: the starlit vault. A raised Roman arch (outer rib) and an inner rib stand on a horizon line, with an
eight-point star at the crown between them: a hall's vault and a bridge spanning two grounds at once - the bridge
between worlds read as architecture, not as a rainbow. Original geometry on a 64-unit grid (below). It was checked
against the AP-09.1R symbols-to-avoid list (archive/design-exploration/ap091r/research/creative-research.md, local §3): no runes,
no radial spokes, no upward-arrow (Algiz) forms, no home-icon silhouette.

The wordmark is Cormorant Garamond 600 and the tagline Hanken Grotesk 500 (both SIL Open Font Licence 1.1), outlined to
paths, which the OFL allows for logos; no font file is embedded or redistributed.

Outputs:
  assets/brand/*.svg                 symbol, wordmark, horizontal, primary, compact (light, dark, mono, gold) + aurora symbol
  assets/brand/*.png                 the raster icon set and the social card (copies)
  app/public/favicon.svg        the tab icon (simplified cut: outer rib, star, horizon)
  app/public/*.png              favicon-16, favicon-32, apple-touch-icon (180), icon-192, icon-512, icon-maskable-512,
                                     (social-card.png, 1200 x 630, is written to assets/brand only)
  app/public/manifest.webmanifest
  assets/brand/favicon-pixel-check.png the pixel-check sheet (16, 24, 32, 48 px at 1x and magnified, both themes)

Run from the repository root:  python scripts/build_brand_assets.py        (PNG rendering needs Python Playwright)
"""
from __future__ import annotations

import io
import json
import math
import sys
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parent.parent
FONTS = ROOT / "app/src/assets/fonts"
DISPLAY_FONT = FONTS / "cormorant-garamond-latin-600-normal.woff2"
UI_FONT = FONTS / "hanken-grotesk-latin-wght-normal.woff2"
ASSETS = ROOT / "assets/brand"
PUBLIC = ROOT / "app/public"
BRAND = ROOT / "assets/brand"

# Brand colours (docs/brand/brand-guidelines.md; same values as frontend/src/styles/tokens.css).
OBSIDIAN = "#0B0B0D"
IVORY = "#F4F0E6"
INK = "#1D1810"           # near-black text on ivory
STARLIGHT = "#F1EBDD"     # text on obsidian
MUTED_LIGHT, MUTED_DARK = "#564C3C", "#ACA79D"
GOLD_ON_LIGHT = ("#7A5A1E", "#B8913F", "#B8913F")   # outer rib + horizon, inner rib, star
GOLD_ON_DARK = ("#D8B862", "#9C7A3C", "#F2D99A")
AURORA = ("#3FD6A6", "#4BB8E8", "#8B7CF6")           # identity accent: the inner rib of the aurora symbol only

# ---------- geometry (64-unit grid) ----------
OUTER = "M9 47 V40 A23 23 0 0 1 55 40 V47"        # a low raised arch: short legs then a semicircle, apex at y 17
INNER = "M20 47 V42 A12 12 0 0 1 44 42 V47"       # inner rib, apex at y 30
HORIZON = "M4 47 H60"
STAR_C, STAR_R = (32.0, 24.0), 3.5


def star_path(cx: float, cy: float, r: float, inner: float = 0.42, points: int = 8) -> str:
    pts = []
    for i in range(points * 2):
        a = -math.pi / 2 + i * math.pi / points
        rr = r if i % 2 == 0 else r * inner
        pts.append(f"{cx + rr * math.cos(a):.2f} {cy + rr * math.sin(a):.2f}")
    return "M" + " L".join(pts) + "Z"


def symbol_body(cols: tuple[str, str, str], *, aurora_inner: bool = False) -> str:
    outer, inner, star = cols
    defs = ""
    inner_stroke = inner
    if aurora_inner:
        defs = ('<defs><linearGradient id="bf-aurora" x1="19" y1="0" x2="45" y2="0" gradientUnits="userSpaceOnUse">'
                f'<stop offset="0" stop-color="{AURORA[0]}"/><stop offset=".55" stop-color="{AURORA[1]}"/>'
                f'<stop offset="1" stop-color="{AURORA[2]}"/></linearGradient></defs>')
        inner_stroke = "url(#bf-aurora)"
    return (defs
            + f'<path d="{OUTER}" fill="none" stroke="{outer}" stroke-width="4.4" stroke-linecap="butt"/>'
            + f'<path d="{INNER}" fill="none" stroke="{inner_stroke}" stroke-width="2.6" stroke-linecap="butt"/>'
            + f'<path d="{HORIZON}" fill="none" stroke="{outer}" stroke-width="3.4" stroke-linecap="round"/>'
            + f'<path d="{star_path(*STAR_C, STAR_R)}" fill="{star}"/>')


def favicon_body(gold: str, star: str) -> str:
    """Simplified cut for 16-48 px: a heavier outer rib, the star and the horizon; the inner rib would merge."""
    return (f'<path d="M10 49 V40 A22 22 0 0 1 54 40 V49" fill="none" stroke="{gold}" stroke-width="6.5"/>'
            f'<path d="M5 50 H59" fill="none" stroke="{gold}" stroke-width="5" stroke-linecap="round"/>'
            f'<path d="{star_path(32, 33, 7, 0.45)}" fill="{star}"/>')


def tile_svg(body: str, bg: str, *, safe: float = 1.0, rx: float = 14) -> str:
    """A square app tile (64 grid). `safe` < 1 shrinks the artwork towards the centre (maskable safe zone)."""
    t = f' transform="translate({32 * (1 - safe):g} {32 * (1 - safe):g}) scale({safe:g})"' if safe != 1 else ""
    rect = f'<rect width="64" height="64" rx="{rx:g}" fill="{bg}"/>' if rx else f'<rect width="64" height="64" fill="{bg}"/>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">{rect}<g{t}>{body}</g></svg>'


# ---------- type outlines with the fonts' own pair kerning ----------

def load_font(path: Path, wght: float | None = None) -> TTFont:
    font = TTFont(io.BytesIO(path.read_bytes()))
    return instancer.instantiateVariableFont(font, {"wght": wght}) if wght is not None and "fvar" in font else font


def pair_kerning(font: TTFont) -> dict[tuple[str, str], int]:
    kern: dict[tuple[str, str], int] = {}
    if "GPOS" not in font:
        return kern
    table = font["GPOS"].table
    for lookup in table.LookupList.Lookup:
        subs = lookup.SubTable
        if lookup.LookupType == 9:
            subs = [s.ExtSubTable for s in subs]
        for st in subs:
            if not hasattr(st, "Format") or not hasattr(st, "Coverage"):
                continue
            if lookup.LookupType not in (2, 9):
                continue
            cov = st.Coverage.glyphs
            if st.Format == 1:
                for i, first in enumerate(cov):
                    for pvr in st.PairSet[i].PairValueRecord:
                        v = getattr(pvr.Value1, "XAdvance", 0) or 0
                        if v:
                            kern.setdefault((first, pvr.SecondGlyph), v)
            elif st.Format == 2:
                c1 = st.ClassDef1.classDefs
                c2 = st.ClassDef2.classDefs
                for first in cov:
                    row = st.Class1Record[c1.get(first, 0)].Class2Record
                    for second, k2 in c2.items():
                        v = getattr(row[k2].Value1, "XAdvance", 0) or 0
                        if v:
                            kern.setdefault((first, second), v)
    return kern


def outline_text(font: TTFont, text: str, px: float, tracking_em: float = 0.0) -> tuple[str, float, float]:
    """Returns (svg path data, advance width, cap height) in px for the given font size."""
    gs = font.getGlyphSet()
    cmap = font.getBestCmap()
    upm = font["head"].unitsPerEm
    kern = pair_kerning(font)
    scale = px / upm
    names = [cmap[ord(ch)] for ch in text]
    pen = SVGPathPen(gs)
    x = 0.0
    for i, name in enumerate(names):
        gs[name].draw(TransformPen(pen, (scale, 0, 0, -scale, x * scale, 0)))
        x += gs[name].width + tracking_em * upm
        if i + 1 < len(names):
            x += kern.get((name, names[i + 1]), 0)
    x -= tracking_em * upm
    cap = (getattr(font["OS/2"], "sCapHeight", 0) or font["head"].unitsPerEm * 0.63) * scale
    return pen.getCommands(), x * scale, cap


def fmt(v: float) -> str:
    return f"{v:.2f}".rstrip("0").rstrip(".")


def svg_doc(w: float, h: float, body: str, title: str) -> str:
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {fmt(w)} {fmt(h)}" width="{fmt(w)}" height="{fmt(h)}" role="img" aria-label="{title}">'
        f"<title>{title}</title>{body}</svg>\n"
    )


def build_svgs() -> dict[str, str]:
    display = load_font(DISPLAY_FONT)
    ui = load_font(UI_FONT, 500)
    word_d, word_w, cap = outline_text(display, "Bifrost", 52, 0.01)
    tag_d, tag_w, _ = outline_text(ui, "Bridge to your future", 14.5, 0.01)
    files: dict[str, str] = {}
    variants = {
        "light": (GOLD_ON_LIGHT, INK, MUTED_LIGHT),
        "dark": (GOLD_ON_DARK, STARLIGHT, MUTED_DARK),
        "gold": (("#B8913F", "#B8913F", "#B8913F"), "#B8913F", "#B8913F"),
        "mono": (("currentColor",) * 3, "currentColor", "currentColor"),
    }
    for name, (cols, ink, muted) in variants.items():
        sym = symbol_body(cols)
        files[f"bifrost-symbol-{name}.svg"] = svg_doc(64, 64, sym, "Bifrost")
        files[f"bifrost-wordmark-{name}.svg"] = svg_doc(
            word_w + 4, cap + 18, f'<path transform="translate(2 {fmt(cap + 3)})" d="{word_d}" fill="{ink}"/>', "Bifrost")
        # horizontal: symbol (60) + 14 gap + wordmark, the wordmark baseline on the symbol's horizon
        h = 64
        base = 47 * 60 / 64 + (h - 60) / 2 + 1
        sym_g = f'<g transform="translate(0 {fmt((h - 60) / 2)}) scale({60 / 64:g})">{sym}</g>'
        word = f'<path transform="translate({60 + 14} {fmt(base)})" d="{word_d}" fill="{ink}"/>'
        files[f"bifrost-horizontal-{name}.svg"] = svg_doc(60 + 14 + word_w + 2, h, sym_g + word, "Bifrost")
        # primary: horizontal lockup with the tagline under the wordmark
        h2 = 84
        sym2 = f'<g transform="translate(0 2) scale({76 / 64:g})">{sym}</g>'
        wb = 48
        word2 = f'<path transform="translate({76 + 16} {wb})" d="{word_d}" fill="{ink}"/>'
        tag = f'<path transform="translate({76 + 18} {wb + 25})" d="{tag_d}" fill="{muted}"/>'
        files[f"bifrost-primary-{name}.svg"] = svg_doc(76 + 18 + max(word_w, tag_w) + 4, h2, sym2 + word2 + tag, "Bifrost - Bridge to your future")
    files["bifrost-symbol-aurora.svg"] = svg_doc(64, 64, symbol_body(GOLD_ON_DARK, aurora_inner=True), "Bifrost")
    files["bifrost-compact-dark.svg"] = tile_svg(favicon_body(GOLD_ON_DARK[0], GOLD_ON_DARK[2]), OBSIDIAN)
    files["bifrost-compact-light.svg"] = tile_svg(favicon_body(GOLD_ON_LIGHT[0], GOLD_ON_LIGHT[1]), IVORY)
    files["bifrost-compact-mono.svg"] = tile_svg(favicon_body("#FFFFFF", "#FFFFFF"), "#000000")
    files["_social"] = social_svg(word_d, word_w, tag_d, tag_w)
    return files


def social_svg(word_d: str, word_w: float, tag_d: str, tag_w: float) -> str:
    """1200 x 630 sharing card: obsidian with a midnight undertone, the aurora symbol, wordmark and tagline."""
    s = 2.6  # wordmark and tagline scale
    sym = symbol_body(GOLD_ON_DARK, aurora_inner=True)
    total = 64 * 3.4 + 48 + word_w * s
    x0 = (1200 - total) / 2
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">'
        '<defs><radialGradient id="bg" cx="0.8" cy="0" r="1.2"><stop offset="0" stop-color="#161C2E"/>'
        '<stop offset="0.45" stop-color="#0E1120"/><stop offset="0.85" stop-color="#0B0B0D"/></radialGradient></defs>'
        '<rect width="1200" height="630" fill="url(#bg)"/>'
        f'<g transform="translate({fmt(x0)} 205) scale(3.4)">{sym}</g>'
        f'<path transform="translate({fmt(x0 + 64 * 3.4 + 48)} 375) scale({s})" d="{word_d}" fill="{STARLIGHT}"/>'
        f'<path transform="translate({fmt(x0 + 64 * 3.4 + 54)} 445) scale(1.55)" d="{tag_d}" fill="{MUTED_DARK}"/>'
        '<path d="M120 560 H1080" stroke="#5A4C30" stroke-width="1"/>'
        "</svg>"
    )


def pixel_check_html() -> str:
    """Favicon pixel-check sheet: the final tile at 16, 24, 32 and 48 px (1x and magnified 8x, nearest neighbour)."""
    dark = tile_svg(favicon_body(GOLD_ON_DARK[0], GOLD_ON_DARK[2]), OBSIDIAN, rx=15)
    light = tile_svg(favicon_body(GOLD_ON_LIGHT[0], GOLD_ON_LIGHT[1]), IVORY, rx=15)
    sizes = (16, 24, 32, 48)

    def row(svg: str, label: str, bg: str, fg: str) -> str:
        cells = "".join(
            f'<figure><canvas data-size="{n}" data-svg="{svg.replace(chr(34), "&quot;")}"></canvas>'
            f'<img width="{n}" height="{n}" src="data:image/svg+xml;utf8,{svg.replace(chr(34), chr(39)).replace("#", "%23")}" alt="">'
            f"<figcaption>{n} px</figcaption></figure>" for n in sizes)
        return f'<section style="background:{bg};color:{fg}"><h2>{label}</h2><div class="row">{cells}</div></section>'

    return (
        "<!doctype html><html><head><meta charset='utf-8'><style>"
        "body{margin:0;font:14px system-ui;background:#1b1b1e;color:#eee}h1{font:600 22px Georgia,serif;margin:0;padding:20px 24px 4px}"
        "p{margin:0 24px 14px;color:#bbb}section{padding:16px 24px}h2{font:600 15px system-ui;margin:0 0 10px}"
        ".row{display:flex;gap:28px;align-items:flex-end}figure{margin:0;display:grid;gap:8px;justify-items:start}"
        "canvas{image-rendering:pixelated;border:1px solid rgba(128,128,128,.4)}figcaption{font-size:12px;opacity:.8}"
        "</style></head><body><h1>Bifrost favicon pixel check (AP-09.1D, starlit vault)</h1>"
        "<p>Each tile at its real size (right) and magnified 8x with nearest-neighbour scaling (left).</p>"
        + row(dark, "On a dark browser tab strip", "#202124", "#e8eaed")
        + row(light, "On a light browser tab strip", "#dee1e6", "#202124")
        + "<script>document.querySelectorAll('canvas').forEach(c=>{const n=+c.dataset.size;c.width=c.height=n*8;"
        "const i=new Image();i.onload=()=>{const t=document.createElement('canvas');t.width=t.height=n;t.getContext('2d').drawImage(i,0,0,n,n);"
        "const x=c.getContext('2d');x.imageSmoothingEnabled=false;x.drawImage(t,0,0,n*8,n*8);c.dataset.done=1};"
        "i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(c.dataset.svg)});</script></body></html>"
    )


def build() -> None:
    ASSETS.mkdir(parents=True, exist_ok=True)
    files = build_svgs()
    social = files.pop("_social")
    for old in ASSETS.glob("bifrost-*.svg"):
        old.unlink()  # the AP-09.1 aurora-band files are archived in assets/brand/history/ap091-aurora-bands/
    for name, svg in files.items():
        (ASSETS / name).write_text(svg, encoding="utf-8")
    favicon = tile_svg(favicon_body(GOLD_ON_DARK[0], GOLD_ON_DARK[2]), OBSIDIAN, rx=15)
    (PUBLIC / "favicon.svg").write_text(favicon + "\n", encoding="utf-8")
    (ASSETS / "bifrost-favicon.svg").write_text(favicon + "\n", encoding="utf-8")
    full = tile_svg(symbol_body(GOLD_ON_DARK), OBSIDIAN)
    rasters = {
        "favicon-16.png": (favicon, 16, 16),
        "favicon-32.png": (favicon, 32, 32),
        "apple-touch-icon.png": (tile_svg(favicon_body(GOLD_ON_DARK[0], GOLD_ON_DARK[2]), OBSIDIAN, rx=0, safe=0.86), 180, 180),
        "icon-192.png": (full, 192, 192),
        "icon-512.png": (full, 512, 512),
        "icon-maskable-512.png": (tile_svg(symbol_body(GOLD_ON_DARK), OBSIDIAN, safe=0.78, rx=0), 512, 512),
        "social-card.png": (social, 1200, 630),
    }
    render_pngs(rasters)
    manifest = {
        "name": "Bifrost",
        "short_name": "Bifrost",
        "description": "Bridge to your future: a private planner for researched postgraduate programmes, scholarships and deadlines.",
        "start_url": "./",
        "scope": "./",
        "display": "standalone",
        "background_color": OBSIDIAN,
        "theme_color": OBSIDIAN,
        "icons": [
            {"src": "icon-192.png", "sizes": "192x192", "type": "image/png"},
            {"src": "icon-512.png", "sizes": "512x512", "type": "image/png"},
            {"src": "icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
            {"src": "favicon.svg", "sizes": "any", "type": "image/svg+xml"},
        ],
    }
    (PUBLIC / "manifest.webmanifest").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {len(list(ASSETS.glob('*.svg')))} SVGs to {ASSETS.relative_to(ROOT)}, the icon set to "
          f"{PUBLIC.relative_to(ROOT)} (the social card stays in {ASSETS.relative_to(ROOT)}), and {(BRAND / 'favicon-pixel-check.png').relative_to(ROOT)}")


BRAND_ONLY = {"social-card.png"}


def render_pngs(rasters: dict[str, tuple[str, int, int]]) -> None:
    from playwright.sync_api import sync_playwright

    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(device_scale_factor=1)
        for name, (svg, w, h) in rasters.items():
            page.set_viewport_size({"width": w, "height": h})
            page.set_content(f'<html><body style="margin:0;background:transparent">{svg.replace("<svg ", f"<svg width={w} height={h} ", 1)}</body></html>')
            page.screenshot(path=str(ASSETS / name), omit_background=True, clip={"x": 0, "y": 0, "width": w, "height": h})
            # the site ships only what it references (icons); the social card stays a brand asset (no og: tags on a
            # private, noindex site, and the release allowlist does not admit it)
            if name not in BRAND_ONLY:
                (PUBLIC / name).write_bytes((ASSETS / name).read_bytes())
        page.set_viewport_size({"width": 760, "height": 560})
        page.set_content(pixel_check_html())
        page.wait_for_function("[...document.querySelectorAll('canvas')].every(c => c.dataset.done)")
        page.screenshot(path=str(BRAND / "favicon-pixel-check.png"), full_page=True)
        browser.close()


if __name__ == "__main__":
    sys.exit(build())
