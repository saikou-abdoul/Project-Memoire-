// ══════════════════════════════════════════════════════════════
// L'ESPACE DE LA MAIRIE — le poste des agents et des officiers
//
// Même application que le guichet, mais pas le même lieu : autre autorité,
// autres comptes, autre session, autre API. L'en-tête le montre, pour que
// personne ne confonde les deux — un officier qui signe doit savoir qu'il
// signe au nom de la mairie, pas du guichet.
//
// Trois métiers, trois écrans d'accueil :
//   agent d'état civil     instruit les dossiers ;
//   officier d'état civil  signe, renvoie, révoque — et peut instruire ;
//   administrateur         gère les comptes et les événements abandonnés.
// ══════════════════════════════════════════════════════════════
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Mairie, ecrireSession, lireSession, surExpiration } from '../../api/mairie';
import Icon from '../../components/Icon';
import { useToast } from '../../context/ToastContext';
import MairieDossiers from './MairieDossiers';
import MairieDossier from './MairieDossier';
import MairieActes from './MairieActes';
import MairieTableau from './MairieTableau';
import MairieSignature from './MairieSignature';
import { MairieAgents, MairieEvenements } from './MairieAdmin';
import MairiePresentation from './MairiePresentation';
import { ROLES } from './libelles';
import '../../styles/mairie.css';


const SessionMairie = createContext(null);
export const useSessionMairie = () => useContext(SessionMairie);

// Le tableau de bord ouvre l'espace pour tous : chacun y voit d'abord ce qui l'attend.
const TABLEAU = ['/mairie/tableau-de-bord', 'barChart', 'Tableau de bord'];
const ONGLETS = {
  AGENT_ETAT_CIVIL:    [TABLEAU, ['/mairie/dossiers', 'folder', 'Dossiers'], ['/mairie/actes', 'award', 'Actes délivrés']],
  OFFICIER_ETAT_CIVIL: [TABLEAU, ['/mairie/dossiers', 'folder', 'Dossiers'], ['/mairie/actes', 'award', 'Actes délivrés'],
                        ['/mairie/signature', 'edit', 'Ma signature']],
  ADMIN_MAIRIE:        [TABLEAU, ['/mairie/agents', 'users', 'Agents'], ['/mairie/evenements', 'history', 'Événements abandonnés']],
};

function Connexion({ onConnecte }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [voirMdp, setVoirMdp] = useState(false);
  const [oubli, setOubli] = useState(false);
  const [erreur, setErreur] = useState(null);
  const [enCours, setEnCours] = useState(false);

  const envoyer = async (e) => {
    e.preventDefault();
    setEnCours(true); setErreur(null);
    const { ok, data } = await Mairie.connexion(email.trim(), motDePasse);
    setEnCours(false);
    if (!ok) { setErreur(data.message || 'Connexion impossible'); return; }
    onConnecte({ token: data.token, agent: data.agent });
  };

  // Variants de base pour la cascade
  const container = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.08, delayChildren: 0.3 },
    },
  };
  const item = {
    hidden: { opacity: 0, y: 12 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' } },
  };

  return (
    <div className="mairie-connexion">
      {/* ---------- PANNEAU PHOTO (à gauche) ---------- */}
      <motion.div
        className="mairie-connexion-photo"
        aria-hidden="true"
        initial={{ opacity: 0, scale: 1.05 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.9, ease: 'easeOut' }}
      >
        {/* Léger zoom lent sur les armoiries, effet "respirant" */}
        <motion.img
          src="/images/armoirie.png"
          alt=""
          animate={{ scale: [1, 1.03, 1] }}
          transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
        />
      </motion.div>

      <div className="mairie-connexion-panneau">
        {/* ---------- BOUTON RETOUR ---------- */}
        <motion.button
          type="button"
          className="mairie-connexion-retour"
          onClick={() => navigate('/mairie')}
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.4 }}
          whileHover={{ x: -3 }}
          whileTap={{ scale: 0.97 }}
        >
          <Icon name="arrowLeft" size={15} /> Retour à l'accueil
        </motion.button>

        {/* ---------- CARTE FORMULAIRE ---------- */}
        <motion.form
          className="mairie-connexion-carte"
          onSubmit={envoyer}
          variants={container}
          initial="hidden"
          animate="visible"
        >
          {/* Titre */}
          <motion.h1 variants={item}>Connexion</motion.h1>

          <motion.p className="mairie-sous-titre" variants={item}>
            Mairie de Conakry service de l'état civil.
          </motion.p>

          {/* Champ e-mail */}
          <motion.label className="mairie-champ" htmlFor="m-email" variants={item}>
            <span>Adresse e-mail</span>
            <div className="mairie-saisie">
              <Icon name="user" size={16} />
              <input
                id="m-email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </motion.label>

          {/* Champ mot de passe */}
          <motion.label className="mairie-champ" htmlFor="m-mdp" variants={item}>
            <span>Mot de passe</span>
            <div className="mairie-saisie">
              <Icon name="lock" size={16} />
              <input
                id="m-mdp"
                type={voirMdp ? 'text' : 'password'}
                autoComplete="current-password"
                value={motDePasse}
                onChange={(e) => setMotDePasse(e.target.value)}
                required
              />
              <motion.button
                type="button"
                className="mairie-lien"
                onClick={() => setVoirMdp((v) => !v)}
                aria-pressed={voirMdp}
                whileTap={{ scale: 0.95 }}
              >
                {voirMdp ? 'Masquer' : 'Afficher'}
              </motion.button>
            </div>
          </motion.label>

          {/* Lien mot de passe oublié */}
          <motion.div className="mairie-oubli" variants={item}>
            <button
              type="button"
              className="mairie-lien"
              onClick={() => setOubli((o) => !o)}
              aria-expanded={oubli}
            >
              Mot de passe oublié ?
            </button>
          </motion.div>

          {/* Aide mot de passe oublié (expand/collapse) */}
          <AnimatePresence>
            {oubli && (
              <motion.p
                className="mairie-oubli-aide"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.3 }}
              >
                Adressez-vous à l'administrateur de la mairie : il peut
                réinitialiser votre mot de passe.
              </motion.p>
            )}
          </AnimatePresence>

          {/* Message d'erreur (shake à l'apparition) */}
          <AnimatePresence>
            {erreur && (
              <motion.div
                className="alert alert-error"
                initial={{ opacity: 0, x: 0 }}
                animate={{
                  opacity: 1,
                  x: [0, -8, 8, -6, 6, -3, 3, 0],   // effet "shake"
                }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.5 }}
              >
                {erreur}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Bouton de connexion */}
          <motion.button
            className="btn btn-primary mairie-btn"
            disabled={enCours}
            variants={item}
            whileHover={{ scale: enCours ? 1 : 1.02 }}
            whileTap={{ scale: enCours ? 1 : 0.98 }}
            style={{ position: 'relative' }}
          >
            {enCours ? (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
                {/* Petit spinner animé pendant la connexion */}
                <motion.span
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                  style={{
                    width: 14, height: 14,
                    border: '2px solid rgba(255,255,255,0.4)',
                    borderTopColor: '#fff',
                    borderRadius: '50%',
                    display: 'inline-block',
                  }}
                />
                Connexion…
              </span>
            ) : (
              'Se connecter'
            )}
          </motion.button>
        </motion.form>
      </div>
    </div>
  );
}

export default function MairieApp() {
  const { showToast } = useToast();
  const [session, setSession] = useState(lireSession);

  const deconnecter = useCallback((message) => {
    ecrireSession(null);
    setSession(null);
    if (message) showToast('error', message);
  }, [showToast]);

  useEffect(() => { surExpiration((m) => deconnecter(m || 'Session expirée')); }, [deconnecter]);

  // Le compte est relu au chargement : un agent désactivé entre-temps ne
  // doit pas retrouver un écran qui le croit encore en poste.
  useEffect(() => {
    if (!session) return;
    Mairie.moi().then(({ ok, data }) => {
      if (ok) { const s = { ...session, agent: data.agent }; ecrireSession(s); setSession(s); }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const connecte = (s) => { ecrireSession(s); setSession(s); };

  useEffect(() => { document.title = 'Mairie de Conakry - État civil'; }, [session]);

  const agent = session?.agent;
  const accueil = '/mairie/tableau-de-bord';
  const onglets = ONGLETS[agent?.role] || ONGLETS.AGENT_ETAT_CIVIL;

  return (
    <AnimatePresence mode="wait">
      {!session ? (
        <motion.div
          key="visiteur"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 0.98 }}
          transition={{ duration: 0.35 }}
        >
          <Routes>
            <Route path="/" element={<MairiePresentation />} />
            <Route path="connexion" element={<Connexion onConnecte={connecte} />} />
            <Route path="*" element={<Navigate to="/mairie" replace />} />
          </Routes>
        </motion.div>
      ) : (
        <motion.div
          key="app"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <SessionMairie.Provider value={{ agent, deconnecter }}>
            <Coquille agent={agent} onglets={onglets} deconnecter={deconnecter}>
              <Routes>
                <Route index element={<Navigate to={accueil} replace />} />
                <Route path="tableau-de-bord" element={<MairieTableau />} />
                <Route path="dossiers" element={agent.role === 'ADMIN_MAIRIE' ? <Navigate to={accueil} replace /> : <MairieDossiers />} />
                <Route path="dossiers/:id" element={agent.role === 'ADMIN_MAIRIE' ? <Navigate to={accueil} replace /> : <MairieDossier />} />
                <Route path="actes" element={agent.role === 'ADMIN_MAIRIE' ? <Navigate to={accueil} replace /> : <MairieActes />} />
                <Route path="signature" element={agent.role === 'OFFICIER_ETAT_CIVIL' ? <MairieSignature /> : <Navigate to={accueil} replace />} />
                <Route path="agents" element={agent.role === 'ADMIN_MAIRIE' ? <MairieAgents /> : <Navigate to={accueil} replace />} />
                <Route path="evenements" element={agent.role === 'ADMIN_MAIRIE' ? <MairieEvenements /> : <Navigate to={accueil} replace />} />
                <Route path="*" element={<Navigate to={accueil} replace />} />
              </Routes>
            </Coquille>
          </SessionMairie.Provider>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ── Coquille : barre latérale + barre du haut ─────────────────────────
// Le titre et le fil d'Ariane se déduisent de l'adresse : chaque page n'a
// pas à les redéclarer.
const TITRES = {
  'tableau-de-bord': 'Tableau de bord',
  dossiers: 'Dossiers',
  actes: 'Actes délivrés',
  signature: 'Ma signature',
  agents: 'Agents',
  evenements: 'Événements abandonnés',
};

function Coquille({ agent, onglets, deconnecter, children }) {
  const { pathname } = useLocation();
  const [menuOuvert, setMenuOuvert] = useState(false);

  // /mairie/dossiers/42 → ['dossiers', '42']
  const segments = pathname.replace(/^\/mairie\/?/, '').split('/').filter(Boolean);
  const section = segments[0];
  const detail = segments[1];
  const titre = detail ? 'Détail du dossier' : (TITRES[section] || 'Espace mairie');
  const ariane = ['Mairie de Conakry', TITRES[section], detail].filter(Boolean);

  // Sur petit écran, le menu se referme quand on change de page
  useEffect(() => { setMenuOuvert(false); }, [pathname]);

  return (
    <div className="mairie-coquille">
      <aside className={`mairie-laterale${menuOuvert ? ' ouverte' : ''}`}>
        <div className="mairie-marque">
          <img className="mairie-marque-logo" src="/images/armoiries-guinee.png" alt="Armoiries de la République de Guinée" width="52" height="58" />
          <div>
            <strong>Mairie de Conakry</strong>
            <span>{ROLES[agent.role]}</span>
          </div>
        </div>

        <nav className="mairie-menu" aria-label="Menu de la mairie">
          {onglets.map(([to, icone, libelle]) => (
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
          <button type="button" className="mairie-burger" onClick={() => setMenuOuvert(true)}
                  aria-label="Ouvrir le menu">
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
              {agent.fonction && <span>{agent.fonction}</span>}
            </div>
          </div>
        </header>

        <main className="mairie-page">{children}</main>
      </div>
    </div>
  );
}
