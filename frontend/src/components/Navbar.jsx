import { useAuth } from '../context/AuthContext';
import Icon from './Icon';

export default function Navbar() {
  const { user, role, logout } = useAuth();
  const username = user ? `${user.prenom || ''} ${user.nom || user.email || ''}`.trim() : '';
  const roleLabel = role === 'CITOYEN' ? 'Citoyen' : (role || '');

  return (
    <nav className="navbar">
      <div className="navbar-brand"><Icon name="landmark" size={22} /> Guichet <span>Unique</span> Guinée</div>
      <div className="navbar-links">
        <span style={{ background: 'rgba(255,255,255,0.15)', padding: '0.2rem 0.7rem', borderRadius: 4, fontSize: '0.8rem' }}>
          {roleLabel}
        </span>
        <span style={{ fontWeight: 600 }}>{username}</span>
        <button className="btn-logout" onClick={logout}>Déconnexion</button>
      </div>
    </nav>
  );
}
