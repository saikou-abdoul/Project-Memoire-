# RAPPORT — Le registre national

## Ce qui a été construit, mesuré, et ce qui ne fonctionne pas

> Rapport rédigé après réalisation, le 25 août 2026. Toutes les valeurs sont
> relevées sur le service en fonctionnement. Il complète l'*Étude — Un registre
> national à enrôlement biométrique réel*, qui l'avait spécifié avant l'écriture :
> le présent document rend compte de ce qui a effectivement été fait, y compris
> des écarts.

---

# 1. Ce qui a été construit

Un service d'enrôlement biométrique et d'identité, écrit pour ce mémoire, qui
remplace le simulateur d'identité fourni par MOSIP.

**Tableau 1.1 — Volume de code**

| Fichier | Rôle | Lignes |
|---|---|---|
| `main.py` | points d'entrée | 527 |
| `esignet.py` | façade MOSIP | 232 |
| `biometrie.py` | détection et qualité | 218 |
| `vivacite.py` | détection d'usurpation | 169 |
| `gabarit.py` | extraction et comparaison | 111 |
| `config.py` | seuils et paramètres | 48 |
| `db.py` | accès à la base | 44 |
| `001_init.sql` | schéma initial | 123 |
| `003_esignet.sql` | façade e-Signet | 52 |
| `002_image_transitoire.sql` | image de travail | 23 |
| **Total** | | **1 547** |

Le service expose **21 points d'entrée**, répartis en deux façades : celle
d'enrôlement, destinée à l'agent, et celle d'identité, destinée à e-Signet.

---

# 2. L'architecture

## 2.1 Un service distinct

Le registre est un service à part, avec sa propre base. Ce n'est pas une
commodité : dans un déploiement réel, un registre national relève d'une autorité
distincte de celle qui exploite un guichet. Le découpage retenu au chapitre 3
l'imposait.

Il est écrit en **Python**, là où le reste de la plateforme est en Node.js. Ce
choix découle de la bibliothèque de traitement d'images retenue, et il est
cohérent avec le principe précédent : deux autorités distinctes n'ont pas à
partager une pile technique.

## 2.2 Deux schémas de base

**Tableau 2.1 — Séparation des données**

| Schéma | Contenu |
|---|---|
| `etat_civil` | identité, statut, identifiant attribué |
| `biometrie` | captures, gabarits, déduplications, journal |
| `esignet` | codes à usage unique, jetons d'échange, clé de signature |

La séparation entre état civil et biométrie répond à une exigence de l'étude :
qu'un accès à l'un ne livre pas l'autre. Elle est ici **logique** — deux schémas
— et non **physique** — deux serveurs. C'est une limite à énoncer, pas à masquer.

## 2.3 Le journal

Toute lecture, capture, extraction ou comparaison y est inscrite. Il compte
**74 entrées** à ce jour.

Il est en **insertion seule**, garanti par deux règles PostgreSQL qui annulent
les mises à jour et les suppressions. Une contrainte qui ne dépend que du code
applicatif n'est pas une garantie : elle se perd au premier remaniement.

---

# 3. L'enrôlement

## 3.1 Les six étapes

**Tableau 3.1 — Le parcours, et ce qui peut l'interrompre**

| # | Étape | Motif de refus |
|---|---|---|
| 1 | Ouverture du dossier | champs manquants |
| 2 | Capture du visage | aucun visage, ou plusieurs |
| 3 | Contrôle d'usurpation | échantillon jugé non vivant |
| 4 | Évaluation de la qualité | score global ou plancher non atteint |
| 5 | Extraction du gabarit | — |
| 6 | Déduplication 1:N | doublon détecté |

**Aucun identifiant n'est attribué avant l'étape 6.** L'identifiant ne se mérite
qu'après la déduplication — c'est ce qui distingue une demande d'une identité.

L'identifiant est tiré au hasard sur quatorze chiffres. Il ne porte ni date, ni
lieu, ni rang d'enrôlement : un identifiant qui se décode renseigne sur son
porteur.

## 3.2 L'ordre des contrôles

Le contrôle d'usurpation passe **avant** celui de la qualité, et cet ordre n'est
pas indifférent.

Un tirage papier bien éclairé obtient d'excellents scores de qualité. Contrôler
la qualité d'abord reviendrait à valider proprement une usurpation avant de
s'apercevoir qu'elle en est une.

## 3.3 Ce que la qualité mesure

Cinq critères pondérés, sur l'échelle de 0 à 100 retenue par MOSIP : netteté,
luminosité, contraste, taille du visage dans le cadre — critère ICAO — et
centrage.

À quoi s'ajoutent des **planchers par critère**. La première version ne retenait
que la moyenne pondérée, et une image franchement floue passait : avec une
netteté de 0,3 sur 100, la taille et le centrage suffisaient à porter le total
au-dessus du seuil.

> **Une moyenne masque toujours un effondrement isolé.**

Un échantillon doit désormais satisfaire le score global **et** chaque plancher.

## 3.4 La déduplication

Le gabarit du candidat est comparé à tous les gabarits actifs du même modèle et
de la même modalité. Trois issues, et non deux :

**Tableau 3.2 — Les trois décisions**

| Distance cosinus | Décision | Conséquence |
|---|---|---|
| ≤ 0,55 | DOUBLON | enrôlement refusé, aucun identifiant |
| entre 0,55 et 0,72 | LITIGE | soumis à un agent |
| ≥ 0,72 | NOUVEAU | identifiant attribué |

La zone intermédiaire n'est pas une faiblesse. C'est la reconnaissance qu'un
système biométrique ne décide pas seul — ce que MOSIP nomme adjudication manuelle
et laisse explicitement à l'implémenteur. La décision de l'agent est inscrite avec
son nom.

---

# 4. La substitution au simulateur de MOSIP

## 4.1 Le mécanisme

e-Signet ne parle pas à un registre : il parle à un **greffon**, qui se contente
d'appeler une interface HTTP. Une seule variable d'environnement suffit donc à le
rediriger.

Le registre expose les sept points d'entrée qu'attend ce greffon, contrat établi
par lecture du greffon et du code source publié par MOSIP.

## 4.2 Le point délicat : le pseudonyme

La formule, extraite du code source de MOSIP :

```
pseudonyme = base64( SHA3-256( identifiant ‖ partenaire ) )
```

La concaténation est **directe, sans séparateur** — le format d'origine est
`%s%s`. Un séparateur aurait produit un pseudonyme différent et rompu toutes les
correspondances déjà enregistrées côté guichet.

**Vérification, pour l'identifiant éprouvé :**

| Source | Pseudonyme |
|---|---|
| formule reproduite | `3_wMbF0Epl7KYPFQYb5WKtzSKK32ILdyu33JrxmjpJ4` |
| renvoyé par e-Signet | `3_wMbF0Epl7KYPFQYb5WKtzSKK32ILdyu33JrxmjpJ4` |

Identiques, caractère pour caractère.

C'est un **hachage pur** : aucune clé, aucun sel, aucun état serveur. Ce qui
explique et confirme par le code la stabilité observée au § 5.3.1 du mémoire — un
pseudonyme survit à une reconstruction complète du registre.

## 4.3 Le parcours complet

Le parcours OpenID Connect a été exécuté de bout en bout contre ce registre,
**huit étapes sans navigateur**, avec une image d'e-Signet non modifiée :
découverte, autorisation, code à usage unique, consentement, code d'autorisation,
échange de jetons par `private_key_jwt`, puis `userinfo`.

L'identité renvoyée provient de la base du registre. L'identifiant national n'y
figure pas — seul le pseudonyme.

## 4.4 La minimisation appliquée au registre

Les attributs ne sont renvoyés que si le service les a réclamés. Le registre ne
livre pas tout ce qu'il sait, seulement ce qui lui est demandé.

---

# 5. Les écarts avec l'étude

Deux écarts, tous deux découverts à la mise en œuvre.

## 5.1 SFace à la place de DeepFace

L'étude retenait **DeepFace**. À l'écriture, il est apparu qu'OpenCV embarque déjà
**SFace** — l'un des onze modèles que DeepFace encapsule — accessible sans
TensorFlow.

**Tableau 5.1 — Ce que la substitution change**

| | DeepFace | SFace via OpenCV |
|---|---|---|
| Dépendances | plus d'un gigaoctet | 37 Mo de modèle |
| TensorFlow sur ARM | risque réel | aucun |
| Comparaison de onze modèles | immédiate | perdue |

Le même algorithme par un chemin bien plus léger. Ce que la substitution coûte est
dit aussi : comparer onze modèles entre eux demanderait de réintroduire DeepFace,
ce qui reste une perspective.

## 5.2 Une détection d'usurpation écrite de zéro

L'étude comptait sur le module d'anti-usurpation de DeepFace. L'écart précédent
l'a rendu indisponible, et le zoo OpenCV — la source de confiance retenue pour
YuNet et SFace — n'en propose aucun.

Il a donc fallu construire, et le résultat est le point faible du registre.
Il est traité au § 7.

---

# 6. Ce qui a été mesuré

## 6.1 La discrimination des gabarits

**Tableau 6.1 — Distances cosinus observées**

| Comparaison | Distance | Vérité |
|---|---|---|
| deux captures d'une même personne | **0,021** | même personne |
| personne A ↔ personne B | **0,973** | différentes |
| personne A′ ↔ personne B | **0,985** | différentes |

Un facteur **46** sépare les deux régimes. C'est ce qui rend la déduplication
possible.

## 6.2 Le test décisif

Réenrôlement d'une personne déjà enregistrée :

```
Ibrahim SOUMAH    NOUVEAU   distance = 2,000   comparés = 0   identifiant attribué
Test PERSONNE2    NOUVEAU   distance = 0,973   comparés = 1   identifiant attribué
Ibrahim SOUMAH    DOUBLON   distance = 0,021   comparés = 2   aucun identifiant
```

C'est le critère qui donne son sens au registre : sans lui, une même personne
obtient deux identités et l'unicité de l'identifiant national s'effondre.

## 6.3 La garantie entre modèles

Un gabarit d'un autre modèle a été inséré de force en base. Résultat :

- il est **écarté du champ de comparaison**, et leur nombre est retourné dans la
  réponse plutôt que passé sous silence ;
- une comparaison directe **lève une erreur explicite** : « Modèles différents :
  SFace contre Facenet512 — aucune comparaison possible ».

Deux vecteurs issus de modèles distincts n'habitent pas le même espace. Leur
distance a l'apparence d'un nombre et n'a aucun sens. Renvoyer silencieusement un
score serait la même famille de défaut que la couverture de signature incomplète
du § 5.5.1 du mémoire.

Le filtre est **doublé** : dans la requête SQL et dans la comparaison. Une
garantie qui ne tient qu'à une clause SQL se perd au premier remaniement.

## 6.4 L'état de la base

**Tableau 6.2 — Relevé**

| Élément | Nombre |
|---|---|
| Dossiers ouverts | 14 |
| Enrôlés | 2 |
| Rejetés | 3 |
| Captures | 15 |
| Gabarits | 5 |
| Entrées de journal | 74 |

---

# 7. Ce qui ne fonctionne pas

Cette section est la plus importante du rapport.

## 7.1 La détection d'usurpation ne suffit pas

**Tableau 7.1 — Résultats des essais**

| Échantillon | Verdict | Score |
|---|---|---|
| visage authentique | accepté | 0,757 |
| **tirage papier simulé** | **refusé** | 0,212 |
| **écran simulé** | **accepté** — échec | 0,588 |
| visage authentique, source compressée | accepté, marqué douteux | 0,491 |

L'analyse passive arrête un tirage papier. **Elle n'arrête pas un écran.**

## 7.2 Un indicateur qui accusait à tort

Plus grave que l'échec précédent : une image **authentique**, issue d'un flux
compressé, obtenait un indicateur de moiré de **0,0** — le pire score possible.

La cause est structurelle. Les blocs 8×8 de la compression JPEG produisent dans le
spectre de Fourier les mêmes pics périodiques qu'une trame d'écran. L'indicateur
confond les deux, et rien ne permet de les distinguer simplement.

> **Une heuristique qui accuse une image authentique ne peut pas décider seule.**

D'où la refonte : l'analyse passive rend désormais **trois verdicts** — refus,
doute, rien à signaler — et ne tranche que les cas nets. Entre les deux seuils,
l'échantillon est marqué douteux et laissé à la vérification active.

Le visage est également ramené à une taille fixe avant mesure : sans cela, deux
captures de résolutions différentes n'étaient pas comparables.

## 7.3 La vérification active, seul véritable garde-fou

Le serveur tire au hasard un mouvement — un mouvement connu à l'avance se prépare
— et l'on vérifie sur plusieurs images que le lacet varie dans le sens demandé.

Elle attrape ce que l'analyse passive laissait passer :

```
la même photo présentée trois fois   → refusée, amplitude 0,000
l'écran présenté trois fois          → refusé,  amplitude 0,000
```

Les cinq branches ont été éprouvées, y compris le mouvement inverse et le
mouvement d'amplitude insuffisante.

**Ce qu'elle n'arrête pas** : une vidéo rejouée sur un écran, avec un vrai
mouvement de tête. Seule une capture en profondeur ou en infrarouge répondrait
sérieusement, et le matériel disponible ne le permet pas.

## 7.4 Un défaut relevé en rédigeant ce rapport

Le relevé du § 6.4 fait apparaître **six captures dont l'image n'a jamais été
effacée**.

Ce n'est pas un manquement du code : l'image est conservée entre la capture et
l'extraction du gabarit, et effacée à ce moment-là. Ces six captures ont été
acceptées mais leur gabarit n'a jamais été extrait — les dossiers sont restés en
suspens.

Il n'en demeure pas moins que **des photographies dorment en base sans limite de
durée**. Un dossier abandonné conserve son image indéfiniment. Il manque une
purge automatique des captures non extraites au-delà d'un délai court.

C'est le genre de défaut qu'un audit relèverait, et il est signalé ici plutôt que
découvert par un examinateur.

## 7.5 Les seuils ne sont pas étalonnés

Les seuils de déduplication sont adossés à la recommandation d'OpenCV pour SFace,
non à une mesure sur population. Trois personnes ne font pas un étalonnage : avec
un écart de 0,021 à 0,973, n'importe quelle valeur intermédiaire conviendrait.

Un réglage défendable demanderait une trentaine de personnes, plusieurs captures
chacune, dans des conditions variées. Le point d'entrée d'étalonnage a été écrit
pour cela ; la campagne reste à mener.

---

# 8. Les limites

**Ce n'est pas un registre national.** Ni la tenue à l'échelle d'une population,
ni la précision d'un système certifié, ni les procédures d'état civil qui
entourent un enrôlement réel ne sont démontrées.

**Le visage est la modalité la plus faible** des trois. Ce choix est dicté par le
matériel disponible et doit être présenté comme tel, non comme optimal.

**La séparation des données est logique, non physique.** Deux schémas dans une
même base ne valent pas deux serveurs.

**Un seul modèle est employé.** La comparaison entre plusieurs, que l'étude
envisageait, n'a pas été menée.

---

# 9. Ce qui reste à faire

**Tableau 9.1 — Par ordre d'importance**

| Priorité | Travail |
|---|---|
| 1 | Purger les captures non extraites au-delà d'un délai court |
| 2 | Étalonner les seuils sur une population d'une trentaine de personnes |
| 3 | Chiffrer les gabarits au repos |
| 4 | Séparer physiquement l'état civil et la biométrie |
| 5 | Comparer plusieurs modèles d'extraction |
| 6 | Ajouter une modalité — l'empreinte, avec un lecteur |

Les deux premiers points conditionnent la crédibilité du dispositif devant un
jury technique. Les suivants relèvent d'un déploiement réel.

---

# 10. Ce que ce travail établit

Le mémoire montrait déjà une substitution à un composant MOSIP : celle de
l'émetteur, à la place d'Inji Certify. Celle-ci est la seconde, sur un composant
plus central.

**Deux substitutions ne sont plus un cas isolé.** Elles établissent que
l'architecture modulaire de MOSIP autorise réellement le remplacement de ses
composants un à un, et qu'un État peut n'en adopter que ce dont il a besoin.

La réserve du § 5.7.2 s'en trouve reformulée, non supprimée : le registre est le
mien, l'enrôlement est biométrique, la déduplication fonctionne — et e-Signet ne
fait pas la différence.
