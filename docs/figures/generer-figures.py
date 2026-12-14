#!/usr/bin/env python3
# Génère les figures du mémoire en SVG autonome (couleurs explicites, impression).
import os, html

OUT = os.path.expanduser("~/Desktop/guichet-unique/docs/figures")

# palettes : (fill, stroke, text)
P = {
    "gray":   ("#F1EFE8", "#5F5E5A", "#2C2C2A"),
    "teal":   ("#E1F5EE", "#0F6E56", "#04342C"),
    "coral":  ("#FAECE7", "#993C1D", "#4A1B0C"),
    "purple": ("#EEEDFE", "#534AB7", "#26215C"),
    "blue":   ("#E6F1FB", "#185FA5", "#042C53"),
    "amber":  ("#FAEEDA", "#854F0B", "#412402"),
    "green":  ("#EAF3DE", "#3B6D11", "#173404"),
    "white":  ("#FFFFFF", "#5F5E5A", "#2C2C2A"),
}
FONT = "Helvetica, Arial, sans-serif"
MONO = "Menlo, Consolas, monospace"

def head(w, h, title):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" '
            f'viewBox="0 0 {w} {h}" font-family="{FONT}">\n'
            f'<title>{html.escape(title)}</title>\n'
            f'<defs>\n'
            f'<marker id="a" markerWidth="10" markerHeight="8" refX="9" refY="4" orient="auto">'
            f'<path d="M0,0 L10,4 L0,8 z" fill="#2C2C2A"/></marker>\n'
            f'<marker id="ao" markerWidth="12" markerHeight="10" refX="11" refY="5" orient="auto">'
            f'<path d="M1,1 L11,5 L1,9" fill="none" stroke="#2C2C2A" stroke-width="1.4"/></marker>\n'
            f'</defs>\n'
            f'<rect width="{w}" height="{h}" fill="#FFFFFF"/>\n')

def txt(x, y, s, size=13, weight="400", anchor="middle", fill="#2C2C2A", family=None):
    f = f' font-family="{family}"' if family else ""
    return (f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" '
            f'text-anchor="{anchor}" fill="{fill}"{f}>{html.escape(s)}</text>\n')

def box(x, y, w, h, lines, color="gray", rx=4, size=13, bold_first=True):
    f, s, t = P[color]
    o = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{f}" stroke="{s}" stroke-width="1.4"/>\n'
    n = len(lines)
    total = n * (size + 4) - 4
    y0 = y + h / 2 - total / 2 + size - 3
    for i, ln in enumerate(lines):
        w_ = "500" if (i == 0 and bold_first) else "400"
        sz = size if (i == 0 and bold_first) else size - 1
        o += txt(x + w / 2, y0 + i * (size + 4), ln, sz, w_, fill=t)
    return o

def ellipse(cx, cy, rx, ry, lines, color="gray", size=12.5):
    f, s, t = P[color]
    o = (f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{f}" '
         f'stroke="{s}" stroke-width="1.4"/>\n')
    n = len(lines)
    total = n * (size + 3) - 3
    y0 = cy - total / 2 + size - 3
    for i, ln in enumerate(lines):
        o += txt(cx, y0 + i * (size + 3), ln, size, "400", fill=t)
    return o

def line(x1, y1, x2, y2, arrow=True, dash=None, color="#2C2C2A", w=1.3):
    d = f' stroke-dasharray="{dash}"' if dash else ""
    m = ' marker-end="url(#a)"' if arrow else ""
    return (f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{color}" '
            f'stroke-width="{w}"{d}{m}/>\n')

def actor(cx, cy, label):
    c = "#2C2C2A"
    o = f'<circle cx="{cx}" cy="{cy-32}" r="11" fill="none" stroke="{c}" stroke-width="1.5"/>\n'
    o += f'<line x1="{cx}" y1="{cy-21}" x2="{cx}" y2="{cy+4}" stroke="{c}" stroke-width="1.5"/>\n'
    o += f'<line x1="{cx-17}" y1="{cy-12}" x2="{cx+17}" y2="{cy-12}" stroke="{c}" stroke-width="1.5"/>\n'
    o += f'<line x1="{cx}" y1="{cy+4}" x2="{cx-14}" y2="{cy+26}" stroke="{c}" stroke-width="1.5"/>\n'
    o += f'<line x1="{cx}" y1="{cy+4}" x2="{cx+14}" y2="{cy+26}" stroke="{c}" stroke-width="1.5"/>\n'
    for i, ln in enumerate(label if isinstance(label, list) else [label]):
        o += txt(cx, cy + 44 + i * 15, ln, 12.5, "500")
    return o

def save(name, body):
    p = os.path.join(OUT, name)
    open(p, "w").write(body + "</svg>\n")
    print("écrit :", name)


# ─────────────────────────── Figure 3.1 — cas d'utilisation
def fig31():
    W, H = 960, 720
    o = head(W, H, "Figure 3.1 - Diagramme de cas d'utilisation")
    o += ('<rect x="230" y="40" width="530" height="640" rx="6" fill="none" '
          'stroke="#5F5E5A" stroke-width="1.6"/>\n')
    o += txt(495, 63, "Plateforme Guichet Unique", 14, "500")

    A, B = 325, 665      # centres des deux colonnes
    rx, ry = 82, 30

    ucA = [
        (95,  ["BF1 · s'authentifier", "(compte plateforme)"]),
        (170, ["BF2 · s'authentifier via", "le registre national"]),
        (245, ["BF3 · gérer ses", "consentements"]),
        (320, ["BF4 · déposer", "une demande"]),
        (395, ["BF5 · suivre", "une demande"]),
        (470, ["BF6 · consulter le", "journal des accès"]),
        (545, ["BF7 · exporter", "une attestation"]),
        (620, ["superviser", "la plateforme"]),
    ]
    for y, l in ucA:
        o += ellipse(A, y, rx, ry, l, "purple")

    ucB = [
        (245, ["BF8 · instruire", "une demande"], "purple"),
        (320, ["BF9 · produire un", "document vérifiable"], "purple"),
        (395, ["vérifier le", "consentement"], "amber"),
        (470, ["BF10 · vérifier", "une attestation"], "purple"),
    ]
    for y, l, c in ucB:
        o += ellipse(B, y, rx, ry, l, c)

    # acteurs
    o += actor(95, 320, "Citoyen")
    o += actor(95, 620, "Administrateur")
    o += actor(875, 110, ["Registre", "national"])
    o += actor(875, 290, "Agent")
    o += actor(875, 470, ["Vérificateur", "tiers"])

    for y, _ in ucA[:7]:
        o += line(122, 320, A - rx - 3, y, arrow=False, color="#5F5E5A", w=1.1)
    o += line(122, 620, A - rx - 3, 620, arrow=False, color="#5F5E5A", w=1.1)
    o += line(848, 110, A + rx + 3, 170, arrow=False, color="#5F5E5A", w=1.1)
    o += line(848, 290, B + rx + 3, 245, arrow=False, color="#5F5E5A", w=1.1)
    o += line(848, 290, B + rx + 3, 320, arrow=False, color="#5F5E5A", w=1.1)
    o += line(848, 470, B + rx + 3, 470, arrow=False, color="#5F5E5A", w=1.1)

    # relations «include» vers la vérification du consentement
    o += line(A + rx - 2, 332, B - rx - 6, 386, dash="5 4")
    o += txt(500, 348, "«include»", 11, "400", fill="#5F5E5A")
    o += line(B, 350, B, 361, dash="5 4")
    o += txt(B + 118, 356, "«include»", 11, "400", fill="#5F5E5A")

    o += txt(30, 706, "Figure 3.1 — Diagramme de cas d'utilisation", 13, "500", anchor="start")
    save("figure-3-1-cas-utilisation.svg", o)


# ─────────────────────────── Figure 3.2 — séquence de l'authentification
def fig32():
    parts = [
        (95,  ["Citoyen"]),
        (300, ["Navigateur"]),
        (505, ["Plateforme", "Guichet Unique"]),
        (710, ["e-Signet"]),
        (900, ["Mock identity", "system"]),
    ]
    msgs = [
        (0, 1, "1. choisit l'identité nationale", 0),
        (1, 2, "2. GET /api/auth/esignet/url", 0),
        (2, 1, "3. URL d'autorisation signée", 1),
        (1, 3, "4. GET /authorize (state, nonce, claims)", 0),
        (3, 0, "5. écran : saisie de l'UIN puis de l'OTP", 0),
        (0, 3, "6. UIN + OTP", 0),
        (3, 4, "7. POST /kyc-auth", 0),
        (4, 3, "8. OTP validé", 1),
        (3, 0, "9. écran de consentement", 0),
        (0, 3, "10. attributs consentis", 0),
        (3, 1, "11. redirection + code d'autorisation", 1),
        (1, 2, "12. GET /callback?code=…", 0),
        (2, 3, "13. POST /token (assertion)", 0),
        (3, 2, "14. id_token + access_token", 1),
        (2, 3, "15. GET /userinfo", 0),
        (3, 2, "16. attributs + pseudonyme", 1),
        (2, 0, "17. session ouverte", 1),
    ]
    y0, step = 132, 44
    H = y0 + len(msgs) * step + 60
    W = 990
    o = head(W, H, "Figure 3.2 - Séquence de l'authentification nationale")
    for cx, lines in parts:
        o += box(cx - 78, 36, 156, 50, lines, "blue", size=13)
        o += (f'<line x1="{cx}" y1="86" x2="{cx}" y2="{H-52}" stroke="#888780" '
              f'stroke-width="1.2" stroke-dasharray="6 5"/>\n')
    for i, (a, b, lab, ret) in enumerate(msgs):
        y = y0 + i * step
        xa, xb = parts[a][0], parts[b][0]
        d = "5 4" if ret else None
        sign = 1 if xb > xa else -1
        o += line(xa + sign * 3, y, xb - sign * 6, y, dash=d)
        wl = len(lab) * 6.1
        o += (f'<rect x="{(xa+xb)/2 - wl/2 - 4}" y="{y-21}" width="{wl+8}" '
              f'height="17" fill="#FFFFFF"/>\n')
        o += txt((xa + xb) / 2, y - 8, lab, 11.5, "400")
    o += txt(30, H - 20, "Figure 3.2 — Diagramme de séquence de l'authentification nationale",
             13, "500", anchor="start")
    save("figure-3-2-sequence-authentification.svg", o)


# ─────────────────────────── Figure 3.3 — architecture en couches
def fig33():
    W, H = 960, 700
    o = head(W, H, "Figure 3.3 - Architecture en couches")
    bands = [
        (40,  84,  "Couche de présentation", "gray"),
        (156, 84,  "Passerelle", "gray"),
        (272, 104, "Services métier", "gray"),
        (408, 92,  "Couche de données", "gray"),
        (532, 104, "Écosystème MOSIP (externe)", "gray"),
    ]
    for y, h, name, _ in bands:
        o += (f'<rect x="30" y="{y}" width="900" height="{h}" rx="6" fill="none" '
              f'stroke="#B4B2A9" stroke-width="1.3" stroke-dasharray="6 5"/>\n')
        o += txt(42, y + 17, name, 12, "500", anchor="start", fill="#5F5E5A")

    o += box(330, 62, 300, 46, ["Interface React (navigateur)"], "purple")
    o += box(330, 178, 300, 46, ["api-gateway  ·  port 3000"], "teal")

    svc = [("auth-service", "3001"), ("demandes-service", "3002"),
           ("notification-service", "3003"), ("serveur d'outils", "protocole MCP")]
    for i, (n, p) in enumerate(svc):
        o += box(60 + i * 217, 296, 190, 58, [n, p if p.startswith("protocole") else f"port {p}"], "teal")

    o += box(230, 430, 220, 52, ["PostgreSQL", "port 5433"], "amber")
    o += box(510, 430, 220, 52, ["Redis", "port 6379"], "amber")

    ext = [("e-Signet", "8088"), ("mock identity", "8082"),
           ("Inji Web + Mimoto", "3004 / 8099"), ("Inji Verify", "8080")]
    for i, (n, p) in enumerate(ext):
        o += box(60 + i * 217, 554, 190, 58, [n, f"port {p}"], "coral")

    for y1, y2 in [(108, 176), (224, 294), (354, 428)]:
        o += line(480, y1, 480, y2)
    o += line(915, 380, 915, 548)
    o += txt(901, 452, "OIDC · OpenID4VCI", 11.5, "400", anchor="end", fill="#5F5E5A")
    o += txt(30, 672, "Figure 3.3 — Architecture logicielle en couches", 13, "500", anchor="start")
    save("figure-3-3-architecture.svg", o)


# ─────────────────────────── Figure 3.4 — modèle conceptuel de données
def fig34():
    W, H = 1000, 830
    o = head(W, H, "Figure 3.4 - Modèle conceptuel de données")
    ENT = {
        "pre_inscriptions":       (40,  40,  ["nom", "telephone", "statut"], "gray"),
        "utilisateurs":           (405, 40,  ["email (U)", "role", "ministere"], "blue"),
        "types_services":         (770, 40,  ["code (U)", "libelle", "ministere"], "gray"),
        "consentements":          (40,  250, ["service_code", "donnees_autorisees", "actif"], "amber"),
        "citoyens":               (405, 250, ["uin (U)", "nom", "prenom"], "teal"),
        "demandes":               (770, 250, ["numero_suivi (U)", "statut", "date_soumission"], "purple"),
        "verifiable_credentials": (40,  470, ["type_vc", "emetteur", "statut"], "teal"),
        "historique_demandes":    (770, 470, ["action", "commentaire", "created_at"], "purple"),
        "historique_acces":       (40,  660, ["service_code", "donnees_accedees", "created_at"], "amber"),
        "notifications":          (405, 660, ["canal", "message", "statut"], "gray"),
    }
    BW, BH = 190, 104
    for name, (x, y, attrs, col) in ENT.items():
        f, s, t = P[col]
        o += (f'<rect x="{x}" y="{y}" width="{BW}" height="{BH}" rx="4" fill="#FFFFFF" '
              f'stroke="{s}" stroke-width="1.5"/>\n')
        o += (f'<path d="M{x},{y+4} q0,-4 4,-4 h{BW-8} q4,0 4,4 v24 h-{BW} z" fill="{f}" '
              f'stroke="{s}" stroke-width="1.5"/>\n')
        o += txt(x + BW / 2, y + 20, name, 12.5, "500", fill=t, family=MONO)
        for i, a in enumerate(attrs):
            o += txt(x + 12, y + 48 + i * 18, a, 11.5, "400", anchor="start",
                     fill="#5F5E5A", family=MONO)

    def rel(x1, y1, x2, y2, c1, c2):
        s = line(x1, y1, x2, y2, arrow=False, color="#5F5E5A", w=1.2)
        dx, dy = x2 - x1, y2 - y1
        n = (dx * dx + dy * dy) ** 0.5
        s += txt(x1 + dx / n * 22, y1 + dy / n * 22 - 5, c1, 11.5, "500", fill="#2C2C2A")
        s += txt(x2 - dx / n * 22, y2 - dy / n * 22 - 5, c2, 11.5, "500", fill="#2C2C2A")
        return s

    o += rel(405, 292, 230, 292, "1", "N")                 # citoyens - consentements
    o += rel(405, 330, 230, 470, "1", "N")                 # citoyens - verifiable_credentials
    o += rel(460, 354, 230, 690, "1", "N")                 # citoyens - historique_acces
    o += rel(595, 292, 770, 292, "1", "N")                 # citoyens - demandes
    o += rel(500, 354, 500, 660, "1", "N")                 # citoyens - notifications
    o += rel(865, 250, 865, 144, "N", "1")                 # demandes - types_services
    o += rel(772, 272, 595, 100, "N", "1")                 # demandes - utilisateurs
    o += rel(865, 354, 865, 470, "1", "N")                 # demandes - historique_demandes
    o += rel(772, 340, 595, 690, "1", "N")                 # demandes - notifications
    o += rel(560, 144, 772, 490, "1", "N")                 # utilisateurs - historique_demandes
    o += rel(405, 82, 230, 82, "1", "N")                   # utilisateurs - pre_inscriptions

    o += txt(30, 806, "Figure 3.4 — Modèle conceptuel de données (10 entités)",
             13, "500", anchor="start")
    save("figure-3-4-modele-donnees.svg", o)


# ─────────────────────────── Figure 5.1 — comparaison des architectures
def fig51():
    W, H = 880, 640
    o = head(W, H, "Figure 5.1 - Comparaison avec l'architecture de référence MOSIP")
    LX, RX, BW, BH = 60, 470, 350, 60
    o += txt(LX + BW / 2, 46, "Architecture de référence MOSIP", 14, "500")
    o += txt(RX + BW / 2, 46, "Ma plateforme", 14, "500")

    rows = [
        (["e-Signet + mock identity system", "authentification nationale"], "gray",
         ["e-Signet + mock identity system", "authentification nationale"], "gray"),
        (["Inji Web + Mimoto", "portefeuille du citoyen"], "gray",
         ["Inji Web + Mimoto", "portefeuille du citoyen"], "gray"),
        (["Inji Certify", "émetteur OpenID4VCI"], "coral",
         ["auth-service + Veramo", "émetteur OpenID4VCI"], "teal"),
        (["Data provider plugin", "greffon de lecture des données"], "coral",
         ["accès direct", "intégré au service"], "teal"),
        (["Farmer registry", "registre agricole"], "coral",
         ["PostgreSQL du guichet", "registre des citoyens"], "teal"),
    ]
    y = 68
    for i, (ll, lc, rl, rc) in enumerate(rows):
        o += box(LX, y, BW, BH, ll, lc)
        o += box(RX, y, BW, BH, rl, rc)
        if i < len(rows) - 1:
            o += line(LX + BW / 2, y + BH, LX + BW / 2, y + BH + 22)
            o += line(RX + BW / 2, y + BH, RX + BW / 2, y + BH + 22)
        y += BH + 24

    o += (f'<rect x="{LX}" y="{y}" width="{BW}" height="{BH}" rx="4" fill="none" '
          f'stroke="#B4B2A9" stroke-width="1.4" stroke-dasharray="5 4"/>\n')
    o += txt(LX + BW / 2, y + 35, "absent du schéma de référence", 12, "400", fill="#5F5E5A")
    o += box(RX, y, BW, BH, ["Inji Verify", "vérificateur tiers"], "teal")

    o += txt(W / 2, y + BH + 42,
             "gris = étage identique     ·     couleur = étage substitué", 12, "400",
             fill="#5F5E5A")
    o += txt(30, H - 22, "Figure 5.1 — Comparaison avec l'architecture de référence MOSIP",
             13, "500", anchor="start")
    save("figure-5-1-comparaison-mosip.svg", o)


for f in (fig31, fig32, fig33, fig34, fig51):
    f()
