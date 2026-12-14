# Étude — La plateforme de la mairie, partenaire du Guichet Unique

**Objet :** concevoir une plateforme d'état civil communale, distincte du guichet,
qui instruit et signe la délivrance des copies d'actes de naissance.
**Statut :** étude préalable à la réalisation. Aucune ligne de code n'est écrite
avant sa validation.
**Diagrammes :** `Etude-Plateforme-Mairie.drawio` (sept pages, référencées ci-dessous
par leur numéro).

---

## 1. Pourquoi une plateforme séparée

### 1.1 Le constat

Aujourd'hui, un seul agent du guichet valide une demande d'acte de naissance, et
le document part. Trois écarts en résultent.

**Avec le droit.** Le Code civil de 2019 confie l'état civil aux officiers de
l'état civil, qui sont « *les maires ou leurs représentants* » (art. 181), et
précise que les actes « *sont signés par l'officier de l'état civil* » (art. 185).
Une copie ne fait foi que « *revêtue de la signature et du sceau de l'autorité qui
l'a délivrée* » (art. 191). L'autorité compétente est donc la commune, et le
signataire est son officier — non un agent du guichet.

**Avec la pratique administrative.** Toute administration sépare celui qui
instruit un dossier de celui qui l'engage par sa signature. Un circuit à un seul
niveau ne connaît pas cette séparation.

**Avec l'architecture.** La mairie signe déjà sous sa propre clé
(`did:web:gudustech.com:mairie-conakry`), avec sa propre liste de révocation. Mais
cette clé est conservée par le service d'authentification du guichet, sur le même
serveur que celle de l'État. Le chapitre 5 le déclare comme limite (§ 5.3.6) : les
deux autorités ont des clés distinctes, mais un même serveur les héberge. La
séparation est cryptographique, elle n'est pas institutionnelle.

### 1.2 Ce que le droit permet

L'article 186 est décisif, et il mérite d'être cité en entier dans sa partie utile :

> « *Lorsqu'elles ont mis en œuvre des traitements automatisés des données de
> l'état civil, les communes s'assurent de leurs conditions de sécurité et
> d'intégrité. [...] les communes dont les traitements automatisés de données de
> l'état civil satisfont à des conditions et à des caractéristiques techniques
> fixées par décret sont dispensées de l'obligation d'établir un second
> exemplaire des actes de l'état civil.* »

Le législateur a donc prévu qu'une commune tienne son état civil par un système
informatique, **à sa charge**, sous deux conditions : la sécurité et l'intégrité.
Une plateforme communale n'est pas une commodité technique ; c'est la forme que la
loi attend d'un état civil numérisé. Et la signature cryptographique en est la
réponse directe à la condition d'intégrité.

### 1.3 Ce qu'on ne reproduit pas

Les travaux voisins qui séparent les administrations en plateformes distinctes
donnent à chacune **sa propre table des citoyens**. La même personne y existe
alors autant de fois qu'il y a d'administrations, sans lien garanti entre ses
copies. C'est la fragmentation que ce mémoire prend pour problème.

La règle de conception est donc la suivante :

> **La mairie détient des dossiers et des actes. Elle ne détient pas de personnes.**
> Elle désigne chacun par son UIN et lit son identité au registre national,
> comme le guichet.

---

## 2. Périmètre

### 2.1 Ce que la plateforme fait

| Démarche (Code civil 2019) | Prise en charge |
|---|---|
| Délivrance d'une copie ou d'un extrait d'acte de naissance (art. 191, 209) | **Oui** : instruction, contrôle de la qualité du demandeur, signature par l'officier, délivrance |
| Révocation d'une copie délivrée à tort | **Oui** : par l'officier, sur la liste de révocation de la mairie |
| Déclaration de naissance (art. 200 à 204) | Non : l'enrôlement au registre en tient lieu dans ce prototype |
| Jugement supplétif (art. 201) | Non : il relève du tribunal de première instance |
| Paiement | Non : gratuité de la première demande depuis le décret D/2025/021 ; hors périmètre sinon |

### 2.2 Hypothèse sur le registre

Les articles 186 et 189 prévoient des registres tenus en double, l'un aux archives
de la mairie, l'autre au greffe du tribunal. Dans ce prototype, **le registre
national tient le double numérique** des mentions d'état civil (date et lieu de
naissance, numéro d'acte, officier, filiation), et la mairie les **lit** pour
délivrer. Dans un déploiement réel, la saisie des actes relèverait de la commune,
et le registre en recevrait la copie. L'hypothèse est déclarée pour ne pas être
confondue avec une affirmation sur l'organisation guinéenne.

---

## 3. Acteurs

| Acteur | Nature | Rôle |
|---|---|---|
| Citoyen | humain | dépose la demande au guichet, reçoit l'acte |
| Agent d'état civil | humain, compte **de la mairie** | instruit le dossier, contrôle la qualité du demandeur, transmet pour signature |
| Officier de l'état civil (le maire ou son représentant) | humain, compte **de la mairie** | signe et délivre, renvoie en instruction, révoque |
| Administrateur de la mairie | humain, compte **de la mairie** | gère les comptes des agents et des officiers |
| Plateforme Guichet Unique | système | transmet les dossiers, reçoit les actes |
| Registre national | système | fournit l'identité et la filiation par UIN |
| Vérificateur tiers | système ou humain | contrôle un acte sans contacter la mairie |

Deux points de conception : les comptes des agents de la mairie **ne sont pas** des
comptes du guichet — chaque autorité authentifie ses propres agents. Et le guichet
**ne valide plus** les actes de naissance ; il transmet et il suit.

Voir **page 2** : diagramme de cas d'utilisation.

---

## 4. Besoins

### 4.1 Besoins fonctionnels

| N° | Besoin | Acteur |
|---|---|---|
| BM1 | Recevoir un dossier transmis par le guichet | Guichet |
| BM2 | Consulter la liste des dossiers, filtrée par statut | Agent, Officier |
| BM3 | Consulter l'état civil de la personne concernée au registre | Agent |
| BM4 | Contrôler la qualité du demandeur au regard de l'art. 209 | Agent (assisté par le système) |
| BM5 | Transmettre un dossier instruit pour signature | Agent |
| BM6 | Rejeter un dossier avec un motif | Agent, Officier |
| BM7 | Renvoyer un dossier en instruction | Officier |
| BM8 | Signer et délivrer l'acte | Officier |
| BM9 | Informer le guichet de chaque changement d'état | Système |
| BM10 | Révoquer et rétablir un acte délivré | Officier |
| BM11 | Publier la liste de révocation de la mairie | Système |
| BM12 | Gérer les comptes des agents et des officiers | Administrateur |

### 4.2 Besoins non fonctionnels

| N° | Besoin | Exigence retenue |
|---|---|---|
| BNM1 | Non-duplication | aucune table de citoyens ; la personne est désignée par son UIN |
| BNM2 | Garde de la clé | la clé de signature de la mairie ne réside que sur la plateforme de la mairie |
| BNM3 | Séparation des tâches | celui qui instruit un dossier ne peut pas le signer |
| BNM4 | Intégrité (art. 186) | tout acte délivré est signé ; le nom de l'agent et de l'officier est dans la signature |
| BNM5 | Fiabilité des échanges | aucun événement vers le guichet ne se perd ; tout échange est rejouable sans double effet |
| BNM6 | Défiance entre systèmes | le guichet vérifie la signature d'un acte reçu avant de l'accepter |
| BNM7 | Traçabilité | chaque action sur un dossier est journalisée, avec son auteur |

**BNM3** et **BNM6** appellent un mot. La séparation des tâches n'est pas une
règle d'interface : elle est contrôlée par le serveur, qui refuse la signature
d'un officier ayant lui-même instruit le dossier. Et la défiance entre systèmes
est la conséquence directe du modèle : le guichet ne croit pas la mairie sur
parole, il vérifie ce qu'elle a signé — exactement comme le ferait un tiers.

---

## 5. Architecture

Voir **page 1** : architecture cible.

### 5.1 Composants ajoutés

| Composant | Technologie | Port | Rôle |
|---|---|---|---|
| `mairie-service` | Node.js, Express, Veramo | 3006 | API de la mairie, instruction, signature, liste de révocation |
| `mairie-postgres` | PostgreSQL | 5437 | dossiers, actes délivrés, agents, journal, événements sortants |
| Espace « Mairie » | React (même application), route `/mairie` | — | poste des agents et des officiers ; parle **directement** à l'API de la mairie |

L'espace de la mairie ne passe pas par la passerelle du guichet : c'est une autre
autorité, avec son propre point d'entrée et ses propres comptes. Le même code
d'interface sert les deux, mais les jetons, les API et les bases sont distincts.

### 5.2 Ce qui se déplace

| Élément | Aujourd'hui | Après |
|---|---|---|
| Clé privée de la mairie (`SSI_MAIRIE_CLE`) | service d'authentification du guichet | `mairie-service`, et nulle part ailleurs |
| Liste de révocation `/mairie/statut/1` | servie et signée par le guichet | servie et signée par la mairie |
| Validation des actes de naissance | agent du guichet | agent puis officier de la mairie |
| DID `did:web:gudustech.com:mairie-conakry` | inchangé | inchangé — même clé, donc aucune republication |
| Actes signés par le guichet sous le DID de la mairie | révocables au guichet | **repris** par la mairie (position et état seulement) : elle seule les révoque |

Le service d'authentification du guichet **perd la capacité de signer au nom de la
mairie**. Il garde son DID dans la liste de confiance, pour vérifier.

Perdre la clé ne suffit pas : l'ancien code dérivait une clé **de secours** d'une
graine commune quand la variable manquait. Ce repli est supprimé pour la mairie :
sans clé, le guichet refuse de signer, sous tous les chemins (acte, copie JWT, liste
de révocation). Et la variable `SSI_MAIRIE_CLE` est explicitement **vidée** pour les
quatre services du guichet qui reçoivent le fichier `.env` en entier.

La reprise des actes anciens n'est pas un détail. Ils portent l'adresse de la liste
de la mairie ; c'est désormais la mairie qui la signe. Si elle les ignorait, un acte
déjà révoqué redeviendrait valide le jour du déplacement de la clé.

### 5.3 Les échanges

| De → vers | Protocole | Authentification | Objet |
|---|---|---|---|
| Guichet → Mairie | REST | signature HMAC-SHA256 (`CLE_GUICHET_VERS_MAIRIE`) | transmettre un dossier |
| Mairie → Guichet | webhook REST | signature HMAC-SHA256 (`CLE_MAIRIE_VERS_GUICHET`) | notifier un changement d'état, remettre l'acte |
| Mairie → Registre | REST | poste de service `service-mairie-conakry` (mécanisme existant du registre) | lire identité et filiation par UIN |
| Poste mairie → Mairie | REST | jeton de session de la mairie | instruire, signer, révoquer |
| Vérificateur → gudustech.com | HTTPS | — | résoudre le DID de la mairie |
| Vérificateur → Mairie | HTTPS | — | lire la liste de révocation |

**Aucune clé ne voyage.** Une clé de service envoyée en en-tête aurait authentifié
le guichet — mais quiconque l'aurait captée une fois aurait pu tout falsifier
ensuite. Chaque message est donc **signé** : la signature couvre l'horodatage, la
méthode, le chemin et le corps, et elle est refusée au-delà de cinq minutes. Il y a
**une clé par sens** : la voler d'un côté ne permet pas de se faire passer pour
l'autre.

Le registre sait déjà authentifier un service par un poste doté d'une clé : le
guichet s'y connecte sous `service-guichet`. La mairie reçoit son propre poste —
le registre sait ainsi **qui** l'interroge, et peut journaliser les consultations
de la mairie séparément de celles du guichet.

---

## 6. Modèle de données de la mairie

Voir **page 3** : diagramme de classes.

| Entité | Rôle | Remarque |
|---|---|---|
| `AgentMairie` | compte d'agent, d'officier ou d'administrateur | mot de passe haché ; rôle parmi trois |
| `Dossier` | une demande transmise par le guichet | désigne le demandeur et la personne concernée **par UIN** ; aucune donnée d'identité recopiée |
| `PieceJustificative` | référence d'une pièce déposée au guichet | la mairie garde l'adresse et l'**empreinte SHA-256**, pas le fichier |
| `HistoriqueDossier` | chaque action, avec son auteur | en insertion seule |
| `ActeDelivre` | l'attestation signée et sa position de révocation | liée au dossier, à l'agent qui a établi et à l'officier qui a signé |
| `EvenementSortant` | un message à remettre au guichet | file d'envoi fiable (patron *outbox*) |
| `ListeEtatMairie` | la liste de révocation | dérivée des actes révoqués, signée à chaque lecture |
| `Mairie` | une autorité de l'état civil | son DID, celui sous lequel elle signe |
| `Commune` | référentiel territorial (région → préfecture → commune) | dit si l'acte relève du ressort de la mairie |

Quatre décisions structurantes.

**Aucune personne n'est stockée.** `Dossier` porte deux UIN et une qualité — c'est
tout. Le nom, la date de naissance, la filiation sont lus au registre au moment de
l'instruction, et figurent ensuite **dans l'acte signé**, qui est le seul endroit
où la mairie les conserve. C'est la condition BNM1.

**Les pièces ne sont pas copiées.** Elles restent au guichet, où le citoyen les a
déposées. La mairie en garde l'empreinte : si la pièce changeait après l'envoi,
l'empreinte ne correspondrait plus.

**Les événements passent par une file.** Signer un acte et prévenir le guichet
sont deux opérations sur deux systèmes. Si le guichet est injoignable au moment de
la signature, l'acte ne doit ni être perdu ni être signé deux fois. L'événement
est donc écrit dans `EvenementSortant` **dans la même transaction** que l'acte, puis
envoyé et renvoyé jusqu'à accusé de réception. C'est la condition BNM5.

**Le ressort suit le découpage administratif réel.** Une mairie ne délivre copie
que des actes inscrits dans ses propres registres. La commune où l'acte a été
dressé est déduite, à l'instruction, du lieu de naissance lu au registre, et
comparée au ressort de la mairie — huit régions, trente-quatre préfectures, et les
communes qui en dépendent. Un lieu qui ne correspond à aucune commune connue n'est
pas deviné : l'agent en est averti et en décide.

---

## 7. Le cycle de vie d'un dossier

Voir **page 7** : diagramme d'états.

| État | Signification | Transitions |
|---|---|---|
| `RECU` | transmis par le guichet, pas encore ouvert | → `EN_INSTRUCTION` (un agent l'ouvre) |
| `EN_INSTRUCTION` | un agent l'examine | → `A_SIGNER` (transmis) · → `REJETE` (motif) |
| `A_SIGNER` | instruit, en attente de l'officier | → `SIGNE` (signé) · → `EN_INSTRUCTION` (renvoyé) · → `REJETE` (motif) |
| `SIGNE` | l'acte est émis, l'événement est en file | → `DELIVRE` (le guichet accuse réception) |
| `DELIVRE` | le citoyen dispose de l'acte | état final du dossier |
| `REJETE` | refusé, avec motif communiqué au guichet | état final |

L'acte délivré a son propre cycle, distinct de celui du dossier : `VALIDE` ⇄
`REVOQUE`. Révoquer ne rouvre pas le dossier ; cela publie qu'un document ne vaut
plus.

---

## 8. Le contrôle de l'article 209

C'est la règle qui répond au cas du parent qui demande l'acte de son enfant.

> **Art. 209** — Seuls peuvent obtenir copie de l'acte de naissance d'autrui : le
> procureur de la République, l'enfant, **les ascendants et descendants en ligne
> directe**, le conjoint, le tuteur ou le représentant légal, et sinon quiconque
> muni d'une ordonnance du président du tribunal.

Le demandeur déclare sa qualité au dépôt : `INTERESSE`, `ASCENDANT`,
`DESCENDANT`, `CONJOINT` ou `TUTEUR`. À l'ouverture du dossier, la mairie confronte
cette déclaration au registre. Voir **page 5**.

| Qualité déclarée | Contrôle automatique possible | Résultat |
|---|---|---|
| `INTERESSE` | l'UIN du demandeur est celui de la personne concernée | **confirmé** ou **non fondé** |
| `ASCENDANT` | l'UIN du demandeur figure comme numéro d'identification du père ou de la mère de la personne concernée — ou d'un parent de ceux-ci (grands-parents) | **confirmé** si présent ; sinon **à vérifier** |
| `DESCENDANT` | la personne concernée figure comme parent, ou grand-parent, dans la filiation du demandeur | **confirmé** si présent ; sinon **à vérifier** |
| `CONJOINT` | le registre ne tient pas les mariages | **à vérifier** : acte de mariage exigé |
| `TUTEUR` | le registre ne tient pas les tutelles | **à vérifier** : décision de tutelle exigée |
| *toutes* | la personne concernée, ou le demandeur, n'est pas enrôlé au registre | **non fondé** |

« En ligne directe » ne s'arrête pas aux parents : une grand-mère peut demander
l'acte de son petit-fils. Le contrôle remonte donc deux générations, en suivant
les numéros d'identification de proche en proche.

Le système **n'accorde ni ne refuse** : il qualifie. La décision reste à l'agent,
qui voit le résultat du contrôle et les pièces. Un contrôle « à vérifier » n'est pas
un échec : il signale que la preuve du lien est dans une pièce, et non dans le
registre. L'agent ne transmet alors le dossier qu'en écrivant **ce qu'il a
vérifié** ; cette phrase est inscrite au journal et l'engage. Un dossier « non
fondé » ne se transmet pas : il se rejette, avec un motif.

Le résultat conservé ne contient **aucun nom** — un résultat, une raison, le lien
sous forme de rôles (`["PERE", "MERE"]` : la mère du père) et la pièce à exiger.
Si le registre ne répond pas, le dossier reste `RECU` : un contrôle qu'on n'a pas
pu faire n'est pas un contrôle « à vérifier ».

Une limite est à déclarer. Le numéro d'identification d'un parent, dans la
filiation, est aujourd'hui **facultatif** : un parent peut y être décrit sans y
être relié. Le contrôle automatique n'est donc possible que pour les filiations
où ce numéro a été saisi à l'enrôlement. C'est un argument pour le rendre
obligatoire dès que le parent est lui-même enrôlé.

---

## 9. Interfaces de programmation

### 9.1 Du guichet vers la mairie

| Méthode | Chemin | Objet |
|---|---|---|
| `POST` | `/api/mairie/dossiers` | déposer un dossier — **idempotent** sur la référence du guichet ; même référence avec un contenu différent : `409` |
| `GET` | `/api/mairie/dossiers/ref/:reference` | lire l'état d'un dossier (secours si un événement manque) |
| `GET` | `/api/demandes/partenaires/mairie/pieces/:reference/:fichier` | *sens inverse* : la mairie lit une pièce du dossier, requête signée ; elle en contrôle l'empreinte transmise au dépôt |

Corps du dépôt :

```json
{
  "reference_guichet": "GU-MUK6TNRO-P83T",
  "type_document": "ActeNaissance",
  "uin_demandeur": "93255563559896",
  "uin_concerne": "18613724359682",
  "qualite_demandeur": "ASCENDANT",
  "motif": "Inscription scolaire",
  "nb_copies": 1,
  "pieces": [
    { "nom": "livret-de-famille.pdf", "url": "…", "empreinte": "sha256:…" }
  ]
}
```

Un second envoi de la même référence renvoie le dossier existant au lieu d'en créer
un autre : un guichet qui relance après une coupure ne doit pas produire deux actes.

### 9.2 De la mairie vers le guichet

| Méthode | Chemin (côté guichet) | Objet |
|---|---|---|
| `POST` | `/api/demandes/partenaires/mairie/evenements` | notifier un changement d'état, remettre l'acte |

```json
{
  "reference_guichet": "GU-MUK6TNRO-P83T",
  "evenement": "DELIVRE",
  "horodatage": "2026-09-28T10:14:03Z",
  "attestation": { "vc_jsonld": { "…": "…" }, "vc_jwt": "…", "index_statut": 71 }
}
```

Un événement que le guichet refuse **définitivement** (`400`, `422` — un acte jugé
invalide, par exemple) n'est pas renvoyé sans fin : il est **abandonné**, garde sa
dernière erreur, et bloque les événements suivants du même dossier jusqu'à ce que
l'administrateur de la mairie le relance. Il en va de même après trente essais
sans réponse.

L'en-tête `X-Signature` porte `sha256=` suivi du HMAC de « horodatage, méthode, chemin, corps ». Le guichet refuse un
message dont la signature ne correspond pas, ou dont l'horodatage a plus de cinq
minutes. Et surtout, **avant d'enregistrer l'acte, il vérifie sa signature et son
émetteur** : la clé de service prouve que le message vient de la mairie ; seule la
signature de l'acte prouve ce que la mairie a délivré.

### 9.3 Poste de la mairie

| Méthode | Chemin | Rôle requis |
|---|---|---|
| `POST` | `/api/mairie/auth/login` | — |
| `GET` | `/api/mairie/dossiers?statut=` | agent, officier |
| `GET` | `/api/mairie/dossiers/:id` | agent, officier — inclut l'état civil lu au registre et le contrôle de l'art. 209 |
| `POST` | `/api/mairie/dossiers/:id/instruire` | agent, officier — un officier qui instruit ne pourra pas signer |
| `POST` | `/api/mairie/dossiers/:id/transmettre` | l'instructeur du dossier |
| `POST` | `/api/mairie/dossiers/:id/rejeter` | l'instructeur ; un officier pour un dossier à signer |
| `POST` | `/api/mairie/dossiers/:id/renvoyer` | officier |
| `POST` | `/api/mairie/dossiers/:id/signer` | officier — refusé s'il a instruit le dossier |
| `POST` / `DELETE` | `/api/mairie/actes/:id/revoquer` | officier |
| `POST` / `DELETE` | `/api/mairie/actes-repris/:index/revoquer` | officier — actes signés par le guichet avant le déplacement de la clé |
| `GET` / `POST` | `/api/mairie/agents` | administrateur |

### 9.4 Public

| Méthode | Chemin | Objet |
|---|---|---|
| `GET` | `/mairie/statut/1` | liste de révocation, signée par la mairie |
| `GET` | `/api/mairie/health` | état du service |

---

## 10. Les parcours

Voir **page 4** (délivrance de bout en bout), **page 5** (contrôle de l'art. 209)
et **page 6** (révocation et vérification).

**La délivrance, en une phrase par étape.** Le citoyen dépose au guichet en
désignant la personne concernée et sa qualité ; le guichet contrôle son
consentement au partage avec la mairie, transmet le dossier et passe la demande à
« transmise à la mairie » ; un agent de la mairie ouvre le dossier, qui déclenche
la lecture du registre et le contrôle de l'art. 209 ; il transmet pour signature ;
l'officier signe ; la mairie réserve une position de révocation, signe l'acte sous
sa clé en y inscrivant l'agent qui l'a établi et l'officier qui l'a signé, et place
l'événement en file ; le guichet reçoit l'acte, en vérifie la signature et
l'émetteur, l'enregistre et prévient le citoyen.

---

## 11. Le vocabulaire signé, version 3

La version 2, publiée, ajoute `delivre_par`. Le circuit à deux niveaux ajoute un
second acteur, qui doit lui aussi être couvert par la signature.

| Terme | Contenu | Pourquoi dans la signature |
|---|---|---|
| `delivre_par` | l'officier qui signe : `{ nom, prenom, qualite }` | art. 185 et 191 : l'acte est signé par l'officier |
| `etabli_par` | l'agent qui a instruit : `{ nom, prenom, qualite }` | imprimé sur l'acte ; hors signature, il serait modifiable |

Un vocabulaire publié ne se modifie pas : `documents-gn-v3.jsonld` sera publié à
côté des deux autres, qui restent en ligne pour les actes déjà délivrés.

---

## 12. Sécurité

| Menace | Parade |
|---|---|
| Un tiers se fait passer pour le guichet et dépose des dossiers | signature HMAC du dépôt ; journal des dépôts |
| Un tiers se fait passer pour la mairie et remet un faux acte | HMAC du message, **et** vérification de la signature de l'acte et de son émetteur |
| Un message rejoué | horodatage de moins de cinq minutes ; idempotence sur la référence |
| Un agent signe à la place de l'officier | rôle requis ; contrôlé par le serveur |
| Un officier signe un dossier qu'il a lui-même instruit | refusé par le serveur (BNM3) |
| Le nom du signataire est modifié sur une copie | il est dans l'attestation signée ; la vérification échoue |
| Fuite de la clé de la mairie | clé confinée à la mairie ; rotation et révocation des actes concernés, procédure déjà éprouvée pour l'État |
| Le guichet est injoignable au moment de la signature | file d'événements, renvois, idempotence |
| Le registre est injoignable | le dossier reste en instruction ; **aucune signature sans lecture du registre** |

---

## 13. Déploiement

Deux services s'ajoutent au fichier de composition : `mairie-service` et
`mairie-postgres`. Variables propres à la mairie :

| Variable | Rôle |
|---|---|
| `SSI_MAIRIE_CLE` | la clé de signature — **déplacée**, retirée de l'environnement du guichet |
| `MAIRIE_JWT_SECRET` | les sessions des agents de la mairie |
| `REGISTRE_SERVICE_ID`, `REGISTRE_SERVICE_CLE` | le poste `service-mairie-conakry` au registre |
| `GUICHET_EVENEMENTS_URL` | le webhook du guichet |
| `CLE_GUICHET_VERS_MAIRIE`, `CLE_MAIRIE_VERS_GUICHET` | une clé de signature par sens, présentes des deux côtés |

La liste de révocation doit rester joignable à l'adresse que portent les actes. Le
prototype garde un seul tunnel : la passerelle du guichet continue de servir
`/mairie/statut/1` en le relayant vers la mairie. Dans un déploiement réel, la
mairie aurait son propre domaine.

---

## 14. Plan de réalisation

| Lot | Contenu | Estimation |
|---|---|---|
| L1 | Socle : service, base, comptes et sessions de la mairie | 0,5 j |
| L2 | Dépôt idempotent, webhook signé, file d'événements | 0,75 j |
| L3 | Instruction : lecture du registre, contrôle de l'art. 209 | 0,5 j |
| L4 | Signature : clé déplacée, vocabulaire v3, liste de révocation de la mairie | 0,75 j |
| L5 | Guichet : service partenaire, statut « transmise », réception et vérification | 0,5 j |
| L6 | Espace mairie : dossiers, instruction, à signer, révocation | 0,5 j |
| L7 | Tests, mémoire, diagrammes à jour | 0,5 j |
| | **Total** | **4 jours** |

### État de réalisation

Les sept lots sont réalisés. Les tests d'acceptation ci-dessous, complétés d'un
onzième — le poste de la mairie au registre est en consultation seule —, sont
écrits dans `services/mairie-service/tests/acceptation.py` et passent tous (11/11,
28 septembre 2026), y compris la vérification et la révocation par Inji Verify.
Les écarts entre cette étude et la réalisation sont reportés dans les diagrammes
(pièces lues au guichet avec contrôle d'empreinte, événements abandonnés et relance,
actes repris, droits des postes du registre) et décrits au § 4.13 du mémoire.

### Tests d'acceptation

1. Un dossier transmis deux fois ne crée qu'un dossier.
2. Un dépôt sans clé de service est refusé.
3. Un parent dont l'UIN figure dans la filiation de l'enfant obtient un contrôle « confirmé ».
4. Un demandeur sans lien au registre obtient « à vérifier », et le dossier ne peut être signé sans décision de l'agent.
5. Un officier qui a instruit un dossier se voit refuser sa signature.
6. Un acte signé porte l'agent et l'officier dans l'attestation ; les modifier fait échouer la vérification.
7. Le guichet refuse un acte dont la signature ou l'émetteur est invalide, même porté par un message correctement authentifié.
8. Guichet arrêté pendant la signature : l'acte est remis à son retour, une seule fois.
9. Un acte révoqué par la mairie est refusé par Inji Verify ; la liste de l'État est inchangée.
10. Le service d'authentification du guichet ne peut plus signer au nom de la mairie.

---

## 15. Ce que cela change pour le mémoire

- **Chapitre 3** : l'architecture gagne une autorité ; le modèle de données, une base
  sans citoyens ; les cas d'utilisation, un circuit à deux niveaux.
- **Chapitre 4** : une section sur la plateforme de la mairie.
- **Chapitre 5** : la limite du § 5.3.6 — « un même serveur les héberge » — est
  levée, et les dix tests ci-dessus en deviennent la validation.
- **Conclusion** : la perspective « déployer une administration distincte » devient
  un résultat.

---

## 16. Questions attendues du jury

**« Pourquoi une plateforme séparée plutôt qu'un rôle de plus dans le guichet ? »**
Parce que l'autorité qui signe doit garder sa clé. Tant que la clé de la mairie
vivait sur le serveur du guichet, le guichet pouvait signer à sa place. La
séparation est ce qui rend la signature de la mairie attribuable à la mairie seule.

**« Vous dites éviter la duplication, mais la mairie garde bien des actes. »**
Elle garde ce qu'elle a délivré — c'est son registre de délivrances. Elle ne garde
pas les personnes : ni nom, ni date de naissance, ni filiation hors de l'acte signé.
L'identité reste au registre, désignée par l'UIN.

**« Et si le guichet et la mairie ne sont pas d'accord sur l'état d'un dossier ? »**
La mairie fait foi, et le guichet peut toujours relire l'état par la référence. Les
événements sont rejoués jusqu'à accusé de réception et ne produisent jamais deux
effets.

**« Qu'est-ce qui empêche un agent de signer à la place du maire ? »**
Deux contrôles côté serveur : le rôle d'officier, et l'interdiction de signer un
dossier qu'on a soi-même instruit.

---

## Sources

- Code civil de la République de Guinée, loi L/2019/035/AN du 4 juillet 2019,
  art. 180, 181, 185, 186, 189, 191, 200 à 204, 209.
  [PDF, Cour suprême de Guinée](https://coursupreme.org.gn/wp-content/uploads/2024/06/1-Code-civil-de-2019.pdf)
- Service Public Guinée, [Établissement et délivrance d'un acte de naissance sécurisé](https://service-public.gov.gn/ova_sev/etablissement-et-delivrance-dun-acte-de-naissance-securise/)
- Ledjely, [Carte d'identité : le gouvernement fixe les conditions et les modalités de la gratuité](https://ledjely.com/2025/03/26/carte-didentite-le-gouvernement-fixe-les-conditions-et-les-modalites-de-la-gratuite/), 26 mars 2025
