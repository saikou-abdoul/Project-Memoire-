#!/usr/bin/env python3
"""Point d'étape du mémoire — 9 diapositives, 16:9.

Même identité visuelle que le support de soutenance (generer-diapos.py) : les
deux présentations seront vues par le même jury, et une rupture de style entre
le point d'étape et la soutenance se remarquerait.

Le format demandé est bref, suivi d'un échange. D'où quatre sections imposées —
problématique, résultats, points validés, planning restant — et une dernière
diapositive qui prépare l'échange au lieu de simplement l'annoncer.
"""
import os
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE

DOCS = os.path.expanduser("~/Desktop/guichet-unique/docs")
FIG = os.path.join(DOCS, "figures")
SORTIE = os.path.join(DOCS, "Point-etape-memoire.pptx")

BLEU    = RGBColor(0x1F, 0x4E, 0x79)
ARDOISE = RGBColor(0x2C, 0x2C, 0x2A)
GRIS    = RGBColor(0x5F, 0x5E, 0x5A)
BLANC   = RGBColor(0xFF, 0xFF, 0xFF)
ACCENT  = RGBColor(0x0F, 0x6E, 0x56)
ALERTE  = RGBColor(0x99, 0x3C, 0x1D)
AMBRE   = RGBColor(0x85, 0x4F, 0x0B)
PALE    = RGBColor(0xB5, 0xD4, 0xF4)     # texte secondaire sur fond bleu
T_BLEU  = RGBColor(0xEE, 0xF3, 0xF8)     # teintes de carte
T_VERT  = RGBColor(0xE1, 0xF5, 0xEE)
T_ROUGE = RGBColor(0xFA, 0xEC, 0xE7)
T_AMBRE = RGBColor(0xFA, 0xEE, 0xDA)

L, H = Inches(13.333), Inches(7.5)
MARGE = Inches(0.85)
LARGEUR = L - 2 * MARGE

prs = Presentation()
prs.slide_width, prs.slide_height = L, H
VIDE = prs.slide_layouts[6]


# ── Primitives ─────────────────────────────────────────────────
def diapo(fond=None):
    s = prs.slides.add_slide(VIDE)
    if fond:
        r = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, L, H)
        r.fill.solid(); r.fill.fore_color.rgb = fond
        r.line.fill.background(); r.shadow.inherit = False
    return s


def zone(s, x, y, w, h, ancre=MSO_ANCHOR.TOP):
    tf = s.shapes.add_textbox(x, y, w, h).text_frame
    tf.word_wrap = True
    tf.vertical_anchor = ancre
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    return tf


def par(tf, txt, taille, couleur=ARDOISE, gras=False, espace=6,
        align=PP_ALIGN.LEFT, premier=False, italique=False, police="Calibri"):
    p = tf.paragraphs[0] if premier else tf.add_paragraph()
    p.alignment = align
    p.space_after = Pt(espace)
    r = p.add_run(); r.text = txt
    r.font.size = Pt(taille); r.font.bold = gras; r.font.italic = italique
    r.font.color.rgb = couleur
    r.font.name = police
    return p


def titre(s, txt, sur, taille=30):
    tf = zone(s, MARGE, Inches(0.5), LARGEUR, Inches(1.2))
    par(tf, sur.upper(), 13, ACCENT, True, 2, premier=True)
    par(tf, txt, taille, BLEU, True, 0)


def carte(s, x, y, w, h, teinte, rayon=0.06):
    """Le motif du support : une carte teintée aux coins arrondis, sans
    liseré — la teinte suffit à la détacher du fond."""
    c = s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, x, y, w, h)
    c.adjustments[0] = rayon
    c.fill.solid(); c.fill.fore_color.rgb = teinte
    c.line.fill.background(); c.shadow.inherit = False
    return c


def pastille(s, x, y, d, couleur, txt, taille=16):
    """Cercle plein portant un chiffre ou une coche."""
    o = s.shapes.add_shape(MSO_SHAPE.OVAL, x, y, d, d)
    o.fill.solid(); o.fill.fore_color.rgb = couleur
    o.line.fill.background(); o.shadow.inherit = False
    tf = o.text_frame
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    # Calibri n'a pas de glyphe « ✓ » : PowerPoint devrait le chercher dans une
    # autre police, et le résultat varie d'une machine à l'autre. Wingdings,
    # livrée avec Office partout, dessine une coche sous le caractère « ü ».
    if txt == "✓":
        par(tf, "ü", taille + 4, BLANC, False, 0, PP_ALIGN.CENTER, premier=True,
            police="Wingdings")
    else:
        par(tf, txt, taille, BLANC, True, 0, PP_ALIGN.CENTER, premier=True)


def notes(s, txt):
    s.notes_slide.notes_text_frame.text = txt


def numeroter():
    for i, s in enumerate(prs.slides, start=1):
        if i in (1, len(prs.slides)):
            continue
        tf = zone(s, Inches(12.4), Inches(6.95), Inches(0.6), Inches(0.3))
        par(tf, str(i), 11, GRIS, align=PP_ALIGN.RIGHT, premier=True)


# ═══════════════════════════════════════════ 1. Titre
s = diapo(BLEU)
tf = zone(s, Inches(1.1), Inches(1.85), Inches(11.1), Inches(4.4))
par(tf, "POINT D'ÉTAPE DU MÉMOIRE", 14, PALE, True, 22, premier=True)
par(tf, "Guichet unique administratif", 42, BLANC, True, 2)
par(tf, "et identité numérique souveraine", 42, BLANC, True, 18)
par(tf, "Conception, réalisation et confrontation à l'écosystème MOSIP",
    20, PALE, False, 44)
par(tf, "Bahsaikou Abdoul Goudoussy", 18, BLANC, True, 4)
par(tf, "Problématique · résultats · points validés · planning restant", 15, PALE)
notes(s, "Présentation en quatre temps, comme demandé : la problématique, "
         "les résultats obtenus, ce qui est validé, et ce qui reste à faire. "
         "Je termine par trois points sur lesquels j'aimerais votre avis.")


# ═══════════════════════════════════════════ 2. Problématique
s = diapo()
titre(s, "Rassembler les services sans rassembler les pouvoirs", "problématique")

y0, hc = Inches(1.95), Inches(1.55)
wc = (LARGEUR - Inches(0.35)) / 2
for i, (tete, corps) in enumerate([
    ("Fragmentation des fichiers",
     "Chaque ministère détient un fragment de l'identité, sans référentiel "
     "partagé. Le citoyen refait le même trajet pour un papier que l'État a déjà."),
    ("Absence de preuve vérifiable",
     "L'identité ne se prouve que par du papier, invérifiable à distance. "
     "Numériser les formulaires déplace la file d'attente, sans supprimer la démarche."),
]):
    x = MARGE + i * (wc + Inches(0.35))
    carte(s, x, y0, wc, hc, T_BLEU)
    t = zone(s, x + Inches(0.3), y0 + Inches(0.22), wc - Inches(0.6), hc - Inches(0.4))
    par(t, tete, 18, BLEU, True, 6, premier=True)
    par(t, corps, 14, ARDOISE, False, 0)

# La question centrale, sur fond plein : c'est la phrase à retenir.
yq, hq = Inches(3.85), Inches(1.6)
carte(s, MARGE, yq, LARGEUR, hq, BLEU)
t = zone(s, MARGE + Inches(0.45), yq, LARGEUR - Inches(0.9), hq, MSO_ANCHOR.MIDDLE)
par(t, "QUESTION CENTRALE", 12, PALE, True, 6, premier=True)
par(t, "Comment concevoir un guichet unique reposant sur une identité vérifiée par "
       "l'État, tout en laissant au citoyen la maîtrise de ses données et la "
       "capacité de prouver son identité sans dépendre de l'administration ?",
    18, BLANC, True, 0)

t = zone(s, MARGE, Inches(5.8), LARGEUR, Inches(0.9))
par(t, "Hypothèse : une identité centralisée dans son ancrage, décentralisée dans "
       "son usage — le régime de la carte d'identité physique, transposé en "
       "vérification cryptographique.", 15, GRIS, False, 0, italique=True, premier=True)
notes(s, "Deux causes, de nature différente. La première est un problème "
         "d'organisation, le guichet unique la règle. La seconde est un problème "
         "d'identité, aucun guichet ne la règle. Et la réponse évidente, un "
         "registre central que tout le monde interroge, crée un risque : l'État "
         "apprend où chaque citoyen prouve son identité. D'où l'hypothèse hybride.")


# ═══════════════════════════════════════════ 3. Démarche
s = diapo()
titre(s, "Quatre temps, chacun corrigeant le précédent", "démarche")

etapes = [
    ("Construire", "la plateforme, sur un service d'identité simulé"),
    ("Remplacer", "le simulateur par un registre national à enrôlement biométrique réel"),
    ("Confronter", "la plateforme aux logiciels officiels de MOSIP"),
    ("Valider", "par des tests qui cherchent l'échec autant que le succès"),
]
yy = Inches(2.0)
for i, (verbe, suite) in enumerate(etapes, start=1):
    pastille(s, MARGE, yy, Inches(0.55), BLEU if i != 2 else ACCENT, str(i), 18)
    t = zone(s, MARGE + Inches(0.8), yy - Inches(0.02), Inches(4.4), Inches(1.0))
    par(t, verbe, 19, BLEU if i != 2 else ACCENT, True, 2, premier=True)
    par(t, suite, 14, ARDOISE, False, 0)
    yy += Inches(1.12)

t = zone(s, MARGE, Inches(6.55), Inches(5.2), Inches(0.5))
par(t, "Le 2e temps n'était pas prévu : un maillon fictif ne démontre rien.",
    12.5, ACCENT, True, 0, premier=True, italique=True)

# La substitution, en formes natives plutôt qu'en figure du mémoire : une figure
# de mémoire est faite pour être lue de près, et ses libellés deviennent
# illisibles une fois projetés.
x0, wcol = Inches(6.35), LARGEUR - Inches(6.35) + MARGE


def rangee(y, etiquette, droite_titre, droite_sous, teinte, coul_titre):
    t = zone(s, x0, y, wcol, Inches(0.3))
    par(t, etiquette, 12, GRIS, True, 0, premier=True)
    yb, hb = y + Inches(0.35), Inches(0.9)
    carte(s, x0, yb, Inches(2.2), hb, T_BLEU, 0.12)
    t = zone(s, x0, yb, Inches(2.2), hb, MSO_ANCHOR.MIDDLE)
    par(t, "e-Signet 1.8.0", 15, BLEU, True, 0, PP_ALIGN.CENTER, premier=True)
    par(t, "MOSIP", 12, GRIS, False, 0, PP_ALIGN.CENTER)
    f = s.shapes.add_shape(MSO_SHAPE.RIGHT_ARROW, x0 + Inches(2.32), yb + Inches(0.3),
                           Inches(0.5), Inches(0.3))
    f.fill.solid(); f.fill.fore_color.rgb = GRIS
    f.line.fill.background(); f.shadow.inherit = False
    xd, wd = x0 + Inches(2.95), wcol - Inches(2.95)
    carte(s, xd, yb, wd, hb, teinte, 0.12)
    t = zone(s, xd, yb, wd, hb, MSO_ANCHOR.MIDDLE)
    par(t, droite_titre, 15, coul_titre, True, 0, PP_ALIGN.CENTER, premier=True)
    par(t, droite_sous, 12, GRIS, False, 0, PP_ALIGN.CENTER)


rangee(Inches(1.95), "AVANT", "Simulateur de MOSIP", "renvoie des identités fictives",
       T_ROUGE, ALERTE)
rangee(Inches(3.35), "APRÈS", "Registre national", "écrit pour ce travail",
       T_VERT, ACCENT)

wch, hch = (wcol - Inches(0.15)) / 2, Inches(0.5)
for i, fonction in enumerate(["Capture du visage", "Contrôle de qualité",
                              "Déduplication arbitrée", "Filiation"]):
    x = x0 + (i % 2) * (wch + Inches(0.15))
    y = Inches(4.85) + (i // 2) * (hch + Inches(0.12))
    carte(s, x, y, wch, hch, T_VERT, 0.2)
    t = zone(s, x, y, wch, hch, MSO_ANCHOR.MIDDLE)
    par(t, fonction, 13.5, ACCENT, True, 0, PP_ALIGN.CENTER, premier=True)

t = zone(s, x0, Inches(6.08), wcol, Inches(0.4))
par(t, "Même interface : e-Signet n'a pas été modifié.", 13, BLEU, True, 0,
    premier=True, italique=True)
notes(s, "Le point à souligner est le deuxième temps. Le simulateur d'identité "
         "fourni avec MOSIP renvoyait des identités fictives. J'ai écrit un registre "
         "national — capture du visage, contrôle de qualité, déduplication avec "
         "arbitrage humain, filiation — qui parle l'interface qu'e-Signet attend. "
         "Il s'est substitué au simulateur sans qu'on modifie e-Signet. MOSIP "
         "apporte l'authentification ; le registre est ma contribution.")


# ═══════════════════════════════════════════ 4. Résultats en chiffres
s = diapo()
titre(s, "Ce qui fonctionne aujourd'hui", "résultats")

stats = [
    ("5", "services ministériels", "délivrant chacun un document cryptographique"),
    ("3", "composants MOSIP", "e-Signet, Inji Web, Inji Verify"),
    ("5", "conditions contrôlées", "à chaque vérification par un tiers"),
    ("27 000", "lignes de code", "dont un registre national complet"),
]
wt = (LARGEUR - 3 * Inches(0.3)) / 4
for i, (chiffre, libelle, detail) in enumerate(stats):
    x = MARGE + i * (wt + Inches(0.3))
    carte(s, x, Inches(1.95), wt, Inches(2.25), T_BLEU)
    t = zone(s, x + Inches(0.25), Inches(2.1), wt - Inches(0.5), Inches(2.0))
    # Même corps pour tous les chiffres : sinon le libellé du plus long remonte
    # et les quatre tuiles cessent d'être alignées.
    par(t, chiffre, 44, BLEU, True, 0, premier=True)
    par(t, libelle, 16, ARDOISE, True, 3)
    par(t, detail, 12.5, GRIS, False, 0)

# La chaîne de confiance, de bout en bout.
t = zone(s, MARGE, Inches(4.6), LARGEUR, Inches(0.4))
par(t, "La chaîne de bout en bout, en fonctionnement", 14, GRIS, True, 0, premier=True)
maillons = ["Registre\nnational", "e-Signet", "Guichet\nUnique", "Portefeuille\ndu citoyen",
            "Vérificateur\ntiers"]
wm, hm, gap = Inches(1.95), Inches(1.0), Inches(0.46)
for i, m in enumerate(maillons):
    x = MARGE + i * (wm + gap)
    carte(s, x, Inches(5.15), wm, hm, T_VERT if i in (0, 2) else T_BLEU, 0.12)
    t = zone(s, x, Inches(5.15), wm, hm, MSO_ANCHOR.MIDDLE)
    for j, ligne in enumerate(m.split("\n")):
        par(t, ligne, 14, ACCENT if i in (0, 2) else BLEU, True, 0, PP_ALIGN.CENTER,
            premier=(j == 0))
    if i < len(maillons) - 1:
        f = s.shapes.add_shape(MSO_SHAPE.RIGHT_ARROW, x + wm + Inches(0.08),
                               Inches(5.52), gap - Inches(0.16), Inches(0.26))
        f.fill.solid(); f.fill.fore_color.rgb = GRIS
        f.line.fill.background(); f.shadow.inherit = False
t = zone(s, MARGE, Inches(6.3), LARGEUR, Inches(0.4))
par(t, "En vert : écrit pour ce travail.  En bleu : logiciels tiers.", 11.5, GRIS,
    False, 0, premier=True, italique=True)
notes(s, "Les cinq services — acte de naissance, carte d'identité, passeport, "
         "attestation de résidence, permis — délivrent un PDF qui porte "
         "l'attestation signée. Chacun a sa propre position de révocation : "
         "retirer un permis n'emporte pas l'acte de naissance. La chaîne complète "
         "fonctionne : on s'enrôle, on s'authentifie, on reçoit un document, on le "
         "range dans son téléphone, un tiers le vérifie sans contacter l'État.")


# ═══════════════════════════════════════════ 5. Le résultat central
s = diapo()
titre(s, "La conformité ne garantit pas l'interopérabilité", "résultat principal")

# Colonne gauche : les douze incompatibilités.
wg = Inches(5.3)
carte(s, MARGE, Inches(1.95), wg, Inches(3.97), T_BLEU)
t = zone(s, MARGE + Inches(0.35), Inches(1.95), wg - Inches(0.7), Inches(3.97),
         MSO_ANCHOR.MIDDLE)
par(t, "12", 60, BLEU, True, 0, premier=True)
par(t, "incompatibilités entre systèmes pourtant conformes aux mêmes normes", 16,
    ARDOISE, True, 14)
for ex in ("Deux versions d'un même brouillon nomment différemment le même champ",
           "Un schéma fermé refuse une étiquette pourtant valide",
           "Un vérificateur officiel n'accepte qu'un des deux formats W3C"):
    par(t, "·  " + ex, 13, GRIS, False, 6)

# Colonne droite : les deux défauts de sécurité.
xd = MARGE + wg + Inches(0.35)
wd = LARGEUR - wg - Inches(0.35)
t = zone(s, xd, Inches(1.95), wd, Inches(0.5))
par(t, "2 défauts de sécurité réels, trouvés et corrigés", 17, ALERTE, True, 0,
    premier=True)
defauts = [
    ("Une signature qui ne couvrait pas tout",
     "Le nom du porteur pouvait être modifié sans détection — invisible à deux "
     "vérificateurs indépendants."),
    ("Une clé d'État reconstructible",
     "Recalculable depuis une graine devinable. Établi en la reconstruisant ; "
     "corrigé par rotation et révocation de 20 attestations."),
]
yd = Inches(2.55)
for tete, corps in defauts:
    carte(s, xd, yd, wd, Inches(1.62), T_ROUGE)
    t = zone(s, xd + Inches(0.3), yd + Inches(0.2), wd - Inches(0.6), Inches(1.3))
    par(t, tete, 15.5, ALERTE, True, 4, premier=True)
    par(t, corps, 13, ARDOISE, False, 0)
    yd += Inches(1.75)

t = zone(s, MARGE, Inches(6.45), LARGEUR, Inches(0.5))
par(t, "Dans les deux cas, la cryptographie fonctionnait : ce qui était en défaut, "
       "c'est ce qu'on lui faisait couvrir et la façon d'en garder la clé.",
    13.5, BLEU, True, 0, premier=True, italique=True)
notes(s, "C'est le résultat que je retiens. Mes attestations étaient conformes au "
         "modèle W3C, et pourtant refusées par des logiciels officiels, sur des "
         "points où la norme laisse le choix. Chaque liberté est raisonnable ; leur "
         "accumulation crée un espace où deux implémentations conformes ne se "
         "rencontrent jamais. Pour la clé : je ne l'ai pas énoncé au conditionnel, "
         "je l'ai reconstruite. Elle permettait de signer un acte de naissance au "
         "nom de la République.")


# ═══════════════════════════════════════════ 6. Points validés
s = diapo()
titre(s, "Validé par des tests qui cherchent l'échec", "points validés")

valides = [
    ("Authentification e-Signet", "8 appels d'API — parcours complet"),
    ("Résistance à la falsification", "6 altérations — toutes rejetées"),
    ("Cinq conditions de vérification", "5 attaques simulées — toutes refusées"),
    ("Révocation", "liste publiée — le bit suit dans les deux sens"),
    ("Délivrance au portefeuille", "Inji Web et portefeuille mobile — aboutie"),
    ("Vérification par Inji Verify", "attestations JSON-LD — positive"),
    ("Rotation de la clé de l'État", "20 attestations révoquées et réémises"),
    ("Enrôlement biométrique", "déduplication avec arbitrage humain"),
]
wv = (LARGEUR - Inches(0.4)) / 2
hv, gv = Inches(0.95), Inches(0.14)
for i, (tete, preuve) in enumerate(valides):
    col, lig = i % 2, i // 2
    x = MARGE + col * (wv + Inches(0.4))
    y = Inches(1.95) + lig * (hv + gv)
    carte(s, x, y, wv, hv, T_VERT, 0.1)
    pastille(s, x + Inches(0.22), y + (hv - Inches(0.48)) / 2, Inches(0.48), ACCENT,
             "✓", 16)
    t = zone(s, x + Inches(0.9), y, wv - Inches(1.1), hv, MSO_ANCHOR.MIDDLE)
    par(t, tete, 16, ACCENT, True, 1, premier=True)
    par(t, preuve, 12.5, ARDOISE, False, 0)
notes(s, "Un point de méthode : la démonstration à l'écran n'éprouve que le succès. "
         "Chaque ligne ici a été validée aussi par ce qui doit échouer : un "
         "document falsifié, une attestation volée, une présentation rejouée, un "
         "document révoqué. Un système d'identité ne se juge pas à ce qu'il accepte.")


# ═══════════════════════════════════════════ 7. État de la rédaction
s = diapo()
titre(s, "Le mémoire est rédigé ; il reste à le finaliser", "rédaction")

wl = Inches(3.4)
for i, (chiffre, libelle) in enumerate([("25 300", "mots"), ("34", "tableaux"),
                                         ("7", "figures")]):
    y = Inches(1.95) + i * Inches(1.55)
    carte(s, MARGE, y, wl, Inches(1.35), T_BLEU)
    t = zone(s, MARGE + Inches(0.35), y, wl - Inches(0.7), Inches(1.35), MSO_ANCHOR.MIDDLE)
    par(t, chiffre, 38, BLEU, True, 0, premier=True)
    par(t, libelle, 15, GRIS, True, 0)

pieces = [
    ("Introduction générale", "rédigé", True),
    ("1 · Contexte et problématique", "rédigé", True),
    ("2 · État de l'art", "rédigé", True),
    ("3 · Analyse et conception", "rédigé", True),
    ("4 · Réalisation", "conclusion à écrire", False),
    ("5 · Validation et résultats", "rédigé", True),
    ("Conclusion générale", "rédigé", True),
    ("Résumé, abstract, listes paginées", "rédigé", True),
]
xp = MARGE + wl + Inches(0.5)
wp = LARGEUR - wl - Inches(0.5)
hp = Inches(0.56)
for i, (piece, etat, fini) in enumerate(pieces):
    y = Inches(1.95) + i * (hp + Inches(0.06))
    carte(s, xp, y, wp, hp, T_BLEU if fini else T_AMBRE, 0.15)
    t = zone(s, xp + Inches(0.3), y, wp - Inches(3.0), hp, MSO_ANCHOR.MIDDLE)
    par(t, piece, 15, ARDOISE, True, 0, premier=True)
    # Le texte s'arrête avant la pastille, qui occupe le bord droit de la carte.
    t = zone(s, xp + wp - Inches(3.0), y, Inches(2.45), hp, MSO_ANCHOR.MIDDLE)
    par(t, etat, 13.5, ACCENT if fini else AMBRE, True, 0, PP_ALIGN.RIGHT, premier=True)
    # La couleur dit l'état ; la pastille la rend visible même en noir et blanc.
    d = s.shapes.add_shape(MSO_SHAPE.OVAL, xp + wp - Inches(0.22) - Inches(0.07),
                           y + (hp - Inches(0.16)) / 2, Inches(0.16), Inches(0.16))
    d.fill.solid(); d.fill.fore_color.rgb = ACCENT if fini else AMBRE
    d.line.fill.background(); d.shadow.inherit = False
notes(s, "Les cinq chapitres sont rédigés et cohérents entre eux — j'ai vérifié les "
         "chiffres d'un chapitre à l'autre. Il reste la conclusion du chapitre 4, "
         "la page de garde et les remerciements, et deux passages qui attendent une "
         "source.")


# ═══════════════════════════════════════════ 8. Planning restant
s = diapo()
titre(s, "Ce qui reste, dans l'ordre", "planning restant")

phases = [
    ("S+1", "Le texte",
     ["Conclusion du chapitre 4", "Page de garde, remerciements",
      "Sourcer deux passages (PN-RAVEC, coût du parcours)"]),
    ("S+2", "La démonstration",
     ["Recapturer les portraits des citoyens enrôlés", "Captures d'écran du parcours",
      "Adresse stable pour la liste de révocation"]),
    ("S+3", "Relecture et dépôt",
     ["Relecture intégrale", "Vérification des 28 références", "Mise en page finale"]),
    ("S+4", "La soutenance",
     ["Support de présentation", "Démonstration de bout en bout",
      "Questions probables du jury"]),
]
wph = (LARGEUR - 3 * Inches(0.3)) / 4
ligne_y = Inches(2.35)
axe = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, MARGE + Inches(0.3), ligne_y + Inches(0.26),
                         LARGEUR - Inches(0.6), Inches(0.05))
axe.fill.solid(); axe.fill.fore_color.rgb = PALE
axe.line.fill.background(); axe.shadow.inherit = False
for i, (sem, tete, taches) in enumerate(phases):
    x = MARGE + i * (wph + Inches(0.3))
    pastille(s, x + (wph - Inches(0.58)) / 2, ligne_y, Inches(0.58), BLEU, sem, 13)
    carte(s, x, Inches(3.25), wph, Inches(3.05), T_BLEU)
    t = zone(s, x + Inches(0.25), Inches(3.45), wph - Inches(0.5), Inches(2.8))
    par(t, tete, 16.5, BLEU, True, 10, premier=True)
    for tache in taches:
        par(t, "·  " + tache, 13, ARDOISE, False, 7)

t = zone(s, MARGE, Inches(6.5), LARGEUR, Inches(0.4))
par(t, "Échéances en semaines à compter de ce point d'étape — à caler sur la date "
       "de soutenance.", 12, GRIS, False, 0, premier=True, italique=True)
notes(s, "Le texte d'abord, parce que c'est ce qui conditionne le dépôt. La "
         "démonstration ensuite : deux points techniques la conditionnent. Les "
         "portraits, parce qu'aucun citoyen enrôlé n'en a encore. Et l'adresse de "
         "la liste de révocation, qui est aujourd'hui provisoire alors qu'elle est "
         "gravée dans chaque attestation au moment de la signature.")


# ═══════════════════════════════════════════ 9. Pour l'échange
s = diapo(BLEU)
tf = zone(s, MARGE, Inches(0.6), LARGEUR, Inches(1.3))
par(tf, "POUR L'ÉCHANGE", 13, PALE, True, 4, premier=True)
par(tf, "Trois points sur lesquels votre avis m'aiderait", 30, BLANC, True, 0)

questions = [
    ("Périmètre",
     "Le registre national a été ajouté en cours de route. Faut-il le présenter comme "
     "contribution principale, ou comme moyen au service de la démonstration ?"),
    ("Sources",
     "L'état d'avancement du PN-RAVEC reste à documenter. Quelle source "
     "institutionnelle privilégier ?"),
    ("Limite ou correction",
     "Inji Verify refuse le format du code porté par les actes. Corriger avant la "
     "soutenance, ou le présenter comme un résultat de la confrontation ?"),
]
yq = Inches(2.15)
for i, (tete, corps) in enumerate(questions, start=1):
    pastille(s, MARGE, yq + Inches(0.08), Inches(0.6), ACCENT, str(i), 18)
    t = zone(s, MARGE + Inches(0.95), yq, LARGEUR - Inches(0.95), Inches(1.3))
    par(t, tete, 19, BLANC, True, 3, premier=True)
    par(t, corps, 15, PALE, False, 0)
    yq += Inches(1.42)

t = zone(s, MARGE, Inches(6.55), LARGEUR, Inches(0.5))
par(t, "Merci — place aux échanges.", 18, BLANC, True, 0, premier=True)
notes(s, "Trois vraies questions, que je n'ai pas tranchées seul. La troisième est "
         "la plus intéressante : corriger serait simple — émettre le document aussi "
         "au format JSON-LD, qui donne d'ailleurs un code deux fois moins dense. Mais "
         "l'écart est en lui-même un résultat : un document authentique déclaré "
         "invalide par un vérificateur officiel.")


numeroter()
prs.save(SORTIE)
print("écrit ->", os.path.basename(SORTIE), "·", len(prs.slides), "diapositives")
