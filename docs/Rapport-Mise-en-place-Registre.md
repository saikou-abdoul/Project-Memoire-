# RAPPORT — La mise en place du registre national

## Ce qui a été déployé, comment, et ce qu'il faut savoir pour l'exploiter

> Relevés effectués le 27 août 2026 sur le déploiement en fonctionnement.
> Ce rapport complète deux documents : l'*Étude — Un registre national à
> enrôlement biométrique réel*, qui l'a spécifié avant l'écriture, et le
> *Rapport — Le registre national*, qui rend compte de ce qui fonctionne et
> de ce qui ne fonctionne pas. Celui-ci porte sur la **mise en place** :
> l'architecture déployée, la configuration, l'exploitation.

---

# 1. Ce que le registre est devenu

Un service d'identité complet, distinct de la plateforme du guichet, qui
délivre les identifiants nationaux après enrôlement biométrique et qui a
remplacé le simulateur d'identité de MOSIP.

**Tableau 1.1 — Volume de code**

| Ensemble | Fichiers | Lignes |
|---|---|---|
| Service (Python) | 9 modules | 1 768 |
| Schéma (SQL) | 5 migrations | 260 |
| Poste servi par le registre (HTML) | 1 | 1 829 |
| Poste intégré au guichet (React) | 3 | 730 |
| **Total** | | **4 587** |

Il expose **27 chemins** répartis en deux façades, décrites en § 2.2.

---

# 2. L'architecture déployée

## 2.1 Les conteneurs

**Tableau 2.1 — Ce qui tourne**

| Conteneur | Image | Port | Rôle |
|---|---|---|---|
| `guichet_registre` | construite localement, **590 Mo** | 3005 | le service |
| `registre_postgres` | `postgres:15-alpine` | 5436 | sa base |

Le service est en **Python**, là où le reste de la plateforme est en
Node.js. Ce choix découle de la bibliothèque de traitement d'images
retenue ; il est cohérent avec le principe qui gouverne tout le
déploiement : un registre national relève d'une autre autorité, et deux
autorités distinctes n'ont pas à partager une pile technique.

## 2.2 Deux façades, deux publics

**Tableau 2.2 — Répartition des points d'entrée**

| Façade | Chemin | Chemins | Destinataire | Authentification |
|---|---|---|---|---|
| Enrôlement | `/v1/registre/*` | 18 | postes et services | **jeton de poste** |
| Identité | `/v1/mock-identity-system/*` | 7 | e-Signet | restriction par adresse |
| Service | `/health`, `/poste` | 2 | supervision, agents | ouverte |

Les sept chemins de la seconde façade ne font que cinq opérations : MOSIP
publie plusieurs versions du même appel, et le registre les sert toutes
plutôt que d'imposer une version au greffon.

La seconde façade reproduit le contrat du simulateur de MOSIP. Elle reste
sans authentification pour une raison qu'il faut dire : **le greffon de
MOSIP n'envoie aucun en-tête d'authentification**, il a été écrit pour un
simulateur local. En exiger un romprait l'interopérabilité que le mémoire
démontre. Elle est donc restreinte aux réseaux déclarés — une atténuation,
non une solution, puisqu'une adresse se falsifie.

**Encore faut-il que cette adresse soit celle de l'appelant.** e-Signet
joignait d'abord le registre par son port publié sur la machine hôte.
Toutes les requêtes arrivaient alors sous une seule et même adresse, celle
du redirecteur de Docker : celle d'e-Signet, celle du poste de travail,
celle de n'importe qui d'autre. Une restriction qui voit la même adresse
pour tout le monde ne restreint rien — elle laisse passer tout le monde,
ou personne.

Le registre est donc placé **sur le réseau d'e-Signet**, sous le nom que
celui-ci interroge déjà. L'appel devient direct, de conteneur à conteneur,
et la façade voit enfin la véritable adresse de son appelant. C'est à
cette condition seulement que l'atténuation décrite ci-dessus en est une.

## 2.3 Le chemin des images

L'image du visage ne transite **jamais** par les serveurs de la
plateforme. Que le poste soit servi par le registre ou intégré au guichet
en React, c'est toujours le **navigateur** qui parle au registre en
direct. C'est ce qui impose une politique d'origines croisées côté
registre, et c'est le prix d'un principe qui vaut d'être payé.

---

# 3. Le schéma de données

**Tableau 3.1 — Quatre schémas, une base**

| Schéma | Contenu |
|---|---|
| `etat_civil` | identité, statut, identifiant attribué |
| `biometrie` | captures, gabarits, déduplications, journal |
| `esignet` | codes à usage unique, jetons d'échange, clé de signature |
| `registre` | postes d'enrôlement et leurs sessions |

La séparation entre état civil et biométrie répond à une exigence de
l'étude : qu'un accès à l'un ne livre pas l'autre. Elle est **logique** —
quatre schémas — et non **physique** — quatre serveurs. C'est une limite à
énoncer, pas à masquer.

Le schéma est construit par **cinq migrations successives**, rejouées à
chaque démarrage. Elles sont idempotentes, ce qui permet de reconstruire
l'environnement à l'identique.

**Le journal est en insertion seule**, garanti par deux règles PostgreSQL
qui annulent les mises à jour et les suppressions. Une contrainte qui ne
dépend que du code applicatif n'est pas une garantie : elle se perd au
premier remaniement. Il compte **153 entrées** à ce jour.

---

# 4. Les modèles biométriques

Deux modèles ONNX, tous deux issus du zoo OpenCV, téléchargés à la
construction de l'image.

**Tableau 4.1 — Ce que l'image embarque**

| Modèle | Rôle | Taille |
|---|---|---|
| YuNet | détection du visage et cinq points de repère | ~350 Ko |
| SFace | extraction du gabarit, 128 dimensions | 37 Mo |

**Aucun TensorFlow.** L'étude retenait DeepFace ; à la mise en œuvre, il
est apparu qu'OpenCV embarque déjà SFace — l'un des onze modèles que
DeepFace encapsule. Le même algorithme est obtenu par un chemin bien plus
léger : 37 Mo de modèle au lieu de plus d'un gigaoctet de dépendances, et
aucun risque lié au support de TensorFlow sur architecture ARM.

Le téléchargement échoue proprement : si un modèle ne peut être récupéré,
la construction se poursuit et le service se rabat sur le classifieur de
Haar livré avec OpenCV. Le détecteur employé est inscrit dans **chaque
capture** — une mesure dont on ignore l'instrument n'est pas une mesure.

---

# 5. La mise en place, pas à pas

## 5.1 Démarrer

```bash
cd ~/Desktop/guichet-unique && docker compose up -d registre-national
```

Au premier démarrage, trois choses se produisent sans intervention : les
migrations sont jouées, un **poste d'enrôlement est créé**, et sa clé est
écrite dans le journal du conteneur **une seule fois**.

```bash
docker logs guichet_registre 2>&1 | grep "clé :"
```

Coder une clé en dur dans l'image aurait été pire ; ne rien créer aurait
rendu un registre fraîchement déployé inutilisable.

## 5.2 Ouvrir une session de poste

Le poste échange sa clé contre un jeton de **huit heures**. C'est ce jeton
qui porte son identité, et c'est lui que le journal enregistre.

```bash
curl -X POST http://localhost:3005/v1/registre/session \
  -H 'Content-Type: application/json' \
  -d '{"identifiant":"poste-1","cle":"<votre clé>"}'
```

## 5.3 Enrôler

Deux interfaces, au choix :

| Interface | Adresse |
|---|---|
| Servie par le registre | `http://localhost:3005/poste` |
| Intégrée au guichet | `http://localhost:4000/#/registre/enrolement` |

Les deux suivent les six étapes du § 6, et les deux parlent au registre en
direct.

## 5.4 Substituer le registre au simulateur de MOSIP

Une **seule variable** suffit :

```
MOSIP_ESIGNET_MOCK_DOMAIN_URL=http://host.docker.internal:3005
```

Ni l'image d'e-Signet, ni son greffon, ni la plateforme du guichet ne sont
modifiés.

Le registre rejoint ensuite le réseau d'e-Signet sous ce même nom, pour la
raison exposée au § 2.2 — sans quoi la façade ne verrait jamais l'adresse
réelle de son appelant :

```bash
docker network connect --alias host.docker.internal esignet_default guichet_registre
```

`start.sh` s'en charge, mais **seulement si le réseau d'e-Signet existe** :
le guichet doit pouvoir démarrer seul, sans qu'une pile tierce soit exigée.
Le rattachement se perd à chaque recréation du conteneur ; c'est le premier
point à vérifier quand l'envoi du code échoue.

> **Piège de redémarrage.** e-Signet doit être **recréé**, non redémarré :
> un simple redémarrage bute sur une invite de décompression. Et la
> recréation lui fait perdre ses clés matérielles, dont la base garde les
> références — il faut donc purger `key_alias` et `key_store` avant, sans
> quoi le service refuse de démarrer.

## 5.5 Rattacher la plateforme

Le guichet consulte le registre pour le seul parcours de connexion directe
par code, où le citoyen présente lui-même son identifiant. Il s'authentifie
avec ses propres identifiants de service, distincts de ceux d'un poste.

```
REGISTRE_URL=http://host.docker.internal:3005
REGISTRE_SERVICE_ID=service-guichet
REGISTRE_SERVICE_CLE=<clé du service>
```

Chaque consultation est journalisée avec son demandeur : le registre sait
qui l'a interrogé, et sur qui.

---

# 6. Le parcours d'enrôlement

**Tableau 6.1 — Les six étapes et ce qui les interrompt**

| # | Étape | Motif de refus |
|---|---|---|
| 1 | Ouverture du dossier | champs manquants |
| 2 | Capture du visage | aucun visage, ou plusieurs |
| 3 | Contrôle d'usurpation | échantillon jugé non vivant |
| 4 | Évaluation de la qualité | score global ou plancher non atteint |
| 5 | Extraction du gabarit | — |
| 6 | Déduplication 1:N | doublon détecté |

Deux points d'ordre méritent d'être signalés, car ils ne sont pas
arbitraires.

**Le contrôle d'usurpation passe avant celui de la qualité.** Un tirage
papier bien éclairé obtient d'excellents scores de qualité ; contrôler la
qualité d'abord reviendrait à valider proprement une usurpation.

**Aucun identifiant n'est attribué avant l'étape 6.** L'identifiant ne se
mérite qu'après la déduplication — c'est ce qui distingue une demande d'une
identité.

---

# 7. La configuration

**Tableau 7.1 — Variables et valeurs en vigueur**

| Variable | Défaut | Rôle |
|---|---|---|
| `BIO_MODELE` | `SFace` | modèle d'extraction |
| `BIO_REF_NETTETE` | `120` | variance du laplacien valant 100 |
| `BIO_SEUIL_QUALITE` | `9` | seuil MOSIP pour le visage |
| `BIO_SEUIL_DOUBLON` | `0,55` | en deçà : doublon |
| `BIO_SEUIL_NOUVEAU` | `0,72` | au-delà : nouveau |
| `BIO_ANTI_USURPATION` | `true` | contrôle actif |
| `REGISTRE_SECRET` | tiré au hasard | signature des jetons de poste |
| `REGISTRE_DUREE_SESSION_H` | `8` | durée d'une session de poste |
| `REGISTRE_RETENTION_IMAGE_MIN` | `30` | avant purge d'une image non extraite |
| `REGISTRE_PURGE_INTERVALLE_S` | `300` | fréquence de la purge |
| `REGISTRE_RESEAUX_ESIGNET` | réseaux privés | adresses admises sur la façade |
| `ORIGINES_AUTORISEES` | ports 3000, 4000, 5173 | navigateurs admis à capturer |
| `SMTP_*` | — | envoi du code à usage unique |

**Aucune n'est actuellement surchargée** : le déploiement tourne sur les
valeurs par défaut. Deux méritent de l'être en production.

`REGISTRE_SECRET` est tiré au hasard à chaque démarrage s'il n'est pas
fixé — toutes les sessions ouvertes sautent alors au moindre redémarrage.

`BIO_SEUIL_*` reste adossé à la recommandation d'OpenCV pour SFace, non à
une mesure sur population. C'est le point traité au § 10.

---

# 8. L'exploitation

## 8.1 Ce qu'il faut surveiller

**Tableau 8.1 — Relevé au 27 août 2026**

| Indicateur | Valeur |
|---|---|
| Individus | 6 |
| Enrôlés | 2 |
| Rejetés pour doublon | 1 |
| Captures | 18 |
| Gabarits | 3 |
| Entrées de journal | 153 |
| Postes déclarés | 2 |
| **Images encore conservées** | **0** |

La dernière ligne est la plus importante. Une image de capture n'existe
qu'entre la prise et l'extraction du gabarit ; toute valeur qui monte
signale des enrôlements abandonnés.

```bash
docker exec registre_postgres psql -U registre -d registre_national -c \
"SELECT verdict, image_effacee_motif AS motif, count(*), \
 count(*) FILTER (WHERE image_transitoire IS NOT NULL) AS restantes \
 FROM biometrie.capture GROUP BY 1,2 ORDER BY 1,2;"
```

## 8.2 La purge

Une tâche de fond, démarrée avec le service, efface toutes les cinq
minutes les images dont la capture dépasse trente minutes sans avoir
produit de gabarit. Une rétention qui dépend d'une intervention manuelle
n'en est pas une.

Le motif de l'effacement est inscrit — `EXTRACTION` si l'image avait
servi, `PURGE` si elle avait trop attendu. Savoir qu'une donnée a disparu
ne suffit pas ; il faut pouvoir dire pourquoi.

## 8.3 Le code à usage unique

Le registre envoie **lui-même** le courriel, plutôt que de passer par le
service de notification du guichet. Router le message par la plateforme
lui livrerait l'adresse du citoyen et son code — deux choses qu'une
autorité d'authentification n'a aucune raison de partager.

Sans serveur configuré, le code retombe dans le journal du conteneur, sans
quoi le parcours serait infaisable. Dès qu'un envoi réussit, il cesse d'y
figurer.

## 8.4 Consulter le registre

```bash
docker exec registre_postgres psql -U registre -d registre_national -c \
"SELECT uin, prenom, nom, statut, enrole_le::date FROM etat_civil.individu ORDER BY created_at DESC;"
```

---

# 9. Les difficultés rencontrées

Elles sont consignées ici parce qu'elles se reproduiront.

**Tableau 9.1 — Ce qui a résisté**

| Difficulté | Cause | Correctif |
|---|---|---|
| Netteté refusée à 2 sur 100 | référence calée sur une seule image fixe | référence paramétrable, valeurs brutes exposées |
| Image de test rejetée | agrandissement d'une source de 490×360 | capturer à la résolution native |
| Un flou franc passait | seul le score global était contrôlé | planchers par critère |
| Attaque écran non détectée | analyse passive insuffisante | vérification active par mouvement |
| Image authentique accusée | JPEG et trame d'écran ont le même spectre | trois verdicts, le passif ne tranche plus seul |
| Agent falsifiable | son nom venait d'un paramètre d'URL | il vient du jeton de poste |
| Comptes « CITOYEN / UIN1234 » | identité cherchée dans la base du guichet | demandée au registre, refus si absente |
| Images dormant en base | aucune limite de rétention | purge automatique |
| « Unable to send OTP » | appel par le port publié : tous les appelants sous une seule adresse | registre placé sur le réseau d'e-Signet |

Deux d'entre elles méritent d'être relues avant toute reprise du code.

**Le nom de l'agent falsifiable** rendait la traçabilité fictive : le
journal enregistrait ce que l'appelant déclarait. Une traçabilité qui
repose sur la bonne foi de celui qu'elle trace ne trace rien.

**L'indicateur de moiré accusant une image authentique** a imposé de
revoir la conception, non le réglage : une heuristique qui se trompe dans
ce sens ne peut pas décider seule.

Et la dernière mérite d'être méditée pour ce qu'elle révèle. Le symptôme
était une panne — le code ne partait plus. La cause était que la
restriction par adresse ne voyait pas les adresses qu'elle croyait voir :
elle refusait e-Signet parce qu'elle l'avait toujours confondu avec tout
le monde. **Elle ne s'est pas mise à mal fonctionner : elle n'avait jamais
fonctionné**, et c'est la panne qui l'a fait apparaître. Une protection
qu'on n'a pas éprouvée n'est pas une protection, c'est une hypothèse — le
§ 10 en tire la conséquence.

---

# 10. Réserves

**Ce n'est pas un registre national.** Ni la tenue à l'échelle d'une
population, ni la précision d'un système certifié, ni les procédures
d'état civil qui entourent un enrôlement réel ne sont démontrées.

**Les seuils ne sont pas étalonnés.** Ils sont adossés à une
recommandation, non à une mesure sur population. Trois personnes ne font
pas un étalonnage : avec un écart mesuré de 0,021 à 0,973, n'importe
quelle valeur intermédiaire conviendrait. Une campagne sur une trentaine
de personnes, plusieurs captures chacune, reste à mener — le point
d'entrée d'étalonnage a été écrit pour cela.

**La façade d'identité n'est pas authentifiée.** Elle ne peut pas l'être
sans rompre l'interopérabilité avec le greffon de MOSIP. La restriction
par adresse est une atténuation, et elle a été vérifiée : e-Signet est
admis sous son adresse de conteneur, le port publié est refusé, et un
en-tête `X-Forwarded-For` falsifié n'y change rien. Mais elle reste une
atténuation — sur un réseau où l'attaquant peut se placer, une adresse se
falsifie. En production, c'est le greffon officiel qui doit prendre le
relais, avec un partenaire porteur d'un certificat.

**Les gabarits ne sont pas chiffrés au repos.** Un visage compromis ne se
change pas : la fuite d'une base de gabarits est un dommage définitif pour
les personnes concernées.

**La séparation des données est logique, non physique.** Quatre schémas
dans une même base ne valent pas quatre serveurs.

---

# 11. Ce que cette mise en place établit

Le mémoire montrait une substitution à un composant MOSIP — celle de
l'émetteur, à la place d'Inji Certify. Celle-ci est la seconde, sur un
composant plus central.

**Deux substitutions ne sont plus un cas isolé.** Elles établissent que
l'architecture modulaire de MOSIP autorise réellement le remplacement de
ses composants un à un, et qu'un État peut n'en adopter que ce dont il a
besoin.

Le registre est le mien, l'enrôlement est biométrique, la déduplication
fonctionne — et e-Signet ne fait pas la différence.
