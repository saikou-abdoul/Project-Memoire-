// ── Utilitaires partagés ──────────────────────────────────────

export function formatDate(dt) {
  if (!dt) return '—';
  return new Date(dt).toLocaleString('fr-GN', { dateStyle: 'medium', timeStyle: 'short' });
}

export const STATUT_MAP = {
  EN_ATTENTE: ['badge-attente', '⏳ En attente'],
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
  if (!uin) return '—';
  return uin.match(/.{1,4}/g)?.join(' · ') || '—';
}
