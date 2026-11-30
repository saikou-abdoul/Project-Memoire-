// ══════════════════════════════════════════════════════════════
// L'ESPACE DU CENTRE SIGPC — le poste des agents et du directeur
//
// Même application que la mairie dans l'esprit — un poste, une session,
// une autre autorité — mais pour le permis de conduire : l'agent instruit,
// le directeur national (DNTT) signe. Réutilise le style visuel de la
// mairie (mairie.css) : la coquille (barre latérale, barre du haut) n'a
// rien de propre à une autorité, seul le contenu change.
//
// Trois métiers, comme à la mairie :
//   agent du centre       instruit les dossiers ;
//   directeur (DNTT)      signe, renvoie, révoque — et peut instruire ;
//   administrateur        gère les comptes, n'ouvre aucun dossier.
// ══════════════════════════════════════════════════════════════
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Transport, ecrireSession, lireSession, surExpiration } from '../../api/transport';
import Icon from '../../components/Icon';
import { useToast } from '../../context/ToastContext';
import TransportDossiers from './TransportDossiers';
import TransportDossier from './TransportDossier';
import TransportTableau from './TransportTableau';
import TransportPresentation from './TransportPresentation';
import TransportAgents from './TransportAdmin';
import { ROLES } from './libelles';
import '../../styles/mairie.css';

const SessionTransport = createContext(null);
export const useSessionTransport = () => useContext(SessionTransport);

const TABLEAU = ['/transport/tableau-de-bord', 'barChart', 'Tableau de bord'];
const DOSSIERS = ['/transport/dossiers', 'folder', 'Dossiers'];
const ONGLETS = {
  AGENT_SIGPC:     [TABLEAU, DOSSIERS],
  DIRECTEUR_DNTT:  [TABLEAU, DOSSIERS],
  ADMIN_TRANSPORT: [TABLEAU, ['/transport/agents', 'users', 'Agents']],
};

function Connexion({ onConnecte }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [voirMdp, setVoirMdp] = useState(false);
  const [erreur, setErreur] = useState(null);
  const [enCours, setEnCours] = useState(false);

  const envoyer = async (e) => {
    e.preventDefault();
    setEnCours(true); setErreur(null);
    const { ok, data } = await Transport.connexion(email.trim(), motDePasse);
    setEnCours(false);
    if (!ok) { setErreur(data.message || 'Connexion impossible'); return; }
    onConnecte({ token: data.token, agent: data.agent });
  };

  return (
    <div className="mairie-connexion">
      <div className="mairie-connexion-photo" aria-hidden="true">
        <img src="/images/DNTT.jpeg" alt="" />
      </div>
      <div className="mairie-connexion-panneau">
        <button type="button" className="mairie-connexion-retour" onClick={() => navigate('/transport')}>
          <Icon name="arrowLeft" size={15} /> Retour à l'accueil
        </button>
        <form className="mairie-connexion-carte" onSubmit={envoyer}>
          <h1>Connexion</h1>
          <p className="mairie-sous-titre">Ministère des Transports - centre SIGPC.</p>

          <label className="mairie-champ" htmlFor="t-email">
            <span>Adresse e-mail</span>
            <div className="mairie-saisie">
              <Icon name="user" size={16} />
              <input id="t-email" type="email" autoComplete="username"
                     value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
          </label>

          <label className="mairie-champ" htmlFor="t-mdp">
            <span>Mot de passe</span>
            <div className="mairie-saisie">
              <Icon name="lock" size={16} />
              <input id="t-mdp" type={voirMdp ? 'text' : 'password'} autoComplete="current-password"
                     value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} required />
              <button type="button" className="mairie-lien" onClick={() => setVoirMdp((v) => !v)} aria-pressed={voirMdp}>
                {voirMdp ? 'Masquer' : 'Afficher'}
              </button>
            </div>
          </label>

          {erreur && <div className="alert alert-error">{erreur}</div>}

          <button className="btn btn-primary mairie-btn" disabled={enCours}>
            {enCours ? 'Connexion…' : 'Se connecter'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function TransportApp() {
  const { showToast } = useToast();
  const [session, setSession] = useState(lireSession);

  const deconnecter = useCallback((message) => {
    ecrireSession(null);
    setSession(null);
    if (message) showToast('error', message);
  }, [showToast]);

  useEffect(() => { surExpiration((m) => deconnecter(m || 'Session expirée')); }, [deconnecter]);

  useEffect(() => {
    if (!session) return;
    Transport.moi().then(({ ok, data }) => {
      if (ok) { const s = { ...session, agent: data.agent }; ecrireSession(s); setSession(s); }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const connecte = (s) => { ecrireSession(s); setSession(s); };

  useEffect(() => { document.title = 'Centre SIGPC - Ministère des Transports'; }, [session]);

  const agent = session?.agent;
  const accueil = '/transport/tableau-de-bord';
  const admin = agent?.role === 'ADMIN_TRANSPORT';

  if (!session) {
    return (
      <Routes>
        <Route path="/" element={<TransportPresentation />} />
        <Route path="connexion" element={<Connexion onConnecte={connecte} />} />
        <Route path="*" element={<Navigate to="/transport" replace />} />
      </Routes>
    );
  }

  return (
    <SessionTransport.Provider value={{ agent, deconnecter }}>
      <Coquille agent={agent}>
        <Routes>
          <Route index element={<Navigate to={accueil} replace />} />
          <Route path="tableau-de-bord" element={<TransportTableau />} />
          <Route path="dossiers" element={admin ? <Navigate to={accueil} replace /> : <TransportDossiers />} />
          <Route path="dossiers/:id" element={admin ? <Navigate to={accueil} replace /> : <TransportDossier />} />
          <Route path="agents" element={admin ? <TransportAgents /> : <Navigate to={accueil} replace />} />
          <Route path="*" element={<Navigate to={accueil} replace />} />
        </Routes>
      </Coquille>
    </SessionTransport.Provider>
  );
}

const TITRES = { 'tableau-de-bord': 'Tableau de bord', dossiers: 'Dossiers', agents: 'Agents' };

function Coquille({ agent, children }) {
  const { pathname } = useLocation();
  const [menuOuvert, setMenuOuvert] = useState(false);

  const segments = pathname.replace(/^\/transport\/?/, '').split('/').filter(Boolean);
  const section = segments[0];
  const detail = segments[1];
  const titre = detail ? 'Détail du dossier' : (TITRES[section] || 'Centre SIGPC');
  const ariane = ['Centre SIGPC', TITRES[section], detail].filter(Boolean);

  useEffect(() => { setMenuOuvert(false); }, [pathname]);

  const { deconnecter } = useSessionTransport();

  return (
    <div className="mairie-coquille">
      <aside className={`mairie-laterale${menuOuvert ? ' ouverte' : ''}`}>
        <div className="mairie-marque">
          <img className="mairie-marque-logo" src="/images/armoiries-guinee.png" alt="Armoiries de la République de Guinée" width="52" height="58" />
          <div>
            <strong>Centre SIGPC</strong>
            <span>{ROLES[agent.role]}</span>
          </div>
        </div>

        <nav className="mairie-menu" aria-label="Menu du centre SIGPC">
          {(ONGLETS[agent.role] || ONGLETS.AGENT_SIGPC).map(([to, icone, libelle]) => (
            <NavLink key={to} to={to} className={({ isActive }) => (isActive ? 'actif' : '')}>
              <Icon name={icone} size={17} /> {libelle}
            </NavLink>
          ))}
        </nav>

        <div className="mairie-menu mairie-menu-bas">
          <button type="button" className="mairie-deconnexion" onClick={() => deconnecter()}>
            <Icon name="logout" size={17} /> Déconnexion
          </button>
        </div>
      </aside>
      {menuOuvert && <div className="mairie-voile" onClick={() => setMenuOuvert(false)} aria-hidden="true" />}

      <div className="mairie-principal">
        <header className="mairie-barre">
          <button type="button" className="mairie-burger" onClick={() => setMenuOuvert(true)} aria-label="Ouvrir le menu">
            <Icon name="menu" size={20} />
          </button>
          <div className="mairie-barre-titre">
            <nav className="mairie-ariane" aria-label="Fil d'Ariane">
              {ariane.map((a, i) => <span key={i}>{a}</span>)}
            </nav>
            <h1>{titre}</h1>
          </div>
          <div className="mairie-agent">
            <div className="mairie-agent-avatar"><Icon name="user" size={18} /></div>
            <div>
              <strong>{agent.prenom} {agent.nom}</strong>
              <span>{ROLES[agent.role]}</span>
            </div>
          </div>
        </header>

        <main className="mairie-page">{children}</main>
      </div>
    </div>
  );
}
