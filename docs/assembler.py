#!/usr/bin/env python3
"""Assemble les pièces du mémoire en un seul document markdown."""
import os, re, io

DOCS = os.path.expanduser("~/Desktop/guichet-unique/docs")
SORTIE = os.path.join(DOCS, "Memoire-complet.md")

# ordre de reliure
PIECES = [
    ("Page-de-garde.md",        True),   # True = saut de page après
    ("Resume-Abstract.md",      True),
    ("__TOC__",                 True),
    ("__FIGURES__",             True),
    ("__TABLEAUX__",            True),
    # Les sigles se lisent avant le texte, pas après : un lecteur qui bute
    # sur « OpenID4VCI » au chapitre 2 ne doit pas chercher en fin de volume.
    ("Abreviations.md",         True),
    ("Introduction-generale.md", True),
    ("Chapitre-1.md",           True),
    ("Chapitre-2.md",           True),
    ("Chapitre-3.md",           True),
    ("Chapitre-4.md",           True),
    ("Chapitre-5.md",           True),
    ("Conclusion-generale.md",  True),
    ("Bibliographie.md",        True),
    ("Annexes.md",              False),
]

def lire(nom):
    return io.open(os.path.join(DOCS, nom), encoding="utf-8").read()

def retirer_notes(txt):
    """Supprime les blocs « Note de rédaction — à retirer avant impression »."""
    lignes, sortie, dans_note = txt.split("\n"), [], False
    for ln in lignes:
        s = ln.strip()
        if s.startswith(">") and "Note de rédaction" in s:
            dans_note = True
            continue
        if dans_note:
            if s.startswith(">"):
                continue
            dans_note = False
            if not s:
                continue
        sortie.append(ln)
    return "\n".join(sortie)

def specifique(nom, txt):
    """Retouches propres à certaines pièces avant reliure."""
    if nom == "Resume-Abstract.md":
        # la variante courte est un brouillon de travail : elle ne se relie pas
        txt = re.split(r"^# Variante courte", txt, flags=re.M)[0]
        # l'en-tête fait doublon avec la page de garde
        txt = re.sub(r"\A# Résumé et Abstract\s*\n+\*\*Mémoire[^\n]*\n", "", txt)
    if nom == "Bibliographie.md":
        # les annexes de la bibliographie descendent d'un niveau
        txt = txt.replace("\n## Annexe", "\n## Annexe")
    return txt


def nettoyer(txt, nom=""):
    txt = specifique(nom, txt)
    txt = retirer_notes(txt)
    txt = re.sub(r"\n{4,}", "\n\n\n", txt)
    # les séparateurs en tout début de pièce ne servent plus à rien
    txt = re.sub(r"\A(\s*---\s*\n)+", "", txt)
    return txt.strip()


# ── première passe : collecte des figures et des tableaux
figures, tableaux = [], []
for nom, _ in PIECES:
    if nom.startswith("__"):
        continue
    t = nettoyer(lire(nom), nom)
    for lg, _chemin in re.findall(r"!\[(.*?)\]\((.+?)\)", t):
        figures.append(lg)
    for tb in re.findall(r"^\*\*(Tableau [^*]+)\*\*\s*$", t, re.M):
        tableaux.append(tb.strip())

def liste(titre, items, vide, marqueur):
    """La liste est un CHAMP Word, non une énumération recopiée.

    Une liste en puces se périme dès qu'une figure change de place, et elle ne
    peut porter aucun numéro de page — rien ne la relie au document. Le champ,
    lui, est dressé par Word d'après le style des légendes : il se recalcule à
    la touche F9, pagination comprise.

    Le comptage ci-dessus reste utile : il vérifie, à l'assemblage, qu'aucune
    légende n'a été oubliée.
    """
    if not items:
        return f"# {titre}\n\n*{vide}*"
    return f"# {titre}\n\n{marqueur}"


# ── seconde passe : assemblage
morceaux = []
for nom, saut in PIECES:
    if nom == "__TOC__":
        bloc = ("# TABLE DES MATIÈRES\n\n"
                "<!--TOC-->\n\n"
                "*Sous Word : sélectionner tout le document (Ctrl+A ou Cmd+A) puis "
                "appuyer sur F9 pour calculer la pagination.*")
    elif nom == "__FIGURES__":
        bloc = liste("LISTE DES FIGURES", figures, "aucune figure",
                     "<!--TOC-FIGURES-->")
    elif nom == "__TABLEAUX__":
        bloc = liste("LISTE DES TABLEAUX", tableaux, "aucun tableau",
                     "<!--TOC-TABLEAUX-->")
    else:
        bloc = nettoyer(lire(nom), nom)
    morceaux.append(bloc)
    if saut:
        morceaux.append("<!--PAGEBREAK-->")

io.open(SORTIE, "w", encoding="utf-8").write("\n\n".join(morceaux) + "\n")

print(f"assemblé -> {os.path.basename(SORTIE)}")
print(f"  figures recensées  : {len(figures)}")
print(f"  tableaux recensés  : {len(tableaux)}")
print(f"  pièces reliées     : {len([p for p, _ in PIECES if not p.startswith('__')])}")
