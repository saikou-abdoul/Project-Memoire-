# Étude de faisabilité — Le portefeuille Inji Web

## Doter le citoyen d'un portefeuille numérique

**Mémoire de fin d'études** — Bahsaikou Abdoul Goudoussy
**Projet :** Guichet Unique de l'Identité Souveraine — République de Guinée
**Objet :** évaluer l'intégration d'**Inji Web**, le portefeuille de credentials
en navigateur de l'écosystème MOSIP, afin que le citoyen dispose d'un véritable
portefeuille plutôt que d'un simple export de fichier.

---

# 1. L'objectif

## 1.1 Ce qui manque aujourd'hui

Ma plateforme émet des Verifiable Credentials signés, et le citoyen peut les
**exporter** — en fichier JSON-LD ou en QR Code — pour les présenter à un tiers
qui les vérifie sans me consulter. C'est déjà la portabilité de la preuve.

Mais dans le modèle W3C, trois rôles se distinguent : l'**émetteur**, le
**détenteur** et le **vérificateur**. Ma chaîne actuelle couvre le premier et le
troisième :

| Rôle | État |
|---|---|
| Émetteur | ma plateforme, avec Veramo |
| **Détenteur** | **un fichier sur le disque du citoyen** |
| Vérificateur | Inji Verify, l'outil de MOSIP |

Le rôle de détenteur est assuré par le système de fichiers. C'est fonctionnel,
mais rudimentaire : le citoyen n'a ni inventaire de ses attestations, ni gestion
de leur expiration, ni moyen normalisé de les présenter.

## 1.2 Ce que l'étude cherche à établir

> **Un portefeuille standard de l'écosystème MOSIP peut-il détenir les
> credentials émis par ma plateforme, et à quel coût ?**

Le critère de réussite serait qu'un citoyen ouvre Inji Web, choisisse « Guichet
Unique de Guinée » dans la liste des émetteurs, s'authentifie par e-Signet, et
voie son attestation apparaître dans son portefeuille.

---

# 2. Ce qu'est Inji Web — et ce qu'il n'est pas

## 2.1 Un portefeuille en navigateur

Inji Web est la déclinaison **web** du portefeuille Inji : le citoyen y accède
depuis un navigateur, sans installer d'application. C'est la différence
décisive avec **Inji Mobile**, qui exige une chaîne de compilation React Native,
Android Studio et Xcode.

Le parcours documenté est le suivant :

1. le citoyen choisit un **émetteur** et un **type de credential** ;
2. il s'authentifie **via e-Signet** ;
3. **Mimoto** génère les clés et déclenche le téléchargement ;
4. le backend récupère le credential signé auprès de l'émetteur, le valide, puis
   le conserve ou l'exporte en PDF.

## 2.2 Ce qu'il n'est pas

**Ce n'est pas un lecteur de fichiers.** On ne peut pas lui remettre mon
`.jsonld` ni lui faire scanner mon QR Code pour qu'il le conserve. Le
portefeuille n'obtient un credential qu'en le **téléchargeant auprès d'un
émetteur** selon le protocole **OpenID4VCI**.

C'est le point qui commande toute la suite de cette étude.

**Il ne fonctionne pas seul.** Il exige **Mimoto**, un service intermédiaire
— *Backend For Frontend* — qui porte la configuration, conserve les clés,
orchestre l'authentification et la récupération des credentials.

---

# 3. L'architecture réelle

MOSIP publie une pile complète en Docker Compose, `docker-compose-injistack`,
que j'ai examinée. Elle comprend cinq conteneurs :

| Service | Image | Port | Rôle |
|---|---|---|---|
| `database` | `postgres:15` | 5433 | base de Certify et de Mimoto |
| `certify` | `injistack/inji-certify-with-plugins:0.14.0` | 8090 | émetteur OpenID4VCI |
| `certify-nginx` | `nginx:stable` | 8091 | sert les métadonnées et la configuration |
| `mimoto-service` | `injistack/mimoto:0.21.0` | 8099 | le backend du portefeuille |
| `inji-web` | `injistack/inji-web:0.16.0` | 3004 | le portefeuille lui-même |

**Toutes les images sont publiées.** Comme pour Inji Verify, aucune compilation
n'est nécessaire — c'est une excellente nouvelle, la documentation laissant
craindre le contraire.

## 3.1 Compatibilité avec mon environnement

J'ai vérifié la disponibilité des ports sur ma machine :

| Port | État | Conséquence |
|---|---|---|
| 3004, 8090, 8091, 8099 | libres | aucun conflit |
| **5433** | **occupé par le PostgreSQL du guichet** | à remapper, par exemple sur 5435 |

Un seul conflit, résolu par une surcharge — la même technique que pour e-Signet
et Inji Verify.

Un point de vigilance connu : la documentation signale que les images de Certify
**ne sont pas publiées pour l'architecture arm64**. Sur mon Mac, il faudra donc
l'émulation `linux/amd64`, avec le ralentissement au démarrage que j'ai déjà
observé sur e-Signet.

---

# 4. L'écart à combler

## 4.1 Le protocole d'émission

Mimoto déclare ses émetteurs dans un fichier `mimoto-issuers-config.json`,
**selon le schéma OpenID4VCI**. Voici la structure réelle d'une déclaration :

```json
{
  "credential_issuer": "Farmer",
  "issuer_id": "Farmer",
  "protocol": "OpenId4VCI",
  "client_id": "wallet-demo",
  "client_alias": "wallet-demo-client",
  "redirect_uri": "…",
  "token_endpoint": "http://localhost:8099/v1/mimoto/get-token/Farmer",
  "authorization_audience": "…/v1/esignet/oauth/v2/token",
  "proxy_token_endpoint": "…/v1/esignet/oauth/v2/token",
  "credential_issuer_host": "http://certify-nginx",
  "wellknown_endpoint": "http://certify-nginx/.well-known/openid-credential-issuer",
  "enabled": true
}
```

Deux exigences en découlent pour tout émetteur :

**Publier des métadonnées** à `/.well-known/openid-credential-issuer`, décrivant
les types de credentials offerts, les formats et les preuves acceptées.

**Exposer un point d'entrée de délivrance** conforme à OpenID4VCI, qui vérifie
un jeton d'accès et une preuve de possession de clé, puis renvoie le credential
signé.

Ma plateforme **ne fait ni l'un ni l'autre**. Elle émet des credentials Veramo,
ce qui est une opération cryptographique, non un protocole de délivrance.

## 4.2 L'enregistrement de Mimoto

Mimoto doit être **enregistré comme client OIDC** auprès du serveur
d'authentification — e-Signet, dans mon cas — et disposer d'un fichier de clés
`certs/oidckeystore.p12`.

C'est exactement la procédure que j'ai déjà conduite pour enregistrer mon propre
guichet comme client `guichet-unique-gn` : génération d'une paire de clés,
enregistrement de la clé publique, authentification par `private_key_jwt`. Je
sais donc la refaire.

---

# 5. Les deux chemins possibles

## 5.1 Chemin A — Inji Certify devient l'émetteur

Certify sait nativement parler OpenID4VCI. Il dispose de greffons
« fournisseurs de données », dont un **greffon PostgreSQL** documenté, qui
associe chaque périmètre de credential à une requête SQL :

```properties
mosip.certify.integration.data-provider-plugin=PostgresDataProviderPlugin
mosip.certify.data-provider-plugin.postgres.scope-query-mapping={\
  'identite_vc_ldp': 'select * from citoyens where uin=:id' \
}
```

Certify irait donc **lire directement ma table `citoyens`** et fabriquerait
lui-même le credential.

**L'avantage** est qu'aucun code n'est à écrire : tout se fait par configuration.

**L'inconvénient est majeur pour mon mémoire** : Certify **remplacerait Veramo**
comme émetteur. Mon travail sur l'identité souveraine — dérivation des clés,
DID, signature, `did:web` — deviendrait accessoire, contourné par un composant
tiers. Ce n'est pas une addition, c'est une substitution.

## 5.2 Chemin B — Ma plateforme devient émetteur OpenID4VCI

J'ajoute à mon `auth-service` ce qui lui manque : les métadonnées et le point
d'entrée de délivrance. Veramo continue de signer les credentials ; seule
l'enveloppe protocolaire est nouvelle.

La pile se réduit alors à **trois conteneurs** : base, Mimoto, Inji Web. Certify
et son nginx disparaissent.

**L'avantage** est que mon travail reste au centre, et que la démonstration
devient plus forte : *ma* plateforme est reconnue comme émetteur par un
portefeuille standard.

**L'inconvénient** est qu'il faut écrire du code, et implémenter un protocole
que je n'ai jamais mis en œuvre.

## 5.3 Comparaison

| | Chemin A — Certify | Chemin B — émetteur propre |
|---|---|---|
| Conteneurs à ajouter | 5 | 3 |
| Code à écrire | aucun | ~300 lignes |
| Veramo | contourné | **conservé** |
| Configuration | greffon PostgreSQL, propriétés | déclaration d'émetteur |
| Valeur pour le mémoire | faible | **forte** |
| Risque principal | l'identifiant du sujet (§6) | conformité OpenID4VCI |

**Je retiens le chemin B.** Le chemin A produirait une démonstration où mon
travail ne figure plus.

---

# 6. Le point dur : quel identifiant désigne le citoyen ?

C'est la difficulté que cette étude a mise au jour, et elle vaut d'être exposée
en détail car elle touche au cœur du modèle.

## 6.1 Le mécanisme

Dans la documentation du greffon PostgreSQL, la requête reçoit un paramètre
`:id`, et la note précise que cette valeur provient du **claim `sub` du jeton
d'accès**, « qui correspond typiquement à l'UIN ».

Or **ce n'est pas ce que j'observe sur mon déploiement**. e-Signet renvoie dans
`sub` un **pseudonyme**, jamais l'UIN :

```
UIN réel     96944662741625
sub retourné 2v6yfkNHPgZFYUQpUKVeL3koZn8e9-En8OLx0PK52Qg
```

**À quelle granularité ce pseudonyme est-il calculé ?** J'ai d'abord supposé
qu'il était propre à chaque client OIDC. La mise en œuvre m'a permis de le
vérifier, et de me corriger : en enregistrant Mimoto comme second client, puis un
troisième client déclarant un *relying party* différent, j'obtiens

| Client | `relyingPartyId` | `sub` obtenu |
|---|---|---|
| `guichet-unique-gn` | `mock-relying-party-id` | `2v6yfkNHPgZF…` |
| `mimoto-guichet-gn` | `mock-relying-party-id` | `2v6yfkNHPgZF…` — **identique** |
| `test-autre-partenaire` | `un-autre-partenaire` | `7cY2_coIFoyy…` — **différent** |

Le pseudonyme est donc calculé par **partenaire**, non par application.

## 6.2 La conséquence — plus favorable que prévu

Une requête `select * from citoyens where uin = :id` ne trouverait toujours
**rien** : ma table est indexée par UIN, et le paramètre porte un pseudonyme.

Mais la granularité par partenaire change tout. Puisque Mimoto déclare le **même
relying party** que mon guichet, il reçoit **exactement le pseudonyme que mon
guichet connaît déjà** — celui que j'enregistre sous la forme `ESIGNET-<sub>`
lorsqu'un citoyen se connecte par e-Signet.

La correspondance existe donc déjà dans ma base. Il ne s'agit plus de résoudre
un problème d'identification, mais de **s'appuyer sur une table que je tiens
déjà**.

Reste une limite : cette correspondance n'existe que pour les citoyens s'étant
au moins une fois connectés par e-Signet. Ceux qui n'ont utilisé que l'OTP
interne ou l'empreinte n'y figurent pas.

## 6.3 Les issues possibles

**Première piste — écartée après vérification.** Le document de découverte de
mon e-Signet annonce, parmi les claims disponibles, `individual_id`, qui aurait
porté l'UIN réel. J'ai enregistré Mimoto en demandant ce claim, et l'ai réclamé
comme **essentiel** dans la requête d'autorisation. Le service ne l'a **pas
délivré** : la réponse UserInfo ne contient que le nom, le téléphone, l'adresse
électronique et le `sub`.

Figurer parmi les `claims_supported` ne garantit donc pas qu'un claim soit
effectivement servi à un client donné. C'est une leçon générale : **le document
de découverte annonce des possibilités, pas des droits.**

**Seconde piste.** Conserver dans ma base une table de correspondance
pseudonyme → UIN, alimentée à la première connexion. C'est ce que fait déjà mon
guichet, qui crée un compte `ESIGNET-<sub>` lorsqu'il ne reconnaît pas le
citoyen. Mais cela suppose que le citoyen se soit d'abord connecté au guichet
avec le même client, ce qui n'est pas le cas ici.

**Troisième piste.** Utiliser un flux « offre pré-autorisée » d'OpenID4VCI :
mon guichet, qui connaît l'UIN, prépare une offre de credential et la remet au
citoyen sous forme de lien ou de QR Code, que le portefeuille présente ensuite.
L'identité n'a plus à être retrouvée par le portefeuille — elle est liée à
l'offre. C'est probablement la voie la plus juste conceptuellement, et la plus
exigeante techniquement.

> Cette difficulté est le vrai enseignement de l'étude. On ne peut pas ajouter
> un portefeuille standard sans répondre d'abord à une question de conception :
> **sous quel identifiant le portefeuille connaît-il son porteur ?**

---

# 7. Le lien avec Inji Verify, déjà en place

Un détail de mon installation actuelle mérite d'être relevé. Le fichier de
configuration d'Inji Verify, que j'ai déployé et validé, contient ceci :

```json
"WebWallets": [{
  "id": "inji-wallet",
  "name": "Inji Wallet",
  "walletBaseUrl": "https://injiweb.dev-int-inji.mosip.net"
}]
```

Inji Verify est donc **déjà configuré pour dialoguer avec un Inji Web**, dans le
flux de présentation « même appareil » d'OpenID4VP : le vérificateur émet une
demande, le portefeuille répond par une présentation vérifiable signée.

Il suffirait de remplacer cette URL par celle de mon instance pour obtenir une
chaîne complète — émission, détention, présentation, vérification — entièrement
entre composants standards.

---

# 8. Plan d'exécution

Chaque étape se termine par un point de contrôle vérifiable, comme pour l'étude
précédente. C'est ce qui permet de savoir **où** l'on échoue.

| # | Étape | Point de contrôle |
|---|---|---|
| 1 | Enregistrer Mimoto comme client OIDC auprès d'e-Signet | client `ACTIVE`, `oidckeystore.p12` en place |
| 2 | Trancher la question de l'identifiant (§6) | un émetteur peut retrouver le citoyen à partir du jeton |
| 3 | Publier les métadonnées `/.well-known/openid-credential-issuer` | le document est lisible et conforme au schéma |
| 4 | Implémenter le point d'entrée de délivrance | il renvoie un credential signé sur jeton valide |
| 5 | Déployer Mimoto et Inji Web (ports remappés) | les deux interfaces répondent |
| 6 | Déclarer mon guichet dans `mimoto-issuers-config.json` | il apparaît dans la liste des émetteurs |
| 7 | **Télécharger un credential depuis le portefeuille** | **l'attestation apparaît dans Inji Web** |
| 8 | Vérifier ce credential avec Inji Verify | validation réussie |
| 9 | Brancher Inji Verify sur mon Inji Web | présentation OpenID4VP de bout en bout |

L'étape 2 est **bloquante** : inutile d'écrire du code avant d'avoir répondu à
la question de l'identifiant.

---

# 9. Analyse des risques

| # | Risque | Probabilité | Impact | Parade |
|---|---|---|---|---|
| 1 | **Le portefeuille ne peut pas désigner le citoyen** (§6) | Élevée | Bloquant | Trancher en étape 2 ; trois pistes identifiées |
| 2 | Non-conformité de mon implémentation OpenID4VCI | Élevée | Bloquant | S'appuyer sur les métadonnées de Certify comme modèle |
| 3 | Émulation amd64 de Certify sur Apple Silicon | Certaine si chemin A | Faible | `DOCKER_DEFAULT_PLATFORM=linux/amd64` |
| 4 | Conflit de port 5433 avec la base du guichet | Certaine | Faible | Surcharge, comme pour e-Signet |
| 5 | Certify exige une URL publique pour son DID | Moyenne | Moyen | Sans objet au chemin B ; sinon `gudustech.com` |
| 6 | Format de credential attendu par le portefeuille | Moyenne | Moyen | Mon JSON-LD est déjà accepté par Inji Verify |

Le risque n° 2 mérite un commentaire. Mon expérience avec Inji Verify a montré
que **la conformité formelle ne suffit pas** : trois refus successifs portaient
sur des choix que le standard laisse libres. Implémenter OpenID4VCI exposera aux
mêmes frictions, avec un protocole plus étendu qu'un simple format de document.

---

# 10. Estimation d'effort

| Chantier | Effort | Incertitude |
|---|---|---|
| Enregistrement de Mimoto | ½ journée | Faible — procédure déjà maîtrisée |
| Question de l'identifiant | 1 journée | **Forte** |
| Métadonnées OpenID4VCI | ½ journée | Moyenne |
| Point d'entrée de délivrance | 1 à 2 jours | Forte |
| Déploiement Mimoto et Inji Web | ½ journée | Faible |
| Mise au point de l'ensemble | 1 à 2 jours | Forte |
| **Total** | **4 à 6 jours** | |

À comparer aux **5 à 7 jours** de l'étude Inji Verify, dont la réalisation
effective a demandé moins d'une journée une fois les obstacles compris. Le
présent chantier est cependant plus incertain : il ne s'agit plus d'adapter un
format, mais d'implémenter un protocole.

---

# 11. Ce que cette intégration apporterait

**Le rôle manquant du modèle W3C.** La chaîne deviendrait complète — émetteur,
détenteur, vérificateur — avec un détenteur qui est un vrai portefeuille et non
un fichier.

**Un troisième composant MOSIP.** Après e-Signet pour l'authentification et Inji
Verify pour la vérification, Inji Web pour la détention. Les trois rôles du
modèle, chacun tenu par un logiciel officiel de l'écosystème.

**Une présentation normalisée.** Le citoyen ne transmettrait plus un fichier
mais répondrait à une **demande de présentation** OpenID4VP, en choisissant ce
qu'il divulgue — le consentement granulaire s'étendant ainsi jusqu'à la
présentation.

---

# 11 bis. Suite donnée à cette étude

**L'intégration a été réalisée.** Le portefeuille Inji Web télécharge désormais
une attestation émise par la plateforme — voir le *Rapport — Intégration du
portefeuille MOSIP Inji Web*.

Deux prévisions de cette étude méritent d'être corrigées à la lumière de la mise
en œuvre :

**Le point dur n'en était pas un.** Je redoutais l'identification du citoyen, le
pseudonyme d'e-Signet ne correspondant pas à l'UIN. Le pseudonyme étant calculé
par **partenaire** et non par application, le portefeuille reçoit celui que la
base connaît déjà : la correspondance existait.

**Les vraies difficultés étaient ailleurs** — six incompatibilités entre
composants pourtant conformes aux mêmes normes, qu'aucune lecture de la
documentation ne laissait prévoir. Elles sont détaillées dans le rapport.

L'estimation de quatre à six jours s'est révélée pessimiste sur le déploiement,
optimiste sur la mise au point du protocole.

---

# 12. Conclusion et recommandation

## 12.1 Faisabilité

**L'opération est réalisable.** Les images sont publiées, un seul port entre en
conflit, la procédure d'enregistrement d'un client OIDC m'est familière, et mes
credentials JSON-LD sont déjà acceptés par le vérificateur de MOSIP.

**Mais elle n'est pas de même nature que la précédente.** Rendre mes credentials
vérifiables par Inji Verify demandait d'adapter un **format**. Les rendre
téléchargeables par Inji Web demande d'implémenter un **protocole** — et de
trancher au préalable une question de conception que je n'avais pas rencontrée :
sous quel identifiant un portefeuille tiers connaît-il son porteur ?

## 12.2 Ma recommandation

**Ne pas engager ce chantier avant la soutenance.**

Trois raisons. La rédaction du mémoire est engagée, et c'est elle qui doit
mobiliser le temps restant. Ma chaîne actuelle démontre déjà l'essentiel :
l'authentification par un service MOSIP réel, l'émission souveraine, l'export
portable et la vérification par un outil MOSIP. Enfin, la question de
l'identifiant est une inconnue sérieuse, et il serait imprudent de la découvrir
sous contrainte de calendrier.

**Mais la documenter avec précision.** Écrire en perspectives que « le
portefeuille Inji Web pourrait être intégré » n'aurait aucune valeur. Écrire que
son intégration suppose Mimoto, l'exposition d'une interface OpenID4VCI par ma
plateforme, et la résolution d'une ambiguïté sur l'identifiant du porteur — avec
trois pistes évaluées — montre que j'ai **étudié la brique et arbitré**.

C'est la différence entre une perspective de complaisance et une perspective
argumentée.

---

*Étude rédigée dans le cadre du mémoire « Guichet Unique et Identité Souveraine
avec MOSIP » — République de Guinée. Les éléments techniques proviennent de la
documentation officielle et de l'examen du dépôt `mosip/inji-certify`, dossier
`docker-compose/docker-compose-injistack`.*
