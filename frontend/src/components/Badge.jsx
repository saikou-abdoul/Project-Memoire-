import Icon from './Icon';
import CloseRounded from '@mui/icons-material/CloseRounded';

const MAP = {
  EN_ATTENTE: ['badge-attente', <Icon name="history" size={13} key="i" />, 'En attente'],
  TRANSMISE:  ['badge-cours',   <Icon name="building" size={13} key="i" />, 'Transmise à la mairie'],
  EN_COURS:   ['badge-cours',   <Icon name="refresh" size={13} key="i" />, 'En cours'],
  VALIDE:     ['badge-valide',  <Icon name="check" size={13} key="i" />, 'Validé'],
  REJETE:     ['badge-rejete',  <CloseRounded style={{ fontSize: 14 }} key="i" />, 'Rejeté'],
};

export default function Badge({ statut }) {
  const [cls, icone, label] = MAP[statut] || ['badge-attente', <Icon name="history" size={13} key="i" />, statut];
  return <span className={`badge ${cls}`}>{icone} {label}</span>;
}
