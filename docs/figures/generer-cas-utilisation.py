#!/usr/bin/env python3
"""Diagramme de cas d'utilisation du Guichet Unique — deux pages, draw.io.

Inventaire relevé dans le code, non dans le mémoire :
  - routes du frontend (App.jsx) et leurs rôles autorisés ;
  - routes des services (auth, demandes, registre) ;
  - version COMMITÉE de AuthPage.jsx pour les modes de connexion.

Deux écarts avec le chapitre 3, que le diagramme suit :
  - le consentement n'est contrôlé qu'au DÉPÔT (middleware checkConsent),
    pas à l'instruction ;
  - la connexion « par empreinte » simule le capteur (MOCK_FINGERPRINT).
"""
import itertools
from xml.sax.saxutils import escape

SORTIE = "/Users/bahsaikouabdoulgoudoussy/Desktop/guichet-unique/docs/Diagramme-Cas-Utilisation-Guichet-Unique.drawio"
_ids = itertools.count(1)
W_UC, H_UC = 250, 54
C1, C2, C3 = 360, 720, 1080

TEINTES = {
    "base":   ("#DCE4F7", "#1F3A8A", "#0F1B3D"),
    "inclus": ("#EEF2FA", "#1F3A8A", "#0F1B3D"),
    "ssi":    ("#EDE4F7", "#5B2A8A", "#2E1450"),
    "reg":    ("#E4F4EC", "#0F7A55", "#0B4F38"),
    "mairie": ("#EDE4F7", "#5B2A8A", "#2E1450"),
    "esig":   ("#FBECEC", "#C62C3A", "#7A1720"),
    "simule": ("#FFF6E6", "#B7791F", "#6B4A12"),
}


def nid(p):
    return f"{p}{next(_ids)}"


def esc(s):
    return escape(s, {'"': "&quot;"})


class Page:
    def __init__(self, nom, l, h):
        self.nom, self.l, self.h, self.cells, self.n = nom, l, h, [], {}

    def _v(self, cle, valeur, style, x, y, w, h):
        i = nid("v")
        self.n[cle] = i
        self.cells.append(f'<mxCell id="{i}" value="{esc(valeur)}" style="{style}" vertex="1" parent="1">'
                          f'<mxGeometry x="{x}" y="{y}" width="{w}" height="{h}" as="geometry" /></mxCell>')

    def texte(self, x, y, w, h, html, taille=11, couleur="#3A4256", gras=False):
        self._v(nid("t"), html, f"text;html=1;whiteSpace=wrap;align=left;verticalAlign=top;fontSize={taille};"
                f"fontColor={couleur};{'fontStyle=1;' if gras else ''}", x, y, w, h)

    def frontiere(self, x, y, w, h, titre, couleur):
        self._v(nid("f"), titre, f"rounded=0;html=1;whiteSpace=wrap;fillColor=#FCFDFF;strokeColor={couleur};"
                f"strokeWidth=1.5;fontColor={couleur};fontSize=14;fontStyle=1;verticalAlign=top;align=center;"
                f"spacingTop=6;", x, y, w, h)

    def bande(self, x, y, w, titre):
        self._v(nid("b"), titre, "text;html=1;align=left;verticalAlign=middle;fontSize=10;fontStyle=3;"
                "fontColor=#9AA3B5;", x, y, w, 18)

    def acteur(self, cle, x, y, nom):
        self._v(cle, nom, "shape=umlActor;verticalLabelPosition=bottom;verticalAlign=top;html=1;outlineConnect=0;"
                "fillColor=#FFFFFF;strokeColor=#1A1F36;strokeWidth=1.5;fontSize=12;fontStyle=1;fontColor=#1A1F36;"
                "whiteSpace=wrap;", x, y, 36, 70)

    def systeme(self, cle, x, y, nom, teinte):
        f, s, t = TEINTES[teinte]
        self._v(cle, f"<i style='font-weight:normal;font-size:10px'>«système»</i><br>{nom}",
                f"rounded=0;html=1;whiteSpace=wrap;fillColor={f};strokeColor={s};fontColor={t};fontSize=12;"
                f"fontStyle=1;", x, y, 170, 56)

    def cas(self, cle, x, cy, nom, teinte="base", pointille=False):
        f, s, t = TEINTES[teinte]
        self._v(cle, nom, f"ellipse;whiteSpace=wrap;html=1;fillColor={f};strokeColor={s};fontColor={t};"
                f"fontSize=11;{'dashed=1;' if pointille else ''}", x, cy - H_UC // 2, W_UC, H_UC)

    def _e(self, a, b, style, valeur="", points=()):
        pts = "".join(f'<mxPoint x="{px}" y="{py}" />' for px, py in points)
        tab = f'<Array as="points">{pts}</Array>' if pts else ""
        self.cells.append(f'<mxCell id="{nid("e")}" value="{esc(valeur)}" style="{style}" edge="1" parent="1" '
                          f'source="{self.n[a]}" target="{self.n[b]}"><mxGeometry relative="1" as="geometry">'
                          f'{tab}</mxGeometry></mxCell>')

    def assoc(self, a, b, couleur="#5B6478", points=()):
        self._e(a, b, f"endArrow=none;html=1;rounded=0;strokeColor={couleur};", points=points)

    def inclut(self, a, b):
        self._e(a, b, "dashed=1;endArrow=open;endFill=0;endSize=10;html=1;rounded=0;strokeColor=#1F3A8A;"
                "fontColor=#1F3A8A;fontSize=10;labelBackgroundColor=#FFFFFF;", "«include»")

    def etend(self, a, b, condition):
        """a étend b : la flèche va de l'extension vers le cas de base."""
        self._e(a, b, "dashed=1;endArrow=open;endFill=0;endSize=10;html=1;rounded=0;strokeColor=#8A550C;"
                "fontColor=#8A550C;fontSize=10;labelBackgroundColor=#FFFFFF;",
                f"«extend»<br><i>[{condition}]</i>")

    def herite(self, enfant, parent, points=()):
        self._e(enfant, parent, "endArrow=block;endFill=0;endSize=14;html=1;rounded=0;strokeColor=#1A1F36;",
                points=points)

    def xml(self, did):
        corps = "\n        ".join(self.cells)
        return (f'  <diagram id="{did}" name="{esc(self.nom)}">\n    <mxGraphModel dx="1600" dy="1100" grid="1" '
                f'gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" '
                f'pageWidth="{self.l}" pageHeight="{self.h}" math="0" shadow="0">\n      <root>\n'
                f'        <mxCell id="0" />\n        <mxCell id="1" parent="0" />\n        {corps}\n'
                f'      </root>\n    </mxGraphModel>\n  </diagram>\n')


# ══════════════════════════════════════════ Page 1 — la plateforme
p = Page("1 · Plateforme Guichet Unique", 2040, 2000)
p.texte(40, 14, 1500, 26, "Diagramme de cas d'utilisation — plateforme Guichet Unique", 18, "#0F1B3D", True)
p.texte(40, 40, 1600, 20, "Relevé dans le code : routes du frontend et des services, rôles autorisés sur chacune.", 11)
p.frontiere(290, 70, 1440, 1830, "Plateforme Guichet Unique", "#1F3A8A")

# Visiteur — sans compte
p.bande(310, 80, 300, "sans compte")
p.cas("v1", C1, 130, "Consulter le catalogue des services")
p.cas("v2", C1, 200, "Poser une question à l'assistant")
p.cas("v3", C1, 270, "Se pré-inscrire")
p.acteur("vis", 110, 160, "Visiteur")

# Citoyen
p.bande(310, 300, 300, "citoyen authentifié")
p.cas("auth", C1, 450, "S'authentifier")
p.cas("a1", C2, 330, "par e-Signet (OpenID Connect)", "inclus")
p.cas("a2", C2, 410, "par code à usage unique", "inclus")
p.cas("a3", C2, 490, "par empreinte<br><i>capteur simulé</i>", "simule", pointille=True)
p.cas("a4", C2, 570, "par présentation de son attestation", "ssi")
p.cas("c1", C1, 660, "Déposer une demande")
p.cas("cons", C2, 660, "Vérifier le consentement", "inclus")
p.cas("c1m", C2, 750, "Transmettre à la mairie", "inclus")
p.cas("c2", C1, 730, "Suivre une demande")
p.cas("c3", C1, 800, "Recevoir les notifications")
p.cas("c4", C1, 870, "Gérer ses consentements")
p.cas("c5", C1, 940, "Consulter le journal des accès")
p.cas("c6", C1, 1010, "Consulter ses documents")
p.cas("c7", C1, 1080, "Ajouter un document à son portefeuille", "ssi")
p.cas("c8", C1, 1150, "Présenter un document à un tiers", "ssi")
p.acteur("cit", 110, 770, "Citoyen")

# Vérificateur tiers — sans compte, à droite
p.cas("w1", C3, 1190, "Vérifier un document présenté", "ssi")
p.cas("w2", C2, 1230, "Choisir le document demandé", "inclus")
p.cas("w3", C3, 1270, "Contrôler signature, émetteur,<br>révocation et rejeu", "inclus")
p.acteur("ver", 1850, 1160, "Vérificateur tiers")

# Agent
p.bande(310, 1290, 300, "agent d'un ministère")
p.cas("g1", C1, 1340, "Consulter les demandes de son ministère")
p.cas("g2", C1, 1410, "Instruire une demande")
p.cas("g2a", C2, 1340, "Saisir la filiation", "inclus")
p.cas("g2b", C2, 1440, "Délivrer le document signé<br><i>hors acte de naissance</i>", "ssi")
p.cas("g3", C1, 1480, "Vérifier une attestation")
p.cas("g4", C1, 1550, "Consulter les statistiques")
p.acteur("agt", 110, 1400, "Agent")

# Administrateur
p.bande(310, 1580, 300, "administrateur")
p.cas("d1", C1, 1630, "Gérer les comptes des agents")
p.cas("d2", C1, 1700, "Traiter les pré-inscriptions")
p.cas("d3", C1, 1770, "Révoquer une attestation", "ssi")
p.cas("d4", C1, 1840, "Rétablir une attestation", "ssi")
p.cas("d5", C2, 1805, "Consulter les attestations d'un citoyen", "inclus")
p.acteur("adm", 110, 1720, "Administrateur")

# Systèmes externes, à droite
p.systeme("esig", 1790, 300, "e-Signet (MOSIP)", "esig")
p.systeme("reg", 1790, 1312, "Registre national", "reg")
p.systeme("wal", 1790, 1060, "Portefeuille<br>Empe · Inji Web", "ssi")
p.systeme("mai", 1790, 722, "Plateforme de la<br>Mairie de Conakry", "mairie")

# Liens des acteurs principaux
for c in ("v1", "v2", "v3"):
    p.assoc("vis", c)
for c in ("auth", "c1", "c2", "c3", "c4", "c5", "c6", "c7", "c8"):
    p.assoc("cit", c)
for c in ("g1", "g2", "g3", "g4"):
    p.assoc("agt", c)
for c in ("d1", "d2", "d3", "d4"):
    p.assoc("adm", c)
p.assoc("ver", "w1")

# Héritage entre acteurs : le citoyen peut tout ce que peut le visiteur,
# l'administrateur tout ce que peut l'agent (routes AGENT + ADMIN).
p.herite("cit", "vis")
p.herite("adm", "agt")

# Les quatre façons de s'authentifier
for a in ("a1", "a2", "a3", "a4"):
    p.herite(a, "auth")

p.inclut("c1", "cons")
p.etend("c1m", "c1", "acte de naissance")
p.assoc("c1m", "mai", "#5B2A8A")
p.etend("g2a", "g2", "acte de naissance")
p.etend("g2b", "g2", "demande validée")
p.inclut("w1", "w2")
p.inclut("w1", "w3")
p.inclut("d3", "d5")
p.inclut("d4", "d5")

# Systèmes externes
p.assoc("a1", "esig", "#C62C3A")
p.assoc("g2a", "reg", "#0F7A55")
p.assoc("c7", "wal", "#5B2A8A")
p.assoc("c8", "wal", "#5B2A8A")
p.assoc("a4", "wal", "#5B2A8A", points=[(1580, 570), (1580, 1088)])

p.texte(1760, 1470, 260, 420,
        "<b>Lecture</b><br><br>"
        "Trait plein : l'acteur participe au cas.<br><br>"
        "Triangle vide : héritage. Le citoyen peut tout ce que peut le visiteur ; "
        "l'administrateur tout ce que peut l'agent.<br><br>"
        "<span style='color:#1F3A8A'>«include»</span> : toujours exécuté.<br>"
        "<span style='color:#8A550C'>«extend»</span> : seulement sous la condition indiquée.<br><br>"
        "<span style='color:#5B2A8A'>En violet</span> : ce qui repose sur les attestations vérifiables.<br><br>"
        "<span style='color:#B7791F'>En pointillé</span> : fonction dont une partie est simulée.<br><br>"
        "Le consentement n'est contrôlé qu'au dépôt d'une demande.<br><br>"
        "L'acte de naissance n'est plus délivré par le guichet : il est transmis à la mairie, "
        "qui l'instruit et le signe — voir l'étude de la plateforme de la mairie.", 11)

# ══════════════════════════════════════════ Page 2 — le registre
q = Page("2 · Registre national", 2000, 1240)
q.texte(40, 14, 1500, 26, "Diagramme de cas d'utilisation — Registre national", 18, "#0F1B3D", True)
q.texte(40, 40, 1600, 20, "Système distinct, autre autorité : il enrôle les personnes et répond à e-Signet "
        "et à la plateforme.", 11)
q.frontiere(290, 70, 1440, 1140, "Registre national", "#0F7A55")

q.bande(310, 92, 300, "poste d'enrôlement")
q.cas("r1", C1, 140, "Ouvrir une session de poste", "reg")
q.cas("r2", C1, 260, "Enrôler une personne", "reg")
q.cas("r2a", C2, 200, "Capturer le portrait", "inclus")
q.cas("r2b", C3, 200, "Contrôler la qualité<br>et la vivacité", "inclus")
q.cas("r2c", C2, 320, "Dédupliquer", "inclus")
q.cas("r3", C1, 480, "Trancher un litige", "reg")
q.cas("r3a", C3, 400, "Attribuer l'UIN", "inclus")
q.cas("r4", C1, 580, "Consulter un dossier et son journal", "reg")
q.cas("r5", C1, 660, "Purger les images transitoires", "reg")
q.acteur("op", 110, 330, "Opérateur<br>d'enrôlement")

q.bande(310, 720, 400, "façade d'identité, pour e-Signet")
q.cas("e1", C3, 770, "Envoyer un code à usage unique", "esig")
q.cas("e2", C3, 840, "Authentifier par le code", "esig")
q.cas("e3", C3, 910, "Fournir les attributs signés", "esig")
q.cas("e3a", C2, 910, "Calculer le pseudonyme sectoriel", "inclus")
q.cas("e4", C3, 980, "Publier la clé publique", "esig")

q.bande(310, 1020, 400, "pour les plateformes partenaires")
q.cas("k1", C3, 1060, "Lire l'identité par UIN", "reg")
q.cas("k2", C2, 1060, "Enregistrer la filiation", "reg")

q.systeme("qesig", 1790, 845, "e-Signet (MOSIP)", "esig")
q.systeme("qgui", 1790, 1032, "Plateforme<br>Guichet Unique", "base")
q.systeme("qmai", 1790, 1140, "Plateforme de la<br>Mairie de Conakry", "mairie")

for c in ("r1", "r2", "r3", "r4", "r5"):
    q.assoc("op", c)
q.inclut("r2", "r2a")
q.inclut("r2a", "r2b")
q.inclut("r2", "r2c")
q.etend("r3", "r2c", "score entre les deux seuils")
q.etend("r3a", "r2c", "aucun doublon")
q.etend("r3a", "r3", "verdict : nouvelle personne")
for c in ("e1", "e2", "e3", "e4"):
    q.assoc("qesig", c, "#C62C3A")
q.inclut("e3", "e3a")
q.assoc("qgui", "k1", "#1F3A8A")
q.assoc("qmai", "k1", "#5B2A8A", points=[(1600, 1168), (1600, 1080)])
q.assoc("qgui", "k2", "#1F3A8A", points=[(1560, 1100), (845, 1100)])

q.texte(1760, 90, 230, 330,
        "<b>Lecture</b><br><br>"
        "Le litige naît quand le score de ressemblance tombe entre les deux seuils : "
        "ni assez proche pour un doublon, ni assez loin pour une personne nouvelle. "
        "Un humain tranche.<br><br>"
        "L'UIN n'est attribué qu'en l'absence de doublon, automatiquement ou après arbitrage.<br><br>"
        "Le pseudonyme sectoriel est un hachage de l'UIN et de l'identifiant du service : "
        "deux services reçoivent deux pseudonymes différents.<br><br>"
        "La mairie n'a qu'un poste de <b>consultation</b> : elle lit une identité par UIN, "
        "et ne peut ni lister, ni écrire.", 11)

xml = ('<mxfile host="app.diagrams.net" type="device" version="24.7.17" agent="Guichet Unique - cas d\'utilisation">\n'
       + p.xml("cu-1") + q.xml("cu-2") + "</mxfile>\n")
open(SORTIE, "w").write(xml)
print("écrit :", SORTIE)
