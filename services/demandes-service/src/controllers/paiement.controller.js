// ══════════════════════════════════════════════════════════════
// LE PAIEMENT, AVANT LE DÉPÔT — simulé
//
// Le citoyen paie, obtient une référence, puis dépose sa demande en la
// portant : jamais l'inverse. soumettre() (demandes.controller.js) refuse
// tout dépôt d'un service payant sans un paiement RÉUSSI, non déjà utilisé
// par une autre demande, et du bon montant.
// ══════════════════════════════════════════════════════════════
const db = require('../config/database');
const { OPERATEURS, montantDepuisCout, genererReference, NUMERO_VALIDE } = require('../services/paiement.service');

/** POST /api/demandes/paiement/simuler — débite (simulé) et rend une référence. */
exports.simuler = async (req, res) => {
  const citoyen_id = req.user.id;
  const { type_service_id, operateur, numero_telephone } = req.body || {};

  if (!OPERATEURS.includes(operateur)) {
    return res.status(422).json({ success: false, message: `operateur parmi ${OPERATEURS.join(', ')}` });
  }
  const numero = String(numero_telephone || '').replace(/[\s-]/g, '');
  if (!NUMERO_VALIDE.test(numero)) {
    return res.status(422).json({ success: false, message: 'Numéro de téléphone invalide (ex : 6XX XXX XXX)' });
  }

  try {
    const { rows: svc } = await db.query(
      'SELECT id, libelle, cout FROM types_services WHERE id = $1 AND actif = true', [type_service_id]);
    if (!svc.length) return res.status(404).json({ success: false, message: 'Service introuvable' });

    const montant = montantDepuisCout(svc[0].cout);
    if (!montant) {
      return res.status(422).json({ success: false, message: 'Ce service est gratuit : aucun paiement requis' });
    }

    // Simulé : toujours réussi une fois le numéro valide — rien à
    // interroger chez un opérateur qui n'existe pas ici.
    const { rows } = await db.query(
      `INSERT INTO paiements (reference, citoyen_id, type_service_id, montant, operateur, numero_telephone, statut)
       VALUES ($1, $2, $3, $4, $5, $6, 'REUSSI')
       RETURNING id, reference, montant, devise, operateur, numero_telephone, statut, cree_le`,
      [genererReference(), citoyen_id, type_service_id, montant, operateur, numero]);

    return res.status(201).json({ success: true, paiement: rows[0] });
  } catch (err) {
    console.error('[paiement] simulation :', err.message);
    return res.status(500).json({ success: false, message: 'Erreur interne' });
  }
};
