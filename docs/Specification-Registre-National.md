# SPÉCIFICATION — Registre national sous mon contrôle

## Remplacer le simulateur de MOSIP par un service que j'écris

> Contrat établi le 24 août 2026, par croisement de trois sources : les variables
> du conteneur e-Signet en fonctionnement, les chemins extraits du greffon
> `esignet-mock-plugin.jar`, et le code source public du dépôt
> `mosip/esignet-mock-services`. Chaque endpoint a été appelé pour vérification.

---

# 1. Le constat de départ

Le mémoire énonce au § 5.7.2 que « le registre d'identité demeure simulé ». Cette
réserve est fondée : les identités vivent aujourd'hui dans le
`mock-identity-system` fourni par MOSIP, dont je ne maîtrise ni le code ni le
modèle de données.

L'objectif est de transformer cette limite en résultat : disposer d'un registre
**dont j'écris le code et dont je détiens la base**, sans qu'e-Signet fasse la
différence.

---

# 2. Pourquoi c'est possible

e-Signet ne parle pas directement à un registre. Il passe par un **greffon**,
déclaré par variable d'environnement :

| Variable relevée | Valeur |
|---|---|
| `plugin_name_env` | `esignet-mock-plugin.jar` |
| `plugins_path_env` | `/home/mosip/plugins` |
| `MOSIP_ESIGNET_MOCK_DOMAIN_URL` | `http://mock-identity-system:8082` |

Trois greffons sont livrés dans l'image : le simulateur, un greffon **Sunbird RC**,
et le greffon de la pile MOSIP complète.

Le greffon actuel ne fait qu'appeler une **API HTTP**. Il suffit donc de faire
pointer `MOSIP_ESIGNET_MOCK_DOMAIN_URL` sur mon propre service, à condition qu'il
respecte le contrat.

> **Une seule variable à changer.** Ni l'image d'e-Signet, ni le greffon, ni le
> reste de la plateforme ne sont modifiés.

---

# 3. Le contrat exact

Base : `{MOSIP_ESIGNET_MOCK_DOMAIN_URL}/v1/mock-identity-system`

**Tableau 3.1 — Les sept points d'entrée, vérifiés en appel réel**

| Verbe | Chemin | Code obtenu | Rôle |
|---|---|---|---|
| POST | `/send-otp/{rp}/{clientId}` | 400 | envoyer le code à usage unique |
| POST | `/kyc-auth/{rp}/{clientId}` | 200 | authentifier |
| POST | `/v2/kyc-auth/{rp}/{clientId}` | 200 | idem, variante 2 |
| POST | `/kyc-exchange/{rp}/{clientId}` | 200 | livrer les attributs |
| POST | `/v2/kyc-exchange/{rp}/{clientId}` | 200 | idem, avec détail des claims |
| POST | `/v3/kyc-exchange/{rp}/{clientId}` | 200 | idem, avec type de réponse |
| GET | `/keys.json` | 200 | publier les certificats |

*Le 400 sur `send-otp` provient d'un corps vide : les champs sont obligatoires.
Les chemins prennent deux paramètres — `relyingPartyId` et `clientId` — ce qui
explique les 404 obtenus en les omettant.*

S'y ajoutent les points d'entrée d'**enrôlement**, déjà utilisés par mon script :

| Verbe | Chemin | Rôle |
|---|---|---|
| POST | `/identity` | créer une identité |
| PUT | `/identity` | mettre à jour |
| GET | `/identity/{individualId}` | consulter |
| POST | `/identity/add-verified-claim` | ajouter un attribut vérifié |
| GET | `/identity/identity-schema` | schéma des identités |
| GET | `/identity/ui-spec` | description de l'interface de saisie |

## 3.1 `send-otp`

**Requête** — les trois champs sont obligatoires :

| Champ | Type |
|---|---|
| `transactionId` | chaîne |
| `individualId` | chaîne |
| `otpChannels` | liste de chaînes (`email`, `phone`) |

**Réponse** : `transactionId`, `maskedEmail`, `maskedMobile`.

Le masquage est délibéré : le service confirme l'envoi sans révéler l'adresse
complète à l'appelant.

## 3.2 `kyc-auth`

**Requête** :

| Champ | Rôle |
|---|---|
| `transactionId` | corrèle la transaction |
| `individualId` | l'identifiant national |
| `otp`, `password`, `pin`, `biometrics`, `kbi` | les facteurs, selon la méthode |
| `tokens` | jetons de liaison de portefeuille |

**Réponse** :

| Champ | Rôle |
|---|---|
| `authStatus` | booléen |
| `kycToken` | jeton d'échange, à usage unique |
| `partnerSpecificUserToken` | **le pseudonyme sectoriel** |
| `claimMetadata` | métadonnées des attributs |

## 3.3 Le calcul du pseudonyme — le point décisif

Le code source donne la formule :

```java
private static final String PSUT_FORMAT = "%s%s";

psut = HelperUtil.generateB64EncodedHash(ALGO_SHA3_256,
           PSUT_FORMAT.formatted(individualId, relyingPartyId));
```

Autrement dit :

> **pseudonyme = base64( SHA3-256( individualId ‖ relyingPartyId ) )**

Trois conséquences, qui valent d'être portées au mémoire.

**C'est un hachage pur.** Aucune clé, aucun sel, aucun état serveur n'entre dans
le calcul. C'est ce qui explique — et confirme par le code — l'observation faite
au § 2.3 de l'étude e-Signet : le pseudonyme a survécu à une reconstruction
complète de la base et à une régénération des clés.

**Il dépend du partenaire, pas du client.** Deux clients partageant le même
`relyingPartyId` reçoivent le même pseudonyme, ce que j'avais mesuré sur mes deux
clients. Deux partenaires distincts en reçoivent deux différents : c'est la
protection contre le recoupement.

**Il est reproductible à l'identique.** Mon service devra appliquer exactement la
même formule, sans quoi les correspondances existantes dans ma base seraient
rompues.

Le `kycToken`, lui, est aléatoire — `base64(SHA3-256(UUID))` — stocké avec le
`transactionId` et l'`individualId`, et assorti d'une durée de validité.

## 3.4 `kyc-exchange` — l'enveloppe

C'est le point que je redoutais. Le code le tranche :

```java
finalKyc = "JWE".equals(userInfoResponseType)
         ? getJWE(relyingPartyId, clientId, signKyc(kyc))
         : signKyc(kyc);
```

**La réponse est un JWT signé** — un JWS ordinaire dont la charge utile porte les
attributs consentis. Le chiffrement en JWE n'intervient que si l'appelant réclame
explicitement ce type de réponse.

C'est une bonne nouvelle : signer un JWT est une opération banale, disponible en
Node.js. Il n'y a pas d'enveloppe propriétaire à reproduire.

La contrepartie est que mon service devra **publier sur `/keys.json`** le
certificat correspondant à sa clé de signature, au format observé sur le service
actuel : une liste `allCertificates`, chaque entrée portant un `certificateData`
au format PEM.

---

# 4. Ce qu'il reste à établir

Trois points ne sont pas encore vérifiés, et il faut les lever avant de coder.

**L'algorithme de signature exact.** Le service délègue à un gestionnaire de clés
MOSIP (`signatureService.jwtSign`). Il faut confirmer l'algorithme — vraisembla-
blement RS256 — et la présence ou non du certificat dans l'en-tête.

**La vérification côté e-Signet.** Le greffon reçoit ce JWS ; reste à établir
s'il en contrôle la signature contre `/keys.json`, ou s'il se contente de le
décoder. La réponse change la difficulté : dans le second cas, la publication des
certificats devient formelle.

**Le format de `claimMetadata`.** Le type est `Map<String, List<JsonNode>>` ;
son contenu attendu demande un exemple réel, capturable en interceptant un échange.

---

# 5. Le plan proposé

**Tableau 5.1 — Cinq étapes**

| # | Étape | Ce qu'elle produit |
|---|---|---|
| 1 | Capturer un échange réel entre e-Signet et le simulateur | les charges utiles exactes, en entrée et en sortie |
| 2 | Écrire le service en Node.js, sur ma base PostgreSQL | les sept points d'entrée |
| 3 | Reproduire la formule du pseudonyme et la comparer | des pseudonymes identiques à ceux du simulateur |
| 4 | Basculer `MOSIP_ESIGNET_MOCK_DOMAIN_URL` | e-Signet parle à mon registre |
| 5 | Rejouer le parcours complet | la même chaîne, sur mon registre |

L'étape 3 est le **critère d'acceptation** : si mon service produit, pour un même
citoyen et un même partenaire, le pseudonyme que produisait le simulateur, alors
les correspondances déjà enregistrées dans ma base restent valides et rien ne
casse.

L'étape 1 mérite d'être faite en premier et sérieusement. Une capture vaut mieux
qu'une lecture de source : elle montre ce que l'implémentation déployée envoie
réellement, pas ce que le dépôt principal contient.

---

# 6. Ce que cela apporterait au mémoire

**Une limite levée.** Le § 5.7.2 ne dirait plus « le registre demeure simulé »
mais « le registre est le mien, et e-Signet ne fait pas la différence ».

**Une seconde substitution.** Le mémoire montre déjà que je me suis substitué à
Inji Certify sur le rôle d'émetteur. Le faire une seconde fois, sur le registre,
transforme un cas isolé en **méthode** : l'architecture modulaire de MOSIP permet
de remplacer ses composants un à un, et je le démontre deux fois.

**Une preuve de plus sur l'interopérabilité.** Ce n'est plus seulement ma
plateforme qui parle aux logiciels de MOSIP : c'est un logiciel de MOSIP qui parle
au mien, sans savoir qu'il a changé d'interlocuteur.

---

# 7. Réserves

**Ce ne serait toujours pas un registre national.** Écrire le service ne crée ni
l'enrôlement biométrique, ni la déduplication, ni la tenue à l'échelle. La
réserve du mémoire doit être reformulée, pas supprimée : le registre serait
**le mien**, il ne serait pas **réel**.

**Le périmètre doit rester tenu.** Sept points d'entrée, une base, une formule de
hachage. Toute tentative de reproduire davantage — le schéma d'identité complet,
la spécification d'interface, la gestion des clés — sortirait du cadre d'un
mémoire.

**Le travail dépend de l'étape 4.** Si la vérification de signature côté e-Signet
s'avère stricte et mal documentée, c'est là que le temps se consommera. C'est la
raison pour laquelle l'étape 1 doit précéder toute écriture de code.
