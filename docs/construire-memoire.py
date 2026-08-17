#!/usr/bin/env python3
"""Chaîne complète : assemblage -> Word -> mise en forme de la page de garde."""
import os, subprocess, sys
from docx import Document
from docx.shared import Pt, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.section import WD_SECTION
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

ICI = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.expanduser("~/Desktop/guichet-unique/docs")
MD = os.path.join(DOCS, "Memoire-complet.md")
DOCX = os.path.join(DOCS, "Memoire-complet.docx")

subprocess.run([sys.executable, os.path.join(ICI, "assembler.py")], check=True)
subprocess.run([sys.executable, os.path.join(ICI, "md2docx.py"), MD, DOCX], check=True)

doc = Document(DOCX)

# ── marges
for sec in doc.sections:
    sec.top_margin = sec.bottom_margin = Inches(1.0)
    sec.left_margin = Inches(1.18)      # 3 cm : marge de reliure
    sec.right_margin = Inches(0.98)

# ── page de garde : tout centré jusqu'au premier saut de page
for p in doc.paragraphs:
    if any("w:br" in r._r.xml and 'type="page"' in r._r.xml for r in p.runs):
        break
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(10)

# titre du mémoire : plus d'air
if doc.paragraphs:
    t = doc.paragraphs[0]
    t.paragraph_format.space_before = Pt(48)
    t.paragraph_format.space_after = Pt(6)

# ── numérotation des pages en pied de page
pied = doc.sections[0].footer.paragraphs[0]
pied.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = pied.add_run()
for typ, txt in (("begin", None), (None, "PAGE"), ("separate", None),
                 ("text", "1"), ("end", None)):
    if typ == "text":
        el = OxmlElement("w:t"); el.text = txt
    elif txt:
        el = OxmlElement("w:instrText"); el.set(qn("xml:space"), "preserve"); el.text = txt
    else:
        el = OxmlElement("w:fldChar"); el.set(qn("w:fldCharType"), typ)
    r._r.append(el)
r.font.size = Pt(9)

# ── interligne de lecture
for p in doc.paragraphs:
    if p.style.name == "Normal":
        p.paragraph_format.line_spacing = 1.15

doc.save(DOCX)

d = Document(DOCX)
mots = sum(len(p.text.split()) for p in d.paragraphs)
for t in d.tables:
    for row in t.rows:
        for c in row.cells:
            mots += len(c.text.split())
print(f"\nMémoire complet : {mots} mots · {len(d.tables)} tableaux · "
      f"{len(d.inline_shapes)} figures")
print(f"-> {DOCX}")
