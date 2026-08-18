#!/usr/bin/env python3
"""Support de soutenance — 16 diapositives, 16:9."""
import os
from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR

DOCS = os.path.expanduser("~/Desktop/guichet-unique/docs")
FIG = os.path.join(DOCS, "figures")
SORTIE = os.path.join(DOCS, "Soutenance.pptx")

BLEU   = RGBColor(0x1F, 0x4E, 0x79)
ARDOISE= RGBColor(0x2C, 0x2C, 0x2A)
GRIS   = RGBColor(0x5F, 0x5E, 0x5A)
BLANC  = RGBColor(0xFF, 0xFF, 0xFF)
ACCENT = RGBColor(0x0F, 0x6E, 0x56)
ALERTE = RGBColor(0x99, 0x3C, 0x1D)
FOND   = RGBColor(0xF7, 0xF9, 0xFC)

L, H = Inches(13.333), Inches(7.5)
prs = Presentation()
prs.slide_width, prs.slide_height = L, H
VIDE = prs.slide_layouts[6]


def diapo(fond=None):
    s = prs.slides.add_slide(VIDE)
    if fond:
        r = s.shapes.add_shape(1, 0, 0, L, H)
        r.fill.solid(); r.fill.fore_color.rgb = fond
        r.line.fill.background(); r.shadow.inherit = False
    return s


def zone(s, x, y, w, h):
    tb = s.shapes.add_textbox(x, y, w, h)
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    return tf


def par(tf, txt, taille, couleur=ARDOISE, gras=False, espace=8,
        align=PP_ALIGN.LEFT, premier=False, italique=False):
    p = tf.paragraphs[0] if premier else tf.add_paragraph()
    p.alignment = align
    p.space_after = Pt(espace)
    r = p.add_run(); r.text = txt
    r.font.size = Pt(taille); r.font.bold = gras; r.font.italic = italique
    r.font.color.rgb = couleur
    r.font.name = "Calibri"
    return p


def titre(s, txt, sur=None):
    tf = zone(s, Inches(0.85), Inches(0.5), Inches(11.6), Inches(1.2))
    if sur:
        par(tf, sur.upper(), 13, ACCENT, True, 4, premier=True)
        par(tf, txt, 33, BLEU, True, 0)
    else:
        par(tf, txt, 33, BLEU, True, 0, premier=True)


def numeroter():
    for i, s in enumerate(prs.slides, start=1):
        if i == 1:
            continue
        tf = zone(s, Inches(12.4), Inches(6.95), Inches(0.6), Inches(0.3))
        par(tf, str(i), 11, GRIS, align=PP_ALIGN.RIGHT, premier=True)


def puces(s, items, y=Inches(2.0), taille=19, x=Inches(0.85),
          w=Inches(11.6), interligne=20):
    tf = zone(s, x, y, w, Inches(4.6))
    for i, it in enumerate(items):
        if isinstance(it, tuple):
            txt, gras, coul = it
        else:
            txt, gras, coul = it, False, ARDOISE
        par(tf, txt, taille, coul, gras, interligne, premier=(i == 0))
    return tf


def image(s, nom, y=Inches(1.85), hauteur=Inches(4.9)):
    p = os.path.join(FIG, nom)
    pic = s.shapes.add_picture(p, 0, y, height=hauteur)
    pic.left = int((L - pic.width) / 2)
    return pic


def encadre(s, txt, y=Inches(4.6), couleur=ACCENT, taille=22):
    h = Inches(1.4)
    r = s.shapes.add_shape(1, Inches(0.85), y, Inches(11.6), h)
    r.fill.solid(); r.fill.fore_color.rgb = couleur
    r.line.fill.background(); r.shadow.inherit = False
    tf = r.text_frame; tf.word_wrap = True
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    tf.margin_left = tf.margin_right = Inches(0.35)
    par(tf, txt, taille, BLANC, True, 0, PP_ALIGN.CENTER, premier=True)


# ─────────────────────────────────────────── 1. titre
s = diapo(BLEU)
tf = zone(s, Inches(1.1), Inches(2.1), Inches(11.1), Inches(3.4))
par(tf, "Guichet unique administratif", 40, BLANC, True, 4, premier=True)
par(tf, "et identité numérique souveraine", 40, BLANC, True, 18)
par(tf, "Conception, réalisation et confrontation à l'écosystème MOSIP",
    20, RGBColor(0xB5, 0xD4, 0xF4), False, 40)
par(tf, "Bahsaikou Abdoul Goudoussy", 18, BLANC, True, 4)
par(tf, "Mémoire de fin d'études  ·  soutenance", 15, RGBColor(0xB5, 0xD4, 0xF4))

# ─────────────────────────────────────────── 2. le problème
s = diapo()
titre(s, "Trois administrations, trois fois la même preuve", "le point de départ")
puces(s, [
    ("Un acte de naissance, une carte d'identité, un passeport.", True, ARDOISE),
    "Trois déplacements. Trois dossiers. Trois fois la preuve de qui l'on est.",
    "À chaque guichet, des documents que l'État détient déjà.",
    "",
    ("Deux causes structurelles", True, BLEU),
    "La fragmentation — chaque ministère détient un fragment de l'identité,",
    "sans référentiel partagé.",
    "L'absence de preuve numérique vérifiable — l'identité ne se prouve",
    "que par du papier, invérifiable à distance.",
], taille=18, interligne=8)

# ─────────────────────────────────────────── 3. la tension
s = diapo()
titre(s, "Le guichet unique porte son propre risque", "la tension")
puces(s, [
    "Rassembler les services crée un endroit où la vie administrative",
    "d'une personne devient lisible d'un seul regard.",
    "",
    "Ce qui était dispersé — donc protégé par sa dispersion — se trouve réuni.",
    "",
    ("La commodité pour l'usager et la concentration du pouvoir", True, ALERTE),
    ("progressent ensemble.", True, ALERTE),
], y=Inches(1.95), taille=18, interligne=10)
encadre(s, "Comment rassembler les services sans rassembler les pouvoirs ?",
        Inches(5.5), BLEU, 23)

# ─────────────────────────────────────────── 4. les deux modèles
s = diapo()
titre(s, "Deux modèles, deux défauts symétriques", "l'état de l'art")

def colonne(x, tete, lignes, couleur):
    r = s.shapes.add_shape(1, x, Inches(1.95), Inches(5.5), Inches(0.75))
    r.fill.solid(); r.fill.fore_color.rgb = couleur
    r.line.fill.background(); r.shadow.inherit = False
    tf = r.text_frame; tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    par(tf, tete, 21, BLANC, True, 0, PP_ALIGN.CENTER, premier=True)
    t2 = zone(s, x + Inches(0.25), Inches(2.95), Inches(5.0), Inches(2.6))
    for i, l in enumerate(lignes):
        gras = l.startswith("→")
        par(t2, l, 17, ALERTE if gras else ARDOISE, gras, 12, premier=(i == 0))

colonne(Inches(0.85), "Centralisé", [
    "L'État atteste. L'attestation vaut.",
    "Identité opposable.",
    "",
    "→ Concentre l'information",
    "→ et le pouvoir.",
], BLEU)
colonne(Inches(6.95), "Auto-souverain", [
    "Le citoyen détient ses preuves.",
    "Vérifiables sans l'émetteur.",
    "",
    "→ Rien n'y fonde l'autorité.",
    "→ Une preuve valide peut n'engager personne.",
], ACCENT)
tf = zone(s, Inches(0.85), Inches(6.4), Inches(11.6), Inches(0.6))
par(tf, "Choisir l'un revient à accepter le défaut de l'autre.",
    20, GRIS, True, 0, PP_ALIGN.CENTER, premier=True, italique=True)

# ─────────────────────────────────────────── 5. la proposition
s = diapo()
titre(s, "Ne pas choisir : séparer les étages", "la proposition")
encadre(s, "L'identité est ancrée de façon centralisée,\net utilisée de façon décentralisée.",
        Inches(1.95), BLEU, 26)
puces(s, [
    ("L'État conserve", True, BLEU),
    "l'autorité d'établir l'identité — sa décision fait foi.",
    "",
    ("Le citoyen obtient", True, ACCENT),
    "une attestation vérifiable qu'il détient et présente à qui il veut,",
    "sans repasser par l'administration.",
    "",
    ("L'État perd ce qu'il fallait qu'il perde : la connaissance des usages.",
     True, ALERTE),
], y=Inches(3.7), taille=17, interligne=6)

# ─────────────────────────────────────────── 6. architecture
s = diapo()
titre(s, "L'architecture réalisée", "conception")
image(s, "figure-3-3-architecture.png", Inches(1.5), Inches(5.4))

# ─────────────────────────────────────────── 7. consentement
s = diapo()
titre(s, "Un consentement qui bloque, ou ce n'en est pas un", "conception")
puces(s, [
    ("Trois granularités", True, BLEU),
    "par service  ·  par champ  ·  par attribut d'authentification",
    "",
    ("Consulté avant chaque traitement", True, BLEU),
    "Son absence interrompt le traitement. Son retrait a un effet immédiat.",
    "",
    ("Sa limite, rendue visible avant la décision", True, ALERTE),
    "Un service d'état civil ne peut pas délivrer un acte sans le nom.",
    "Le nom est déclaré claim essentiel — la contrainte est annoncée,",
    "pas découverte sous forme d'échec.",
], y=Inches(1.95), taille=18, interligne=10)

# ─────────────────────────────────────────── 8. réalisé
s = diapo()
titre(s, "Ce qui a été réalisé", "réalisation")
tf = zone(s, Inches(0.85), Inches(2.0), Inches(11.6), Inches(4.4))
donnees = [
    ("5", "services administratifs, relevant de cinq ministères"),
    ("4", "parcours d'authentification"),
    ("3", "niveaux de granularité du consentement"),
    ("3", "composants MOSIP officiels intégrés"),
    ("10", "tables, construites par 9 migrations successives"),
    ("≈ 9 100", "lignes de code, hors bibliothèques"),
]
for i, (n, t) in enumerate(donnees):
    p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
    p.space_after = Pt(16)
    r = p.add_run(); r.text = f"{n}   "
    r.font.size = Pt(30); r.font.bold = True; r.font.color.rgb = ACCENT
    r.font.name = "Calibri"
    r2 = p.add_run(); r2.text = t
    r2.font.size = Pt(19); r2.font.color.rgb = ARDOISE; r2.font.name = "Calibri"

# ─────────────────────────────────────────── 9. la confrontation
s = diapo()
titre(s, "Confronter à ce que je n'ai pas écrit", "validation")
puces(s, [
    "Un service simulé est complaisant : il accepte ce que son auteur a prévu.",
    "",
    ("Les composants officiels de MOSIP ont donc été déployés localement,",
     True, ARDOISE),
    ("et la plateforme mise en dialogue avec eux.", True, ARDOISE),
], y=Inches(1.9), taille=19, interligne=8)
tf = zone(s, Inches(0.85), Inches(3.75), Inches(11.6), Inches(2.0))
for i, (c, r, v) in enumerate([
        ("e-Signet 1.8.0", "authentifie", ""),
        ("Inji Verify 0.18.2", "vérifie", ""),
        ("Inji Web 0.16.0 + Mimoto 0.21.0", "détient", "")]):
    p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
    p.space_after = Pt(14)
    a = p.add_run(); a.text = f"{c}  "
    a.font.size = Pt(21); a.font.bold = True; a.font.color.rgb = BLEU
    a.font.name = "Calibri"
    b = p.add_run(); b.text = r
    b.font.size = Pt(21); b.font.color.rgb = ACCENT; b.font.name = "Calibri"
encadre(s, "Aucune liaison privilégiée : des protocoles normalisés, rien d'autre.",
        Inches(5.75), ACCENT, 20)

# ─────────────────────────────────────────── 10. figure comparaison
s = diapo()
titre(s, "Substitué au composant central de MOSIP", "validation")
image(s, "figure-5-1-comparaison-mosip.png", Inches(1.6), Inches(5.3))

# ─────────────────────────────────────────── 11. parcours OIDC
s = diapo()
titre(s, "Le parcours complet, éprouvé par API", "résultat 1")
puces(s, [
    ("8 étapes, sans navigateur", True, BLEU),
    "découverte  →  autorisation  →  OTP  →  consentement  →  code",
    "→  jeton (private_key_jwt)  →  identité vérifiée",
    "",
    ("Chaque protection franchie explicitement", True, BLEU),
    "state, nonce, code à usage unique, assertion signée avec audience et durée de vie",
    "",
    ("L'UIN n'est jamais transmis", True, ALERTE),
    "Le service renvoie un pseudonyme, calculé par partenaire — vérifié sur trois clients.",
    "Deux administrations ne peuvent pas recouper leurs fichiers.",
], y=Inches(1.95), taille=18, interligne=9)

# ─────────────────────────────────────────── 12. la faille
s = diapo()
titre(s, "Une signature qui ne couvrait pas ce qu'elle affichait", "résultat 2")
puces(s, [
    "Le format JSON-LD signe un graphe canonicalisé, pas un texte.",
    "La canonicalisation dépend du vocabulaire déclaré dans le @context.",
    "",
    ("Les termes non déclarés à la racine sont silencieusement écartés.", True, ALERTE),
    "Ni rejetés, ni signalés : simplement pas protégés.",
    "",
    ("Une attestation falsifiée était acceptée — par ma plateforme,", True, ALERTE),
    ("et par Inji Verify, vérificateur officiel que je n'ai pas écrit.", True, ALERTE),
], y=Inches(1.9), taille=18, interligne=9)
encadre(s, "Trouvée par un test négatif. Un banc qui ne teste que le succès serait resté au vert.",
        Inches(5.6), ALERTE, 19)

# ─────────────────────────────────────────── 13. l'enseignement
s = diapo(BLEU)
tf = zone(s, Inches(1.2), Inches(2.4), Inches(10.9), Inches(3.0))
par(tf, "L'ENSEIGNEMENT PRINCIPAL", 15, RGBColor(0xB5, 0xD4, 0xF4), True, 26,
    PP_ALIGN.CENTER, premier=True)
par(tf, "La conformité à un standard", 38, BLANC, True, 4, PP_ALIGN.CENTER)
par(tf, "ne garantit pas l'interopérabilité.", 38, BLANC, True, 30, PP_ALIGN.CENTER)
par(tf, "9 incompatibilités relevées entre systèmes tous conformes aux mêmes normes.",
    19, RGBColor(0xB5, 0xD4, 0xF4), False, 0, PP_ALIGN.CENTER)

# ─────────────────────────────────────────── 14. limites
s = diapo()
titre(s, "Ce que ce travail ne démontre pas", "limites assumées")
puces(s, [
    ("Les besoins n'ont pas été recueillis sur le terrain.", True, ARDOISE),
    "Analyse documentaire — démonstration de faisabilité, non spécification.",
    "",
    ("Le registre d'identité demeure simulé.", True, ARDOISE),
    "La chaîne d'authentification, elle, est réelle.",
    "",
    ("Les clés citoyennes sont dérivées côté serveur.", True, ARDOISE),
    "L'État peut les recalculer — réversible, la liaison au portefeuille existe déjà.",
    "",
    ("Ce n'est pas un audit de sécurité.", True, ARDOISE),
    "Ni test de charge, ni analyse de concurrence, ni revue des dépendances.",
], y=Inches(1.9), taille=17, interligne=6)

# ─────────────────────────────────────────── 15. perspectives
s = diapo()
titre(s, "Ce qui vient ensuite", "perspectives")
puces(s, [
    ("À court terme", True, BLEU),
    "Vérifier la signature du jeton d'identité · rétablir la protection désactivée",
    "Recueillir les besoins auprès des agents des ministères",
    "",
    ("À moyen terme", True, BLEU),
    "Confier la clé au citoyen · divulgation sélective · présentation vérifiable",
    "",
    ("À long terme", True, BLEU),
    "Révocation · reconnaissance transfrontalière · modes dégradés hors ligne",
    "",
    ("Le PN-RAVEC construit aujourd'hui le registre que ce travail supposait.", True, ACCENT),
], y=Inches(1.9), taille=17, interligne=7)

# ─────────────────────────────────────────── 16. conclusion
s = diapo(BLEU)
tf = zone(s, Inches(1.3), Inches(2.0), Inches(10.7), Inches(3.8))
par(tf, "Un système d'identité numérique n'échoue pas seulement",
    26, BLANC, False, 2, PP_ALIGN.CENTER, premier=True)
par(tf, "lorsqu'il est vulnérable.", 26, BLANC, False, 22, PP_ALIGN.CENTER)
par(tf, "Ce qui décide de sa valeur n'est pas la solidité de sa cryptographie,",
    22, RGBColor(0xB5, 0xD4, 0xF4), False, 20, PP_ALIGN.CENTER)
par(tf, "mais la réponse à une question plus ancienne :", 22,
    RGBColor(0xB5, 0xD4, 0xF4), False, 26, PP_ALIGN.CENTER)
par(tf, "qui garde la maîtrise,", 32, BLANC, True, 2, PP_ALIGN.CENTER)
par(tf, "et qui doit demander la permission ?", 32, BLANC, True, 0, PP_ALIGN.CENTER)

numeroter()
prs.save(SORTIE)
print(f"{len(prs.slides.__iter__.__self__._sldIdLst)} diapositives -> {SORTIE}")
