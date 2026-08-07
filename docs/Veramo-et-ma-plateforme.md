# Veramo et ma plateforme — analyse et intégration possible

**Question posée :** Veramo a-t-il un lien avec ma plateforme, et que
m'apporterait-il ?

**Réponse courte :** oui, le lien est **direct**. Veramo est un framework
**TypeScript/JavaScript** pour créer et gérer des **DID** (identifiants
décentralisés) et des **Verifiable Credentials** (attestations vérifiables).
C'est exactement la couche **SSI** que je modélise déjà dans ma plateforme — mais
que je **simule** aujourd'hui. Veramo la rendrait **cryptographiquement réelle**,
et il s'intègre **directement dans mon backend Node.js**, sans changer mon
architecture.

---

## 1. Ce qu'est Veramo

Veramo est un framework modulaire (successeur du projet uPort, développé par
Consensys Mesh) qui fournit des API pour :

- **créer et résoudre des DID** (`did:key`, `did:web`, `did:ethr`…) avec de
  véritables **paires de clés cryptographiques** ;
- **émettre des Verifiable Credentials** conformes au standard **W3C**, signés
  (JWT ou JSON-LD) ;
- **vérifier** ces credentials — y compris par un **tiers indépendant** ;
- **gérer un wallet** (stockage des clés via un KMS, des identifiants et des
  credentials).

Il fonctionne sur **Node.js, navigateur et React Native**, ce qui le rend
directement compatible avec ma pile technique.

---

## 2. Le lien concret avec ma plateforme

Ma plateforme implémente déjà les **concepts** SSI : chaque citoyen reçoit un
**DID**, un **Verifiable Credential** d'identité, et gère ses **consentements**.
Mais l'implémentation actuelle est **simplifiée** (prototype).

### Ce que fait mon code aujourd'hui (`_initWallet`)

```js
// DID « déterministe » : un simple hachage de l'UIN — pas de clés cryptographiques
const did = `did:mosip:GN${crypto.createHash('md5').update(uin)
                                  .digest('hex').slice(0, 12).toUpperCase()}`;

// « Signature » du credential : un HMAC/hachage local — non vérifiable par un tiers
const signature = `sha256:${crypto.createHash('md5')
                                  .update(uin + nom + prenom).digest('hex')}`;
```

### Ce que ferait Veramo

```js
// Vrai DID, avec une paire de clés gérée par un KMS
const identifier = await agent.didManagerCreate({ provider: 'did:key' });

// Verifiable Credential W3C, réellement signé
const vc = await agent.createVerifiableCredential({
  credential: {
    issuer: { id: issuerDid },                    // l'État / le registre
    type: ['VerifiableCredential', 'IdentiteNationale'],
    credentialSubject: {
      id: identifier.did,                         // le citoyen
      nom, prenom, uin, nationalite: 'Guinéenne',
    },
  },
  proofFormat: 'jwt',
});

// Vérification cryptographique — possible par n'importe quel tiers
const result = await agent.verifyCredential({ credential: vc });  // true / false
```

### Comparatif

| Aspect | Mon implémentation actuelle | Avec Veramo |
|--------|-----------------------------|-------------|
| **DID** | hachage MD5 de l'UIN | vrai DID avec **paire de clés** |
| **Signature du VC** | HMAC local (`sha256:md5(...)`) | signature **cryptographique** (JWT/JSON-LD) |
| **Vérifiable par un tiers ?** | ❌ non | ✅ oui (`verifyCredential`) |
| **Conformité W3C** | structure inspirée du standard | **conforme** au standard VC |
| **Gestion des clés** | aucune | **KMS** intégré |
| **Révocation, statut** | champ `statut` en base | mécanismes standard possibles |

---

## 3. Architecture d'intégration proposée

L'intégration est **additive** : je garde MOSIP pour l'authentification et
j'ajoute un service SSI dédié.

```
                    auth-service (Node.js)
                            │
      ┌─────────────────────┴─────────────────────┐
      │                                           │
 mosip.service.js                          ssi.service.js  ← NOUVEAU (Veramo)
 (authentification :                        ├─ didManagerCreate()   → DID réel
  OTP, biométrie, eKYC)                      ├─ createVerifiableCredential()
      [inchangé]                             └─ verifyCredential()  → preuve
                                                       │
                                            PostgreSQL : table
                                            verifiable_credentials
                                            (déjà existante — on y stocke
                                             le VC signé au format JWT)
```

**Ce qui ne change pas :** le wallet React (affichage des credentials), la table
`verifiable_credentials`, les consentements, tout le métier (demandes, PDF…).
**Ce qui change :** la **génération** du DID et la **signature** du credential
deviennent réelles, et une **vérification** devient possible.

---

## 4. Esquisse d'implémentation

### Dépendances (dans `services/auth-service`)

```bash
npm install @veramo/core @veramo/did-manager @veramo/key-manager \
            @veramo/kms-local @veramo/did-provider-key \
            @veramo/credential-w3c @veramo/did-resolver did-resolver key-did-resolver
```

### Service `ssi.service.js` (extrait illustratif)

```js
const { createAgent } = require('@veramo/core');
const { DIDManager, MemoryDIDStore } = require('@veramo/did-manager');
const { KeyManager, MemoryKeyStore, MemoryPrivateKeyStore } = require('@veramo/key-manager');
const { KeyManagementSystem } = require('@veramo/kms-local');
const { KeyDIDProvider } = require('@veramo/did-provider-key');
const { CredentialPlugin } = require('@veramo/credential-w3c');
const { DIDResolverPlugin } = require('@veramo/did-resolver');
const { Resolver } = require('did-resolver');
const { getResolver: keyDidResolver } = require('key-did-resolver');

const agent = createAgent({
  plugins: [
    new KeyManager({
      store: new MemoryKeyStore(),
      kms: { local: new KeyManagementSystem(new MemoryPrivateKeyStore()) },
    }),
    new DIDManager({
      store: new MemoryDIDStore(),
      defaultProvider: 'did:key',
      providers: { 'did:key': new KeyDIDProvider({ defaultKms: 'local' }) },
    }),
    new DIDResolverPlugin({ resolver: new Resolver({ ...keyDidResolver() }) }),
    new CredentialPlugin(),
  ],
});

// Créer le DID d'un citoyen
async function creerDid() {
  const id = await agent.didManagerCreate({ alias: `citoyen-${Date.now()}` });
  return id.did;
}

// Émettre le credential d'identité nationale
async function emettreCredentialIdentite(issuerDid, sujetDid, attrs) {
  return agent.createVerifiableCredential({
    credential: {
      issuer: { id: issuerDid },
      type: ['VerifiableCredential', 'IdentiteNationale'],
      issuanceDate: new Date().toISOString(),
      credentialSubject: { id: sujetDid, ...attrs },
    },
    proofFormat: 'jwt',
  });
}

// Vérifier un credential (utile pour un ministère tiers)
async function verifierCredential(vc) {
  const res = await agent.verifyCredential({ credential: vc });
  return res.verified;
}

module.exports = { creerDid, emettreCredentialIdentite, verifierCredential };
```

> En production, on remplacerait les stores « Memory » par des stores
> **persistants** (base de données) et un **KMS sécurisé** pour les clés.

### Points de branchement dans l'existant

1. Dans `_initWallet` : remplacer le DID haché par `creerDid()`.
2. Toujours dans `_initWallet` : remplacer la « signature » HMAC par le **VC JWT**
   renvoyé par `emettreCredentialIdentite()`, stocké dans la colonne existante.
3. Ajouter un **endpoint de vérification** (ex. `POST /api/auth/vc/verifier`)
   qui appelle `verifierCredential()` — démonstration très parlante : un tiers
   vérifie un credential sans interroger la base.

---

## 5. Veramo comparé aux alternatives

| Critère | **Veramo** | **Credo TS** | **walt.id** |
|---------|-----------|--------------|-------------|
| Langage | TypeScript | TypeScript | Kotlin (+ API REST) |
| Intégration Node.js | ✅ directe | ✅ directe | via API |
| Prise en main | **la plus simple** | moyenne | moyenne |
| Orientation | DID/VC généraliste | DIDComm, OpenID4VC, wallets mobiles | entreprise, OID4VC |
| Gouvernance | Consensys Mesh | **OpenWallet Foundation** (ex-Hyperledger Aries) | société walt.id |
| Adapté à mon mémoire | ✅ **oui** (léger, rapide à démontrer) | ✅ si standards poussés | plus lourd |

**Nuance honnête :** Credo TS a une gouvernance plus institutionnelle
(OpenWallet Foundation), argument utile si le jury insiste sur les standards
souverains. Mais pour un prototype de mémoire, **Veramo offre le meilleur
rapport effort / résultat démontrable**.

---

## 6. Ce que cela apporterait à ma soutenance

- Je passerais d'une SSI **modélisée** à une SSI **cryptographiquement réelle**.
- Je pourrais **démontrer en direct** la vérification d'un credential par un tiers
  — c'est le cœur du concept d'identité vérifiable.
- Cela renforce la **conformité W3C** que je revendique dans mon wallet.
- L'intégration reste **modulaire** : elle prouve que mon architecture était bien
  conçue (on remplace une brique sans casser le reste).

**Phrase pour l'oral :**
> « Ma couche SSI est modélisée (DID, credentials, consentement) mais signée de
> façon simplifiée. Veramo permettrait de la rendre cryptographiquement réelle :
> de véritables DID avec paires de clés, des credentials W3C signés et
> **vérifiables par un tiers**, le tout en TypeScript — donc intégrable
> directement dans mon auth-service Node.js, sans réécrire l'architecture. »

---

## Sources

- [Veramo — site officiel](https://veramo.io/)
- [Veramo Tools 2026 (BlockXS)](https://blog.blockxs.com/veramo-tools-2026/)
- [Introducing Veramo (uPort / Medium)](https://medium.com/uport/introducing-veramo-5a960bf2a5fe)
- [Credo TS — OpenWallet Foundation (GitHub)](https://github.com/openwallet-foundation/credo-ts)
- [walt.id — The state of identity 2025](https://walt.id/blog/the-state-of-identity-and-waltid-2025)
- [W3C — Verifiable Credentials Data Model](https://www.w3.org/TR/vc-data-model/)
