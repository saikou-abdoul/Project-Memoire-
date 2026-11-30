// ── Utilitaires partagés ──────────────────────────────────────

export function formatDate(dt) {
  if (!dt) return '-';
  return new Date(dt).toLocaleString('fr-GN', { dateStyle: 'medium', timeStyle: 'short' });
}

export const STATUT_MAP = {
  EN_ATTENTE: ['badge-attente', '⏳ En attente'],
  TRANSMISE:  ['badge-cours',   '🏛️ Transmise à la mairie'],
  EN_COURS:   ['badge-cours',   '🔄 En cours'],
  VALIDE:     ['badge-valide',  '✅ Validé'],
  REJETE:     ['badge-rejete',  '❌ Rejeté'],
};

export function serviceIcon(code) {
  const icons = {
    ACTE_NAISSANCE: '📜', CNI: '🪪', PASSEPORT: '🛂',
    ATTESTATION_RES: '🏠', PERMIS_CONDUIRE: '🚗',
  };
  return icons[code] || '📋';
}

export function labelAction(action) {
  const labels = {
    SOUMISSION: 'Demande soumise',
    VALIDE:     'Demande validée',
    REJETE:     'Demande rejetée',
    EN_COURS:   'Prise en charge',
    COMMENTAIRE:'Commentaire ajouté',
  };
  return labels[action] || action;
}

export function formatUin(uin) {
  if (!uin) return '-';
  return uin.match(/.{1,4}/g)?.join(' · ') || '-';
}

// Les libellés déjà enregistrés en base citent encore MOSIP (émetteur de
// l'attestation, historique des accès). La plateforme s'appuie désormais sur
// son propre registre : on les réécrit à l'affichage.
const LIBELLES_REGISTRE = {
  'Registre Biométrique National — MOSIP / République de Guinée':
    'Registre Biométrique National - République de Guinée',
  'MOSIP Identity Service — IIIT Bangalore': 'Registre Biométrique National',
};

export function sansMosip(texte) {
  if (!texte) return texte || '';
  if (LIBELLES_REGISTRE[texte]) return LIBELLES_REGISTRE[texte];
  return texte.replace(/\s*\bMOSIP\b\s*/g, ' ').replace(/\s{2,}/g, ' ').trim();
}
