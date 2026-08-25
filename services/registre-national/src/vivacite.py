"""Détection d'usurpation — photographie ou écran présenté à la caméra.

Étape 5 de l'étude, et la plus délicate à tenir honnêtement.

L'étude comptait sur le module fourni par DeepFace. L'étape 3 ayant écarté
DeepFace au profit de SFace, ce module n'est plus disponible, et le zoo
OpenCV — la source de confiance retenue pour YuNet et SFace — n'en propose
aucun. Il a donc fallu le construire.

Ce qui est implémenté, et ce que cela vaut :

**Analyse passive, sur une seule image.** Quatre indicateurs mesurent des
traces caractéristiques d'une image re-photographiée : le moiré d'un écran,
l'aplatissement de texture d'un tirage papier, l'appauvrissement chromatique,
et les grandes plages de reflet spéculaire. Ce sont des **heuristiques
explicables**, non un modèle entraîné. Elles arrêtent une photographie
imprimée ordinaire et un écran médiocre ; elles ne prétendent pas résister à
un écran de qualité ni à une vidéo.

**Vérification active, sur plusieurs images.** Le poste demande un mouvement
au hasard, et l'on vérifie qu'il a lieu. C'est la seule des deux à opposer
une vraie difficulté à un tirage papier : une photographie ne tourne pas la
tête.

Aucune des deux n'a la valeur d'une capture en profondeur ou en infrarouge,
qui reste la réponse sérieuse au problème et que le matériel disponible ne
permet pas. Cette limite est énoncée dans l'étude et ne doit pas être
oubliée à la soutenance.
"""
import cv2
import numpy as np

# Poids des quatre indicateurs passifs. Le moiré pèse le plus : c'est la
# trace la plus spécifique d'un écran, et la plus difficile à effacer.
POIDS = {
    "moire":      0.35,
    "texture":    0.30,
    "chromatique": 0.20,
    "reflet":     0.15,
}

# Deux seuils, et non un — la première version n'en avait qu'un, et les
# essais ont montré pourquoi c'était insuffisant.
#
# L'indicateur de moiré s'est révélé confondre la trame d'un écran avec les
# blocs 8x8 de la compression JPEG : une image authentique issue d'un flux
# compressé obtenait un moiré de 0,0, c'est-à-dire le pire score possible.
# Une heuristique qui accuse une image authentique ne peut pas décider seule.
#
# D'où la distinction :
#   - en dessous de REJET, le faisceau d'indices est accablant et l'analyse
#     passive suffit à refuser (cas d'un tirage papier ordinaire) ;
#   - entre REJET et DOUTE, l'échantillon est marqué douteux et laissé à la
#     vérification active, qui est le véritable garde-fou ;
#   - au-dessus de DOUTE, rien à signaler.
SEUIL_REJET = 0.30
SEUIL_DOUTE = 0.55


def _moire(gris: np.ndarray) -> float:
    """Cherche les pics périodiques d'une trame d'écran.

    Un écran photographié laisse dans le spectre de Fourier des pics isolés
    en moyenne et haute fréquence, absents d'un visage réel dont le spectre
    décroît régulièrement. On mesure à quel point les pics dépassent leur
    voisinage : plus ils dépassent, plus l'écran est probable.
    """
    f = np.fft.fftshift(np.abs(np.fft.fft2(gris.astype(np.float32))))
    h, w = f.shape
    cy, cx = h // 2, w // 2
    # On ignore le centre (basses fréquences, dominé par la forme du visage).
    masque = np.ones_like(f, bool)
    r = max(8, min(h, w) // 12)
    masque[cy - r:cy + r, cx - r:cx + r] = False
    bande = f[masque]
    if bande.size == 0:
        return 1.0
    mediane = float(np.median(bande))
    if mediane <= 0:
        return 1.0
    # Rapport du 99,9e centile à la médiane : élevé si des pics se détachent.
    saillance = float(np.percentile(bande, 99.9)) / mediane
    # Au-delà de 60, la trame est franche ; en dessous de 15, rien de suspect.
    return float(np.clip(1.0 - (saillance - 15.0) / 45.0, 0.0, 1.0))


def _texture(gris: np.ndarray) -> float:
    """Mesure la richesse de texture fine.

    La peau réelle porte un grain — pores, duvet, micro-relief — que le
    papier et l'écran atténuent. On compare l'énergie des hautes fréquences
    à l'énergie totale.
    """
    flou = cv2.GaussianBlur(gris, (5, 5), 0)
    detail = cv2.absdiff(gris, flou).astype(np.float32)
    total = float(gris.std()) + 1e-6
    richesse = float(detail.std()) / total
    # 0,18 et plus : texture franche. En dessous de 0,05 : surface lissée.
    return float(np.clip((richesse - 0.05) / 0.13, 0.0, 1.0))


def _chromatique(visage: np.ndarray) -> float:
    """Mesure la diversité des couleurs.

    Un tirage et un écran restituent une gamme appauvrie. On regarde la
    dispersion de la saturation dans l'espace TSV.
    """
    tsv = cv2.cvtColor(visage, cv2.COLOR_BGR2HSV)
    dispersion = float(tsv[:, :, 1].std())
    # 40 et plus : gamme riche. En dessous de 12 : gamme écrasée.
    return float(np.clip((dispersion - 12.0) / 28.0, 0.0, 1.0))


def _reflet(gris: np.ndarray) -> float:
    """Cherche les grandes plages de reflet spéculaire d'un écran.

    Un écran renvoie souvent une nappe lumineuse étendue et uniforme, là où
    un visage réel ne produit que de petits points brillants.
    """
    _, brillants = cv2.threshold(gris, 235, 255, cv2.THRESH_BINARY)
    part = float(np.count_nonzero(brillants)) / brillants.size
    # Au-delà de 12 % de la surface, la nappe est suspecte.
    return float(np.clip(1.0 - (part - 0.02) / 0.10, 0.0, 1.0))


def verdict_passif(score: float) -> str:
    """REJET, DOUTE ou RIEN — l'analyse passive ne tranche que les cas nets."""
    if score < SEUIL_REJET:
        return "REJET"
    return "DOUTE" if score < SEUIL_DOUTE else "RIEN"


def analyser_passif(image: np.ndarray, cadre) -> tuple[float, dict]:
    """Rend un score de vivacité dans [0, 1] et le détail des indicateurs.

    Le visage est ramené à une taille fixe : sans cela, la mesure spectrale
    dépendrait de la résolution de la capture et deux échantillons ne
    seraient pas comparables.
    """
    x, y, lv, hv = (int(v) for v in cadre[:4])
    x, y = max(0, x), max(0, y)
    visage = image[y:y + hv, x:x + lv]
    if visage.size == 0:
        return 0.0, {}
    visage = cv2.resize(visage, (128, 128))
    gris = cv2.cvtColor(visage, cv2.COLOR_BGR2GRAY)

    indicateurs = {
        "moire":       round(_moire(gris), 4),
        "texture":     round(_texture(gris), 4),
        "chromatique": round(_chromatique(visage), 4),
        "reflet":      round(_reflet(gris), 4),
    }
    score = sum(indicateurs[k] * POIDS[k] for k in POIDS)
    return round(score, 4), indicateurs


# ─── Vérification active ───────────────────────────────────────────

MOUVEMENTS = ("GAUCHE", "DROITE")


def _lacet(ligne) -> float:
    """Estime le lacet — la rotation gauche/droite — à partir des repères.

    YuNet fournit cinq points : deux yeux, le nez, deux coins de bouche. La
    position du nez entre les deux yeux se décale quand la tête tourne. La
    mesure est grossière mais suffit à distinguer un franc mouvement.
    """
    p = np.asarray(ligne[4:14], dtype=np.float32).reshape(5, 2)
    oeil_d, oeil_g, nez = p[0], p[1], p[2]
    milieu = (oeil_d + oeil_g) / 2.0
    ecart = float(np.linalg.norm(oeil_g - oeil_d)) + 1e-6
    return float((nez[0] - milieu[0]) / ecart)


def verifier_actif(sequences: list, mouvement: str) -> tuple[bool, dict]:
    """Vérifie qu'un mouvement demandé a bien eu lieu.

    `sequences` porte, pour chaque image, la ligne de détection de YuNet.
    Deux conditions : la géométrie doit changer — une image figée présentée
    à la caméra ne bouge pas — et le lacet doit varier dans le sens demandé.
    """
    if len(sequences) < 2:
        return False, {"motif": "Au moins deux images sont nécessaires"}

    lacets = [_lacet(l) for l in sequences]
    amplitude = max(lacets) - min(lacets)
    sens = lacets[-1] - lacets[0]

    detail = {
        "mouvement_demande": mouvement,
        "lacets": [round(v, 3) for v in lacets],
        "amplitude": round(amplitude, 3),
        "sens": round(sens, 3),
        "images": len(sequences),
    }

    if amplitude < 0.12:
        detail["motif"] = ("Aucun mouvement détecté — une image figée "
                           "présentée à la caméra ne tourne pas la tête")
        return False, detail

    attendu_positif = mouvement == "DROITE"
    if (sens > 0) != attendu_positif:
        detail["motif"] = f"Mouvement inverse de celui demandé ({mouvement})"
        return False, detail

    return True, detail
