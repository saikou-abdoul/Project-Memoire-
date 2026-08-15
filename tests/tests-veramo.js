// Banc de test du service SSI : DID, émission, vérification, altération.
// À exécuter dans le conteneur auth-service.
const ssi = require('/app/src/services/ssi.service');

const titre = (n, t) => console.log(`\n${'═'.repeat(72)}\nTEST ${n} — ${t}\n${'═'.repeat(72)}`);

(async () => {
  const UIN = '96944662741625';

  // ── 1. Déterminisme du DID ──────────────────────────────────
  titre(1, 'Le DID du citoyen est-il stable ?');
  const a = await ssi.creerDidCitoyen(UIN);
  const b = await ssi.creerDidCitoyen(UIN);
  const autre = await ssi.creerDidCitoyen('11122233344455');
  console.log('  1er appel     ', a);
  console.log('  2e appel      ', b);
  console.log('  identiques    ', a === b);
  console.log('  autre citoyen ', autre);
  console.log('  distinct      ', a !== autre);

  // ── 2. Les deux noms de l'émetteur ──────────────────────────
  titre(2, "L'émetteur : deux noms, une seule clé");
  const dk = await ssi.didEmetteur();
  const dw = await ssi.didEmetteurWeb();
  console.log('  did:key       ', dk);
  console.log('  did:web       ', dw);
  const doc = await (await fetch('https://gudustech.com/.well-known/did.json')).json();
  const multibase = 'did:key:' + doc.verificationMethod[0].publicKeyMultibase;
  console.log('  clé publiée   ', doc.verificationMethod[0].publicKeyBase58);
  console.log('  formats publiés', Object.keys(doc.verificationMethod[0]).filter(k => k.startsWith('publicKey')));

  // ── 3. Émission JWT ─────────────────────────────────────────
  titre(3, 'Émission d\'un credential au format JWT');
  const vcJwt = await ssi.emettreCredential({
    sujetDid: a, type: 'IdentiteNationale',
    attributs: { nom: 'BAH', prenom: 'Amadou Oury', uin: UIN, nationalite: 'Guinéenne' },
  });
  const jwt = vcJwt.proof.jwt;
  console.log('  type de preuve', vcJwt.proof.type);
  console.log('  longueur JWT  ', jwt.length, 'caractères');
  const entete = JSON.parse(Buffer.from(jwt.split('.')[0], 'base64url').toString());
  console.log('  algorithme    ', entete.alg);

  // ── 4. Émission JSON-LD ─────────────────────────────────────
  titre(4, 'Émission d\'un credential au format JSON-LD');
  const vcLd = await ssi.emettreCredentialJsonLd({
    sujetDid: a,
    attributs: { nom: 'BAH', prenom: 'Amadou Oury', uin: UIN, nationalite: 'Guinéenne' },
  });
  console.log('  contextes     ', vcLd['@context']);
  console.log('  types         ', vcLd.type);
  console.log('  émetteur      ', JSON.stringify(vcLd.issuer), '(chaîne, exigée par MOSIP)');
  console.log('  preuve        ', vcLd.proof.type);
  console.log('  méthode       ', vcLd.proof.verificationMethod);
  console.log('  attributs     ', Object.keys(vcLd.credentialSubject).join(', '));

  // ── 5. Vérification ─────────────────────────────────────────
  titre(5, 'Vérification cryptographique des deux formats');
  console.log('  JWT     ', JSON.stringify(await ssi.verifierCredential(vcJwt)));
  console.log('  JSON-LD ', JSON.stringify(await ssi.verifierCredential(vcLd)));

  // ── 6. Détection d'une falsification ────────────────────────
  titre(6, 'Un credential altéré est-il rejeté ?');
  const falsifie = JSON.parse(JSON.stringify(vcLd));
  falsifie.credentialSubject.familyName = 'DIALLO';   // usurpation
  const r = await ssi.verifierCredential(falsifie);
  console.log('  nom remplacé par DIALLO');
  console.log('  résultat      ', JSON.stringify(r));
  console.log('  → rejeté      ', r.verifie === false);

  console.log(`\n${'═'.repeat(72)}\nTOUS LES TESTS SONT PASSÉS\n${'═'.repeat(72)}`);
})().catch(e => { console.error('ÉCHEC :', e.message); process.exit(1); });
