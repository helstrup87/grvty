"""
Genererer Grvtys logofiler ud fra én kilde (designmodellen › Logo, retning B "Åben bane").

Kør:  python3 scripts/brand/generate.py <sti til Sora 500 .ttf/.woff2>
      (fx fra npm-pakken @fontsource/sora: files/sora-latin-500-normal.woff2)
Kræver: pip install fonttools brotli uharfbuzz
Skriver: src/components/brand-paths.ts, public/brand/*.svg, src/app/icon.svg
PNG-filerne laves bagefter med: node scripts/brand/png.js
"""
import json, math, sys, pathlib
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
import uharfbuzz as hb

ROOT = pathlib.Path(__file__).resolve().parents[2]

# ── Mærket: åben, vippet bane i en 48×48-boks ──────────────────────────
CX, CY, RX, RY, ROT = 24, 24, 20, 11, -18  # ellipse, grader
A0, A1 = -50, 250                           # buen går over toppen; åbning nederst til højre
STROKE = {"lockup": 3.2, "ikon32": 4.2, "ikon16": 5.2}  # tynd bane; kraftigere i små ikoner
VIOLET, CYAN = (0x6E, 0x3B, 0xFF), (0x4F, 0xE3, 0xFF)
GRAD = dict(x1=4, y1=34, x2=44, y2=14)

def P(a):
    a = math.radians(a); r = math.radians(ROT)
    x, y = RX * math.cos(a), -RY * math.sin(a)
    return CX + x * math.cos(r) - y * math.sin(r), CY + x * math.sin(r) + y * math.cos(r)

def f(v): return f"{v:.2f}".rstrip("0").rstrip(".")
s, e = P(A0), P(A1)
MARK_D = f"M{f(s[0])} {f(s[1])}A{RX} {RY} {ROT} 1 0 {f(e[0])} {f(e[1])}"

pts = [P(A0 + (A1 - A0) * i / 400) for i in range(401)]
hw = STROKE["lockup"] / 2
mx0 = min(p[0] for p in pts) - hw; mx1 = max(p[0] for p in pts) + hw
my0 = min(p[1] for p in pts) - hw; my1 = max(p[1] for p in pts) + hw

# Segmenter til PDF (pdf-lib kan ikke gradient på streg): farve interpoleres langs gradientaksen
def gradT(x, y):
    dx, dy = GRAD["x2"] - GRAD["x1"], GRAD["y2"] - GRAD["y1"]
    return max(0, min(1, ((x - GRAD["x1"]) * dx + (y - GRAD["y1"]) * dy) / (dx * dx + dy * dy)))
SEG = []
N = 16
for i in range(N):
    a, b = A0 + (A1 - A0) * i / N, A0 + (A1 - A0) * (i + 1) / N
    sub = [P(a + (b - a) * k / 6) for k in range(7)]
    d = "M" + " L".join(f"{f(x)} {f(y)}" for x, y in sub)
    t = gradT(*P((a + b) / 2))
    c = [round((VIOLET[j] + (CYAN[j] - VIOLET[j]) * t) / 255, 3) for j in range(3)]
    SEG.append({"d": d, "rgb": c})

# ── Ordmærket: "grvty" i Sora 500, kerning + spatiering −0,03 em ──────
TRACK = -0.03
font_path = sys.argv[1]
tt = TTFont(font_path); tt.flavor = None
tmp = ROOT / "scripts/brand/.wordmark.ttf"; tt.save(tmp)
face = hb.Face(hb.Blob.from_file_path(str(tmp))); hbf = hb.Font(face); upm = face.upem
buf = hb.Buffer(); buf.add_str("grvty"); buf.guess_segment_properties(); hb.shape(hbf, buf, {"kern": True})
gs = tt.getGlyphSet(); order = tt.getGlyphOrder()
pen = SVGPathPen(gs, ntos=lambda v: f"{v:.0f}"); bp = BoundsPen(gs); x = 0
for info, pos in zip(buf.glyph_infos, buf.glyph_positions):
    t = (1, 0, 0, -1, x + pos.x_offset, 0)
    gs[order[info.codepoint]].draw(TransformPen(pen, t)); gs[order[info.codepoint]].draw(TransformPen(bp, t))
    x += pos.x_advance + TRACK * upm
tmp.unlink()
WORD_D = pen.getCommands()
wx0, wy0, wx1, wy1 = bp.bounds
XH = tt["OS/2"].sxHeight

# ── Vandret logo i font-enheder: mærkets højde 1,25 × x-højde, centreret på x-højden ──
scale = 1.25 * XH / (my1 - my0)
gap = 0.34 * upm
mark_w = (mx1 - mx0) * scale
mark_tx, mark_ty = -mx0 * scale, -XH / 2 - (my0 + my1) / 2 * scale
word_tx = mark_w + gap - wx0
top = min(wy0, -XH / 2 - (my1 - my0) * scale / 2)
bottom = wy1
width = word_tx + wx1
VB = [0, round(top), round(width), round(bottom - top)]

# Segmenterne flyttet ind i det vandrette logos koordinater (til PDF)
def tf(d):
    out = []
    for tok in d.replace("M", "").split(" L"):
        x, y = map(float, tok.split())
        out.append(f"{f(mark_tx + x * scale)} {f(mark_ty + y * scale)}")
    return "M" + " L".join(out)
SEG_LOCKUP = [{"d": tf(sg["d"]), "rgb": sg["rgb"]} for sg in SEG]

def grad(id_): return (f'<linearGradient id="{id_}" gradientUnits="userSpaceOnUse" x1="{GRAD["x1"]}" y1="{GRAD["y1"]}" x2="{GRAD["x2"]}" y2="{GRAD["y2"]}">'
                       f'<stop offset="0" stop-color="#6E3BFF"/><stop offset="1" stop-color="#4FE3FF"/></linearGradient>')
def lockup(word_fill, mark_stroke=None):
    st = mark_stroke or "url(#g)"
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{" ".join(map(str, VB))}" role="img" aria-label="grvty">'
            f'<defs>{grad("g")}</defs>'
            f'<g transform="translate({f(mark_tx)} {f(mark_ty)}) scale({f(scale)})"><path d="{MARK_D}" fill="none" stroke="{st}" stroke-width="{STROKE["lockup"]}" stroke-linecap="round"/></g>'
            f'<path transform="translate({f(word_tx)} 0)" fill="{word_fill}" d="{WORD_D}"/></svg>\n')
def icon(stroke, bg=True):
    rect = '<rect width="48" height="48" rx="12.5" fill="#0E0A22"/>' if bg else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">{f"<defs>{grad(chr(103))}</defs>"}{rect}'
            f'<path d="{MARK_D}" fill="none" stroke="url(#g)" stroke-width="{stroke}" stroke-linecap="round"/></svg>\n')

out = ROOT / "public/brand"; out.mkdir(parents=True, exist_ok=True)
(out / "grvty-logo.svg").write_text(lockup("#FFFFFF"))
(out / "grvty-logo-lys.svg").write_text(lockup("#07080C"))
(out / "grvty-logo-mono.svg").write_text(lockup("#07080C", "#07080C"))
(out / "grvty-maerke.svg").write_text(icon(STROKE["lockup"], bg=False))
(out / "grvty-ikon.svg").write_text(icon(STROKE["ikon32"]))
(ROOT / "src/app/icon.svg").write_text(icon(STROKE["ikon16"]))

ts = f"""// Genereret af scripts/brand/generate.py – ret ikke i hånden.
// Kilde: designmodellen › Logo (retning B, "Åben bane"). Ordmærket er Sora 500 med −0,03 em spatiering.

/** Mærket: åben, vippet bane i en 48×48-boks. */
export const MARK_D = {json.dumps(MARK_D)};
export const MARK_STROKE = {json.dumps(STROKE)};
export const MARK_GRADIENT = {json.dumps(GRAD)};
/** Mærkets synlige boks (inkl. streg) i 48-boksen. */
export const MARK_BOX = {json.dumps([round(mx0, 2), round(my0, 2), round(mx1 - mx0, 2), round(my1 - my0, 2)])};

/** Ordmærket "grvty" som vektor (font-enheder, grundlinje y=0). */
export const WORDMARK_D = {json.dumps(WORD_D)};

/** Vandret logo: viewBox og placering af mærke og ordmærke. */
export const LOCKUP = {json.dumps({"viewBox": " ".join(map(str, VB)), "markTx": round(mark_tx, 1), "markTy": round(mark_ty, 1), "markScale": round(scale, 3), "wordTx": round(word_tx, 1), "unitsPerEm": upm})};

/** Mærket delt i segmenter med farve langs gradienten, i det vandrette logos koordinater (til PDF, hvor streg-gradient ikke findes). */
export const MARK_SEGMENTS: {{ d: string; rgb: [number, number, number] }}[] = {json.dumps(SEG_LOCKUP)};
export const MARK_SEGMENT_STROKE = {round(STROKE["lockup"] * scale, 1)};
"""
(ROOT / "src/components/brand-paths.ts").write_text(ts)
print("viewBox", VB, "scale", round(scale, 2), "ord-start", round(word_tx), "mærkebredde", round(mark_w))
