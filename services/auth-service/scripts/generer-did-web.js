// Génère le document DID d'une autorité émettrice, pour la méthode did:web.
//
//   node scripts/generer-did-web.js            → l'État   (did:web:<domaine>)
//   node scripts/generer-did-web.js mairie     → la mairie (did:web:<domaine>:mairie-conakry)
//
// La clé publique n'est pas inventée : elle est demandée à Veramo à partir de
// la clé privée réellement employée par le service. Le document publié
// correspond donc exactement à la clé qui signe les credentials.
//
// L'ordre de recherche de cette clé reprend celui de ssi.service.js : la
// variable dédiée d'abord, la dérivation depuis la graine ensuite — cette
// dernière étant calculable par quiconque connaît la graine, elle n'est qu'un
// repli, et le script le dit.
//
// Format retenu : Ed25519VerificationKey2018 / publicKeyBase58, car c'est la
// suite de signature choisie (Ed25519Signature2018), la plus mûre côté Veramo
// et acceptée par Inji Verify.
const crypto = require('crypto');

const MASTER_SEED = process.env.SSI_MASTER_SEED || 'guichet-unique-dev-seed-change-me';
const DOMAINE     = process.env.DID_WEB_DOMAINE || 'gudustech.com';

const deriverCle = (label) =>
  crypto.createHash('sha256').update(`${MASTER_SEED}:${label}`).digest('hex');

// Les autorités, dans les mêmes termes que ssi.service.js : y toucher ici
// sans y toucher là-bas publierait une clé qui ne signe rien.
const AUTORITES = {
  etat: {
    libelle: 'République de Guinée',
    chemin:  null,
    env:     'SSI_EMETTEUR_CLE',
    label:   'emetteur:republique-de-guinee',
  },
  mairie: {
    libelle: "Mairie de Conakry — service de l'état civil",
    chemin:  'mairie-conakry',
    env:     'SSI_MAIRIE_CLE',
    label:   'autorite:mairie-conakry',
  },
  transport: {
    libelle: 'Ministère des Transports — centres SIGPC',
    chemin:  'transport-guinee',
    env:     'SSI_TRANSPORT_CLE',
    label:   'autorite:transport-guinee',
  },
};

const code = (process.argv[2] || 'etat').toLowerCase();
const AUT  = AUTORITES[code];
if (!AUT) {
  console.error(`Autorité inconnue : ${code}. Attendu : ${Object.keys(AUTORITES).join(' | ')}`);
  process.exit(1);
}

function clePrivee() {
  const declaree = (process.env[AUT.env] || '').trim();
  if (/^[0-9a-f]{64}$/i.test(declaree)) return declaree.toLowerCase();
  console.error(`[avertissement] ${AUT.env} absente : clé DÉRIVÉE de la graine, `
              + 'donc calculable par quiconque la connaît. Document publiable '
              + 'pour une démonstration, à refaire avant mise en service.');
  return deriverCle(AUT.label);
}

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

  // Même clé que celle dont le service se sert pour signer
  const identifiant = await agent.didManagerCreate({
    provider: 'did:key',
    options: { keyType: 'Ed25519', privateKeyHex: clePrivee() },
  });

  const publicKeyHex = identifiant.keys[0].publicKeyHex;
  const octets       = Buffer.from(publicKeyHex, 'hex');
  const publicKeyB58 = base58(octets);

  // PEM : clé publique Ed25519 encodée en SPKI (DER) puis en base64.
  // Le préfixe DER 302a300506032b6570032100 désigne l'algorithme Ed25519.
  const spki = Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), octets]);
  const publicKeyPem =
    '-----BEGIN PUBLIC KEY-----\n' +
    spki.toString('base64').replace(/(.{64})/g, '$1\n').replace(/\n$/, '') +
    '\n-----END PUBLIC KEY-----';

  // Un chemin dans le DID devient un chemin dans l'URL :
  // did:web:gudustech.com:mairie-conakry → https://gudustech.com/mairie-conakry/did.json
  const did = AUT.chemin ? `did:web:${DOMAINE}:${AUT.chemin}` : `did:web:${DOMAINE}`;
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
        // Deux représentations de la MÊME clé, pour satisfaire deux lecteurs :
        //
        //   • publicKeyBase58 : attendu par la suite Ed25519Signature2018 de
        //     Veramo, qui signe et vérifie côté plateforme.
        //
        //   • publicKeyPem : le résolveur did:web de MOSIP ignore
        //     publicKeyBase58 — il ne lit que publicKeyPem, publicKeyMultibase,
        //     publicKeyJwk ou publicKeyHex — et, de ces quatre, le PEM est le
        //     SEUL décodable pour le type Ed25519VerificationKey2018 : les
        //     trois autres ne traitent que la variante 2020. C'est donc le seul
        //     format qui satisfasse les deux lecteurs à la fois.
        //
        // N'ajouter qu'un seul de ces quatre champs : le résolveur MOSIP
        // sélectionne une valeur dans l'ordre PEM → MULTIBASE → JWK → HEX mais
        // choisit ensuite son décodeur dans un ordre différent. En publier
        // plusieurs lui ferait décoder la mauvaise valeur.
        publicKeyBase58: publicKeyB58,
        publicKeyPem,
      },
    ],
    authentication:  [cle],
    assertionMethod: [cle],
  };

  console.log(JSON.stringify({
    autorite:       AUT.libelle,
    didWeb:         did,
    // Où déposer le fichier sur le domaine, chemin compris.
    aPublierSous:   AUT.chemin ? `${AUT.chemin}/did.json` : '.well-known/did.json',
    didKeyExistant: identifiant.did,   // pour vérifier que la clé est bien la même
    publicKeyHex,
    document,
  }, null, 2));
})().catch((e) => { console.error('ÉCHEC :', e.message); process.exit(1); });
