// ══════════════════════════════════════════════════════════════
// OpenID4VP — la plateforme comme VÉRIFICATEUR
//
// L'émission fait ENTRER une attestation dans le portefeuille du citoyen.
// La présentation la fait RESSORTIR, vers un tiers qui veut la vérifier :
// une banque, un employeur, une autre administration.
//
// Le point important est ce qui se passe entre les deux, et il ne se passe
// pas ici. Le vérificateur affiche un code ; le portefeuille le lit, montre
// au citoyen le document demandé, et attend son accord. C'est le
// portefeuille qui recueille le consentement, pas nous — et c'est
// précisément ce qui distingue ce parcours d'une consultation de fichier :
// personne ne peut interroger l'identité d'un citoyen sans qu'il le voie et
// l'accepte.
//
// Ce qu'il ne montre PAS, constaté avec Empe : qui demande. Le nom du
// demandeur voyage dans client_metadata, mais il n'est que déclaré — la
// demande est signée par la clé de l'État, commune à tous les vérificateurs
// — et le portefeuille a raison de ne pas l'afficher comme une identité.
//
// Le vérificateur, lui, n'a besoin d'aucun accès à la base du guichet : il
// vérifie une signature. C'est la démonstration du triangle émetteur →
// détenteur → vérificateur, en protocole réel plutôt qu'en principe.
// ══════════════════════════════════════════════════════════════
const crypto = require('crypto');

const TYPE_VC = 'IdentiteNationale';

// Les documents qu'un vérificateur peut réclamer, et les mentions qu'il
// nomme pour chacun. Jusqu'ici, seule l'identité pouvait être demandée :
// un acte de naissance rangé dans le portefeuille ne pouvait être présenté à
// personne, faute d'un vérificateur capable de le réclamer.
const DOCUMENTS = {
  IdentiteNationale: {
    libelle: "Attestation d'identité nationale",
    motif:   'Vérifier votre identité',
    champs:  [['uin', "Numéro d'identité national"], ['nom', 'Nom'],
              ['prenom', 'Prénom'], ['date_naissance', 'Date de naissance']],
  },
  ActeNaissance: {
    libelle: 'Acte de naissance',
    motif:   'Vérifier votre acte de naissance',
    champs:  [['nom', 'Nom'], ['prenom', 'Prénom'], ['date_naissance', 'Date de naissance'],
              ['lieu_naissance', 'Lieu de naissance'], ['pere', 'Père'], ['mere', 'Mère'],
              ['numero_acte', "Numéro de l'acte"]],
  },
  CarteIdentiteNationale: {
    libelle: "Carte nationale d'identité",
    motif:   "Vérifier votre carte nationale d'identité",
    champs:  [['nom', 'Nom'], ['prenom', 'Prénom'], ['uin', "Numéro d'identité national"],
              ['nationalite', 'Nationalité']],
  },
  PasseportBiometrique: {
    libelle: 'Passeport',
    motif:   'Vérifier votre passeport',
    champs:  [['nom', 'Nom'], ['prenom', 'Prénom'], ['numero_document', 'Numéro de passeport'],
              ['nationalite', 'Nationalité']],
  },
  AttestationResidence: {
    libelle: 'Attestation de résidence',
    motif:   'Vérifier votre attestation de résidence',
    champs:  [['nom', 'Nom'], ['prenom', 'Prénom'], ['adresse', 'Adresse déclarée']],
  },
  PermisConduire: {
    libelle: 'Permis de conduire',
    motif:   'Vérifier votre permis de conduire',
    champs:  [['nom', 'Nom'], ['prenom', 'Prénom'], ['categories', 'Catégories'],
              ['numero_document', 'Numéro de permis']],
  },
};

/** Le type demandé, s'il fait partie de ceux qu'on sait réclamer. */
function typeValide(type) {
  return typeof type === 'string' && Object.prototype.hasOwnProperty.call(DOCUMENTS, type);
}

// Durée de vie d'une demande. Courte : un code affiché sur un comptoir se
// photographie, et une demande de vérification qui traîne est une demande
// qu'un autre peut satisfaire à la place du citoyen présent.
const DUREE_S = 300;

/**
 * Les mentions réclamées, chacune nommée pour que le portefeuille puisse
 * l'afficher.
 *
 * Réserve à connaître : nommer un champ le rend VISIBLE, pas EXCLUSIF. Le
 * format actuel transmet l'attestation entière, quels que soient les champs
 * demandés. Restreindre réellement ce qui voyage suppose un format à
 * divulgation partielle — SD-JWT — que l'attestation n'emploie pas encore.
 * Le citoyen voit donc ce qui est demandé, mais ce qui part reste le tout.
 */
function champsReclames(type = TYPE_VC) {
  const mentions = (DOCUMENTS[type] || DOCUMENTS[TYPE_VC]).champs;

  return mentions.map(([cle, libelle]) => ({
    name: libelle,
    purpose: `Nécessaire pour vous identifier`,
    // Les deux emplacements, pour la même raison que le type.
    path: [`$.vc.credentialSubject.${cle}`, `$.credentialSubject.${cle}`],
    // Facultatif : une attestation ancienne peut ne pas porter toutes les
    // mentions, et l'exiger ferait échouer la connexion de citoyens dont le
    // dossier est pourtant valide.
    optional: true,
  }));
}

/**
 * Ce que le vérificateur réclame. Le portefeuille s'en sert pour deux
 * choses : choisir l'attestation à présenter, et dire au citoyen ce qui est
 * demandé — ce second usage exige que les champs soient nommés.
 */
function definitionPresentation(type = TYPE_VC) {
  const doc = DOCUMENTS[type] || DOCUMENTS[TYPE_VC];
  return {
    id: `${type}-gn`,
    input_descriptors: [{
      id: type,
      name: doc.libelle,
      purpose: doc.motif,
      // Deux étiquettes pour une même chose : un credential W3C signé en JWT
      // est « jwt_vc_json » dans la spécification récente, « jwt_vc » dans la
      // précédente. N'en déclarer qu'une écartait l'attestation détenue, le
      // portefeuille filtrant sur le format avant d'en regarder le contenu.
      //
      // La liste n'est pas libre pour autant : le portefeuille valide cette
      // définition contre le schéma de « Presentation Exchange », qui n'admet
      // que des étiquettes connues. « jwt_vc_json-ld », essayé ici, s'est fait
      // refuser — « must NOT have additional properties ».
      format: {
        jwt_vc_json: { alg: ['EdDSA', 'ES256', 'ES256K'] },
        jwt_vc:      { alg: ['EdDSA', 'ES256', 'ES256K'] },
        ldp_vc:      { proof_type: ['Ed25519Signature2018', 'Ed25519Signature2020'] },
      },
      constraints: {
        fields: [
          {
            // Le type se lit à des emplacements différents selon que le
            // credential est présenté en JWT (« $.vc.type ») ou en objet
            // (« $.type »). On désigne les deux : la spécification retient
            // le premier chemin qui existe.
            path: ['$.vc.type', '$.type'],
            filter: { type: 'array', contains: { const: type } },
          },
          // Les mentions réclamées, nommées une par une.
          //
          // Ne demander que le TYPE suffisait techniquement — le portefeuille
          // trouvait l'attestation et la présentait. Mais il n'avait alors
          // rien à montrer au citoyen : aucune liste de champs, donc aucun
          // écran de consentement, et la présentation partait sans que
          // personne n'ait rien vu. Or ce consentement est précisément ce
          // que ce modèle prétend garantir.
          //
          // Les nommer donne au portefeuille la matière de son écran.
          ...champsReclames(type),
        ],
      },
    }],
  };
}

/**
 * La demande, et l'URI que le code encodera.
 *
 * Le code ne porte que deux paramètres : qui demande, et où lire le reste.
 * Tout y mettre donnait un code de version 25 — 117 modules de côté, soit
 * 2,2 pixels par module à l'écran, quand un appareil photo en réclame
 * quatre à six. Le téléphone ne réagissait pas : il ne parvenait pas à le
 * décoder. Ce n'était pas une demande invalide, c'était une demande
 * illisible.
 */
function construireDemande({ base, id, nonce, demandeur, clientId, type = TYPE_VC }) {
  const responseUri = `${base}/verification/${id}/reponse`;

  const parametres = objetDeDemande({ base, id, nonce, demandeur, clientId, type });

  return {
    responseUri,
    parametres,
    uri: 'openid4vp://?' + new URLSearchParams({
      client_id: clientId,
      request_uri: `${base}/verification/${id}/demande`,
    }).toString(),
  };
}

/** Le contenu complet de la demande, servi à l'adresse annoncée. */
function objetDeDemande({ base, id, nonce, demandeur, clientId, type = TYPE_VC }) {
  const responseUri = `${base}/verification/${id}/reponse`;
  return {
    response_type: 'vp_token',
    // Le vérificateur s'identifie par le DID de l'État, que le portefeuille
    // résout par une requête HTTPS pour vérifier la signature de la demande.
    // Le schéma « redirect_uri » ne convenait pas : il désigne une demande
    // NON signée, et le portefeuille en exige une signée.
    client_id: clientId,
    client_id_scheme: 'did',
    response_uri: responseUri,
    // Le portefeuille poste directement sa réponse au vérificateur, sans
    // repasser par un navigateur : c'est ce qui permet au citoyen de rester
    // sur son téléphone pendant que l'écran du comptoir se met à jour.
    response_mode: 'direct_post',
    // Le « nonce » lie la présentation à CETTE demande. Sans lui, une
    // présentation captée une fois pourrait être rejouée ailleurs.
    nonce,
    state: id,
    // Servi en objet, non en chaîne : la demande n'est plus encodée dans
    // une URL, elle est lue en JSON.
    presentation_definition: definitionPresentation(type),
    client_metadata: {
      client_name: demandeur,
      vp_formats: {
        jwt_vc_json:  { alg: ['EdDSA', 'ES256', 'ES256K'] },
        jwt_vc:       { alg: ['EdDSA', 'ES256', 'ES256K'] },
        jwt_vp_json:  { alg: ['EdDSA', 'ES256', 'ES256K'] },
        jwt_vp:       { alg: ['EdDSA', 'ES256', 'ES256K'] },
        ldp_vc:       { proof_type: ['Ed25519Signature2018', 'Ed25519Signature2020'] },
        ldp_vp:       { proof_type: ['Ed25519Signature2018', 'Ed25519Signature2020'] },
      },
    },
  };
}

function nouvelIdentifiant() {
  return crypto.randomBytes(16).toString('hex');
}

function nouveauNonce() {
  return crypto.randomBytes(24).toString('base64url');
}

module.exports = {
  TYPE_VC,
  DOCUMENTS,
  typeValide,
  DUREE_S,
  definitionPresentation,
  champsReclames,
  construireDemande,
  objetDeDemande,
  nouvelIdentifiant,
  nouveauNonce,
};
