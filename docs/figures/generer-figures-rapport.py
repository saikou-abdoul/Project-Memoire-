#!/usr/bin/env python3
"""
Figures du « Rapport d'intégration » — dessinées directement en PNG.

Le générateur historique (generer-figures.py) produit du SVG, que Word ne
sait pas insérer et qu'aucun convertisseur n'est installé ici pour
rasteriser. Celui-ci dessine donc au pixel, à l'échelle 2 puis réduit :
c'est ce qui donne des traits et un texte lisses à l'impression.

Palette et conventions reprises du générateur historique, pour que les
figures d'un même mémoire se ressemblent.
"""
import os
from PIL import Image, ImageDraw, ImageFont

OUT = os.path.dirname(os.path.abspath(__file__))
S = 2                      # facteur de suréchantillonnage

F = "/System/Library/Fonts/Supplemental/Arial.ttf"
FB = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"

# (remplissage, trait, texte)
P = {
    "gray":   ("#F1EFE8", "#5F5E5A", "#2C2C2A"),
    "teal":   ("#E1F5EE", "#0F6E56", "#04342C"),
    "coral":  ("#FAECE7", "#993C1D", "#4A1B0C"),
    "purple": ("#EEEDFE", "#534AB7", "#26215C"),
    "blue":   ("#E6F1FB", "#185FA5", "#042C53"),
    "amber":  ("#FAEEDA", "#854F0B", "#412402"),
    "green":  ("#EAF3DE", "#3B6D11", "#173404"),
}
ENCRE = "#2C2C2A"
DISCRET = "#5F5E5A"


class Toile:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.img = Image.new("RGB", (w * S, h * S), "white")
        self.d = ImageDraw.Draw(self.img)
        self._fontes = {}

    def fonte(self, taille, gras=False):
        cle = (taille, gras)
        if cle not in self._fontes:
            self._fontes[cle] = ImageFont.truetype(FB if gras else F, int(taille * S))
        return self._fontes[cle]

    def texte(self, x, y, s, taille=12, gras=False, ancre="mm", couleur=ENCRE):
        self.d.text((x * S, y * S), s, font=self.fonte(taille, gras),
                    fill=couleur, anchor=ancre)

    def boite(self, x, y, w, h, lignes, couleur="gray", taille=12, r=5):
        f, t, c = P[couleur]
        self.d.rounded_rectangle([x * S, y * S, (x + w) * S, (y + h) * S],
                                 radius=r * S, fill=f, outline=t, width=int(1.6 * S))
        n = len(lignes)
        pas = taille + 4
        y0 = y + h / 2 - (n - 1) * pas / 2
        for i, ligne in enumerate(lignes):
            self.texte(x + w / 2, y0 + i * pas, ligne,
                       taille if i == 0 else taille - 1.5, i == 0, couleur=c)

    def bandeau(self, x, y, w, h, titre, couleur):
        f, t, _ = P[couleur]
        self.d.rounded_rectangle([x * S, y * S, (x + w) * S, (y + h) * S],
                                 radius=5 * S, fill=t, outline=t)
        self.texte(x + w / 2, y + h / 2, titre, 11.5, True, couleur="#FFFFFF")

    def trait(self, x1, y1, x2, y2, pointille=False, couleur=ENCRE, ep=1.4):
        if not pointille:
            self.d.line([x1 * S, y1 * S, x2 * S, y2 * S], fill=couleur, width=int(ep * S))
            return
        dx, dy = x2 - x1, y2 - y1
        long = max(1e-6, (dx * dx + dy * dy) ** 0.5)
        ux, uy, pos = dx / long, dy / long, 0.0
        while pos < long:
            fin = min(pos + 6, long)
            self.d.line([(x1 + ux * pos) * S, (y1 + uy * pos) * S,
                         (x1 + ux * fin) * S, (y1 + uy * fin) * S],
                        fill=couleur, width=int(ep * S))
            pos += 10

    def fleche(self, x1, y1, x2, y2, pointille=False, couleur=ENCRE):
        self.trait(x1, y1, x2, y2, pointille, couleur)
        dx, dy = x2 - x1, y2 - y1
        long = max(1e-6, (dx * dx + dy * dy) ** 0.5)
        ux, uy = dx / long, dy / long
        px, py = -uy, ux
        p = [((x2) * S, (y2) * S),
             ((x2 - ux * 9 + px * 4) * S, (y2 - uy * 9 + py * 4) * S),
             ((x2 - ux * 9 - px * 4) * S, (y2 - uy * 9 - py * 4) * S)]
        self.d.polygon(p, fill=couleur)

    def ellipse(self, cx, cy, rx, ry, lignes, couleur="purple", taille=12.5):
        f, t, c = P[couleur]
        self.d.ellipse([(cx - rx) * S, (cy - ry) * S, (cx + rx) * S, (cy + ry) * S],
                       fill=f, outline=t, width=int(1.5 * S))
        pas = taille + 3
        y0 = cy - (len(lignes) - 1) * pas / 2
        for i, ligne in enumerate(lignes):
            self.texte(cx, y0 + i * pas, ligne, taille, couleur=c)

    def acteur(self, cx, cy, libelle):
        """Le bonhomme UML, dessiné plutôt qu'importé : aucune police ne le
        rend correctement à l'impression."""
        c = ENCRE
        w = int(1.5 * S)
        self.d.ellipse([(cx - 11) * S, (cy - 43) * S, (cx + 11) * S, (cy - 21) * S],
                       outline=c, width=w)
        self.d.line([cx * S, (cy - 21) * S, cx * S, (cy + 4) * S], fill=c, width=w)
        self.d.line([(cx - 17) * S, (cy - 12) * S, (cx + 17) * S, (cy - 12) * S], fill=c, width=w)
        self.d.line([cx * S, (cy + 4) * S, (cx - 14) * S, (cy + 26) * S], fill=c, width=w)
        self.d.line([cx * S, (cy + 4) * S, (cx + 14) * S, (cy + 26) * S], fill=c, width=w)
        for i, ligne in enumerate(libelle if isinstance(libelle, list) else [libelle]):
            self.texte(cx, cy + 44 + i * 15, ligne, 12.5, True)

    def legende(self, texte):
        self.texte(30, self.h - 22, texte, 12.5, True, ancre="lm")

    def enregistrer(self, nom):
        chemin = os.path.join(OUT, nom)
        self.img.resize((self.w, self.h), Image.LANCZOS).save(chemin)
        print("écrit :", nom)


# ═══════════════════════════════════════════════════════════════
# Utilitaire : diagramme de séquence
# ═══════════════════════════════════════════════════════════════
def x2_gt(xs, de, vers):
    return xs[vers] > xs[de]


def sequence(nom, titre, acteurs, echanges, largeur=1000, marge_haut=110):
    """acteurs : [(lignes, couleur)] ; échanges : (de, vers, texte, pointillé)."""
    n = len(acteurs)
    pas_v = 46
    h = marge_haut + len(echanges) * pas_v + 78
    t = Toile(largeur, h)

    bw = min(168, (largeur - 60) / n - 16)
    xs = []
    for i, (lignes, couleur) in enumerate(acteurs):
        cx = 40 + bw / 2 + i * ((largeur - 80 - bw) / max(1, n - 1))
        xs.append(cx)
        t.boite(cx - bw / 2, 34, bw, 52, lignes, couleur, taille=12)
        # ligne de vie
        t.trait(cx, 86, cx, h - 56, pointille=True, couleur="#9A9A96", ep=1.1)

    y = marge_haut + 8
    police = t.fonte(11.5)
    for i, (de, vers, texte, pointille) in enumerate(echanges):
        etiquette = f"{i + 1}. {texte}"
        largeur_txt = t.d.textlength(etiquette, font=police) / S

        if de == vers:
            # Un acteur qui s'adresse à lui-même : une boucle sur le côté, et
            # non une flèche horizontale, qui se lirait comme un échange avec
            # le voisin de droite.
            cx = xs[de]
            # Du côté où il reste de la place : sur la dernière ligne de vie,
            # une boucle à droite pousserait le libellé hors de la page.
            sens = -1 if cx + 34 + largeur_txt > largeur - 24 else 1
            t.trait(cx, y - 9, cx + 26 * sens, y - 9)
            t.trait(cx + 26 * sens, y - 9, cx + 26 * sens, y + 7)
            t.fleche(cx + 26 * sens, y + 7, cx + 3 * sens, y + 7)
            t.texte(cx + 34 * sens, y - 1, etiquette, 11.5,
                    ancre="lm" if sens > 0 else "rm")
            y += pas_v
            continue

        sens = 1 if x2_gt(xs, de, vers) else -1
        x1, x2 = xs[de], xs[vers]
        t.fleche(x1 + 4 * sens, y, x2 - 8 * sens, y, pointille)
        # Le libellé se centre sur la flèche, mais jamais au point de sortir
        # de la page : on le ramène dans les marges le cas échéant.
        cx = min(max((x1 + x2) / 2, 34 + largeur_txt / 2),
                 largeur - 34 - largeur_txt / 2)
        t.texte(cx, y - 12, etiquette, 11.5, False)
        y += pas_v

    t.legende(titre)
    t.enregistrer(nom)


# ─────────────────────────── L'authentification par e-Signet
def fig_esignet(nom="figure-r1-sequence-esignet.png",
                titre="Figure 1 — L'authentification nationale par e-Signet"):
    sequence(
        nom,
        titre,
        [(["Citoyen"], "gray"),
         (["Navigateur"], "blue"),
         (["Guichet Unique", "auth-service"], "teal"),
         (["e-Signet", "1.8.0"], "purple"),
         (["Registre", "national"], "amber")],
        [(0, 1, "choisit « identité nationale »", False),
         (1, 2, "GET /api/auth/esignet/url", False),
         (2, 1, "URL d'autorisation signée (state, nonce)", True),
         (1, 3, "GET /authorize + claims demandés", False),
         (3, 0, "écran : saisie de l'UIN, puis de l'OTP", False),
         (0, 3, "UIN + code reçu par courriel", False),
         (3, 4, "POST /kyc-auth — l'OTP est vérifié à la source", False),
         (4, 3, "identité confirmée", True),
         (3, 0, "écran de consentement", False),
         (0, 3, "attributs consentis", False),
         (3, 1, "redirection + code d'autorisation", True),
         (1, 2, "GET /esignet/callback?code=…", False),
         (2, 3, "POST /token — assertion signée (private_key_jwt)", False),
         (3, 2, "id_token + access_token", True),
         (2, 3, "GET /userinfo", False),
         (3, 2, "attributs + pseudonyme sectoriel (PSUT)", True),
         (2, 0, "session ouverte, portefeuille initialisé", True)],
        largeur=1040)


# ─────────────────────────── L'émission OpenID4VCI
def fig_emission():
    sequence(
        "figure-r2-emission-oid4vci.png",
        "Figure 2 — L'émission d'une attestation dans le portefeuille (OpenID4VCI)",
        [(["Citoyen"], "gray"),
         (["Portefeuille", "Inji Web / Empe"], "purple"),
         (["Guichet Unique", "émetteur OID4VCI"], "teal"),
         (["Veramo", "clé de l'État"], "green")],
        [(0, 2, "demande une copie de son attestation", False),
         (2, 0, "code QR : offre pré-autorisée", True),
         (0, 1, "scanne le code", False),
         (1, 2, "GET /.well-known/openid-credential-issuer", False),
         (2, 1, "métadonnées : types, formats, point de jeton", True),
         (1, 2, "POST /mobile/token (pre-authorized_code)", False),
         (2, 1, "access_token + c_nonce", True),
         (1, 1, "signe une preuve de possession sur le c_nonce", False),
         (1, 2, "POST /credential + preuve", False),
         (2, 3, "vérifie la preuve, puis fait signer", False),
         (3, 2, "attestation signée pour le DID du portefeuille", True),
         (2, 1, "credential (jwt_vc_json)", True),
         (1, 0, "attestation conservée dans le portefeuille", True)],
        largeur=940)


# ─────────────────────────── La vérification OpenID4VP
def fig_verification():
    sequence(
        "figure-r3-verification-oid4vp.png",
        "Figure 3 — La vérification d'une attestation par un tiers (OpenID4VP)",
        [(["Vérificateur", "banque, employeur"], "coral"),
         (["Citoyen"], "gray"),
         (["Portefeuille"], "purple"),
         (["Guichet Unique", "vérificateur"], "teal")],
        [(0, 3, "ouvre une session de vérification", False),
         (3, 0, "code QR : openid4vp:// + request_uri", True),
         (1, 2, "scanne le code", False),
         (2, 3, "GET /verification/:id/demande", False),
         (3, 2, "objet de demande signé (JAR) : champs réclamés", True),
         (2, 1, "écran : qui demande, quoi — accord ou refus", False),
         (1, 2, "accepte de présenter", False),
         (2, 2, "signe une présentation liée au nonce", False),
         (2, 3, "POST /verification/:id/reponse (direct_post)", False),
         (3, 3, "contrôle les cinq conditions", False),
         (3, 0, "verdict : accepté ou refusé", True)],
        largeur=960)


# ─────────────────────────── L'architecture déployée
def fig_architecture(nom="figure-r4-architecture.png",
                     titre="Figure 4 — L'architecture déployée"):
    W, H = 1040, 720
    t = Toile(W, H)

    def etage(y, h, titre):
        t.d.rounded_rectangle([30 * S, y * S, (W - 30) * S, (y + h) * S],
                              radius=6 * S, outline="#B4B2A9", width=int(1.4 * S))
        t.texte(46, y + 17, titre, 12, True, ancre="lm", couleur=DISCRET)

    etage(28, 74, "Présentation")
    t.boite(390, 46, 260, 44, ["Interface React", "navigateur du citoyen"], "purple", 12)

    etage(120, 74, "Passerelle")
    t.boite(390, 138, 260, 44, ["api-gateway · port 3000", "CORS, limitation de débit"], "teal", 12)

    etage(212, 96, "Services métier")
    for i, (lib, port) in enumerate([("auth-service", "3001"), ("demandes-service", "3002"),
                                     ("notification-service", "3003")]):
        t.boite(60 + i * 320, 240, 280, 54, [lib, f"port {port}"], "teal", 12)

    etage(326, 88, "Données")
    t.boite(150, 350, 300, 50, ["PostgreSQL · port 5433", "guichet_unique"], "amber", 12)
    t.boite(590, 350, 300, 50, ["Redis · port 6379", "sessions, nonces"], "amber", 12)

    etage(432, 96, "Autorité d'identité — autre ressort")
    t.boite(150, 458, 300, 56, ["registre-national · 3005", "Python · base propre 5436"], "green", 12)
    t.boite(590, 458, 300, 56, ["e-Signet 1.8.0 · port 8088", "fournisseur OIDC"], "purple", 12)

    etage(546, 96, "Écosystème SSI (hors plateforme)")
    # « nom » est le paramètre de la fonction : le réutiliser ici l'écrasait,
    # et le fichier finissait par s'appeler « Inji Verify 0.18 ».
    for i, (lib, det) in enumerate([("Inji Web 0.16", "portefeuille navigateur"),
                                    ("Mimoto 0.21", "dorsal du portefeuille"),
                                    ("Empe Wallet", "portefeuille mobile"),
                                    ("Inji Verify 0.18", "vérificateur tiers")]):
        t.boite(52 + i * 232, 572, 208, 54, [lib, det], "coral", 11.5)

    for y1, y2 in ((90, 138), (182, 240), (294, 350)):
        t.fleche(W / 2, y1, W / 2, y2)

    # Deux liaisons distinctes vers l'étage d'identité, et il importe de ne
    # pas les confondre : l'authentification passe par e-Signet en OIDC,
    # l'état civil se lit au registre en REST, authentifié par clé de service.
    t.trait(520, 400, 520, 430, pointille=True, couleur=DISCRET)
    t.trait(300, 430, 740, 430, pointille=True, couleur=DISCRET)
    t.fleche(300, 430, 300, 456, couleur=DISCRET)
    t.fleche(740, 430, 740, 456, couleur=DISCRET)
    t.texte(294, 444, "REST", 11, couleur=DISCRET, ancre="rm")
    t.texte(748, 444, "OIDC", 11, couleur=DISCRET, ancre="lm")

    t.trait(980, 267, 1000, 267, pointille=True, couleur=DISCRET)
    t.trait(1000, 267, 1000, 599, pointille=True, couleur=DISCRET)
    t.fleche(1000, 599, 962, 599, couleur=DISCRET)
    t.texte(994, 420, "OpenID4VCI", 11, couleur=DISCRET, ancre="rm")
    t.texte(994, 436, "OpenID4VP", 11, couleur=DISCRET, ancre="rm")

    t.legende(titre)
    t.enregistrer(nom)


for f in (fig_esignet, fig_emission, fig_verification, fig_architecture):
    f()

# ─────────────────────────── Les cas d'utilisation (figure 3.1)
# Redessinée pour y faire figurer BF11, la révocation : le besoin existait dans
# le système sans apparaître au diagramme, et un tableau qui annonce onze cas
# en face d'une figure qui en montre dix se remarque immédiatement.
def fig_cas_utilisation():
    W, H = 1160, 900
    t = Toile(W, H)

    t.d.rounded_rectangle([280 * S, 40 * S, 900 * S, 830 * S], radius=6 * S,
                          outline="#5F5E5A", width=int(1.6 * S))
    t.texte(590, 64, "Plateforme Guichet Unique", 14, True)

    GX, DX = 430, 760          # centres des deux colonnes de cas
    RX, RY = 130, 34

    gauche = [
        (["BF1 · s'authentifier", "(compte plateforme)"], 118),
        (["BF2 · s'authentifier via", "le registre national"], 196),
        (["BF3 · gérer ses", "consentements"], 274),
        (["BF4 · déposer", "une demande"], 352),
        (["BF5 · suivre", "une demande"], 430),
        (["BF6 · consulter le", "journal des accès"], 508),
        (["BF7 · exporter", "une attestation"], 586),
        (["superviser", "la plateforme"], 700),
        (["BF11 · révoquer", "une attestation"], 778),
    ]
    droite = [
        (["BF8 · instruire", "une demande"], 196),
        (["BF9 · produire un", "document vérifiable"], 274),
        (["vérifier le", "consentement"], 400, "amber"),
        (["BF10 · vérifier", "une attestation"], 508),
    ]

    for lignes, y, *coul in gauche:
        t.ellipse(GX, y, RX, RY, lignes, coul[0] if coul else "purple")
    for lignes, y, *coul in droite:
        t.ellipse(DX, y, RX, RY, lignes, coul[0] if coul else "purple")

    # Acteurs
    t.acteur(130, 400, "Citoyen")
    t.acteur(130, 740, "Administrateur")
    t.acteur(1050, 180, ["Registre", "national"])
    t.acteur(1050, 400, "Agent")
    t.acteur(1050, 640, ["Vérificateur", "tiers"])

    for y in (118, 196, 274, 352, 430, 508, 586):
        t.trait(168, 400, GX - RX, y, couleur="#5F5E5A", ep=1.1)
    for y in (700, 778):
        t.trait(168, 740, GX - RX, y, couleur="#5F5E5A", ep=1.1)
    # BF2 rejoint le registre en passant AU-DESSUS de la colonne de droite :
    # en ligne droite, la liaison traversait l'ellipse BF8 et se lisait comme
    # un lien avec elle.
    t.trait(GX + RX, 190, 610, 120, couleur="#5F5E5A", ep=1.1)
    t.trait(610, 120, 1015, 150, couleur="#5F5E5A", ep=1.1)
    for y in (196, 274):
        t.trait(DX + RX, y, 1012, 400, couleur="#5F5E5A", ep=1.1)
    t.trait(DX + RX, 508, 1012, 640, couleur="#5F5E5A", ep=1.1)

    # « include » : le consentement se vérifie au dépôt comme à l'instruction.
    t.fleche(GX + RX, 360, DX - RX, 396, pointille=True)
    t.texte(600, 368, "«include»", 11, couleur=DISCRET)
    t.fleche(DX, 274 + RY, DX, 400 - RY, pointille=True)
    t.texte(DX + 14, 340, "«include»", 11, ancre="lm", couleur=DISCRET)

    t.legende("Figure 3.1 — Diagramme de cas d'utilisation")
    t.enregistrer("figure-3-1-cas-utilisation.png")


# ── Les mêmes schémas, pour le mémoire ────────────────────────
# Les figures 3.2 et 3.3 du chapitre 3 montraient encore le simulateur
# d'identité de MOSIP, remplacé depuis par le registre national. Elles sont
# régénérées ici avec leur légende de chapitre : une figure fausse dans un
# mémoire se remarque plus qu'une figure absente.
fig_esignet("figure-3-2-sequence-authentification.png",
            "Figure 3.2 — Diagramme de séquence de l'authentification nationale")
fig_architecture("figure-3-3-architecture.png",
                 "Figure 3.3 — Architecture logicielle en couches")

# Le diagramme de cas d'utilisation, avec BF11.
fig_cas_utilisation()
