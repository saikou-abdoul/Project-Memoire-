import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Icon from './Icon';
import NotificationBell from './NotificationBell';

const ROLE_LABEL = { CITOYEN: 'Citoyen', AGENT: 'Agent', ADMIN: 'Administrateur' };
const ROLE_HOME = { CITOYEN: '/citoyen', AGENT: '/agent', ADMIN: '/admin' };

function initiales(user) {
  const p = (user?.prenom || '').trim();
  const n = (user?.nom || '').trim();
  if (p || n) return ((p[0] || '') + (n[0] || '')).toUpperCase();
  return (user?.email || '?')[0].toUpperCase();
}

// Barre des espaces connectés : même présentation que l'en-tête public
// (PublicLayout), avec la zone utilisateur à la place du bouton Connexion.
export default function Navbar() {
  const { user, role, logout } = useAuth();
  const navigate = useNavigate();
  const nom = user ? `${user.prenom || ''} ${user.nom || user.email || ''}`.trim() : '';
  const roleLabel = ROLE_LABEL[role] || role || '';

  return (
    <header className="gov-header app-navbar">
      <div className="gov-container gov-header-inner">
        <button
          type="button"
          className="gov-brand"
          onClick={() => navigate(ROLE_HOME[role] || '/')}
          aria-label="Guichet Unique - mon espace"
        >
          <img className="gov-logo" src="/logo1-256.jpeg" alt="" width="40" height="40" />
          <div>
            <strong>Guichet Unique</strong>
            <span>République de Guinée</span>
          </div>
        </button>

        <div className="navbar-actions">
          <NotificationBell />

          <div className="nav-user">
            <div className="nav-avatar">{initiales(user)}</div>
            <div className="nav-user-meta">
              <span className="nav-user-name">{nom}</span>
              <span className="nav-user-role">{roleLabel}</span>
            </div>
          </div>

          <button className="btn-logout" onClick={logout} title="Déconnexion">
            <Icon name="logout" size={16} />
            <span className="btn-logout-label">Déconnexion</span>
          </button>
        </div>
      </div>
    </header>
  );
}
