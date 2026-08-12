// Génère le document DID de l'émetteur pour la méthode did:web.
//
// La clé publique n'est pas inventée : elle est demandée à Veramo, à partir de
// la même dérivation déterministe que celle déjà utilisée en production
// (SSI_MASTER_SEED + label de l'émetteur). Le document publié correspond donc
// exactement à la clé qui signe les credentials.
//
// Format retenu : Ed25519VerificationKey2018 / publicKeyBase58, car c'est la
// suite de signature choisie (Ed25519Signature2018), la plus mûre côté Veramo
// et acceptée par Inji Verify.
const crypto = require('crypto');

const MASTER_SEED = process.env.SSI_MASTER_SEED || 'guichet-unique-dev-seed-change-me';
const DOMAINE     = process.env.DID_WEB_DOMAINE || 'gudustech.com';

const deriverCle = (label) =>
  crypto.createHash('sha256').update(`${MASTER_SEED}:${label}`).digest('hex');

// ── Base58 (alphabet Bitcoin), requis par publicKeyBase58 ─────
const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function base58(octets) {
  const chiffres = [0];
  for (const octet of octets) {
    let report = octet;
    for (let i = 0; i < chiffres.length; i++) {
      const v = (chiffres[i] << 8) + report;
      chiffres[i] = v % 58;
      report = (v / 58) | 0;
    }
    while (report > 0) { chiffres.push(report % 58); report = (report / 58) | 0; }
  }
  let prefixe = '';
  for (const octet of octets) { if (octet !== 0) break; prefixe += '1'; }
  return prefixe + chiffres.reverse().map((d) => ALPHABET[d]).join('');
}

(async () => {
  const { createAgent }                = await import('@veramo/core');
  const { DIDManager, MemoryDIDStore } = await import('@veramo/did-manager');
  const { KeyManager, MemoryKeyStore, MemoryPrivateKeyStore } = await import('@veramo/key-manager');
  const { KeyManagementSystem }        = await import('@veramo/kms-local');
  const { KeyDIDProvider }             = await import('@veramo/did-provider-key');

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
    ],
  });

  // Même dérivation que ssi.service.js → même clé que celle qui signe déjà
  const identifiant = await agent.didManagerCreate({
    provider: 'did:key',
    options: { keyType: 'Ed25519', privateKeyHex: deriverCle('emetteur:republique-de-guinee') },
  });

  const publicKeyHex = identifiant.keys[0].publicKeyHex;
  const publicKeyB58 = base58(Buffer.from(publicKeyHex, 'hex'));

  const did = `did:web:${DOMAINE}`;
  const cle = `${did}#key-1`;

  const document = {
    '@context': [
      'https://www.w3.org/ns/did/v1',
      'https://w3id.org/security/suites/ed25519-2018/v1',
    ],
    id: did,
    verificationMethod: [
      {
        id: cle,
        type: 'Ed25519VerificationKey2018',
        controller: did,
        publicKeyBase58: publicKeyB58,
      },
    ],
    authentication:  [cle],
    assertionMethod: [cle],
  };

  console.log(JSON.stringify({
    didWeb:        did,
    didKeyExistant: identifiant.did,   // pour vérifier que la clé est bien la même
    publicKeyHex,
    document,
  }, null, 2));
})().catch((e) => { console.error('ÉCHEC :', e.message); process.exit(1); });
