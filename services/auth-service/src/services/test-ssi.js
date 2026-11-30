const {
  creerDidCitoyen,
  didEmetteur,
  emettreCredential,
  verifierCredential
} = require('./ssi.service');

async function test() {
  try {
    console.log('=== TEST SSI ===\n');

    // 1. DID citoyen
    const didCitoyen = await creerDidCitoyen('UIN-001');
    console.log('DID citoyen :');
    console.log(didCitoyen);

    // 2. DID émetteur
    const didEtat = await didEmetteur();
    console.log('\nDID émetteur :');
    console.log(didEtat);

    // 3. Création du Verifiable Credential
    const credential = await emettreCredential({
      sujetDid: didCitoyen,
      type: 'IdentiteNationale',
      attributs: {
        nom: 'Bah',
        prenom: 'Saikou',
        nationalite: 'Guinéenne',
        uin: 'UIN-001'
      }
    });

    console.log('\n=== VERIFIABLE CREDENTIAL ===');
    console.log(JSON.stringify(credential, null, 2));

    // 4. Vérification
    const verification = await verifierCredential(credential);

    console.log('\n=== VERIFICATION ===');
    console.log(verification);

  } catch (error) {
    console.error('\nERREUR :');
    console.error(error);
  }
}

test();