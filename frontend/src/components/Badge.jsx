import { STATUT_MAP } from '../utils/helpers';

export default function Badge({ statut }) {
  const [cls, label] = STATUT_MAP[statut] || ['badge-attente', statut];
  return <span className={`badge ${cls}`}>{label}</span>;
}
