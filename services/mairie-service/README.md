# mairie-service — Plateforme de la Mairie de Conakry

Autorité d'état civil partenaire du Guichet Unique. Elle instruit les demandes de
copie d'acte de naissance que le guichet lui transmet, les fait signer par
l'officier de l'état civil, et rend l'acte signé.

Conception : [`docs/Etude-Plateforme-Mairie.md`](../../docs/Etude-Plateforme-Mairie.md).

| | |
|---|---|
| API | `http://localhost:3006/api/mairie` |
| Base | `mairie-postgres`, port hôte `5437`, base `etat_civil_conakry` |
| Schéma | `migrations/001_schema.sql` — **aucune table de personnes** |

## Comptes de démonstration

Créés par `migrations/002_comptes_demo.sql`. **À ne jamais déployer tels quels.**

| Rôle | Adresse | Mot de passe |
|---|---|---|
| Administrateur de la mairie | `admin.mairie@conakry.gov.gn` | `Mairie@2026!` |
| Agent d'état civil — Mamadi Kouyaté | `etatcivil@conakry.gov.gn` | `EtatCivil@2026!` |
| Officier de l'état civil — Aboubacar Soumah (maire) | `maire@conakry.gov.gn` | `Officier@2026!` |
| Officier de l'état civil — Fatoumata Camara (adjointe) | `maire.adjointe@conakry.gov.gn` | `Officier@2026!` |

Deux officiers, pour démontrer la séparation des tâches : un officier qui a
instruit un dossier ne peut pas le signer.

## Variables d'environnement

| Variable | Rôle | Lot |
|---|---|---|
| `DATABASE_URL` | base de la mairie | 1 |
| `MAIRIE_JWT_SECRET` | secret des sessions — **distinct** de celui du guichet ; sans lui, secret éphémère | 1 |
| `MAIRIE_ORIGINES` | origines autorisées pour le poste de la mairie | 1 |
| `SSI_MAIRIE_CLE` | clé de signature de la mairie — **ici seulement** : `docker-compose.yml` la vide pour les quatre services du guichet qui lisent `.env` | 4 |
| `DID_WEB_DOMAINE` | domaine du DID `did:web:<domaine>:mairie-conakry` ; au démarrage, la mairie vérifie que sa clé est celle du document DID publié | 4 |
| `MAIRIE_STATUT_URL` | adresse de la liste de révocation portée par les actes (défaut : `http://host.docker.internal:3000/mairie/statut/1`) | 4 |
| `REGISTRE_URL`, `REGISTRE_SERVICE_ID` | le registre, et le poste `service-mairie-conakry` — fixés dans `docker-compose.yml` | 3 |
| `REGISTRE_SERVICE_CLE` | clé de ce poste ; lue dans le `.env` sous le nom **`MAIRIE_REGISTRE_CLE`**, pour ne pas la confondre avec celle du guichet | 3 |
| `GUICHET_EVENEMENTS_URL` | webhook du guichet | 2 |
| `CLE_GUICHET_VERS_MAIRIE`, `CLE_MAIRIE_VERS_GUICHET` | une clé de signature par sens, les mêmes que côté guichet | 2 |

## Routes — lot 1

| Méthode | Chemin | Rôle |
|---|---|---|
| `GET` | `/api/mairie/health` | — |
| `POST` | `/api/mairie/auth/login` | — (10 tentatives / 15 min) |
| `GET` | `/api/mairie/auth/moi` | tout agent |
| `GET` | `/api/mairie/agents` | administrateur |
| `POST` | `/api/mairie/agents` | administrateur |
| `PATCH` | `/api/mairie/agents/:id/actif` | administrateur |

## Routes — lot 2 : échanges avec le guichet

Requêtes **signées** (HMAC-SHA256 sur horodatage, méthode, chemin et corps), sans
session. Refusées au-delà de cinq minutes. Une clé par sens.

| Méthode | Chemin | Signée par | Objet |
|---|---|---|---|
| `POST` | `/api/mairie/dossiers` | le guichet | dépôt **idempotent** : une relance rend le dossier existant ; même référence, autre contenu : `409` |
| `GET` | `/api/mairie/dossiers/ref/:reference` | le guichet | relire l'état d'un dossier |
| `POST` | *guichet* `/api/demandes/partenaires/mairie/evenements` | la mairie | événement remis par la file (`evenement_sortant`), rejoué jusqu'à accusé de réception, dans l'ordre, une seule fois |

## Routes — lot 3 : l'instruction

Session d'un agent ou d'un officier (l'administrateur n'instruit pas).

| Méthode | Chemin | Rôle | Effet |
|---|---|---|---|
| `GET` | `/api/mairie/dossiers?statut=` | agent, officier | la file de travail |
| `GET` | `/api/mairie/dossiers/:id` | agent, officier | dossier, pièces, journal, et l'état civil **lu au registre à l'instant** ; registre injoignable : affiché sans état civil |
| `POST` | `/api/mairie/dossiers/:id/instruire` | agent, officier | `RECU → EN_INSTRUCTION` et contrôle de l'art. 209 ; registre injoignable : `503`, le dossier reste `RECU`. Rappelé par le même instructeur : contrôle refait |
| `POST` | `/api/mairie/dossiers/:id/transmettre` | l'instructeur | `→ A_SIGNER` ; `NON_FONDE` : refusé ; `A_VERIFIER` : `justification` exigée, inscrite au journal |
| `POST` | `/api/mairie/dossiers/:id/rejeter` | l'instructeur, ou un officier à `A_SIGNER` | `→ REJETE`, `motif` exigé et transmis au guichet |
| `POST` | `/api/mairie/dossiers/:id/renvoyer` | officier | `A_SIGNER → EN_INSTRUCTION`, `motif` exigé |

Le contrôle de l'art. 209 (`src/services/controle209.js`) remonte la filiation
jusqu'aux grands-parents, et ne conserve **aucun nom** : un résultat
(`CONFIRME`, `A_VERIFIER`, `NON_FONDE`), une raison, le lien sous forme de rôles
(`["PERE", "MERE"]`) et la pièce à exiger.

### Créer le poste de la mairie au registre

Le poste est en **consultation seule** (migration `008_droits_postes.sql` du registre) :
il lit une identité par son UIN, et rien d'autre — ni liste, ni journal, ni écriture.

Une fois, avant la première instruction. La clé est tirée au hasard, écrite dans
le `.env`, et passée au registre par l'entrée standard — elle n'apparaît ni à
l'écran ni dans l'historique du terminal.

```bash
printf "MAIRIE_REGISTRE_CLE=%s\n" "$(openssl rand -hex 32)" >> .env
grep "^MAIRIE_REGISTRE_CLE=" .env | cut -d= -f2 | docker exec -i guichet_registre python -c "import sys; sys.path.insert(0,'src'); import db, authentification as a; db.ouvrir(); a.creer_poste('service-mairie-conakry', 'Mairie de Conakry — service de l\'état civil', sys.stdin.read().strip(), droits='CONSULTATION'); db.fermer()"
docker compose up -d --force-recreate mairie-service
```

## Routes — lot 4 : signature et révocation

| Méthode | Chemin | Rôle | Effet |
|---|---|---|---|
| `POST` | `/api/mairie/dossiers/:id/signer` | officier — **pas celui qui a instruit** | relit le registre, signe l'acte (JSON-LD v3 + JWT), `A_SIGNER → SIGNE` ; l'événement `DELIVRE` part avec l'acte, et le dossier passe à `DELIVRE` quand le guichet accuse réception |
| `GET` | `/api/mairie/actes` | agent, officier | actes délivrés et actes repris, sans leurs mentions |
| `POST` / `DELETE` | `/api/mairie/actes/:id/revoquer` | officier | révoquer / rétablir, `motif` exigé ; événement `REVOQUE` / `RETABLI` |
| `POST` / `DELETE` | `/api/mairie/actes-repris/:index/revoquer` | officier | idem, pour un acte signé par le guichet avant le lot 4 |
| `GET` | `/api/mairie/statut/1` | **public** | liste de révocation signée par la mairie ; la passerelle y relaie `/mairie/statut/1` et `/api/auth/mairie/statut/1` |

L'acte porte, **dans** sa signature : les mentions lues au registre pour la
**personne concernée**, `etabli_par` (l'agent qui a instruit) et `delivre_par`
(l'officier qui signe, avec sa fonction : « Maire, officier de l'état civil »).

### Vocabulaire v3

`scripts/publier-contexte-v3.js` écrit `did-web/contexts/documents-gn-v3.jsonld` à
partir de l'objet qui sert à signer (v2 publiée + `etabli_par`). **À téléverser**
à `https://<domaine>/contexts/documents-gn-v3.jsonld` : sans lui, Inji Verify ne
peut pas lire les actes signés par la mairie.

### Reprise des actes signés par le guichet

Une fois, après le déplacement de la clé — rejouable sans effet :

```bash
sh services/mairie-service/scripts/reprendre-actes-guichet.sh gudustech.com
```

Ne passe que position, identifiant, type, date et état de révocation — ni nom, ni UIN.

## Lot 5 : le guichet transmet, la mairie délivre

**Côté guichet.** Le citoyen dit *pour qui* il demande l'acte, et l'UIN de la
personne concernée ; le guichet en déduit la qualité (art. 209) et refuse un dépôt
incomplet (`422`). La demande part aussitôt vers la mairie ; si celle-ci ne répond
pas, le transmetteur la reprend toutes les dix secondes (`EN_ATTENTE` → `TRANSMISE`).
Un agent du guichet ne valide plus un acte de naissance (`409`).

À la réception de l'acte, **le guichet le vérifie avant de l'enregistrer** :
signatures JSON-LD et JWT, émetteur = DID de la mairie, mêmes mentions dans les deux
formats, même position de révocation, personne concernée = celle de la demande. Un
acte refusé ne modifie rien et est inscrit au journal ; la réponse `422` le fait
abandonner côté mairie.

La copie remise au portefeuille est **celle signée par la mairie**, et non une copie
re-signée par l'État : sinon la révocation par la mairie ne l'atteindrait pas.

| Méthode | Chemin | Rôle | Effet |
|---|---|---|---|
| `GET` | `/api/mairie/dossiers/:id/pieces/:piece` | agent, officier | lit la pièce au guichet (requête signée), **vérifie son empreinte**, journalise la consultation ; pièce modifiée : `409` |
| `GET` | *guichet* `/api/demandes/partenaires/mairie/pieces/:reference/:fichier` | signée par la mairie | une pièce de CE dossier, tant qu'il est ouvert |
| `GET` | `/api/mairie/evenements/abandonnes` | administrateur | événements refusés définitivement (`400`, `422`) ou restés sans réponse après 30 essais |
| `POST` | `/api/mairie/evenements/:id/relancer` | administrateur | relance un événement abandonné, une fois la cause corrigée |

## Lot 6 : l'espace de la mairie dans l'interface

Adresse : `http://localhost:4000/#/mairie` (lien « Espace Mairie » en pied de page).
Session **distincte** de celle du guichet (clé `mairie_session`), API appelée
directement (`VITE_MAIRIE_API`, défaut `http://localhost:3006/api/mairie`).

| Rôle | Écrans |
|---|---|
| Agent de l'état civil | Dossiers (file par état, détail, instruction, transmission, rejet), Actes délivrés (lecture) |
| Officier de l'état civil | Idem, plus signature, renvoi et révocation ; pas de bouton « Signer » sur un dossier qu'il a instruit |
| Administrateur | Agents (création, fonction imprimée sur les actes, désactivation), Événements abandonnés (relance) |

Code : `frontend/src/pages/mairie/`, `frontend/src/api/mairie.js`, `frontend/src/styles/mairie.css`.

## Lot 7 : tests d'acceptation

Les dix tests de l'étude (§ 14), plus un onzième — le poste de la mairie au registre
est en consultation seule. À lancer sur un environnement de **démonstration**, depuis
la racine du dépôt :

```bash
set -a; . ./.env; set +a; python3 services/mairie-service/tests/acceptation.py
```

Le script lit les clés de partenariat dans l'environnement sans les afficher, arrête
le service de notifications le temps des tests (aucun courriel réel), relie un
instant un père à son enfant au registre (test 3) puis rétablit la donnée, et arrête
le guichet quelques secondes (test 8). Les dossiers créés à la mairie restent : son
journal est en insertion seule. Résultat au 28 septembre 2026 : **11/11**.
