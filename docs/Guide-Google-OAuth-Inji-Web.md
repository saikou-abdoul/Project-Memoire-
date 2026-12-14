# Activer la connexion Google sur Inji Web

But : permettre à Mimoto de créer un **portefeuille utilisateur**, sans quoi les
attestations téléchargées ne sont conservées nulle part.

Tout ce qui suit a été relevé sur ton installation, pas dans une documentation
générique.

---

## Pourquoi c'est nécessaire

Inji Web ne range pas les attestations dans le navigateur. Il les stocke **côté
serveur, dans Mimoto**, rattachées à un compte. Trois tables de la base
`inji_mimoto` le montrent :

| Table | Rôle |
|---|---|
| `user_metadata` | l'utilisateur connecté |
| `wallet` | son portefeuille |
| `verifiable_credentials` | les attestations qu'il contient |

Tant qu'aucun utilisateur ne peut se connecter, ces trois tables restent vides et
le mode invité ne fait que **télécharger un fichier**.

Le seul fournisseur d'identité configuré dans Mimoto 0.21.0 est Google, et tes
variables valent aujourd'hui les chaînes d'exemple `clientId` et `clientSecret`.

---

## Ce que tu dois déclarer chez Google

**L'URI de redirection — le point où ce genre de configuration échoue :**

```
http://localhost:8099/v1/mimoto/oauth2/callback/google
```

Elle se déduit de trois éléments de ta configuration :

| Élément | Valeur | Source |
|---|---|---|
| port de Mimoto | `8099` | `docker-compose.yaml` |
| chemin de contexte | `/v1/mimoto` | `mimoto-bootstrap.properties`, ligne 14 |
| motif de callback | `{baseUrl}/oauth2/callback/{registrationId}` | `mimoto-default.properties`, ligne 356 |

Ce n'est **pas** le chemin par défaut de Spring Security
(`/login/oauth2/code/google`) : Mimoto le surcharge. J'ai vérifié que l'adresse
ci-dessus répond bien `302`, et que les variantes sans le chemin de contexte
répondent `404`.

Bonne nouvelle : Google accepte `http://localhost` sans HTTPS — les adresses
locales sont explicitement exemptées de cette règle.

---

## Étape 1 — Créer un projet

Va sur **https://console.cloud.google.com/**, puis en haut à gauche, sélecteur de
projet → **Nouveau projet**. Nomme-le par exemple `guichet-unique-inji`.

---

## Étape 2 — Configurer l'écran de consentement

Va sur **https://console.developers.google.com/auth/clients** (la section
s'appelle désormais *Google Auth Platform*).

S'il te demande de configurer l'écran de consentement d'abord :

- **Type d'utilisateur** : *Externe*
- **Nom de l'application** : `Guichet Unique — Portefeuille`
- **Adresse d'assistance** et **coordonnées du développeur** : ton adresse
- **Champs d'application** : ajoute `profile` et `email`, rien de plus — ce sont
  exactement ceux que Mimoto demande (`mimoto-default.properties`, ligne 354)

**Ajoute ton adresse Gmail dans la liste des utilisateurs de test.** Tant que
l'application n'est pas publiée, seules les adresses inscrites là peuvent se
connecter. C'est la cause la plus fréquente d'un `access_denied` alors que tout
semble correct.

---

## Étape 3 — Créer le client OAuth

Toujours sur la page **Clients** → **Créer un client**.

- **Type d'application** : *Application Web*
- **Nom** : `Mimoto local`
- **Origines JavaScript autorisées** : `http://localhost:3004`
  *(facultatif — le flux est côté serveur, mais cela évite des surprises)*
- **URI de redirection autorisés** : ajoute **exactement**

```
http://localhost:8099/v1/mimoto/oauth2/callback/google
```

Pas de barre oblique finale, pas de `https`, pas de `127.0.0.1` — Google compare
la chaîne caractère pour caractère.

Clique sur **Créer**. Google affiche un **ID client** et un **code secret**.
Garde la fenêtre ouverte.

---

## Étape 4 — Poser les valeurs, sans les écrire dans le compose

Crée un fichier `.env` **à côté** de `docker-compose.yaml` :

```bash
touch ~/Desktop/inji-stack/.env && chmod 600 ~/Desktop/inji-stack/.env
```

Ouvre-le et colle tes deux valeurs :

```
GOOGLE_OAUTH_CLIENT_ID=<colle ici l'ID client>
GOOGLE_OAUTH_CLIENT_SECRET=<colle ici le code secret>
```

> Le secret ne doit pas se retrouver dans `docker-compose.yaml`. Docker Compose
> lit automatiquement le `.env` du dossier courant, ce qui suffit à le garder à
> part.

Puis remplace les deux lignes en dur dans `docker-compose.yaml` (lignes **79** et
**80**, service `mimoto-service`) :

```yaml
      - GOOGLE_OAUTH_CLIENT_ID=clientId
      - GOOGLE_OAUTH_CLIENT_SECRET=clientSecret
```

par :

```yaml
      - GOOGLE_OAUTH_CLIENT_ID=${GOOGLE_OAUTH_CLIENT_ID}
      - GOOGLE_OAUTH_CLIENT_SECRET=${GOOGLE_OAUTH_CLIENT_SECRET}
```

---

## Étape 5 — Redémarrer Mimoto

```bash
cd ~/Desktop/inji-stack && docker compose up -d --force-recreate mimoto-service
```

Vérifie que les variables sont bien passées — l'ID doit s'afficher, plus la
chaîne `clientId` :

```bash
docker exec mimoto-service printenv GOOGLE_OAUTH_CLIENT_ID
```

---

## Étape 6 — Vérifier

Ouvre **http://localhost:3004**, choisis **Login with Gmail** plutôt que le mode
invité, connecte-toi, puis définis le code personnel à 6 chiffres que Mimoto
demande (`mimoto-default.properties`, ligne 324).

Après authentification, Mimoto te renvoie vers `http://localhost:3004/user/passcode`
(ligne 318 de la configuration).

Compte ensuite les lignes — c'est la preuve que le portefeuille existe :

```bash
docker exec injistack-database-1 psql -U postgres -d inji_mimoto -c "SELECT (SELECT count(*) FROM user_metadata) AS utilisateurs, (SELECT count(*) FROM wallet) AS portefeuilles, (SELECT count(*) FROM verifiable_credentials) AS attestations;"
```

Avant la configuration, les trois valent `0`. Après connexion, `utilisateurs` et
`portefeuilles` doivent valoir `1`. Retélécharge alors ton attestation depuis
l'émetteur *Guichet Unique — République de Guinée* : `attestations` doit passer
à `1`, et l'attestation doit rester présente après rechargement de la page.

---

## En cas d'échec

| Message | Cause | Correctif |
|---|---|---|
| `redirect_uri_mismatch` | l'URI déclarée ne correspond pas au caractère près | recopie l'URI de l'étape 3, sans barre finale |
| `access_denied` | ton adresse n'est pas dans les utilisateurs de test | ajoute-la à l'étape 2 |
| `invalid_client` | les variables ne sont pas arrivées dans le conteneur | `docker exec mimoto-service printenv GOOGLE_OAUTH_CLIENT_ID` |
| `401` sur `/v1/mimoto/wallets` | pas de session active | c'est normal hors connexion |
| tables toujours à `0` | Mimoto n'a pas été recréé | `--force-recreate`, pas un simple `restart` |

Les journaux de Mimoto disent le reste :

```bash
docker logs --tail 80 mimoto-service
```

---

## Une remarque pour le mémoire

Cette manipulation ne lève pas la réserve du § 2.2.3 : elle la confirme. Pour
qu'un citoyen conserve une attestation délivrée par son État, le portefeuille
officiel de MOSIP exige un compte chez un fournisseur commercial étranger.

Faire fonctionner la chaîne complète est utile pour la démonstration. Mais la
dépendance reste, et c'est elle qu'il faut énoncer devant le jury — pas
la contourner.
