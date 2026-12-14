#!/usr/bin/env python3
"""Diagrammes de l'étude de la plateforme de la mairie — sept pages draw.io.

  1. Architecture cible          5. Séquence — contrôle de l'article 209
  2. Cas d'utilisation           6. Séquence — révocation et vérification
  3. Diagramme de classes        7. Diagrammes d'états — dossier et acte
  4. Séquence — délivrance de bout en bout

Cohérent avec docs/Etude-Plateforme-Mairie.md : mêmes noms, mêmes états,
mêmes chemins d'API. Modifier l'un sans l'autre ferait diverger l'étude.
"""
import itertools
from xml.sax.saxutils import escape

SORTIE = "/Users/bahsaikouabdoulgoudoussy/Desktop/guichet-unique/docs/Etude-Plateforme-Mairie.drawio"
_ids = itertools.count(1)

# Palette : bleu = guichet, violet = mairie (nouveau), vert = registre,
# gris = public, ambre = données, blanc = acteurs.
T = {
    "guichet":  ("#DCE4F7", "#1F3A8A", "#0F1B3D"),
    "mairie":   ("#EDE4F7", "#5B2A8A", "#2E1450"),
    "registre": ("#E4F4EC", "#0F7A55", "#0B4F38"),
    "public":   ("#EFEFEF", "#5B6478", "#333B4D"),
    "donnees":  ("#FBF1E0", "#8A550C", "#5B3A05"),
    "acteur":   ("#FFFFFF", "#1A1F36", "#1A1F36"),
    "inclus":   ("#F4F0FA", "#5B2A8A", "#2E1450"),
    "enum":     ("#F3F4F7", "#5B6478", "#333B4D"),
    "externe":  ("#FFFFFF", "#9AA3B5", "#5B6478"),
}


def nid(p="c"):
    return f"{p}{next(_ids)}"


def esc(s):
    return escape(s, {'"': "&quot;"})


class Page:
    def __init__(self, nom, l, h):
        self.nom, self.l, self.h, self.cells, self.n = nom, l, h, [], {}

    # ── primitives ──────────────────────────────────────────
    def _v(self, cle, valeur, style, x, y, w, h, parent="1"):
        i = nid("v")
        self.n[cle] = i
        self.cells.append(f'<mxCell id="{i}" value="{esc(valeur)}" style="{style}" vertex="1" parent="{parent}">'
                          f'<mxGeometry x="{x}" y="{y}" width="{w}" height="{h}" as="geometry" /></mxCell>')
        return i

    def titre(self, texte, sous=""):
        self._v(nid(), texte, "text;html=1;fontSize=18;fontStyle=1;fontColor=#0F1B3D;align=left;verticalAlign=top;", 40, 14, 1500, 26)
        if sous:
            self._v(nid(), sous, "text;html=1;fontSize=11;fontColor=#3A4256;align=left;verticalAlign=top;whiteSpace=wrap;", 40, 42, 1600, 20)

    def texte(self, x, y, w, h, html, taille=11, couleur="#3A4256"):
        self._v(nid(), html, f"text;html=1;whiteSpace=wrap;align=left;verticalAlign=top;fontSize={taille};fontColor={couleur};", x, y, w, h)

    def zone(self, x, y, w, h, titre, famille, pointille=True):
        f, s, c = T[famille]
        self._v(nid("z"), titre, f"rounded=1;arcSize=3;html=1;whiteSpace=wrap;fillColor={f};opacity=45;strokeColor={s};"
                f"fontColor={c};fontSize=13;fontStyle=1;verticalAlign=top;align=left;spacingLeft=12;spacingTop=6;"
                f"{'dashed=1;dashPattern=6 4;' if pointille else ''}", x, y, w, h)

    def boite(self, cle, x, y, w, h, html, famille, forme="rect", gras=True):
        f, s, c = T[famille]
        base = {"rect": "rounded=1;arcSize=8;", "cyl": "shape=cylinder3;boundedLbl=1;backgroundOutline=1;size=10;"}[forme]
        self._v(cle, html, f"{base}html=1;whiteSpace=wrap;fillColor={f};strokeColor={s};fontColor={c};fontSize=12;"
                f"{'fontStyle=1;' if gras else ''}", x, y, w, h)

    def note(self, x, y, w, h, html, famille="donnees"):
        f, s, c = T[famille]
        self._v(nid("n"), html, f"shape=note;size=12;html=1;whiteSpace=wrap;align=left;verticalAlign=top;spacingLeft=8;"
                f"spacingTop=4;fontSize=11;fillColor=#FFF8E1;strokeColor={s};fontColor={c};", x, y, w, h)

    def acteur(self, cle, x, y, nom):
        self._v(cle, nom, "shape=umlActor;verticalLabelPosition=bottom;verticalAlign=top;html=1;outlineConnect=0;"
                "fillColor=#FFFFFF;strokeColor=#1A1F36;strokeWidth=1.5;fontSize=12;fontStyle=1;", x, y, 36, 70)

    def systeme(self, cle, x, y, nom, famille, w=180):
        f, s, c = T[famille]
        self._v(cle, f"<i style='font-weight:normal;font-size:10px'>«système»</i><br>{nom}",
                f"rounded=0;html=1;whiteSpace=wrap;fillColor={f};strokeColor={s};fontColor={c};fontSize=12;fontStyle=1;",
                x, y, w, 56)

    def cas(self, cle, x, cy, nom, famille="mairie", w=250, h=54):
        f, s, c = T[famille]
        self._v(cle, nom, f"ellipse;whiteSpace=wrap;html=1;fillColor={f};strokeColor={s};fontColor={c};fontSize=11;",
                x, cy - h // 2, w, h)

    def classe(self, cle, x, y, nom, attrs, ops=(), famille="mairie", stereo=None, w=300, enum=False):
        f, s, c = T[famille]
        entete = 40 if stereo else 26
        titre = (f"<i style='font-weight:normal;font-size:10px'>«{stereo}»</i><br>" if stereo else "") + nom
        lignes = lambda l: sum(1 + t.count("<br>") for t in l)
        h_a = 14 * max(lignes(attrs), 1) + 8
        h_o = (14 * lignes(ops) + 8) if ops else 10
        total = entete + h_a + (0 if enum else 8 + h_o)
        pid = self._v(cle, titre, f"swimlane;fontStyle=1;align=center;verticalAlign=top;childLayout=stackLayout;horizontal=1;"
                      f"startSize={entete};horizontalStack=0;resizeParent=1;resizeParentMax=0;resizeLast=0;collapsible=0;"
                      f"marginBottom=0;html=1;whiteSpace=wrap;fontSize=12;fillColor={f};strokeColor={s};fontColor={c};"
                      f"swimlaneFillColor=#FFFFFF;{'dashed=1;' if famille == 'externe' else ''}", x, y, w, total)
        st = ("text;strokeColor=none;fillColor=none;align=left;verticalAlign=top;spacingLeft=6;spacingRight=4;overflow=hidden;"
              "rotatable=0;points=[[0,0.5],[1,0.5]];portConstraint=eastwest;whiteSpace=wrap;html=1;fontSize=11;fontColor=#1A1F36;")
        self.cells.append(f'<mxCell id="{nid("a")}" value="{esc("<br>".join(attrs))}" style="{st}" vertex="1" parent="{pid}">'
                          f'<mxGeometry y="{entete}" width="{w}" height="{h_a}" as="geometry" /></mxCell>')
        if not enum:
            self.cells.append(f'<mxCell id="{nid("s")}" value="" style="line;strokeWidth=1;fillColor=none;align=left;'
                              f'verticalAlign=middle;spacingTop=-1;rotatable=0;labelPosition=right;points=[];portConstraint=eastwest;'
                              f'strokeColor={s};" vertex="1" parent="{pid}"><mxGeometry y="{entete + h_a}" width="{w}" height="8" as="geometry" /></mxCell>')
            self.cells.append(f'<mxCell id="{nid("o")}" value="{esc("<br>".join(ops))}" style="{st}" vertex="1" parent="{pid}">'
                              f'<mxGeometry y="{entete + h_a + 8}" width="{w}" height="{h_o}" as="geometry" /></mxCell>')
        return total

    def enum(self, cle, x, y, nom, valeurs, w=190):
        return self.classe(cle, x, y, nom, valeurs, famille="enum", stereo="enumeration", w=w, enum=True)

    def etat(self, cle, x, y, nom, w=170, h=48, final=False):
        self._v(cle, nom, f"rounded=1;arcSize=40;html=1;whiteSpace=wrap;fillColor={'#F3F4F7' if final else '#EDE4F7'};"
                f"strokeColor=#5B2A8A;fontColor=#2E1450;fontSize=12;fontStyle=1;", x, y, w, h)

    def initial(self, cle, x, y):
        self._v(cle, "", "ellipse;html=1;fillColor=#1A1F36;strokeColor=#1A1F36;", x, y, 22, 22)

    def final(self, cle, x, y):
        self._v(cle, "", "ellipse;html=1;fillColor=#FFFFFF;strokeColor=#1A1F36;strokeWidth=2;", x, y, 26, 26)
        self._v(nid(), "", "ellipse;html=1;fillColor=#1A1F36;strokeColor=#1A1F36;", x + 6, y + 6, 14, 14)

    # ── liens entre cellules ────────────────────────────────
    def lien(self, a, b, valeur="", genre="assoc", couleur="#3A4256", points=(), m_a="", m_b="",
             pos=0.0, dy=-12, courbe=False):
        st = f"html=1;rounded={1 if courbe else 0};fontSize=10;strokeColor={couleur};fontColor={couleur};endSize=10;labelBackgroundColor=#FFFFFF;"
        st += {
            "assoc":   "endArrow=none;",
            "fleche":  "endArrow=block;endFill=1;",
            "double":  "endArrow=block;endFill=1;startArrow=block;startFill=1;",
            "nav":     "endArrow=open;endFill=0;",
            "compo":   "startArrow=diamondThin;startFill=1;startSize=18;endArrow=none;",
            "include": "dashed=1;endArrow=open;endFill=0;",
            "extend":  "dashed=1;endArrow=open;endFill=0;",
            "logique": "dashed=1;dashPattern=8 5;endArrow=none;strokeWidth=1.5;",
            "herite":  "endArrow=block;endFill=0;endSize=14;",
            "transition": "endArrow=open;endFill=0;edgeStyle=orthogonalEdgeStyle;",
        }[genre]
        if genre in ("assoc", "fleche", "double") and points:
            st += "edgeStyle=orthogonalEdgeStyle;"
        eid = nid("e")
        pts = "".join(f'<mxPoint x="{px}" y="{py}" />' for px, py in points)
        tab = f'<Array as="points">{pts}</Array>' if pts else ""
        self.cells.append(f'<mxCell id="{eid}" style="{st}" edge="1" parent="1" source="{self.n[a]}" target="{self.n[b]}">'
                          f'<mxGeometry relative="1" as="geometry">{tab}</mxGeometry></mxCell>')
        lab = f"edgeLabel;html=1;align=center;verticalAlign=middle;resizable=0;points=[];fontSize=10;labelBackgroundColor=#FFFFFF;fontColor={couleur};"
        for val, x, d, style in ((m_a, -0.82, -11, "fontStyle=1;"), (m_b, 0.82, -11, "fontStyle=1;"),
                                 (valeur, pos, dy, "fontStyle=2;" if genre not in ("include", "extend") else "")):
            if val:
                self.cells.append(f'<mxCell id="{nid("l")}" value="{esc(val)}" style="{lab}{style}" vertex="1" connectable="0" '
                                  f'parent="{eid}"><mxGeometry x="{x}" relative="1" as="geometry"><mxPoint x="0" y="{d}" as="offset" />'
                                  f'</mxGeometry></mxCell>')

    # ── séquences ───────────────────────────────────────────
    def participant(self, cle, cx, nom, famille, haut):
        f, s, c = T[famille]
        self._v(cle, nom, f"rounded=1;arcSize=8;html=1;whiteSpace=wrap;fillColor={f};strokeColor={s};fontColor={c};fontSize=12;fontStyle=1;",
                cx - 110, 80, 220, 56)
        self.cells.append(f'<mxCell id="{nid("ll")}" style="html=1;endArrow=none;dashed=1;strokeColor=#B6BDCB;" edge="1" parent="1">'
                          f'<mxGeometry relative="1" as="geometry"><mxPoint x="{cx}" y="136" as="sourcePoint" />'
                          f'<mxPoint x="{cx}" y="{haut}" as="targetPoint" /></mxGeometry></mxCell>')

    def msg(self, x1, x2, y, texte, retour=False, couleur="#1F3A8A"):
        st = (f"html=1;rounded=0;endArrow={'open' if retour else 'block'};endFill={0 if retour else 1};"
              f"{'dashed=1;' if retour else ''}strokeColor={couleur};fontColor={couleur};fontSize=11;verticalAlign=bottom;"
              f"labelBackgroundColor=none;")
        self.cells.append(f'<mxCell id="{nid("m")}" value="{esc(texte)}" style="{st}" edge="1" parent="1">'
                          f'<mxGeometry relative="1" as="geometry"><mxPoint x="{x1}" y="{y}" as="sourcePoint" />'
                          f'<mxPoint x="{x2}" y="{y}" as="targetPoint" /></mxGeometry></mxCell>')

    def activation(self, cx, y1, y2):
        self._v(nid("act"), "", "rounded=0;html=1;fillColor=#FFFFFF;strokeColor=#5B2A8A;", cx - 6, y1, 12, y2 - y1)

    def fragment(self, x, y, w, h, etiquette, gardes=()):
        """Fragment combiné UML (alt) : cadre, étiquette, séparateurs gardés."""
        self._v(nid("fr"), "", "rounded=0;html=1;fillColor=none;strokeColor=#5B6478;", x, y, w, h)
        self._v(nid("frl"), etiquette, "shape=loopLimit;size=10;html=1;whiteSpace=wrap;fillColor=#F3F4F7;strokeColor=#5B6478;"
                "fontSize=11;fontStyle=1;fontColor=#333B4D;", x, y, 56, 22)
        for gy, garde in gardes:
            if gy != y:
                self.cells.append(f'<mxCell id="{nid("sep")}" style="html=1;endArrow=none;dashed=1;strokeColor=#5B6478;" edge="1" parent="1">'
                                  f'<mxGeometry relative="1" as="geometry"><mxPoint x="{x}" y="{gy}" as="sourcePoint" />'
                                  f'<mxPoint x="{x + w}" y="{gy}" as="targetPoint" /></mxGeometry></mxCell>')
            self._v(nid("g"), f"<i>[{garde}]</i>", "text;html=1;fontSize=10;fontColor=#333B4D;align=left;", x + 62, gy + 2, 420, 18)

    def xml(self, did):
        corps = "\n        ".join(self.cells)
        return (f'  <diagram id="{did}" name="{esc(self.nom)}">\n    <mxGraphModel dx="1600" dy="1100" grid="1" gridSize="10" '
                f'guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="{self.l}" '
                f'pageHeight="{self.h}" math="0" shadow="0">\n      <root>\n        <mxCell id="0" />\n'
                f'        <mxCell id="1" parent="0" />\n        {corps}\n      </root>\n    </mxGraphModel>\n  </diagram>\n')


pages = []

# ═══════════════════════════════════════════ 1. Architecture cible
p = Page("1 · Architecture cible", 1900, 1060)
p.titre("Architecture — la mairie, autorité partenaire du guichet (telle que réalisée)",
        "En violet, ce qui est ajouté. La mairie a sa base, sa clé et ses comptes ; elle ne détient aucune personne.")
p.zone(30, 90, 250, 880, "Postes clients", "acteur")
p.zone(320, 90, 660, 470, "Plateforme Guichet Unique (existante)", "guichet")
p.zone(1030, 90, 560, 470, "Plateforme de la Mairie de Conakry — NOUVELLE", "mairie", pointille=False)
p.zone(320, 620, 660, 250, "Registre national (existant)", "registre")
p.zone(1030, 620, 840, 350, "Internet — ce qui est public", "public")

p.acteur("cit", 70, 140, "Citoyen")
p.acteur("agt", 70, 260, "Agent / admin<br>du guichet")
p.acteur("aec", 70, 420, "Agent<br>d'état civil")
p.acteur("off", 185, 420, "Officier de<br>l'état civil")
p.boite("tel", 60, 700, 190, 56, "Portefeuille mobile<br><font style='font-size:10px'>Empe</font>", "acteur")
p.boite("posm", 60, 610, 190, 50, "Poste mairie<br><font style='font-size:10px'>navigateur · espace /mairie</font>", "mairie")

p.boite("gw", 470, 140, 360, 60, "API Gateway · :3000<br><font style='font-size:10px'>point d'entrée du guichet · relais /mairie/statut/1</font>", "guichet")
p.boite("auth", 350, 260, 280, 70, "Auth-Service · :3001<br><font style='font-size:10px'>identité · SSI de l'État · vérification</font>", "guichet")
p.boite("dem", 670, 260, 280, 70, "Demandes-service · :3002<br><font style='font-size:10px'>dépôt · transmission · réception des actes</font>", "guichet")
p.boite("pg", 490, 420, 320, 90, "PostgreSQL guichet · :5433<br><font style='font-size:10px'>citoyens · demandes · attestations</font>", "donnees", forme="cyl")

p.boite("ms", 1080, 140, 460, 90, "mairie-service · :3006<br><font style='font-size:10px'>instruction · contrôle art. 209 · signature par l'officier<br>émission de l'acte · liste de révocation /mairie/statut/1</font>", "mairie")
p.boite("mpg", 1080, 300, 260, 100, "mairie-postgres · :5437<br><font style='font-size:10px'>dossiers · actes délivrés · agents<br><b>aucune table de citoyens</b></font>", "donnees", forme="cyl")
p.note(1360, 300, 210, 100, "<b>Clé de la mairie</b><br>SSI_MAIRIE_CLE ne réside QUE sur mairie-service. Le guichet ne peut plus signer à sa place.", "mairie")
p.note(1080, 430, 490, 100, "<b>Ce qui change</b><br>• la validation des actes quitte le guichet ;<br>• la clé et la liste de révocation de la mairie quittent le serveur de l'État ;<br>• les actes signés avant par le guichet sont repris (position, état) ;<br>• le DID de la mairie ne change pas : même clé, aucune republication.", "mairie")

p.boite("reg", 350, 680, 330, 120, "Service FastAPI · :3005<br><font style='font-size:10px'>identité · filiation · biométrie<br>postes : <b>service-guichet</b> (enrôlement)<br><b>service-mairie-conakry</b> (consultation seule)</font>", "registre")
p.boite("rpg", 740, 690, 210, 100, "PostgreSQL · :5436<br><font style='font-size:10px'>état civil · gabarits</font>", "donnees", forme="cyl")

p.boite("did", 1070, 670, 380, 110, "gudustech.com — did:web<br><font style='font-size:10px'>/.well-known/did.json — clé de l'État<br>/mairie-conakry/did.json — clé de la mairie<br>/contexts/documents-gn(-v2,-v3).jsonld</font>", "public")
p.boite("iv", 1500, 670, 330, 80, "Vérificateur tiers<br><font style='font-size:10px'>Inji Verify · banque · employeur</font>", "public")
p.boite("tun", 1070, 830, 380, 60, "Tunnel HTTPS (ngrok)<br><font style='font-size:10px'>accès public, prototype</font>", "public")

A = "#1F3A8A"; M = "#5B2A8A"; R = "#0F7A55"; G = "#5B6478"
p.lien("cit", "gw", "HTTPS", "double", A, points=[(300, 175), (300, 160)])
p.lien("agt", "gw", "HTTPS", "double", A, points=[(310, 295), (310, 185)])
p.lien("aec", "posm", "", "assoc", M)
p.lien("off", "posm", "", "assoc", M)
p.lien("posm", "ms", "HTTPS · jeton de la mairie — hors passerelle du guichet", "double", M,
       points=[(265, 635), (265, 590), (1010, 590), (1010, 185)], pos=-0.1)
p.lien("gw", "auth", "/api/auth", "fleche", A, points=[(560, 230), (490, 230)])
p.lien("gw", "dem", "/api/demandes", "fleche", A, points=[(740, 230), (810, 230)])
p.lien("auth", "pg", "", "double", A, points=[(490, 380), (560, 380)])
p.lien("dem", "pg", "", "double", A, points=[(810, 380), (740, 380)])
p.lien("dem", "ms", "① dépôt du dossier · HMAC, idempotent", "fleche", M, points=[(990, 280), (990, 170)], pos=0.2)
p.lien("ms", "dem", "③ lecture des pièces · ④ événements + acte signé · HMAC", "fleche", M, points=[(1060, 215), (1060, 315), (950, 315)], pos=0.35, dy=14)
p.lien("ms", "mpg", "", "double", M)
p.lien("ms", "reg", "② identité + filiation par UIN · poste en consultation seule", "fleche", R,
       points=[(1000, 205), (1000, 610), (515, 610)], pos=0.35)
p.lien("auth", "reg", "identité par UIN", "fleche", R, points=[(365, 345), (365, 740)], pos=0.4)
p.lien("reg", "rpg", "", "double", R)
p.lien("gw", "ms", "relais /mairie/statut/1 et /api/auth/mairie/statut/1", "fleche", G, points=[(650, 78), (1300, 78)], pos=0.0)
p.lien("iv", "did", "résout le DID de l'émetteur", "fleche", G)
p.lien("iv", "tun", "lit /mairie/statut/1", "fleche", G, points=[(1665, 860)], pos=0.3)
p.lien("tun", "gw", "", "fleche", G, points=[(1010, 860), (1010, 590), (900, 590), (900, 200)])
p.lien("tel", "tun", "OpenID4VCI · OpenID4VP", "double", G, points=[(155, 990), (1060, 990), (1060, 860)], pos=-0.3)
p.texte(40, 1000, 1200, 40, "L'écosystème MOSIP (e-Signet, Inji Web, Inji Verify) est inchangé et n'est pas redessiné ici — voir l'architecture générale.", 11)
pages.append(p)

# ═══════════════════════════════════════════ 2. Cas d'utilisation
p = Page("2 · Cas d'utilisation — mairie", 1900, 1180)
p.titre("Cas d'utilisation — plateforme de la Mairie de Conakry",
        "L'officier n'hérite pas de l'agent : séparation des tâches — celui qui instruit un dossier ne peut pas le signer.")
p.zone(300, 80, 1200, 1060, "Plateforme de la Mairie", "mairie", pointille=False)
C1, C2, C3 = 340, 700, 1060
p.texte(320, 104, 300, 18, "<i>instruction</i>", 10, "#9AA3B5")
p.cas("u1", C1, 150, "Consulter les dossiers")
p.cas("u2", C1, 250, "Instruire un dossier")
p.cas("u2a", C2, 210, "Consulter l'état civil au registre", "inclus")
p.cas("u2b", C2, 290, "Contrôler la qualité du demandeur<br>(Code civil, art. 209)", "inclus")
p.cas("u3", C1, 360, "Transmettre pour signature")
p.cas("u4", C1, 460, "Rejeter avec motif")
p.cas("u2c", C2, 370, "Consulter une pièce<br>(empreinte vérifiée)", "inclus")
p.cas("u2d", C2, 450, "Vérifier le ressort territorial<br>(région · préfecture · commune)", "inclus")
p.acteur("aec", 110, 230, "Agent<br>d'état civil")

p.texte(320, 520, 300, 18, "<i>signature</i>", 10, "#9AA3B5")
p.cas("v1", C1, 580, "Consulter les dossiers à signer")
p.cas("v2", C1, 680, "Signer et délivrer l'acte")
p.cas("v2a", C2, 620, "Émettre l'attestation signée<br>sous la clé de la mairie", "inclus")
p.cas("v2b", C2, 700, "Réserver une position de révocation", "inclus")
p.cas("v2c", C2, 780, "Notifier le guichet", "inclus")
p.cas("v3", C1, 790, "Renvoyer en instruction")
p.cas("v4", C1, 890, "Révoquer ou rétablir un acte")
p.cas("v4a", C2, 890, "Publier la liste de révocation", "inclus")
p.acteur("off", 110, 660, "Officier de<br>l'état civil<br>(maire)")

p.texte(320, 960, 300, 18, "<i>administration</i>", 10, "#9AA3B5")
p.cas("w1", C1, 1000, "Gérer les comptes des agents")
p.cas("w2", C1, 1080, "Relancer un événement abandonné")
p.acteur("adm", 110, 980, "Administrateur<br>de la mairie")

p.cas("x1", C3, 150, "Recevoir un dossier transmis", "mairie")
p.cas("x2", C3, 1020, "Lire la liste de révocation", "mairie")
p.systeme("sgu", 1620, 122, "Plateforme<br>Guichet Unique", "guichet")
p.systeme("sreg", 1620, 222, "Registre national", "registre")
p.acteur("ver", 1680, 980, "Vérificateur<br>tiers")

for c in ("u1", "u2", "u3", "u4"):
    p.lien("aec", c, "", "assoc", G)
for c in ("v1", "v2", "v3", "v4"):
    p.lien("off", c, "", "assoc", G)
p.lien("off", "u4", "", "assoc", G)
p.lien("adm", "w1", "", "assoc", G)
p.lien("adm", "w2", "", "assoc", G)
p.lien("u2c", "u2", "«extend»", "include", M)
p.lien("u2", "u2a", "«include»", "include", M)
p.lien("u2", "u2b", "«include»", "include", M)
p.lien("u2", "u2d", "«include»", "include", M)
p.lien("v2", "v2a", "«include»", "include", M)
p.lien("v2", "v2b", "«include»", "include", M)
p.lien("v2", "v2c", "«include»", "include", M)
p.lien("v4", "v4a", "«include»", "include", M)
p.lien("sgu", "x1", "", "assoc", A)
p.lien("v2c", "sgu", "", "assoc", A, points=[(1560, 780), (1560, 150)])
p.lien("u2a", "sreg", "", "assoc", R, points=[(1000, 210), (1000, 250)])
p.lien("u2d", "sreg", "", "assoc", R, points=[(1000, 450), (1030, 450), (1030, 250)])
p.lien("ver", "x2", "", "assoc", G)
p.texte(1560, 360, 320, 420,
        "<b>Lecture</b><br><br>« include » : toujours exécuté. Signer inclut l'émission, la réservation d'une position "
        "de révocation et la notification du guichet — aucun des trois n'est facultatif.<br><br>"
        "Le contrôle de l'article 209 <b>qualifie</b> le lien (confirmé, à vérifier, non fondé) ; "
        "il ne décide pas. La décision reste à l'agent.<br><br>"
        "Le ressort territorial est déduit du lieu de naissance ; hors ressort, il n'est pas "
        "bloqué non plus — c'est un motif de rejet parmi d'autres.<br><br>"
        "Le rejet est ouvert à l'agent comme à l'officier.", 11)
pages.append(p)

# ═══════════════════════════════════════════ 3. Diagramme de classes
p = Page("3 · Diagramme de classes — mairie", 1900, 1280)
p.titre("Diagramme de classes — base de la mairie (mairie_postgres)",
        "Aucune classe ne décrit une personne : le demandeur et la personne concernée sont désignés par leur UIN, lu au registre.")
X = [40, 420, 800, 1180, 1560]
p.classe("mairie", X[0], 40, "Mairie", [
    "- id : Integer {PK}", "- nom : String {unique}", "- adresse : String [0..1]",
    "- telephone : String [0..1]", "- did : did:web:… {unique}"], [], w=330)
p.classe("agent", X[0], 235, "AgentMairie", [
    "- id : UUID {PK}", "- nom : String", "- prenom : String", "- email : String {unique}",
    "- motDePasse : String {haché, bcrypt}", "- role : RoleMairie", "- fonction : String [0..1]", "- commune : String", "- actif : Boolean"],
    ["+ seConnecter(email, motDePasse) : Jeton"], w=330)
p.classe("dos", X[1], 100, "Dossier", [
    "- id : UUID {PK}", "- referenceGuichet : String {unique}", "- typeDocument : String",
    "- uinDemandeur : String", "- uinConcerne : String", "- qualiteDemandeur : QualiteDemandeur",
    "- motif : String", "- nbCopies : Integer", "- statut : StatutDossier",
    "- controle209 : JSON [0..1]", "- communeActe : Commune [0..1]",
    "- motifRejet : String [0..1]", "- recuLe : DateTime"],
    ["+ instruire()", "+ transmettre()", "+ rejeter(motif)", "+ renvoyer(motif)", "+ signer() : ActeDelivre"], w=340)
p.classe("piece", X[2], 100, "PieceJustificative", [
    "- id : UUID {PK}", "- nom : String", "- typeMime : String", "- url : String  (au guichet)",
    "- empreinte : String {SHA-256}"], ["+ verifierEmpreinte() : Boolean"], w=330)
p.classe("hist", X[2], 330, "HistoriqueDossier", [
    "- id : UUID {PK}", "- action : String", "- commentaire : String [0..1]", "- creeLe : DateTime"],
    [], w=330)
p.classe("acte", X[1], 560, "ActeDelivre", [
    "- id : UUID {PK}", "- typeVc : String", "- credentialId : String", "- vcJsonld : JSON",
    "- vcJwt : String", "- indexStatut : Integer {unique}", "- delivreLe : DateTime",
    "- statut : StatutActe", "- revoqueLe : DateTime [0..1]", "- motifRevocation : String [0..1]", "- revoquePar : UUID [0..1]"],
    ["+ revoquer(motif)", "+ retablir()"], w=340)
p.classe("evt", X[2], 560, "EvenementSortant", [
    "- id : UUID {PK}", "- type : TypeEvenement", "- charge : JSON", "- tentatives : Integer",
    "- prochainEssai : DateTime", "- envoyeLe : DateTime [0..1]", "- abandonneLe : DateTime [0..1]",
    "- derniereErreur : String [0..1]"],
    ["+ envoyer()  {signé HMAC, rejoué jusqu'à accusé}", "+ relancer()  {administrateur}"], w=330, stereo="file d'envoi — outbox")
p.classe("repris", X[2], 880, "ActeRepris", [
    "- indexStatut : Integer {PK, < 65 536}", "   → position dans ListeEtatMairie", "- credentialId : String {unique}", "- typeVc : String",
    "- delivreLe : DateTime", "- statut : StatutActe", "- revoqueLe, motifRevocation"],
    ["+ revoquer(motif)", "+ retablir()"], w=330, stereo="signé par le guichet avant le lot 4 — sans contenu")
p.classe("liste", X[0], 560, "ListeEtatMairie", [
    "- taille : Integer = 131 072", "- listeEncodee : String", "- signataire : did:web:…:mairie-conakry"],
    ["+ encoder(positions)", "+ lireBit(position) : Boolean"], w=330, stereo="dérivée, signée par la mairie")
p.classe("cle", X[0], 820, "CleMairie", [
    "- did : did:web:gudustech.com:mairie-conakry", "- algorithme : Ed25519", "- source : SSI_MAIRIE_CLE"],
    ["+ signer(document) : Preuve"], w=330, stereo="configuration — secret de la mairie")

p.classe("commune", X[0], 950, "Commune", [
    "- id : Integer {PK}", "- nom : String", "- type : URBAINE | RURALE",
    "- prefecture : String", "- region : String", "- mairie : Mairie [0..1]"],
    [], w=330, stereo="référentiel territorial — 8 régions, 34 préfectures")
p.classe("ind", X[3], 100, "Individu", ["- uin : String {unique}", "- nom, prenom, dateNaissance",
    "- filiation : Filiation[*]"], [], famille="externe", stereo="externe — registre national", w=330)
p.classe("dmd", X[3], 290, "Demande", ["- numeroSuivi : String {unique}", "- statut : StatutDemande"],
    [], famille="externe", stereo="externe — guichet", w=330)

p.enum("e_role", X[3], 480, "RoleMairie", ["AGENT_ETAT_CIVIL", "OFFICIER_ETAT_CIVIL", "ADMIN_MAIRIE"], w=200)
p.enum("e_stat", X[3] + 220, 480, "StatutDossier", ["RECU", "EN_INSTRUCTION", "A_SIGNER", "SIGNE", "DELIVRE", "REJETE"], w=180)
p.enum("e_qual", X[3], 640, "QualiteDemandeur", ["INTERESSE", "ASCENDANT", "DESCENDANT", "CONJOINT", "TUTEUR"], w=200)
p.enum("e_acte", X[3] + 220, 640, "StatutActe", ["VALIDE", "REVOQUE"], w=180)
p.enum("e_evt", X[3], 800, "TypeEvenement", ["RECU", "EN_INSTRUCTION", "A_SIGNER", "DELIVRE", "REJETE", "REVOQUE", "RETABLI"], w=200)

p.lien("dos", "piece", "", "compo", M, m_a="1", m_b="0..*")
p.lien("dos", "hist", "", "compo", M, m_a="1", m_b="0..*", points=[(760, 290), (760, 400)])
p.lien("agent", "hist", "auteur", "assoc", M, m_a="0..1", m_b="0..*", points=[(205, 86), (1155, 86), (1155, 380)], pos=0.1)
p.lien("agent", "mairie", "", "nav", M, m_a="0..*", m_b="1")
p.lien("commune", "mairie", "ressort", "nav", M, m_a="0..*", m_b="0..1", points=[(390, 1110), (390, 1150), (205, 1150)])
p.lien("dos", "commune", "commune où l\'acte a été dressé", "nav", M, m_a="0..*", m_b="0..1",
       points=[(600, 1000), (600, 1030), (390, 1030)], pos=-0.3)
p.lien("dos", "acte", "délivre", "compo", M, m_a="1", m_b="0..1")
p.lien("dos", "evt", "", "compo", M, m_a="1", m_b="0..*", points=[(700, 520), (965, 520)])
p.lien("acte", "agent", "établi par", "nav", M, m_a="0..*", m_b="1", points=[(390, 600), (390, 220)], pos=0.2)
p.lien("acte", "agent", "signé par (officier)", "nav", M, m_a="0..*", m_b="1", points=[(405, 650), (405, 260)], pos=0.15, dy=14)
p.lien("acte", "liste", "position", "nav", M, m_a="0..*", m_b="1")
p.lien("liste", "cle", "signée par", "nav", M)
p.lien("acte", "cle", "signé par", "nav", M, points=[(590, 870)])
p.lien("dos", "ind", "par UIN — sans copie", "logique", R, points=[(1160, 240), (1160, 150)], pos=-0.1)
p.lien("dos", "dmd", "referenceGuichet", "logique", A, points=[(1170, 300), (1170, 330)], pos=-0.2)
p.note(40, 1110, 1500, 120,
       "<b>À lire</b><br>• Pointillé long : lien sans clé étrangère, entre deux autorités. La mairie ne recopie ni l'identité, ni la filiation : "
       "elle les lit au registre à l'instruction, et elles n'existent ensuite QUE dans l'acte signé.<br>"
       "• Les pièces restent au guichet : la mairie en garde l'adresse et l'empreinte.<br>"
       "• ActeDelivre est lié deux fois à AgentMairie : l'agent qui a établi et l'officier qui a signé — les deux sont inscrits dans l'attestation (vocabulaire v3).<br>"
       "• ActeRepris : les actes que le guichet avait signés au nom de la mairie — une position et un état, pour que leur révocation reste lisible.<br>"
       "• Mairie et Commune : le référentiel territorial (région → préfecture → commune). Une mairie ne délivre copie que des actes dressés dans une commune de son ressort.")
pages.append(p)

# ═══════════════════════════════════════════ 4. Séquence — délivrance
p = Page("4 · Séquence — délivrance", 1900, 1260)
p.titre("Séquence — délivrance d'une copie d'acte de naissance, de bout en bout",
        "Le guichet transmet ; la mairie instruit et signe ; le guichet vérifie ce qu'elle a signé avant de l'accepter.")
cx = {"cit": 130, "gui": 430, "mai": 760, "reg": 1060, "agt": 1360, "off": 1660}
H = 1220
p.participant("p1", cx["cit"], "Citoyen", "acteur", H)
p.participant("p2", cx["gui"], "Guichet<br><font style='font-size:10px'>demandes-service</font>", "guichet", H)
p.participant("p3", cx["mai"], "Mairie<br><font style='font-size:10px'>mairie-service</font>", "mairie", H)
p.participant("p4", cx["reg"], "Registre national", "registre", H)
p.participant("p5", cx["agt"], "Agent d'état civil", "acteur", H)
p.participant("p6", cx["off"], "Officier de l'état civil", "acteur", H)
y = 180
def m(a, b, t, r=False, c="#1F3A8A"):
    global y
    p.msg(cx[a], cx[b], y, t, r, c); y += 48


def n(centre, largeur, hauteur, texte):
    """Une note de séquence, suivie d'un écart suffisant pour que le libellé
    du message suivant — posé AU-DESSUS de sa flèche — ne la chevauche pas."""
    global y
    p.note(cx[centre] - largeur // 2, y - 14, largeur, hauteur, texte)
    y += hauteur + 30
m("cit", "gui", "1 · déposer : personne concernée (UIN) + qualité (art. 209)")
n("gui", 300, 38, "2 · consentement au partage avec la MAIRIE contrôlé")
m("gui", "mai", "3 · POST /api/mairie/dossiers — HMAC, idempotent", c="#5B2A8A")
m("mai", "gui", "4 · 201 — dossier RECU", True, "#5B2A8A")
m("gui", "cit", "5 · « transmise à la mairie »", True)
m("agt", "mai", "6 · ouvrir le dossier", c="#5B2A8A")
m("mai", "reg", "7 · identité + filiation de la personne concernée", c="#0F7A55")
m("reg", "mai", "8 · mentions d'état civil, filiation", True, "#0F7A55")
n("mai", 340, 38, "9 · contrôle de l'art. 209 → confirmé / à vérifier / non fondé")
m("mai", "agt", "10 · dossier + résultat du contrôle", True, "#5B2A8A")
m("mai", "gui", "10 bis · lire une pièce · HMAC — rendue seulement si son empreinte est inchangée", c="#5B2A8A")
m("agt", "mai", "11 · transmettre pour signature → A_SIGNER", c="#5B2A8A")
m("off", "mai", "12 · signer", c="#5B2A8A")
n("mai", 660, 70, "13 · refus si l'officier a instruit le dossier ; réserve une position de révocation ; signe l'acte sous la clé "
       "de la mairie avec établi_par et délivré_par ; enregistre l'acte ET l'événement dans une même transaction → SIGNE")
m("mai", "gui", "14 · POST …/partenaires/mairie/evenements — DELIVRE + acte · HMAC", c="#5B2A8A")
n("gui", 380, 70, "15 · vérifie le HMAC, puis les signatures JSON-LD et JWT, l'émetteur, la personne concernée ; enregistre l'attestation — sinon 422")
m("gui", "mai", "16 · 200 — accusé de réception → DELIVRE", True, "#5B2A8A")
m("gui", "cit", "17 · acte disponible dans l'espace et le portefeuille", True)
p.texte(40, H - 20, 1780, 30, "Si l'étape 14 échoue, l'événement reste en file et est rejoué jusqu'à l'étape 16 ; la référence du guichet rend chaque "
        "rejeu sans effet double. Refus définitif (422) : l'événement est abandonné, l'administrateur le relance.", 11)
pages.append(p)

# ═══════════════════════════════════════════ 5. Séquence — article 209
p = Page("5 · Séquence — contrôle de l'art. 209", 1500, 940)
p.titre("Séquence — contrôle de la qualité du demandeur (Code civil, art. 209)",
        "Exemple : un parent demande l'acte de son enfant. Le système qualifie le lien ; l'agent décide.")
cx = {"agt": 200, "mai": 640, "reg": 1100}
H = 900
p.participant("p1", cx["agt"], "Agent d'état civil", "acteur", H)
p.participant("p2", cx["mai"], "Mairie<br><font style='font-size:10px'>mairie-service</font>", "mairie", H)
p.participant("p3", cx["reg"], "Registre national", "registre", H)
y = 180
m("agt", "mai", "1 · ouvrir le dossier — qualité déclarée : ASCENDANT", c="#5B2A8A")
m("mai", "reg", "2 · GET /identite/{uin_concerne}", c="#0F7A55")
m("reg", "mai", "3 · filiation : PERE, MERE — numéro d'identification si saisi", True, "#0F7A55")
n("mai", 460, 44, "4 · comparer l'UIN du demandeur aux numéros du père et de la mère — puis de leurs parents (2e degré)")
fy = y
p.fragment(80, fy, 1320, 250, "alt",
           [(fy, "l'UIN du demandeur figure parmi les parents ou grands-parents"),
            (fy + 84, "aucun lien établi jusqu'au 2e degré (numéro non saisi, ou autre personne)"),
            (fy + 168, "la personne concernée ou le demandeur n'est pas enrôlé")])
y = fy + 44; m("mai", "agt", "5 · CONFIRMÉ — lien et degré, sans aucun nom", True, "#0F7A55")
y = fy + 128; m("mai", "agt", "6 · À VÉRIFIER — pièce exigée ; transmission seulement avec justification écrite", True, "#8A550C")
y = fy + 212; m("mai", "agt", "7 · NON FONDÉ — ne se transmet pas : le dossier se rejette", True, "#C62C3A")
y = fy + 280
m("agt", "mai", "8 · décision : transmettre ou rejeter — consignée avec le résultat du contrôle", c="#5B2A8A")
p.texte(40, H - 60, 1400, 50,
        "CONJOINT et TUTEUR aboutissent toujours à « à vérifier » : le registre ne tient ni les mariages ni les tutelles. "
        "La preuve est alors une pièce, examinée par l'agent.", 11)
pages.append(p)

# ═══════════════════════════════════════════ 6. Séquence — révocation
p = Page("6 · Séquence — révocation et vérification", 1900, 1000)
p.titre("Séquence — révocation par la mairie, puis vérification par un tiers",
        "Le vérificateur ne contacte ni le guichet ni la mairie pour vérifier la signature ; il lit seulement la liste publiée.")
cx = {"off": 130, "mai": 470, "gui": 810, "ver": 1180, "did": 1600}
H = 960
p.participant("p1", cx["off"], "Officier de l'état civil", "acteur", H)
p.participant("p2", cx["mai"], "Mairie<br><font style='font-size:10px'>mairie-service</font>", "mairie", H)
p.participant("p3", cx["gui"], "Guichet", "guichet", H)
p.participant("p4", cx["ver"], "Vérificateur tiers<br><font style='font-size:10px'>Inji Verify</font>", "public", H)
p.participant("p5", cx["did"], "gudustech.com<br><font style='font-size:10px'>did:web</font>", "public", H)
y = 180
m("off", "mai", "1 · révoquer l'acte — motif obligatoire", c="#5B2A8A")
n("mai", 340, 40, "2 · bit à 1 ; liste re-signée par LA MAIRIE")
m("mai", "gui", "3 · événement REVOQUE · HMAC", c="#5B2A8A")
n("gui", 320, 40, "4 · marque l'attestation ; informe le citoyen")
m("ver", "did", "5 · résoudre did:web:gudustech.com:mairie-conakry", c="#5B6478")
m("did", "ver", "6 · clé publique de la mairie", True, "#5B6478")
n("ver", 300, 36, "7 · signature de l'acte : valide")
m("ver", "mai", "8 · GET /mairie/statut/1", c="#5B6478")
m("mai", "ver", "9 · liste signée par la mairie", True, "#5B6478")
n("ver", 580, 56, "10 · la liste est-elle signée par l'émetteur de l'acte ? oui → bit à la position de l'acte = 1 → REFUSÉ. "
       "Une liste signée par une autre clé serait ignorée.")
p.texte(40, H - 40, 1800, 30, "La liste de l'État n'est pas modifiée : une mairie révoque ses actes, et rien d'autre.", 11)
pages.append(p)

# ═══════════════════════════════════════════ 7. Diagrammes d'états
p = Page("7 · Diagrammes d'états", 1700, 800)
p.titre("Diagrammes d'états — le dossier, puis l'acte délivré",
        "Révoquer un acte ne rouvre pas son dossier : les deux cycles sont distincts.")
p.zone(30, 80, 1640, 440, "Dossier", "mairie", pointille=False)
p.initial("i1", 60, 250)
p.etat("s_recu", 130, 237, "RECU")
p.etat("s_inst", 380, 237, "EN_INSTRUCTION")
p.etat("s_sign", 680, 237, "A_SIGNER")
p.etat("s_signe", 980, 237, "SIGNE")
p.etat("s_deliv", 1260, 237, "DELIVRE", final=True)
p.etat("s_rej", 530, 420, "REJETE", final=True)
p.final("f1", 1470, 248)
p.final("f2", 760, 431)
p.lien("i1", "s_recu", "reçu du guichet", "transition", "#1A1F36", pos=0, dy=-14)
p.lien("s_recu", "s_inst", "agent : ouvrir", "transition", "#1A1F36", dy=-14)
p.lien("s_inst", "s_sign", "agent : transmettre", "transition", "#1A1F36", dy=-14)
p.lien("s_sign", "s_signe", "officier : signer<br>[officier ≠ instructeur]", "transition", "#1A1F36", dy=-20)
p.lien("s_signe", "s_deliv", "guichet : accusé", "transition", "#1A1F36", dy=-14)
p.lien("s_deliv", "f1", "", "transition", "#1A1F36")
p.lien("s_sign", "s_inst", "officier : renvoyer (motif)", "transition", "#1A1F36",
       points=[(765, 180), (465, 180)], dy=-12)
p.lien("s_inst", "s_rej", "agent : rejeter (motif)", "transition", "#C62C3A", points=[(465, 445)], dy=12)
p.lien("s_sign", "s_rej", "officier : rejeter (motif)", "transition", "#C62C3A", points=[(765, 380), (615, 380)], dy=-12)
p.lien("s_rej", "f2", "", "transition", "#1A1F36")
p.texte(1000, 300, 640, 80, "Si le guichet est injoignable, le dossier reste SIGNE et l'événement est rejoué ; "
        "il ne passe en DELIVRE qu'à l'accusé de réception. Refusé définitivement, l'événement est abandonné "
        "jusqu'à sa relance par l'administrateur.", 11)

p.zone(30, 560, 1640, 200, "Acte délivré", "mairie", pointille=False)
p.initial("i2", 60, 649)
p.etat("a_val", 200, 636, "VALIDE")
p.etat("a_rev", 700, 636, "REVOQUE")
p.lien("i2", "a_val", "émis à la signature", "transition", "#1A1F36", dy=-14)
p.lien("a_val", "a_rev", "officier : révoquer (motif) / bit à 1", "transition", "#C62C3A", points=[(535, 640)], dy=-14)
p.lien("a_rev", "a_val", "officier : rétablir (motif) / bit à 0", "transition", "#0F7A55", points=[(785, 720), (285, 720)], dy=12)
p.texte(1000, 640, 640, 60, "Aucun état final : un acte révoqué peut être rétabli. La révocation publie qu'un document "
        "ne vaut plus ; elle ne détruit rien.", 11)
pages.append(p)

xml = ('<mxfile host="app.diagrams.net" type="device" version="24.7.17" agent="Etude plateforme mairie">\n'
       + "".join(pg.xml(f"mairie-{i}") for i, pg in enumerate(pages, 1)) + "</mxfile>\n")
open(SORTIE, "w").write(xml)
print("écrit :", SORTIE)
for pg in pages:
    print(" ", pg.nom)
