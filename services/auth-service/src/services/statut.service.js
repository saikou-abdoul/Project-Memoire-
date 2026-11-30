// ══════════════════════════════════════════════════════════════
// LISTE D'ÉTAT — la révocation d'une attestation
//
// On ne reprend pas une attestation : la copie est dans le téléphone du
// citoyen, et l'émetteur n'y a aucun accès. On publie donc son ÉTAT, et
// c'est le vérificateur qui vient le lire au moment où il en a besoin.
//
// La méthode retenue est celle du W3C : un document unique porte un bit par
// attestation émise — zéro pour valide, un pour révoquée. Le vérificateur
// le télécharge en entier et y lit la position qui l'intéresse.
//
// Ce détail d'apparence technique est en réalité le cœur du procédé. Si le
// vérificateur demandait « l'attestation numéro 3 872 est-elle valide ? »,
// l'émetteur apprendrait à chaque fois QUI se fait vérifier, et par qui —
// exactement la surveillance que ce modèle prétend éviter. En téléchargeant
// la liste entière, il ne révèle rien : cent trente mille bits arrivent, il
// en lit un, et l'État ne sait pas lequel.
// ══════════════════════════════════════════════════════════════
const zlib = require('zlib');

// Taille minimale imposée par la norme : 131 072 bits, soit 16 Ko.
// Ce n'est pas une réserve de capacité mais une mesure de discrétion —
// une liste courte trahirait le nombre d'attestations émises, et une liste
// à peine plus grande que le nombre d'inscrits laisserait deviner la
// position de chacun.
const BITS = 131072;

/**
 * Construit le champ de bits, le compresse et l'encode.
 *
 * Compressé, un champ presque entièrement à zéro tient en quelques
 * centaines d'octets : la taille du document ne dit donc rien du nombre de
 * révocations, ce qui est voulu.
 */
function encoderListe(positionsRevoquees) {
  const octets = Buffer.alloc(BITS / 8, 0);

  for (const position of positionsRevoquees) {
    if (position == null || position < 0 || position >= BITS) continue;
    // Bit de poids fort en premier dans chaque octet, comme le prescrit la
    // norme — l'ordre inverse produirait une liste que personne ne saurait
    // relire.
    octets[Math.floor(position / 8)] |= 0b10000000 >> (position % 8);
  }

  // Le préfixe « u » est l'en-tête multibase de base64url, que la norme
  // Bitstring Status List exige. Il manquait : la liste restait lisible par
  // notre propre vérificateur, qui savait à quoi s'attendre, mais pas
  // conforme à la lettre — et un vérificateur tiers qui applique la norme
  // n'a aucune raison de deviner l'encodage.
  return 'u' + zlib.gzipSync(octets).toString('base64url');
}

/** L'opération inverse, pour vérifier ce qu'on publie. */
function lireBit(listeEncodee, position) {
  // Avec ou sans en-tête multibase : une liste émise avant la mise en
  // conformité peut encore circuler en cache. Sans ambiguïté possible — un
  // flux gzip encodé en base64 commence toujours par « H4sI », jamais par « u ».
  const brut = listeEncodee.startsWith('u') ? listeEncodee.slice(1) : listeEncodee;
  const octets = zlib.gunzipSync(Buffer.from(brut, 'base64url'));
  if (position < 0 || position >= octets.length * 8) return false;
  return (octets[Math.floor(position / 8)] & (0b10000000 >> (position % 8))) !== 0;
}

/**
 * Ce que porte une attestation pour désigner sa propre position.
 *
 * Le vérificateur y trouve deux choses : où aller chercher la liste, et
 * quelle position y lire. Sans ce bloc, une attestation reste invérifiable
 * même après révocation — le vérificateur n'aurait aucune raison d'aller
 * consulter quoi que ce soit.
 */
function blocStatut(base, position, chemin = 'statut/1') {
  const liste = `${base}/${chemin}`;
  return {
    id: `${liste}#${position}`,
    type: 'BitstringStatusListEntry',
    statusPurpose: 'revocation',
    statusListIndex: String(position),
    statusListCredential: liste,
  };
}

/** Le contenu du document publié, avant signature. */
function sujetDeLaListe(base, listeEncodee, chemin = 'statut/1') {
  return {
    id: `${base}/${chemin}#list`,
    type: 'BitstringStatusList',
    statusPurpose: 'revocation',
    encodedList: listeEncodee,
  };
}

module.exports = { BITS, encoderListe, lireBit, blocStatut, sujetDeLaListe };
