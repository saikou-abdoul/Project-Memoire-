#!/usr/bin/env python3
"""Figure — les trois rôles du modèle W3C, tels que réalisés."""
import os, html

OUT = os.path.expanduser("~/Desktop/guichet-unique/docs/figures")
P = {
    "gray":   ("#F1EFE8", "#5F5E5A", "#2C2C2A"),
    "teal":   ("#E1F5EE", "#0F6E56", "#04342C"),
    "coral":  ("#FAECE7", "#993C1D", "#4A1B0C"),
    "purple": ("#EEEDFE", "#534AB7", "#26215C"),
    "amber":  ("#FAEEDA", "#854F0B", "#412402"),
}
FONT = "Helvetica, Arial, sans-serif"
MONO = "Menlo, Consolas, monospace"
W, H = 980, 580


def txt(x, y, s, size=13, weight="400", anchor="middle", fill="#2C2C2A", family=None):
    f = f' font-family="{family}"' if family else ""
    return (f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" '
            f'text-anchor="{anchor}" fill="{fill}"{f}>{html.escape(s)}</text>\n')


def boite(x, y, w, h, lignes, couleur="gray", rx=5, taille=13, mono_index=None):
    f, s, t = P[couleur]
    o = (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{f}" '
         f'stroke="{s}" stroke-width="1.5"/>\n')
    total = len(lignes) * (taille + 5) - 5
    y0 = y + h / 2 - total / 2 + taille - 3
    for i, ln in enumerate(lignes):
        gras = "500" if i == 0 else "400"
        tl = taille if i == 0 else taille - 1.5
        fam = MONO if (mono_index is not None and i == mono_index) else None
        o += txt(x + w / 2, y0 + i * (taille + 5), ln, tl, gras, fill=t, family=fam)
    return o


def fleche(x1, y1, x2, y2, dash=None, couleur="#2C2C2A", w=1.5):
    d = f' stroke-dasharray="{dash}"' if dash else ""
    return (f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{couleur}" '
            f'stroke-width="{w}"{d} marker-end="url(#a)"/>\n')


o = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" '
     f'viewBox="0 0 {W} {H}" font-family="{FONT}">\n'
     f'<title>Les trois roles du modele W3C tels que realises</title>\n'
     f'<defs><marker id="a" markerWidth="10" markerHeight="8" refX="9" refY="4" '
     f'orient="auto"><path d="M0,0 L10,4 L0,8 z" fill="#2C2C2A"/></marker></defs>\n'
     f'<rect width="{W}" height="{H}" fill="#FFFFFF"/>\n')

# ── autorité d'identité, au-dessus
o += boite(280, 34, 420, 50, ["Registre national  ·  e-Signet 1.8.0 + mock identity system"],
           "amber", taille=13)
o += fleche(490, 84, 490, 140)
o += txt(505, 112, "1.  authentification UIN + OTP  →  pseudonyme sectoriel",
         12, "400", anchor="start", fill="#5F5E5A")

# ── les trois rôles
COL = [(40, "ÉMETTEUR", "teal",
        ["Guichet Unique", "auth-service + Veramo", "signe en Ed25519 (JSON-LD)"]),
       (370, "DÉTENTEUR", "purple",
        ["Citoyen", "Inji Web 0.16 + Mimoto 0.21", "portefeuille en navigateur"]),
       (700, "VÉRIFICATEUR", "coral",
        ["Inji Verify 0.18", "contrôle la signature", "sans compte, sans l'État"])]

LARG = 240
for x, role, coul, lignes in COL:
    f, s, t = P[coul]
    o += (f'<rect x="{x}" y="{146}" width="{LARG}" height="44" rx="5" fill="{s}"/>\n')
    o += txt(x + LARG / 2, 175, role, 14, "500", fill="#FFFFFF")
    o += boite(x, 200, LARG, 92, lignes, coul)

# ── flux entre les rôles
o += fleche(284, 246, 366, 246)
o += txt(325, 214, "2.  délivrance", 11.5, "500")
o += txt(325, 230, "OpenID4VCI", 11.5, "400", fill="#5F5E5A")

o += fleche(614, 246, 696, 246)
o += txt(655, 214, "3.  présentation", 11.5, "500")
o += txt(655, 230, "code QR", 11.5, "400", fill="#5F5E5A")

# ── la racine de confiance, en dessous
o += boite(300, 356, 380, 56, ["Document d'identifiant publié sur le domaine de l'État",
                               "did:web:gudustech.com"], "gray", mono_index=1)
o += fleche(160, 292, 322, 352, dash="5 4")
o += txt(150, 338, "publie sa clé publique", 11.5, "400", anchor="end", fill="#5F5E5A")
o += fleche(820, 292, 658, 352, dash="5 4")
o += txt(832, 338, "4.  résout la clé", 11.5, "400", anchor="start", fill="#5F5E5A")

# ── le point qui fonde le modèle
o += ('<rect x="40" y="446" width="900" height="60" rx="5" fill="#E1F5EE" '
      'stroke="#0F6E56" stroke-width="1.6"/>\n')
o += txt(490, 472, "Le vérificateur ne contacte jamais l'émetteur.", 14, "500", fill="#04342C")
o += txt(490, 492, "La clé publiée lui suffit — l'État n'apprend donc pas à qui le citoyen "
                   "montre son attestation.", 12.5, "400", fill="#0F6E56")

o += txt(30, 550, "Figure 5.2 — Les trois rôles du modèle W3C, tels que réalisés",
         13, "500", anchor="start")
o += "</svg>\n"

open(os.path.join(OUT, "figure-5-2-trois-roles.svg"), "w").write(o)
print("écrit : figure-5-2-trois-roles.svg")
