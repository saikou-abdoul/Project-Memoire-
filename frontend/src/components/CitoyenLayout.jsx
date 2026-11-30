// ══════════════════════════════════════════════════════════════
// LA COQUILLE DE L'ESPACE CITOYEN
//
// Même dessin que l'espace agent/admin (styles/AgentPage.css) : barre
// latérale sombre repliable, barre du haut, fil d'Ariane. Elle enveloppe
// toutes les pages /citoyen — le tableau de bord, mais aussi une démarche
// en cours ou un document ouvert : le citoyen garde son menu partout.
//
// Les rubriques du menu sont des onglets de la page /citoyen, portés par
// l'adresse (?onglet=…) : un lien du menu fonctionne depuis n'importe quelle
// page de l'espace, et un rechargement garde la rubrique ouverte.
// ══════════════════════════════════════════════════════════════
import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Icon from './Icon';
import NotificationBell from './NotificationBell';
import '../styles/AgentPage.css';
import '../styles/citoyen-layout.css';

export const RUBRIQUES = [
  { id: 'tableau',  icone: 'barChart',  libelle: 'Tableau de bord',
    sous: 'Vue d\'ensemble de vos démarches' },
  { id: 'services', icone: 'folder',    libelle: 'Catalogue des services',
    sous: 'Choisissez la démarche à effectuer' },
  { id: 'demandes', icone: 'clipboard', libelle: 'Mes demandes',
    sous: 'Suivi et téléchargement de vos documents' },
  { id: 'identite', icone: 'idCard',    libelle: 'Mon identité',
    sous: 'Carte d\'identité numérique et portefeuille' },
];

// Le titre de la barre du haut et du fil d'Ariane, d'après l'adresse
function entete(pathname, onglet) {
  if (pathname.startsWith('/citoyen/service/')) return { libelle: 'Nouvelle demande', sous: 'Formulaire de la démarche' };
  // La route sert les trois actes d'état civil (naissance, décès, mariage) :
  // un libellé générique, faute de connaître ici lequel sans appel au serveur.
  if (pathname.startsWith('/citoyen/acte/')) return { libelle: "Mon acte d'état civil", sous: 'Consulter, imprimer ou télécharger' };
  if (pathname.startsWith('/citoyen/document/')) return { libelle: 'Mon document', sous: 'Consulter, imprimer ou télécharger' };
  return RUBRIQUES.find((r) => r.id === onglet) || RUBRIQUES[0];
}

const petitEcran = () => typeof window !== 'undefined' && window.innerWidth <= 900;

export default function CitoyenLayout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const onglet = pathname === '/citoyen' ? (params.get('onglet') || 'tableau') : null;
  const page = entete(pathname, onglet);

  // Dépliée sur grand écran ; sur tablette et mobile, le bouton ☰ l'ouvre.
  const [ouvert, setOuvert] = useState(!petitEcran());
  const [recherche, setRecherche] = useState(params.get('q') || '');
  useEffect(() => { if (petitEcran()) setOuvert(false); }, [pathname, onglet]);

  const aller = (id) => navigate(id === 'tableau' ? '/citoyen' : `/citoyen?onglet=${id}`);
  const chercher = (e) => {
    e.preventDefault();
    const q = recherche.trim();
    navigate(`/citoyen?onglet=demandes${q ? `&q=${encodeURIComponent(q)}` : ''}`);
  };

  const nom = user ? `${user.prenom || ''} ${user.nom || ''}`.trim() || user.email : '';
  const initiale = (user?.prenom || user?.email || 'C').charAt(0).toUpperCase();

  const lien = (r) => (
    <button key={r.id} type="button"
            className={`agent-nav-item ${onglet === r.id ? 'active' : ''}`}
            aria-current={onglet === r.id ? 'page' : undefined}
            onClick={() => aller(r.id)} title={!ouvert ? r.libelle : ''}>
      <Icon name={r.icone} size={18} />
      {ouvert && <span>{r.libelle}</span>}
    </button>
  );

  return (
    <div className="agent-dashboard cit-espace">
      <aside className={`agent-sidebar ${ouvert ? 'open mobile-open' : 'collapsed'}`}>
        <div className="agent-brand">
          <img className="cit-logo" src="/logo1-256.jpeg" alt="" width="40" height="40" />
          {ouvert && (
            <div>
              <strong>Guichet Unique</strong>
              <span>République de Guinée</span>
            </div>
          )}
        </div>

        {ouvert && (
          <div className="agent-profile">
            <div className="agent-avatar">{initiale}</div>
            <div className="agent-profile-info">
              <strong>{nom}</strong>
              <span><i className="online-dot" /> Citoyen</span>
            </div>
          </div>
        )}

        {ouvert && (
          <form className="agent-search" role="search" onSubmit={chercher}>
            <Icon name="search" size={16} />
            <input value={recherche} onChange={(e) => setRecherche(e.target.value)}
                   placeholder="Rechercher..." aria-label="Rechercher une demande" />
          </form>
        )}

        <div className="agent-nav-title">{ouvert && 'NAVIGATION PRINCIPALE'}</div>
        <nav className="agent-nav">
          {RUBRIQUES.slice(0, 3).map(lien)}
          <div className="agent-nav-title">{ouvert && 'MON ESPACE'}</div>
          {RUBRIQUES.slice(3).map(lien)}
        </nav>

        <div className="agent-sidebar-bottom">
          <button type="button" className="agent-nav-item cit-deconnexion" onClick={logout}
                  title={!ouvert ? 'Déconnexion' : ''}>
            <Icon name="logout" size={18} />
            {ouvert && <span>Déconnexion</span>}
          </button>
        </div>
      </aside>
      {ouvert && <div className="cit-voile" onClick={() => setOuvert(false)} aria-hidden="true" />}

      <main className={`agent-main ${ouvert ? '' : 'sidebar-collapsed'}`}>
        <header className="agent-topbar">
          <button className="agent-menu-toggle" onClick={() => setOuvert((v) => !v)}
                  aria-label={ouvert ? 'Replier le menu' : 'Déplier le menu'}>
            <Icon name="menu" size={21} />
          </button>
          <div className="agent-topbar-title">
            <strong>{page.libelle}</strong>
            <span>{page.sous}</span>
          </div>
          <div className="cit-topbar-actions">
            <NotificationBell />
          </div>
        </header>

        <div className="agent-content">
          <div className="agent-breadcrumb">
            <span><Icon name="home" size={14} /> Mon espace</span>
            <Icon name="chevronRight" size={13} />
            <strong>{page.libelle}</strong>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
