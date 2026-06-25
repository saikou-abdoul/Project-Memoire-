import Icon from './Icon';

const MAP = {
  EN_ATTENTE: ['badge-attente', 'history', 'En attente'],
  EN_COURS:   ['badge-cours',   'refresh', 'En cours'],
  VALIDE:     ['badge-valide',  'check',   'Validé'],
  REJETE:     ['badge-rejete',  'x',       'Rejeté'],
};

export default function Badge({ statut }) {
  const [cls, icon, label] = MAP[statut] || ['badge-attente', 'history', statut];
  return <span className={`badge ${cls}`}><Icon name={icon} size={13} /> {label}</span>;
}
