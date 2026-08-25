#!/usr/bin/env python3
"""Figure — le flux d'enrôlement biométrique."""
import os, html

OUT = os.path.expanduser("~/Desktop/guichet-unique/docs/figures")
P = {
    "gray":   ("#F1EFE8", "#5F5E5A", "#2C2C2A"),
    "teal":   ("#E1F5EE", "#0F6E56", "#04342C"),
    "coral":  ("#FAECE7", "#993C1D", "#4A1B0C"),
    "purple": ("#EEEDFE", "#534AB7", "#26215C"),
    "amber":  ("#FAEEDA", "#854F0B", "#412402"),
    "red":    ("#FCEBEB", "#A32D2D", "#501313"),
}
FONT = "Helvetica, Arial, sans-serif"
MONO = "Menlo, Consolas, monospace"
W, H = 980, 700


def txt(x, y, s, size=13, weight="400", anchor="middle", fill="#2C2C2A", family=None):
    f = f' font-family="{family}"' if family else ""
    return (f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" '
            f'text-anchor="{anchor}" fill="{fill}"{f}>{html.escape(s)}</text>\n')


def boite(x, y, w, h, lignes, couleur="gray", taille=13, mono=None):
    f, s, t = P[couleur]
    o = (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="5" fill="{f}" '
         f'stroke="{s}" stroke-width="1.5"/>\n')
    total = len(lignes) * (taille + 4) - 4
    y0 = y + h / 2 - total / 2 + taille - 3
    for i, ln in enumerate(lignes):
        fam = MONO if (mono is not None and i == mono) else None
        o += txt(x + w / 2, y0 + i * (taille + 4), ln,
                 taille if i == 0 else taille - 1.5,
                 "500" if i == 0 else "400", fill=t, family=fam)
    return o


def fleche(x1, y1, x2, y2, couleur="#2C2C2A", dash=None, w=1.5):
    d = f' stroke-dasharray="{dash}"' if dash else ""
    return (f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{couleur}" '
            f'stroke-width="{w}"{d} marker-end="url(#a)"/>\n')


o = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" '
     f'viewBox="0 0 {W} {H}" font-family="{FONT}">\n'
     f'<title>Le flux d enrolement biometrique</title>\n'
     f'<defs><marker id="a" markerWidth="10" markerHeight="8" refX="9" refY="4" '
     f'orient="auto"><path d="M0,0 L10,4 L0,8 z" fill="#2C2C2A"/></marker>\n'
     f'<marker id="r" markerWidth="10" markerHeight="8" refX="9" refY="4" '
     f'orient="auto"><path d="M0,0 L10,4 L0,8 z" fill="#A32D2D"/></marker></defs>\n'
     f'<rect width="{W}" height="{H}" fill="#FFFFFF"/>\n')

PX, PW = 120, 360          # colonne principale
RX, RW = 640, 300          # colonne des refus
ETAPES = [
    (46,  ["1.  Saisie de l'état civil", "aucun identifiant attribué"], "gray",   None),
    (114, ["2.  Capture du visage", "webcam"], "purple",  ["aucun visage", "ou plusieurs"]),
    (182, ["3.  Contrôle d'anti-usurpation", "photographie ? écran ?"], "purple", ["échantillon", "jugé non vivant"]),
    (250, ["4.  Évaluation de la qualité", "seuil MOSIP : 9 / 100"], "purple",    ["score insuffisant"]),
    (318, ["5.  Extraction du gabarit", "l'image est ensuite effacée"], "teal",   None),
]

for y, lignes, coul, refus in ETAPES:
    o += boite(PX, y, PW, 54, lignes, coul)
    if refus:
        o += fleche(PX + PW + 4, y + 27, RX - 6, y + 27, "#A32D2D", "5 4", 1.3)
        o += boite(RX, y + 2, RW, 50, ["Refus"] + refus, "red", taille=12.5)

for y in (100, 168, 236, 304):
    o += fleche(PX + PW / 2, y, PX + PW / 2, y + 12)

# ── déduplication
o += fleche(PX + PW / 2, 372, PX + PW / 2, 392)
o += boite(PX, 394, PW, 58, ["6.  Déduplication 1:N",
                             "comparaison à tous les gabarits du même modèle"], "amber")

# ── les trois issues
ISSUES = [
    (40,  ["DOUBLON", "distance ≤ 0,30", "enrôlement refusé"], "red"),
    (350, ["LITIGE", "zone intermédiaire", "un agent tranche"], "amber"),
    (660, ["NOUVEAU", "distance ≥ 0,45", "enrôlement accepté"], "teal"),
]
for x, lignes, coul in ISSUES:
    o += boite(x, 508, 280, 62, lignes, coul, taille=13)
    o += fleche(PX + PW / 2, 452, x + 140, 504)

# ── attribution
o += fleche(800, 570, 800, 596)
o += boite(560, 598, 380, 52, ["7.  Attribution de l'identifiant national",
                               "14 chiffres, tirés au hasard"], "teal")

o += txt(30, 676, "Figure — Le flux d'enrôlement, avec ses trois issues de déduplication",
         13, "500", anchor="start")
o += "</svg>\n"

open(os.path.join(OUT, "figure-enrolement-biometrique.svg"), "w").write(o)
print("écrit : figure-enrolement-biometrique.svg")
