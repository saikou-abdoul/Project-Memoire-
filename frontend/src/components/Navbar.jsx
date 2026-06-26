import { useAuth } from '../context/AuthContext';
import Icon from './Icon';
import NotificationBell from './NotificationBell';

const ROLE_LABEL = { CITOYEN: 'Citoyen', AGENT: 'Agent', ADMIN: 'Administrateur' };

function initiales(user) {
  const p = (user?.prenom || '').trim();
  const n = (user?.nom || '').trim();
  if (p || n) return ((p[0] || '') + (n[0] || '')).toUpperCase();
  return (user?.email || '?')[0].toUpperCase();
}

export default function Navbar() {
  const { user, role, logout } = useAuth();
  const nom = user ? `${user.prenom || ''} ${user.nom || user.email || ''}`.trim() : '';
  const roleLabel = ROLE_LABEL[role] || role || '';

  return (
    <nav className="navbar">
      <div className="navbar-brand"><Icon name="landmark" size={22} /> Guichet <span>Unique</span> Guinée</div>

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
    </nav>
  );
}
