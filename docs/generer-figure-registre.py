#!/usr/bin/env python3
"""Figure 4.1 — Le registre national, substitué au simulateur de MOSIP."""
import os, html

OUT = os.path.expanduser("~/Desktop/guichet-unique/docs/figures")
P = {
    "gray":   ("#F1EFE8", "#5F5E5A", "#2C2C2A"),
    "teal":   ("#E1F5EE", "#0F6E56", "#04342C"),
    "coral":  ("#FAECE7", "#993C1D", "#4A1B0C"),
    "amber":  ("#FAEEDA", "#854F0B", "#412402"),
}
FONT = "Helvetica, Arial, sans-serif"
MONO = "Menlo, Consolas, monospace"
W, H = 980, 620


def txt(x, y, s, size=13, weight="400", anchor="middle", fill="#2C2C2A", family=None):
    f = f' font-family="{family}"' if family else ""
    return (f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" '
            f'text-anchor="{anchor}" fill="{fill}"{f}>{html.escape(s)}</text>\n')


def boite(x, y, w, h, lignes, couleur="gray", taille=13, mono=None, dash=None):
    f, s, t = P[couleur]
    d = f' stroke-dasharray="{dash}"' if dash else ""
    fill = "none" if dash else f
    o = (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="5" fill="{fill}" '
         f'stroke="{s}" stroke-width="1.5"{d}/>\n')
    total = len(lignes) * (taille + 5) - 5
    y0 = y + h / 2 - total / 2 + taille - 3
    for i, ln in enumerate(lignes):
        o += txt(x + w / 2, y0 + i * (taille + 5), ln,
                 taille if i == 0 else taille - 1.5,
                 "500" if i == 0 else "400", fill=t,
                 family=MONO if mono is not None and i == mono else None)
    return o


def fleche(x1, y1, x2, y2, dash=None, w=1.5):
    d = f' stroke-dasharray="{dash}"' if dash else ""
    return (f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="#2C2C2A" '
            f'stroke-width="{w}"{d} marker-end="url(#a)"/>\n')


o = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" '
     f'viewBox="0 0 {W} {H}" font-family="{FONT}">\n'
     f'<title>Le registre national substitue au simulateur de MOSIP</title>\n'
     f'<defs><marker id="a" markerWidth="10" markerHeight="8" refX="9" refY="4" '
     f'orient="auto"><path d="M0,0 L10,4 L0,8 z" fill="#2C2C2A"/></marker></defs>\n'
     f'<rect width="{W}" height="{H}" fill="#FFFFFF"/>\n')

# ── enrôlement, à gauche
o += ('<rect x="30" y="46" width="290" height="330" rx="8" fill="none" '
      'stroke="#B4B2A9" stroke-width="1.3" stroke-dasharray="6 5"/>\n')
o += txt(175, 70, "ENRÔLEMENT BIOMÉTRIQUE", 12, "500", fill="#5F5E5A")

etapes = [
    ("1 · capture du visage", "YuNet — détection"),
    ("2 · anti-usurpation", "passive + mouvement imposé"),
    ("3 · qualité", "score et planchers"),
    ("4 · gabarit", "SFace — 128 dimensions"),
    ("5 · déduplication 1:N", "doublon · litige · nouveau"),
]
y = 88
for i, (titre_e, sous) in enumerate(etapes):
    coul = "coral" if i in (1, 4) else "teal"
    o += boite(50, y, 250, 48, [titre_e, sous], coul, taille=12.5)
    if i < len(etapes) - 1:
        o += fleche(175, y + 48, 175, y + 56, w=1.2)
    y += 56

o += fleche(175, 376, 175, 410, w=1.6)
o += txt(185, 398, "identifiant attribué", 11.5, "400", anchor="start", fill="#5F5E5A")

# ── le registre
o += boite(50, 418, 250, 62,
           ["Registre national", "base sous contrôle propre"], "teal", taille=13)

# ── la substitution, à droite
o += ('<rect x="380" y="46" width="570" height="330" rx="8" fill="none" '
      'stroke="#B4B2A9" stroke-width="1.3" stroke-dasharray="6 5"/>\n')
o += txt(665, 70, "LA SUBSTITUTION", 12, "500", fill="#5F5E5A")

o += boite(430, 92, 470, 56, ["e-Signet 1.8.0", "image officielle, non modifiée"],
           "amber", taille=13)
o += fleche(665, 148, 665, 186)
o += txt(675, 172, "MOSIP_ESIGNET_MOCK_DOMAIN_URL", 11, "400",
         anchor="start", fill="#5F5E5A", family=MONO)

o += boite(400, 196, 240, 74,
           ["mock-identity-system", "simulateur de MOSIP", "écarté"], "gray",
           taille=12.5, dash="5 4")
o += boite(690, 196, 240, 74,
           ["Registre national", "sept points d'entrée", "1 547 lignes"], "teal",
           taille=12.5)
o += txt(665, 240, "→", 22, "500", fill="#0F6E56")

o += boite(430, 296, 470, 62,
           ["pseudonyme = base64( SHA3-256( UIN ‖ partenaire ) )",
            "formule extraite du code source, reproduite à l'identique"],
           "teal", taille=12.5, mono=0)

# ── la preuve
o += ('<rect x="30" y="506" width="920" height="66" rx="5" fill="#E1F5EE" '
      'stroke="#0F6E56" stroke-width="1.6"/>\n')
o += txt(490, 530, "Parcours OpenID Connect complet — huit étapes, sans navigateur.",
         13.5, "500", fill="#04342C")
o += txt(490, 552, "e-Signet renvoie le pseudonyme calculé par le registre, "
                   "caractère pour caractère. L'identifiant national ne circule pas.",
         12, "400", fill="#0F6E56")

# Lien entre les deux colonnes, contourné par la droite : passer au
# travers du bloc de la formule le rendait illisible.
o += ('<polyline points="300,449 940,449 940,282" fill="none" stroke="#2C2C2A" '
      'stroke-width="1.3" stroke-dasharray="5 4" marker-end="url(#a)"/>\n')
o += txt(600, 441, "le même registre — e-Signet l'interroge", 11.5, "400",
         fill="#5F5E5A")

o += txt(30, 596, "Figure 4.1 — Le registre national, substitué au simulateur de MOSIP",
         13, "500", anchor="start")
o += "</svg>\n"

open(os.path.join(OUT, "figure-4-1-registre.svg"), "w").write(o)
print("écrit : figure-4-1-registre.svg")
