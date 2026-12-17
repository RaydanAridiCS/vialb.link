"""
Writes the letter shapes used by server-drawn pictures (share images) to src/lib/type/*.json.

Pictures are drawn on servers that do not have the brand fonts, so their letters are drawn as shapes. Run this again
only when a font changes. Needs Python with fonttools and brotli, and the font files that `next dev` or `next build`
has already fetched:

    python scripts/type-outlines.py .next/dev/static/media
"""

import json
import pathlib
import sys

from fontTools.misc.transform import Transform
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

FACES = [
    ("Bricolage Grotesque", {"wght": 700, "opsz": 48}, "bricolage-700"),
    ("Figtree", {"wght": 600}, "figtree-600"),
]
EM = 1000
CHARS = [*range(0x20, 0x7F), *range(0xA0, 0x180), 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2026, 0x20AC]
KERNED = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,:;-'’\"”"


def kerning(font, scale):
    """Pair kerning between the common letters."""
    pairs = {}
    cmap = font.getBestCmap()
    names = {cmap[ord(c)]: c for c in KERNED if ord(c) in cmap}
    if "GPOS" not in font:
        return pairs
    table = font["GPOS"].table
    wanted = {i for f in table.FeatureList.FeatureRecord if f.FeatureTag == "kern" for i in f.Feature.LookupListIndex}
    for index in sorted(wanted):
        for sub in table.LookupList.Lookup[index].SubTable:
            if sub.LookupType == 9:
                sub = sub.ExtSubTable
            if sub.LookupType != 2:
                continue
            covered = [g for g in sub.Coverage.glyphs if g in names]
            for left in covered:
                if sub.Format == 1:
                    record = sub.PairSet[sub.Coverage.glyphs.index(left)]
                    found = [(r.SecondGlyph, r.Value1) for r in record.PairValueRecord if r.SecondGlyph in names]
                else:
                    row = sub.Class1Record[sub.ClassDef1.classDefs.get(left, 0)].Class2Record
                    found = [(g, row[sub.ClassDef2.classDefs.get(g, 0)].Value1) for g in names]
                for right, value in found:
                    amount = round((getattr(value, "XAdvance", 0) or 0) * scale) if value else 0
                    key = names[left] + names[right]
                    if key not in pairs and abs(amount) >= 4:
                        pairs[key] = amount
    return pairs


def main(folder):
    for family, location, name in FACES:
        glyphs, pairs = {}, {}
        for path in sorted(pathlib.Path(folder).glob("*.woff2")):
            font = TTFont(path)
            if not font["name"].getDebugName(1).startswith(family):
                continue
            font = instantiateVariableFont(font, location)
            scale = EM / font["head"].unitsPerEm
            shapes, cmap = font.getGlyphSet(), font.getBestCmap()
            for code in CHARS:
                if code in cmap and chr(code) not in glyphs:
                    pen = SVGPathPen(shapes, ntos=lambda n: str(round(n)))
                    shapes[cmap[code]].draw(TransformPen(pen, Transform(scale, 0, 0, -scale, 0, 0)))
                    glyphs[chr(code)] = [round(shapes[cmap[code]].width * scale), pen.getCommands()]
            if ord("a") in cmap:
                pairs = kerning(font, scale)
        out = pathlib.Path("src/lib/type") / f"{name}.json"
        out.parent.mkdir(parents=True, exist_ok=True)
        about = f"{family}, SIL Open Font License 1.1. Written by scripts/type-outlines.py."
        data = {"about": about, "glyphs": dict(sorted(glyphs.items())), "kerning": dict(sorted(pairs.items()))}
        out.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")
        print(name, len(glyphs), "letters", len(pairs), "pairs", out.stat().st_size, "bytes")


main(sys.argv[1])
