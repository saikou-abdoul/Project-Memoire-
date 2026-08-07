// ══════════════════════════════════════════════════════════════
// SERVICE SSI — Identité souveraine réelle (Veramo)
//
// Remplace la génération simulée du DID (hachage) et la « signature »
// HMAC par de la VRAIE cryptographie :
//   • DID conforme W3C (did:key) avec une paire de clés Ed25519
//   • Verifiable Credential W3C signé (format JWT)
//   • Vérification cryptographique par un tiers (sans accès à la base)
//
// Note d'architecture : les clés sont dérivées de façon déterministe à
// partir d'une graine serveur (SSI_MASTER_SEED) + l'UIN du citoyen. Le
// DID reste donc stable entre deux redémarrages, sans stockage de clés.
// C'est un modèle « custodial » (l'État conserve les clés), cohérent avec
// une identité nationale. Une souveraineté totale placerait la clé privée
// sur l'appareil du citoyen.
//
// Veramo v7 est distribué en ESM : on l'importe dynamiquement (import())
// depuis ce module CommonJS, et on met l'agent en cache.
// ══════════════════════════════════════════════════════════════
const crypto = require('crypto');

const MASTER_SEED = process.env.SSI_MASTER_SEED || 'guichet-unique-dev-seed-change-me';

let _agentPromise = null;

// ── Construction (unique) de l'agent Veramo ───────────────────
async function getAgent() {
  if (_agentPromise) return _agentPromise;

  _agentPromise = (async () => {
    const { createAgent }                  = await import('@veramo/core');
    const { DIDManager, MemoryDIDStore }   = await import('@veramo/did-manager');
    const { KeyManager, MemoryKeyStore, MemoryPrivateKeyStore } = await import('@veramo/key-manager');
    const { KeyManagementSystem }          = await import('@veramo/kms-local');
    const { KeyDIDProvider }               = await import('@veramo/did-provider-key');
    const { CredentialPlugin }             = await import('@veramo/credential-w3c');
    const { CredentialProviderJWT }        = await import('@veramo/credential-jwt');
    const { DIDResolverPlugin }            = await import('@veramo/did-resolver');
    const { Resolver }                     = await import('did-resolver');
    const keyDidResolver                   = await import('key-did-resolver');

    return createAgent({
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
        new DIDResolverPlugin({
          resolver: new Resolver({ ...keyDidResolver.getResolver() }),
        }),
        // Le provider JWT signe et vérifie les credentials au format JWT
        new CredentialPlugin([new CredentialProviderJWT()]),
      ],
    });
  })();

  return _agentPromise;
}

// ── Dérivation déterministe d'une clé privée Ed25519 (32 octets) ──
function deriverCle(label) {
  return crypto.createHash('sha256').update(`${MASTER_SEED}:${label}`).digest('hex');
}

// ── DID d'un citoyen (stable pour un UIN donné) ───────────────
async function creerDidCitoyen(uin) {
  const agent = await getAgent();
  const identifier = await agent.didManagerCreate({
    provider: 'did:key',
    options: { keyType: 'Ed25519', privateKeyHex: deriverCle(`citoyen:${uin}`) },
  });
  return identifier.did;
}

// ── DID de l'émetteur (l'État / le registre national) ─────────
async function didEmetteur() {
  const agent = await getAgent();
  const identifier = await agent.didManagerCreate({
    provider: 'did:key',
    options: { keyType: 'Ed25519', privateKeyHex: deriverCle('emetteur:republique-de-guinee') },
  });
  return identifier.did;
}

// ── Émission d'un Verifiable Credential W3C signé (JWT) ───────
async function emettreCredential({ sujetDid, type, attributs, anneesValidite = 10 }) {
  const agent     = await getAgent();
  const issuerDid = await didEmetteur();

  const expiration = new Date();
  expiration.setFullYear(expiration.getFullYear() + anneesValidite);

  const vc = await agent.createVerifiableCredential({
    credential: {
      '@context': ['https://www.w3.org/2018/credentials/v1'],
      type: ['VerifiableCredential', type],
      issuer: { id: issuerDid },
      issuanceDate: new Date().toISOString(),
      expirationDate: expiration.toISOString(),
      credentialSubject: { id: sujetDid, ...attributs },
    },
    proofFormat: 'jwt',
  });

  return vc; // contient vc.proof.jwt (le credential signé)
}

// ── Vérification cryptographique d'un credential ──────────────
// Accepte soit l'objet VC complet, soit directement le JWT.
async function verifierCredential(credential) {
  const agent = await getAgent();
  const result = await agent.verifyCredential({ credential });
  return {
    verifie: result.verified === true,
    erreur:  result.error ? (result.error.message || String(result.error)) : null,
  };
}

module.exports = {
  getAgent,
  creerDidCitoyen,
  didEmetteur,
  emettreCredential,
  verifierCredential,
};
