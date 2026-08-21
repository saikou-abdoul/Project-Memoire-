# La chaîne complète, de bout en bout

État relevé le 21 août 2026, sur le déploiement local.

---

## 1. Ce qui fonctionne

Le cycle complet des **trois rôles du modèle W3C** est exécuté, avec deux
logiciels officiels de MOSIP que je n'ai pas écrits.

![Figure 5.2 — Les trois rôles du modèle W3C, tels que réalisés](figures/figure-5-2-trois-roles.png)

**Tableau 1 — Les quatre étapes**

| # | Étape | Ce qui se passe |
|---|---|---|
| 1 | Authentification | e-Signet valide UIN + OTP et délivre un **pseudonyme sectoriel** — l'identifiant national ne circule pas |
| 2 | Délivrance | Inji Web obtient l'attestation auprès de ma plateforme en **OpenID4VCI** |
| 3 | Présentation | Le citoyen présente un code QR à un tiers |
| 4 | Vérification | Inji Verify résout `did:web:gudustech.com`, récupère la clé et contrôle la signature |

Le point qui fonde le modèle : **à l'étape 4, le vérificateur ne contacte jamais
l'émetteur**. L'État n'apprend donc pas à qui le citoyen montre son attestation.

---

## 2. L'état mesuré

**Tableau 2 — Portefeuille Inji Web**

| Élément | Valeur |
|---|---|
| Utilisateurs | 1 |
| Portefeuilles | 1 |
| Attestations conservées | **2** |

Ces attestations survivent au rechargement de la page : elles sont stockées côté
serveur dans Mimoto, ce que le mode invité ne permettait pas.

**Tableau 3 — Les quatre piles déployées**

| Pile | Conteneurs | Ports |
|---|---|---|
| Guichet Unique | 6 | 3000, 3001, 3002, 3003, 5433, 6379 |
| e-Signet | 5 | 8088, 3010, 8082, 5455, 6380 |
| Inji (Certify, Mimoto, Web) | 5 | 8090, 8091, 8099, 3004, 5435 |
| Inji Verify | 3 | 8080, 3020, 5434 |

Soit **19 conteneurs**.

---

## 3. Ce que la remise en route a appris

### 3.1 Le pseudonyme est stable, y compris après reconstruction

C'est le résultat le plus intéressant de la journée, et il est arrivé par
accident.

La base d'e-Signet a été entièrement reconstruite : schéma recréé, clés purgées
et régénérées, clients OIDC réenregistrés, citoyens réenrôlés. Après quoi le
pseudonyme du citoyen était **inchangé** — `ESIGNET-2v6yfkNHPgZF`, dont ni la
date de création ni celle de modification n'ont bougé.

Le pseudonyme sectoriel est donc **déterministe** : il dépend de l'identité et du
partenaire, non de l'état interne du serveur. C'est ce qui rend le dispositif
utilisable en production — un citoyen ne perd pas ses attestations parce que son
fournisseur d'identité a redémarré.

*Réserve : ce résultat vaut pour une reconstruction du schéma et des clés de
signature. Il ne dit rien d'une migration où l'identifiant du partenaire
changerait.*

### 3.2 Les deux clients partagent un partenaire

`guichet-unique-gn` (connexion sur la plateforme) et `mimoto-guichet-gn` (flux
portefeuille) portent le même `rp_id`, `mock-relying-party-id`. Ils reçoivent
donc le **même** pseudonyme pour un même citoyen.

C'est ce qui permet à ma plateforme de retrouver le citoyen à partir du jeton
présenté par le portefeuille. Sans cette identité de partenaire, la chaîne
casserait entre l'étape 1 et l'étape 2.

### 3.3 Les trois causes de panne, aucune liée à la configuration Google

| Cause | Symptôme | Correctif |
|---|---|---|
| Docker Desktop figé | plus aucun socket ne répond | arrêt forcé et relance |
| Nom de projet Compose implicite | `port is already allocated` | `name:` figé dans le fichier, `-p` explicite |
| Fichier de surcharge oublié | conflits de ports, mauvaise architecture | `-f local-override.yml` systématique |

À quoi s'ajoute une fragilité de fond : les bases n'avaient **aucun volume
déclaré**, l'image Postgres en créait donc un anonyme neuf à chaque recréation de
conteneur. La base Inji est désormais sur un volume nommé ; celle d'e-Signet
reste à traiter.

### 3.4 La correspondance pseudonyme–citoyen doit exister

Le premier téléchargement a échoué avec `credential_request_denied`. La cause
n'était pas la configuration : le citoyen authentifié dans le portefeuille
n'avait **jamais ouvert de session** sur la plateforme, donc aucune ligne
`ESIGNET-…` ne lui correspondait.

C'est exactement la limite énoncée au § 7.2 du rapport Inji Web. Le refus est le
comportement correct — délivrer une attestation à un sujet inconnu serait la
vraie faille.

---

## 4. Les commandes de relance

L'ordre importe : e-Signet doit précéder Inji, qui en dépend pour
l'authentification.

```bash
cd ~/Desktop/esignet-mosip/docker-compose && docker compose -p esignet -f docker-compose.yml -f local-override.yml up -d
```

```bash
cd ~/Desktop/inji-stack && docker compose -f docker-compose.yaml -f local-override.yml up -d
```

```bash
cd ~/Desktop/inji-verify/docker-compose && docker compose -p injiverify -f docker-compose.yml -f local-override.yml up -d
```

```bash
cd ~/Desktop/guichet-unique && docker compose up -d
```

Après une reconstruction d'e-Signet, deux scripts sont à rejouer — en pensant à
rafraîchir le `requestTime` des payloads, que MOSIP refuse s'il est ancien :

```bash
cd ~/Desktop/guichet-unique/esignet && python3 enroler-citoyens.py
```

---

## 5. Ce que cela vaut pour la soutenance

Trois affirmations sont désormais **démontrées**, pas seulement décrites.

**L'interopérabilité est établie par la preuve.** Ma plateforme délivre à un
portefeuille officiel de MOSIP et fait vérifier par un vérificateur officiel de
MOSIP, sans aucune liaison privilégiée — seulement des protocoles normalisés.

**Le modèle hybride tient.** L'État conserve l'autorité d'attester ; le citoyen
détient et présente sans repasser par lui.

**La protection contre le recoupement fonctionne.** L'identifiant national ne
quitte jamais le registre : le service tiers ne reçoit qu'un pseudonyme, propre
au partenaire, et stable dans le temps.
