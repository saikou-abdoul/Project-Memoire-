#!/usr/bin/env python3
"""Présentation du rapport d'état d'avancement — 17 diapositives, 16:9.

Construite sur le rapport « Guichet Unique – Identité nationale – SSI »
(Documents/Rapport_Guichet_Unique_SSI.docx), dont elle suit les quatre parties.

Identité visuelle tirée du logo de l'EC2LT : bleu nuit dominant, rouge en
accent, blanc. Le rouge est réservé à ce qui doit arrêter l'œil — numéros de
section, défauts, refus — faute de quoi il ne signale plus rien.

Deux rythmes alternent : des diapositives de section, sombres et presque
vides, qui annoncent chaque partie ; des diapositives de contenu, claires,
bâties sur des cartes. Le contraste tient lieu de sommaire.
"""
import os
from pptx import Presentation
from pptx.util import Inches as I, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE

DOCS = os.path.expanduser("~/Desktop/guichet-unique/docs")
FIG = os.path.join(DOCS, "figures")
SORTIE = os.path.join(DOCS, "Presentation_Guichet_Unique_SSI.pptx")

NUIT    = RGBColor(0x0F, 0x1B, 0x3D)   # fonds sombres, titres
MARINE  = RGBColor(0x1F, 0x3A, 0x8A)   # le bleu du logo
ROUGE   = RGBColor(0xC6, 0x2C, 0x3A)   # le rouge du logo, en accent seulement
VERT    = RGBColor(0x0F, 0x7A, 0x55)
AMBRE   = RGBColor(0x8A, 0x55, 0x0C)
ENCRE   = RGBColor(0x1A, 0x1F, 0x36)
GRIS    = RGBColor(0x5B, 0x64, 0x78)
BLANC   = RGBColor(0xFF, 0xFF, 0xFF)
PALE    = RGBColor(0xB9, 0xC6, 0xE8)   # texte secondaire sur fond sombre
NUIT_2  = RGBColor(0x18, 0x27, 0x52)   # cartes et cercles sur fond sombre
NUIT_3  = RGBColor(0x1E, 0x30, 0x62)
CIEL    = RGBColor(0xEE, 0xF2, 0xFA)
T_VERT  = RGBColor(0xE4, 0xF4, 0xEC)
T_ROUGE = RGBColor(0xFB, 0xEC, 0xEC)
T_AMBRE = RGBColor(0xFB, 0xF1, 0xE0)
T_BLEU  = RGBColor(0xD9, 0xE2, 0xF6)   # pilule sur carte CIEL

L, H = I(13.333), I(7.5)
M = I(0.75)
CW = L - 2 * M
PIED = "Guichet Unique  ·  Identité nationale  ·  SSI"

prs = Presentation()
prs.slide_width, prs.slide_height = L, H
VIDE = prs.slide_layouts[6]
SOMBRES = set()          # diapositives sans pied de page


# ── Primitives ─────────────────────────────────────────────────
def diapo(fond=None):
    s = prs.slides.add_slide(VIDE)
    if fond is not None:
        r = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, L, H)
        r.fill.solid(); r.fill.fore_color.rgb = fond
        r.line.fill.background(); r.shadow.inherit = False
        SOMBRES.add(len(prs.slides))
    return s


def zone(s, x, y, w, h, ancre=MSO_ANCHOR.TOP):
    tf = s.shapes.add_textbox(x, y, w, h).text_frame
    tf.word_wrap = True
    tf.vertical_anchor = ancre
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    return tf


def _run(p, txt, taille, couleur, gras, italique, police):
    r = p.add_run(); r.text = txt
    r.font.size = Pt(taille); r.font.bold = gras; r.font.italic = italique
    r.font.color.rgb = couleur; r.font.name = police
    return r


def par(tf, txt, taille, couleur=ENCRE, gras=False, espace=6,
        align=PP_ALIGN.LEFT, premier=False, italique=False, police="Calibri"):
    p = tf.paragraphs[0] if premier else tf.add_paragraph()
    p.alignment = align
    p.space_after = Pt(espace)
    _run(p, txt, taille, couleur, gras, italique, police)
    return p


def par2(tf, tete, suite, taille, couleur_tete=ENCRE, couleur=ENCRE, espace=6,
         premier=False):
    """Un paragraphe à attaque en gras : « Tête — suite »."""
    p = tf.paragraphs[0] if premier else tf.add_paragraph()
    p.space_after = Pt(espace)
    _run(p, tete, taille, couleur_tete, True, False, "Calibri")
    _run(p, "  " + suite, taille, couleur, False, False, "Calibri")
    return p


def forme(s, type_, x, y, w, h, couleur):
    f = s.shapes.add_shape(type_, x, y, w, h)
    f.fill.solid(); f.fill.fore_color.rgb = couleur
    f.line.fill.background(); f.shadow.inherit = False
    return f


def carte(s, x, y, w, h, teinte, rayon=0.07):
    c = forme(s, MSO_SHAPE.ROUNDED_RECTANGLE, x, y, w, h, teinte)
    c.adjustments[0] = rayon
    return c


def pastille(s, x, y, d, couleur, txt, taille=14, couleur_txt=BLANC):
    o = forme(s, MSO_SHAPE.OVAL, x, y, d, d, couleur)
    tf = o.text_frame
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    # Calibri n'a pas de glyphe « ✓ » ; Wingdings, livrée avec Office partout,
    # en dessine un sous le caractère « ü ».
    if txt == "✓":
        par(tf, "ü", taille + 3, couleur_txt, False, 0, PP_ALIGN.CENTER, True,
            police="Wingdings")
    else:
        par(tf, txt, taille, couleur_txt, True, 0, PP_ALIGN.CENTER, True)


def etiquette(s, x, y, txt, fond, couleur, w=None):
    """Petite pilule de catégorie, en capitales."""
    w = w or I(0.085 * len(txt) + 0.4)
    c = carte(s, x, y, w, I(0.3), fond, 0.5)
    tf = c.text_frame
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    par(tf, txt, 10, couleur, True, 0, PP_ALIGN.CENTER, True)


def entete(s, kicker, titre, taille=34):
    tf = zone(s, M, I(0.48), CW, I(1.2))
    par(tf, kicker.upper(), 12, ROUGE, True, 3, premier=True)
    par(tf, titre, taille, NUIT, True, 0)


def cercles(s, x, y, d):
    """Le motif des diapositives sombres : deux cercles concentriques, à peine
    plus clairs que le fond. Ils donnent de la profondeur sans rien dire."""
    forme(s, MSO_SHAPE.OVAL, x, y, d, d, NUIT_2)
    e = d * 0.62
    forme(s, MSO_SHAPE.OVAL, x + (d - e) / 2, y + (d - e) / 2, e, e, NUIT_3)


def notes(s, txt):
    s.notes_slide.notes_text_frame.text = txt


def section(num, titre, sous, phrase, note):
    s = diapo(NUIT)
    cercles(s, I(8.55), I(1.35), I(4.6))
    t = zone(s, M, I(1.15), I(7.6), I(1.9))
    par(t, num, 110, ROUGE, True, 0, premier=True)
    t = zone(s, M, I(3.2), I(7.9), I(1.8))
    par(t, titre, 42, BLANC, True, 4, premier=True)
    par(t, sous, 21, PALE, False, 0)
    t = zone(s, M, I(5.15), I(7.4), I(1.2))
    par(t, phrase, 16, PALE, False, 0, premier=True, italique=True)
    notes(s, note)
    return s


def pieds():
    for i, s in enumerate(prs.slides, start=1):
        if i in SOMBRES:
            continue
        t = zone(s, M, I(7.0), I(8), I(0.3))
        par(t, PIED, 10, GRIS, premier=True)
        t = zone(s, L - M - I(0.8), I(7.0), I(0.8), I(0.3))
        par(t, str(i), 10, GRIS, True, 0, PP_ALIGN.RIGHT, premier=True)


# ═══════════════════════════════════════════ 1. Titre
s = diapo(NUIT)
cercles(s, I(8.35), I(1.3), I(4.8))
# Le logo a un fond blanc : il se pose sur une tuile blanche, pas sur le bleu.
carte(s, M, I(0.6), I(2.3), I(1.5), BLANC, 0.1)
s.shapes.add_picture(os.path.join(FIG, "logo-ec2lt.png"), M + I(0.15), I(0.69),
                     width=I(2.0))
t = zone(s, M, I(2.5), I(8.6), I(2.6))
par(t, "RAPPORT D'ÉTAT D'AVANCEMENT  ·  MASTER II", 14, PALE, True, 14, premier=True)
par(t, "Guichet Unique", 48, BLANC, True, 0)
par(t, "Identité nationale · SSI", 48, BLANC, True, 8)
par(t, "Self-Sovereign Identity", 20, PALE, False, 0)
for x, tete, nom in ((M, "Présenté par", "Bah Saikou Abdoul Goudoussy"),
                     (M + I(4.1), "Sous la surveillance du", "Pr. Samuel OUYA")):
    t = zone(s, x, I(5.55), I(3.9), I(0.8))
    par(t, tete, 12, PALE, False, 2, premier=True)
    par(t, nom, 17, BLANC, True, 0)
t = zone(s, M, I(6.75), I(3), I(0.35))
par(t, "2025 – 2026", 12, PALE, True, 0, premier=True)
notes(s, "Je présente l'état d'avancement de mon travail : un guichet unique "
         "administratif adossé à une identité nationale, et une couche d'identité "
         "auto-souveraine qui permet au citoyen de détenir lui-même ses preuves. "
         "Quatre parties, comme dans le rapport, puis le planning restant.")


# ═══════════════════════════════════════════ 2. Problématique
s = diapo()
entete(s, "Problématique", "Prouver n'est pas consulter")
t = zone(s, M, I(1.72), CW, I(0.85))
par(t, "Permettre au citoyen de prouver son identité, de recevoir ses documents sous "
       "forme vérifiable, et de les présenter à un tiers — sans que l'État soit dans "
       "la boucle.", 17, ENCRE, False, 0, premier=True)

wc = (CW - I(0.4)) / 2
for i, (teinte, coul, etiq, mot, fait, effet) in enumerate([
    (T_ROUGE, ROUGE, "SYSTÈME CLASSIQUE", "Consulter",
     "Le vérificateur interroge le fichier central de l'État.",
     "L'État apprend à qui le citoyen montre ses papiers."),
    (T_VERT, VERT, "MODÈLE DE CE TRAVAIL", "Prouver",
     "Le vérificateur résout une clé publique et vérifie une signature.",
     "L'État ne l'apprend pas."),
]):
    x = M + i * (wc + I(0.4))
    carte(s, x, I(2.75), wc, I(2.55), teinte)
    t = zone(s, x + I(0.4), I(3.0), wc - I(0.8), I(2.2))
    par(t, etiq, 12, coul, True, 4, premier=True)
    par(t, mot, 32, NUIT, True, 8)
    par(t, fait, 15, ENCRE, False, 10)
    par(t, effet, 16, coul, True, 0)

carte(s, M, I(5.6), CW, I(1.05), NUIT)
t = zone(s, M + I(0.45), I(5.6), CW - I(0.9), I(1.05), MSO_ANCHOR.MIDDLE)
par(t, "La différence n'est pas technique, elle est politique.", 22, BLANC, True, 0,
    premier=True)
notes(s, "Tout le rapport repose sur cette distinction. Dans un système classique, "
         "prouver son identité, c'est laisser quelqu'un consulter un fichier — et "
         "l'État sait alors où chacun montre ses papiers. Ici, on vérifie une "
         "signature : l'État n'est plus dans la boucle. C'est un choix politique "
         "avant d'être un choix technique.")


# ═══════════════════════════════════════════ 3. Section 01
section("01", "Le socle d'identité", "Le registre national et e-Signet",
        "« Qui est cette personne ? » — une question qui relève de l'autorité de "
        "l'état civil, pas de la plateforme.",
        "Première partie : avant de délivrer quoi que ce soit, il faut savoir à qui "
        "l'on parle. Et cette question n'appartient pas au guichet.")


# ═══════════════════════════════════════════ 4. Registre et e-Signet
s = diapo()
entete(s, "01 · Le socle d'identité", "Un registre, un fournisseur d'identité")


def colonne(x, etiq, fond_etiq, coul_etiq, titre, sous, accroche, etapes, final=None):
    y0 = I(1.85)
    carte(s, x, y0, wc, I(4.8), CIEL)
    etiquette(s, x + I(0.4), y0 + I(0.3), etiq, fond_etiq, coul_etiq)
    t = zone(s, x + I(0.4), y0 + I(0.75), wc - I(0.8), I(0.9))
    par(t, titre, 24, NUIT, True, 0, premier=True)
    par(t, sous, 13, GRIS, False, 0)
    y = y0 + I(1.7)
    if accroche:
        t = zone(s, x + I(0.4), y, wc - I(0.8), I(0.45))
        par(t, accroche, 15, MARINE, True, 0, premier=True, italique=True)
        y += I(0.6)
    for n, (tete, desc) in enumerate(etapes, start=1):
        pastille(s, x + I(0.4), y + I(0.03), I(0.4), MARINE, str(n), 13)
        t = zone(s, x + I(0.98), y, wc - I(1.38), I(0.8))
        par(t, tete, 15, NUIT, True, 1, premier=True)
        par(t, desc, 12.5, ENCRE, False, 0)
        y += I(0.8)
    if final:
        t = zone(s, x + I(0.4), y + I(0.05), wc - I(0.8), I(0.4))
        par(t, final, 13, VERT, True, 0, premier=True)


colonne(M, "ÉCRIT POUR CE TRAVAIL", T_VERT, VERT, "Registre national",
        "Python · base propre · attribue l'identifiant", None,
        [("Capture et qualité",
          "Visage détecté (YuNet), netteté mesurée : une image floue est refusée."),
         ("Déduplication",
          "Comparaison SFace ; au-delà du seuil, litige — un agent tranche."),
         ("Identifiant national",
          "14 chiffres tirés au hasard, jamais dérivés de l'état civil.")],
        "Et la filiation : père et mère rattachés au registre.")
colonne(M + wc + I(0.4), "MOSIP", T_BLEU, MARINE, "e-Signet 1.8.0",
        "Fournisseur d'identité OpenID Connect",
        "L'application ne voit jamais le facteur d'authentification.",
        [("Autorisation", "Redirection vers e-Signet, avec state et nonce à usage unique."),
         ("Authentification", "UIN, code, consentement — sur les écrans d'e-Signet."),
         ("Échange", "Code contre jetons, prouvé par private_key_jwt : aucun secret partagé.")])
notes(s, "Deux éléments qu'on confond souvent. Le registre, que j'ai écrit, détient "
         "les identités et en garantit l'unicité par la biométrie du visage : une "
         "ressemblance au-delà du seuil n'est pas rejetée, elle est confiée à un agent, "
         "sinon on exclurait des jumeaux. e-Signet, composant de MOSIP, authentifie "
         "au nom du registre : le citoyen tape son code sur les écrans d'e-Signet, "
         "jamais sur ceux du guichet.")


# ═══════════════════════════════════════════ 5. Parcours d'authentification
s = diapo()
entete(s, "01 · Le socle d'identité", "De la connexion à la session, sans voir l'UIN")
img = s.shapes.add_picture(os.path.join(FIG, "rapport-principe-general.png"),
                           M, I(1.85), width=CW)
yb = I(1.85) + img.height + I(0.4)
carte(s, M, yb, I(6.1), I(1.65), NUIT)
t = zone(s, M + I(0.4), yb, I(5.4), I(1.65), MSO_ANCHOR.MIDDLE)
par(t, "PSEUDONYME SECTORIEL", 12, PALE, True, 8, premier=True)
par(t, "base64( SHA3-256( UIN || partenaire ) )", 15, BLANC, True, 0,
    police="Courier New")
t = zone(s, M + I(6.5), yb + I(0.1), CW - I(6.5), I(1.6))
par2(t, "Deux services, deux pseudonymes.", "Aucun recoupement de fichiers possible.",
     15, NUIT, ENCRE, 12, premier=True)
par2(t, "Même service, même pseudonyme.", "Le citoyen est reconnu sans que son UIN "
     "soit stocké.", 15, NUIT, ENCRE, 0)
t = zone(s, M, yb + I(1.95), CW, I(0.45))
par(t, "Le « sub » de l'id_token n'est jamais l'identifiant national : la plateforme "
       "ne reçoit qu'un pseudonyme.", 14, GRIS, False, 0, premier=True, italique=True)
notes(s, "Le parcours complet. Le point à retenir est en bas : ce que reçoit la "
         "plateforme n'est pas l'identifiant national mais un pseudonyme, calculé par "
         "partenaire. Deux administrations différentes ne peuvent donc pas recouper "
         "leurs fichiers. Ce choix a d'ailleurs corrigé un vrai défaut : on "
         "rattachait auparavant par adresse électronique, et un citoyen pouvait se "
         "connecter sous l'identité d'un autre.")


# ═══════════════════════════════════════════ 6. Section 02
section("02", "Le Guichet Unique", "Application partenaire d'e-Signet",
        "La plateforme ne détient pas l'état civil : elle le consulte. En cas de "
        "divergence, le registre l'emporte.",
        "Deuxième partie : la plateforme elle-même, vue comme partenaire d'e-Signet.")


# ═══════════════════════════════════════════ 7. Documents
s = diapo()
entete(s, "02 · Le Guichet Unique", "Cinq ministères, cinq documents vérifiables")
docs = [("Acte de naissance", "Illimitée", True), ("Carte nationale d'identité", "10 ans", False),
        ("Passeport", "5 ans", False), ("Attestation de résidence", "1 an", False),
        ("Permis de conduire", "10 ans", False)]
wd = (CW - 4 * I(0.2)) / 5
for i, (nom, duree, filiation) in enumerate(docs):
    x = M + i * (wd + I(0.2))
    carte(s, x, I(1.85), wd, I(2.05), CIEL)
    t = zone(s, x + I(0.25), I(2.05), wd - I(0.5), I(0.65))
    par(t, nom, 15, NUIT, True, 0, premier=True)
    t = zone(s, x + I(0.25), I(2.78), wd - I(0.5), I(0.7))
    par(t, "VALIDITÉ", 10, GRIS, True, 0, premier=True)
    par(t, duree, 24, MARINE, True, 0)
    if filiation:
        etiquette(s, x + I(0.25), I(3.45), "FILIATION REQUISE", T_ROUGE, ROUGE, I(1.6))
img = s.shapes.add_picture(os.path.join(FIG, "rapport-flux-general.png"),
                           M, I(4.15), width=CW)
t = zone(s, M, I(4.15) + img.height + I(0.18), CW, I(0.6))
par(t, "Chaque document porte l'attestation signée et sa propre position de "
       "révocation : retirer un permis n'emporte pas l'acte de naissance.",
    14, NUIT, True, 0, premier=True)
notes(s, "Les cinq services délivrent un document qui porte sa preuve. Les durées ne "
         "sont pas décoratives : un acte de naissance ne périme pas, une attestation "
         "de résidence périme en un an parce qu'une adresse change. Et l'acte de "
         "naissance exige une filiation vérifiée au registre : sans elle, la "
         "délivrance est refusée plutôt que dégradée. La clé de l'État, elle, ne "
         "quitte jamais le service qui signe.")


# ═══════════════════════════════════════════ 8. Section 03
section("03", "L'identité auto-souveraine", "Le citoyen détient lui-même ses attestations",
        "Le vérificateur résout une clé publique et vérifie une signature : l'État "
        "n'apprend pas à qui le citoyen montre ses papiers.",
        "Troisième partie, le cœur du travail : la couche SSI.")


# ═══════════════════════════════════════════ 9. Rôles et DID
s = diapo()
entete(s, "03 · SSI", "Trois rôles, deux méthodes de DID")
wr, gap = (CW - 2 * I(0.6)) / 3, I(0.6)
for i, (role, qui, quoi) in enumerate([
    ("ÉMETTEUR", "République de Guinée", "signe les attestations, via l'auth-service"),
    ("DÉTENTEUR", "Le citoyen", "conserve ses attestations dans son portefeuille"),
    ("VÉRIFICATEUR", "Un tiers", "banque, employeur, autre administration"),
]):
    x = M + i * (wr + gap)
    carte(s, x, I(1.85), wr, I(1.65), CIEL)
    t = zone(s, x + I(0.35), I(2.05), wr - I(0.7), I(1.4))
    par(t, role, 11, ROUGE, True, 4, premier=True)
    par(t, qui, 20, NUIT, True, 3)
    par(t, quoi, 13, GRIS, False, 0)
    if i < 2:
        forme(s, MSO_SHAPE.RIGHT_ARROW, x + wr + I(0.13), I(2.52), gap - I(0.26),
              I(0.32), MARINE)
t = zone(s, M, I(3.68), CW, I(0.45))
par(t, "Le vérificateur ne contacte jamais l'émetteur : la clé publique lui suffit.",
    16, VERT, True, 0, PP_ALIGN.CENTER, premier=True, italique=True)
for i, (did, pour, desc, taille) in enumerate([
    ("did:key", "Pour les citoyens",
     "La clé publique est dans l'identifiant lui-même : rien à publier, aucun réseau.", 24),
    ("did:web:gudustech.com", "Pour l'État",
     "Résolu par HTTPS : c'est le nom de domaine qui dit à qui appartient la clé.", 20),
]):
    x = M + i * (wc + I(0.4))
    carte(s, x, I(4.35), wc, I(2.2), NUIT)
    t = zone(s, x + I(0.4), I(4.35), wc - I(0.8), I(2.2), MSO_ANCHOR.MIDDLE)
    par(t, did, taille, BLANC, True, 6, premier=True, police="Courier New")
    par(t, pour, 15, PALE, True, 4)
    par(t, desc, 13.5, PALE, False, 0)
notes(s, "Le modèle W3C a trois rôles. L'essentiel est la flèche qui manque : le "
         "vérificateur ne revient jamais vers l'émetteur. En bas, le choix le plus "
         "mal compris du domaine : un did:key prouve qu'une clé a signé, pas à qui "
         "elle appartient. Pour l'État, il faut un did:web, parce qu'un nom de "
         "domaine est déjà une autorité reconnue.")


# ═══════════════════════════════════════════ 10. Émission et vérification
s = diapo()
entete(s, "03 · SSI", "Entrer dans le portefeuille, en sortir")
flux = [
    ("OpenID4VCI", "l'émission",
     [("Offre", "un code QR, pré-autorisé"),
      ("Métadonnées", "types, formats, point de jeton"),
      ("Jeton", "le code est échangé contre un jeton et un c_nonce"),
      ("Preuve de possession", "le portefeuille signe avec sa propre clé"),
      ("Attestation", "signée pour le DID du portefeuille")]),
    ("OpenID4VP", "la vérification",
     [("Demande", "un code QR openid4vp://"),
      ("Requête signée", "elle dit précisément ce qui est réclamé"),
      ("Consentement", "le portefeuille montre qui demande, et quoi"),
      ("Présentation", "signée, liée au nonce de cette demande"),
      ("Contrôle", "cinq conditions vérifiées")]),
]
for i, (proto, role, etapes) in enumerate(flux):
    x = M + i * (wc + I(0.4))
    carte(s, x, I(1.85), wc, I(0.72), NUIT)
    t = zone(s, x + I(0.4), I(1.85), wc - I(0.8), I(0.72), MSO_ANCHOR.MIDDLE)
    p = par(t, proto, 21, BLANC, True, 0, premier=True)
    _run(p, "   " + role, 15, PALE, False, False, "Calibri")
    y = I(2.82)
    for n, (tete, desc) in enumerate(etapes, start=1):
        pastille(s, x + I(0.1), y, I(0.42), MARINE if i == 0 else VERT, str(n), 13)
        t = zone(s, x + I(0.7), y - I(0.02), wc - I(0.8), I(0.62), MSO_ANCHOR.MIDDLE)
        par2(t, tete, desc, 14.5, NUIT, ENCRE, 0, premier=True)
        y += I(0.68)
t = zone(s, M, I(6.35), CW, I(0.45))
par(t, "Une attestation copiée sans sa clé ne sert à rien : la présenter exige de "
       "signer avec la clé de son détenteur.", 14.5, ROUGE, True, 0, premier=True,
    italique=True)
notes(s, "Les deux protocoles, en miroir. À l'émission, l'étape 4 est la clé : le "
         "portefeuille prouve qu'il détient sa clé privée, et l'attestation est "
         "signée pour lui seul. À la vérification, c'est le portefeuille, pas la "
         "plateforme, qui recueille le consentement du citoyen.")


# ═══════════════════════════════════════════ 11. Ce que le vérificateur refuse
s = diapo()
entete(s, "03 · SSI", "Ce que le vérificateur refuse")
conditions = [("Signature", "un document fabriqué de toutes pièces"),
              ("Émetteur de confiance", "un document signé… par n'importe qui"),
              ("Position non révoquée", "un document retiré mais encore présenté"),
              ("Nonce de la demande", "le rejeu d'une présentation captée ailleurs"),
              ("Détenteur = sujet", "l'usage d'une attestation volée")]
wl = I(7.25)
for n, (cond, empeche) in enumerate(conditions, start=1):
    y = I(1.85) + (n - 1) * I(0.9)
    carte(s, M, y, wl, I(0.76), CIEL, 0.15)
    pastille(s, M + I(0.2), y + I(0.17), I(0.42), MARINE, str(n), 13)
    t = zone(s, M + I(0.8), y, I(2.6), I(0.76), MSO_ANCHOR.MIDDLE)
    par(t, cond, 15, NUIT, True, 0, premier=True)
    t = zone(s, M + I(3.5), y, wl - I(3.75), I(0.76), MSO_ANCHOR.MIDDLE)
    p = par(t, "empêche  ", 12.5, ROUGE, True, 0, premier=True)
    _run(p, empeche, 13.5, ENCRE, False, False, "Calibri")
xr, wrr = M + wl + I(0.35), CW - wl - I(0.35)
carte(s, xr, I(1.85), wrr, I(4.36), NUIT)
t = zone(s, xr + I(0.4), I(1.85), wrr - I(0.8), I(4.36), MSO_ANCHOR.MIDDLE)
par(t, "RÉVOCATION", 12, PALE, True, 4, premier=True)
par(t, "131 072", 48, BLANC, True, 0)
par(t, "bits, signés par l'État", 15, PALE, False, 16)
par(t, "Bitstring Status List · W3C", 14, BLANC, True, 4)
par(t, "Un bit à 1 : l'attestation est révoquée.", 13.5, PALE, False, 8)
par(t, "Le vérificateur télécharge la liste entière : il ne révèle pas quelle "
       "attestation il contrôle.", 13.5, PALE, False, 0)
notes(s, "Vérifier une signature ne suffit pas. La deuxième condition est celle qu'on "
         "oublie : sans liste de confiance, une attestation signée par n'importe qui "
         "passerait. Et la révocation se lit dans une liste publiée qu'on télécharge "
         "en entier, précisément pour ne pas dire à l'État ce qu'on vérifie.")


# ═══════════════════════════════════════════ 12. La clé de l'État
s = diapo()
entete(s, "03 · SSI", "Un défaut trouvé, prouvé, corrigé")
carte(s, M, I(1.85), I(4.9), I(4.3), T_ROUGE)
t = zone(s, M + I(0.4), I(2.1), I(4.1), I(3.9))
par(t, "LE DÉFAUT", 12, ROUGE, True, 6, premier=True)
par(t, "La clé de l'État dérivait de la même graine que celles des citoyens.",
    19, NUIT, True, 12)
par(t, "Quiconque connaissait la graine pouvait signer un acte de naissance au nom "
       "de la République.", 14, ENCRE, False, 12)
par(t, "Vérifié par reconstruction : la clé recalculée était exactement celle publiée.",
    14, ROUGE, True, 0)
xg, wg = M + I(5.2), CW - I(5.2)
for n, (tete, desc) in enumerate([
    ("Séparer", "La clé de l'État reçoit son propre secret, tiré au hasard."),
    ("Publier", "Nouveau document DID ; une signature fraîche vérifiée avec la clé publiée."),
    ("Révoquer et réémettre", "20 attestations, identifiées en reconstruisant l'ancienne "
     "clé comme l'aurait fait un attaquant."),
], start=1):
    y = I(1.85) + (n - 1) * I(1.5)
    carte(s, xg, y, wg, I(1.3), CIEL)
    pastille(s, xg + I(0.35), y + I(0.4), I(0.5), VERT, str(n), 15)
    t = zone(s, xg + I(1.1), y, wg - I(1.4), I(1.3), MSO_ANCHOR.MIDDLE)
    par(t, tete, 17, NUIT, True, 2, premier=True)
    par(t, desc, 13.5, ENCRE, False, 0)
t = zone(s, M, I(6.4), CW, I(0.45))
par(t, "Aucune attestation n'a été réécrite : seule sa position dans la liste d'état "
       "peut invalider une copie déjà partie.", 14, NUIT, False, 0, premier=True,
    italique=True)
notes(s, "Un défaut découvert pendant le travail, et je le présente franchement. Je "
         "ne l'ai pas énoncé au conditionnel : j'ai reconstruit la clé comme l'aurait "
         "fait un attaquant, et elle correspondait. La correction a trois gestes, et "
         "le troisième compte le plus : republier une clé neuve sans révoquer les "
         "attestations signées par l'ancienne laisserait subsister le risque.")


# ═══════════════════════════════════════════ 13. Section 04
section("04", "Résultats de l'intégration", "Mesurés sur le déploiement en fonctionnement",
        "Un système d'identité ne se juge pas à ce qu'il accepte.",
        "Quatrième partie : les résultats, mesurés sur le système qui tourne.")


# ═══════════════════════════════════════════ 14. Résultats mesurés
s = diapo()
entete(s, "04 · Résultats", "Ce qui a été mesuré")
ws = (CW - 3 * I(0.25)) / 4
for i, (chiffre, lib) in enumerate([
    ("18", "attestations actives"), ("32", "attestations révoquées"),
    ("0", "citoyen sans attestation d'identité valide"),
    ("13 / 13", "attestations réelles portant un bloc de statut"),
]):
    x = M + i * (ws + I(0.25))
    carte(s, x, I(1.85), ws, I(1.7), CIEL)
    # Ancré en haut : centré, un libellé sur deux lignes ferait remonter son
    # chiffre, et les quatre cesseraient d'être alignés.
    t = zone(s, x + I(0.3), I(2.08), ws - I(0.6), I(1.4))
    par(t, chiffre, 40, MARINE, True, 2, premier=True)
    par(t, lib, 13, GRIS, False, 0)
t = zone(s, M, I(3.85), CW, I(0.35))
par(t, "CONTRÔLES VÉRIFIÉS SUR LE SYSTÈME", 12, ROUGE, True, 0, premier=True)
controles = [("Signature fraîche, clé publiée", "conforme"),
             ("Attestation signée par l'ancienne clé", "refusée"),
             ("Positions révoquées dans la liste", "14 / 14 à 1"),
             ("Positions réémises", "11 / 11 à 0"),
             ("Liste d'état", "signée par la clé publiée"),
             ("Attestation forgée", "refusée"),
             ("Attestation d'un autre détenteur", "refusée")]
wk = (CW - I(0.3)) / 2
for i, (quoi, res) in enumerate(controles):
    col, lig = (0, i) if i < 4 else (1, i - 4)
    x = M + col * (wk + I(0.3))
    y = I(4.3) + lig * I(0.62)
    carte(s, x, y, wk, I(0.52), T_VERT, 0.2)
    forme(s, MSO_SHAPE.OVAL, x + I(0.2), y + I(0.18), I(0.16), I(0.16), VERT)
    t = zone(s, x + I(0.5), y, wk - I(2.7), I(0.52), MSO_ANCHOR.MIDDLE)
    par(t, quoi, 13, ENCRE, False, 0, premier=True)
    t = zone(s, x + wk - I(2.3), y, I(2.1), I(0.52), MSO_ANCHOR.MIDDLE)
    par(t, res, 13, VERT, True, 0, PP_ALIGN.RIGHT, premier=True)
notes(s, "Les chiffres du parc d'attestations après la rotation de clé, puis les "
         "contrôles. Remarquez que la plupart des lignes sont des refus : ce qui "
         "compte n'est pas que le système accepte le bon document, mais qu'il refuse "
         "le faux, le volé, le révoqué, et celui signé par une clé qui n'est plus "
         "celle de l'État.")


# ═══════════════════════════════════════════ 15. Validé / pas encore
s = diapo()
entete(s, "Bilan", "Validé, et ce qui ne l'est pas encore")
carte(s, M, I(1.85), wc, I(4.75), T_VERT)
t = zone(s, M + I(0.4), I(2.1), wc - I(0.8), I(0.4))
par(t, "VALIDÉ", 13, VERT, True, 0, premier=True)
for i, txt in enumerate(["La chaîne de bout en bout, du registre au vérificateur",
                         "L'authentification déléguée, sans UIN transmis",
                         "Cinq documents ministériels vérifiables",
                         "Les cinq conditions de vérification",
                         "La révocation par liste d'état publiée",
                         "La rotation de la clé de l'État"]):
    y = I(2.62) + i * I(0.62)
    pastille(s, M + I(0.4), y, I(0.38), VERT, "✓", 12)
    t = zone(s, M + I(0.95), y - I(0.04), wc - I(1.35), I(0.46), MSO_ANCHOR.MIDDLE)
    par(t, txt, 14.5, ENCRE, False, 0, premier=True)
xa = M + wc + I(0.4)
carte(s, xa, I(1.85), wc, I(4.75), T_AMBRE)
t = zone(s, xa + I(0.4), I(2.1), wc - I(0.8), I(0.4))
par(t, "PAS ENCORE", 13, AMBRE, True, 0, premier=True)
for i, (tete, desc) in enumerate([
    ("Divulgation sélective", "Les champs demandés sont visibles, pas exclusifs : il "
     "faudrait le format SD-JWT."),
    ("Portefeuille interne gardé", "Les clés des citoyens sont dérivées par la "
     "plateforme ; le portefeuille mobile, lui, engendre la sienne."),
    ("Adresse publique provisoire", "Elle est gravée dans chaque attestation : une "
     "adresse stable est un prérequis de mise en service."),
]):
    y = I(2.62) + i * I(1.3)
    t = zone(s, xa + I(0.4), y, wc - I(0.8), I(1.2))
    par(t, tete, 16, NUIT, True, 3, premier=True)
    par(t, desc, 13.5, ENCRE, False, 0)
notes(s, "Un rapport qui ne dirait que ce qui marche serait un argumentaire. Trois "
         "limites sont connues. Aucune ne remet en cause le modèle : elles "
         "désignent ce qu'il faudrait pour le mettre en service réel.")


# ═══════════════════════════════════════════ 16. Planning restant
s = diapo()
entete(s, "Planning", "Ce qui reste à faire")
phases = [("S+1", "Les captures", ["18 figures prévues en partie 4",
                                   "Du poste d'enrôlement au verdict du vérificateur"]),
          ("S+2", "L'adresse stable", ["Publier la liste d'état à une adresse durable",
                                       "Réémettre les attestations qui portent l'adresse "
                                       "provisoire"]),
          ("S+3", "Le mémoire", ["Relecture intégrale", "Vérification des références",
                                 "Mise en page finale"]),
          ("S+4", "La soutenance", ["Démonstration de bout en bout",
                                    "Support et questions du jury"])]
wp = (CW - 3 * I(0.3)) / 4
forme(s, MSO_SHAPE.RECTANGLE, M + I(0.4), I(2.28), CW - I(0.8), I(0.05), PALE)
for i, (sem, tete, taches) in enumerate(phases):
    x = M + i * (wp + I(0.3))
    pastille(s, x + (wp - I(0.62)) / 2, I(2.0), I(0.62), NUIT, sem, 13)
    carte(s, x, I(2.95), wp, I(3.2), CIEL)
    t = zone(s, x + I(0.3), I(3.2), wp - I(0.6), I(2.8))
    par(t, tete, 18, NUIT, True, 10, premier=True)
    for tache in taches:
        par(t, "·  " + tache, 13.5, ENCRE, False, 8)
t = zone(s, M, I(6.35), CW, I(0.5))
par(t, "Échéances en semaines à compter de ce point d'étape. Perspectives au-delà du "
       "mémoire : divulgation sélective (SD-JWT), portefeuille non gardé.",
    12.5, GRIS, False, 0, premier=True, italique=True)
notes(s, "Les captures d'abord : les légendes des dix-huit figures sont rédigées, il "
         "reste à les prendre sur le déploiement. Ensuite l'adresse stable, qui "
         "conditionne la démonstration : l'adresse actuelle change à chaque "
         "redémarrage, alors qu'elle est gravée dans chaque attestation. Puis le "
         "mémoire et la soutenance.")


# ═══════════════════════════════════════════ 17. Conclusion
s = diapo(NUIT)
t = zone(s, M, I(0.55), CW, I(1.3))
par(t, "CONCLUSION", 12, PALE, True, 4, premier=True)
par(t, "Trois étages, trois questions", 38, BLANC, True, 0)
wq = (CW - 2 * I(0.3)) / 3
for i, (q, r) in enumerate([
    ("Qui est cette personne ?", "Le registre national et e-Signet."),
    ("Qu'a-t-elle le droit de demander ?", "Le Guichet Unique, partenaire d'e-Signet."),
    ("Comment le prouve-t-elle ailleurs ?", "La couche SSI — sans que l'État l'apprenne."),
]):
    x = M + i * (wq + I(0.3))
    carte(s, x, I(2.2), wq, I(2.9), NUIT_2)
    pastille(s, x + I(0.35), I(2.5), I(0.55), ROUGE, str(i + 1), 16)
    t = zone(s, x + I(0.35), I(3.3), wq - I(0.7), I(1.7))
    par(t, q, 20, BLANC, True, 8, premier=True)
    par(t, r, 14.5, PALE, False, 0)
t = zone(s, M, I(5.55), CW, I(1.2))
par(t, "Merci — place aux questions.", 26, BLANC, True, 6, premier=True)
par(t, "Bah Saikou Abdoul Goudoussy  ·  EC2LT  ·  2025 – 2026", 13, PALE, False, 0)
notes(s, "L'architecture n'est pas un empilement de technologies : chaque étage répond "
         "à une question distincte. Les tenir séparés permet de dire, pour chaque "
         "donnée affichée, quelle institution en répond. Merci.")


pieds()
prs.save(SORTIE)
print("écrit ->", os.path.basename(SORTIE), "·", len(prs.slides), "diapositives")
