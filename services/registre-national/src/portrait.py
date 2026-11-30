"""Dérivation du portrait d'état civil à partir d'une capture.

Le portrait n'est pas la capture. La capture est pleine résolution et sert
à calculer un gabarit ; elle est effacée dès l'extraction. Le portrait est
recadré sur le visage, réduit, compressé, et conservé — c'est l'image qui
figure sur l'attestation, comme sur toute carte d'identité.

La réduction est délibérée. Un portrait de cette taille suffit à un
contrôle humain et se prête mal à une reconnaissance automatique fine :
on garde l'usage qu'on veut servir, pas celui qu'on ne veut pas.

Le cadrage suit la règle des documents d'identité : le visage occupe
l'essentiel de la hauteur, avec de l'air au-dessus de la tête et les
épaules amorcées en bas. Un simple recadrage sur la boîte du détecteur
donnerait une tête coupée au menton.
"""
import cv2
import numpy as np

# Portrait au format 4:5, celui des photographies d'identité.
LARGEUR = 320
HAUTEUR = 400

# Marges autour de la boîte du visage, en proportion de sa hauteur.
# Elles diffèrent volontairement : on cadre un visage, pas un rectangle.
MARGE_HAUT = 0.55      # front et cheveux
MARGE_BAS = 0.45       # menton et amorce des épaules
MARGE_COTE = 0.40

QUALITE = 82           # au-delà, le fichier grossit sans gain visible


def derive(image: np.ndarray, ligne: np.ndarray) -> bytes | None:
    """Rend un portrait JPEG recadré, ou None si le cadrage est impossible.

    `ligne` est une détection au format du détecteur : les quatre premières
    valeurs sont la boîte du visage (x, y, largeur, hauteur).
    """
    if image is None or ligne is None or len(ligne) < 4:
        return None

    h_img, l_img = image.shape[:2]
    x, y, l, h = (float(v) for v in ligne[:4])
    if l <= 0 or h <= 0:
        return None

    # Cadrage souhaité, avant contact avec les bords.
    haut = y - h * MARGE_HAUT
    bas = y + h * (1 + MARGE_BAS)
    gauche = x - l * MARGE_COTE
    droite = x + l * (1 + MARGE_COTE)

    # Le rapport 4:5 est imposé en élargissant la dimension déficitaire,
    # jamais en rognant l'autre : rogner ramènerait la tête coupée qu'on
    # cherche précisément à éviter.
    largeur_c, hauteur_c = droite - gauche, bas - haut
    if largeur_c / hauteur_c > LARGEUR / HAUTEUR:
        manque = largeur_c * HAUTEUR / LARGEUR - hauteur_c
        haut -= manque / 2
        bas += manque / 2
    else:
        manque = hauteur_c * LARGEUR / HAUTEUR - largeur_c
        gauche -= manque / 2
        droite += manque / 2

    # Les bords de l'image sont une contrainte, pas une erreur : on complète
    # par du gris neutre plutôt que de décentrer le visage.
    x0, y0 = int(round(gauche)), int(round(haut))
    x1, y1 = int(round(droite)), int(round(bas))
    fond = np.full((y1 - y0, x1 - x0, 3), 240, dtype=np.uint8)

    sx0, sy0 = max(0, x0), max(0, y0)
    sx1, sy1 = min(l_img, x1), min(h_img, y1)
    if sx1 <= sx0 or sy1 <= sy0:
        return None
    fond[sy0 - y0:sy1 - y0, sx0 - x0:sx1 - x0] = image[sy0:sy1, sx0:sx1]

    # INTER_AREA est le bon choix pour réduire : il moyenne au lieu
    # d'échantillonner, et ne fabrique pas d'aliasing sur les cheveux.
    vignette = cv2.resize(fond, (LARGEUR, HAUTEUR), interpolation=cv2.INTER_AREA)

    ok, encode = cv2.imencode(".jpg", vignette,
                              [int(cv2.IMWRITE_JPEG_QUALITY), QUALITE])
    return encode.tobytes() if ok else None
