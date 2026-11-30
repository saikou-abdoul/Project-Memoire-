import { Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom';
import { useEffect } from 'react';
import { useAuth } from './context/AuthContext';
import { CitoyenProvider } from './context/CitoyenContext';
import Navbar from './components/Navbar';
import { PublicHeader, PublicFooter } from './components/PublicLayout';
import CitoyenLayout from './components/CitoyenLayout';
import Icon from './components/Icon';
import ChatAssistant from './components/ChatAssistant';


import HomePage from './pages/HomePage';
import ContactPage from './pages/ContactPage';
import AuthPage from './pages/AuthPage';
import EsignetCallbackPage from './pages/EsignetCallbackPage';
import CitoyenPage from './pages/citoyen/CitoyenPage';
import ServiceDetailPage from './pages/citoyen/ServiceDetailPage';
import AgentPage from './pages/agent/AgentPage';
import EnrolementPage from './pages/agent/EnrolementPage';
// La révocation : le seul geste par lequel l'État peut encore agir sur une
// attestation déjà partie chez le citoyen.
// Écran d'un TIERS vérificateur : public à dessein — une banque ou un
// employeur n'a pas de compte au guichet, et n'en a pas besoin pour
// vérifier une signature.
import VerifieurPage from './pages/VerifieurPage';
import ActePage from './pages/citoyen/ActePage';
// L'acte de naissance a sa page, parce qu'il a sa forme. Les quatre autres
// documents se composent à partir de ce que l'attestation contient.
import DocumentPage from './pages/citoyen/DocumentPage';
// L'espace de la Mairie de Conakry : une AUTRE autorité, avec ses propres
// comptes, sa propre session et sa propre API — seul le code est partagé.
import MairieApp from './pages/mairie/MairieApp';
import TransportApp from './pages/transport/TransportApp';

const ROLE_HOME = { CITOYEN: '/citoyen', AGENT: '/agent', ADMIN: '/admin' };
const ROLE_TITLES = {
  CITOYEN: 'Mon Espace Citoyen - Guichet Unique Guinée',
  AGENT:   'Espace Agent - Guichet Unique Guinée',
  ADMIN:   'Administration - Guichet Unique Guinée',
};

// Garde : redirige vers /login si non connecté ou rôle non autorisé
function Protected({ roles, children }) {
  const { token, role } = useAuth();
  // Chaque espace renvoie à sa page de connexion
  if (!token) {
    const adminSeul = roles?.length === 1 && roles[0] === 'ADMIN';
    const personnel = roles && !roles.includes('CITOYEN');
    return <Navigate to={adminSeul ? '/admin/connexion' : personnel ? '/login?onglet=agent' : '/login'} replace />;
  }
  if (roles && !roles.includes(role)) {
    return <Navigate to={ROLE_HOME[role] || '/login'} replace />;
  }
  return children;
}

// Fiche d'un service, accessible SANS connexion : le visiteur regarde avant
// de décider. S'il est déjà connecté, on le renvoie vers l'équivalent dans
// son espace plutôt que de dupliquer l'en-tête public par-dessus le sien.
function ServiceDetailPublic() {
  const { token, role } = useAuth();
  const { code } = useParams();
  if (token && role === 'CITOYEN') return <Navigate to={`/citoyen/service/${code}`} replace />;
  // Un agent ou l'administrateur voit la page telle que le citoyen la lit
  // (ouverte depuis le catalogue de l'administration), en aperçu.
  const apercu = token && role !== 'CITOYEN';
  return (
    <div className="gov-home">
      <PublicHeader />
      {apercu && (
        <div className="apercu-bandeau" role="status">
          <Icon name="eye" size={15} /> Aperçu : la page telle que le citoyen la voit. Le dépôt de demande y est désactivé.
        </div>
      )}
      <main><ServiceDetailPage /></main>
      <PublicFooter />
    </div>
  );
}

export default function App() {
  const { token, role } = useAuth();
  const location = useLocation();

  // Met à jour le titre de l'onglet selon le rôle / la page
  useEffect(() => {
    if (location.pathname.startsWith('/mairie')) return;    // l'espace de la mairie a son titre
    if (location.pathname.startsWith('/transport')) return; // idem pour le centre SIGPC
    if (!token) {
      document.title = 'Connexion - Guichet Unique Guinée';
    } else {
      document.title = ROLE_TITLES[role] || 'Guichet Unique Guinée';
    }
  }, [token, role, location]);

  const home = token ? (ROLE_HOME[role] || '/') : '/';
  // Dans l'espace de la mairie, ni la barre du guichet ni son assistant :
  // la session du guichet n'y vaut rien, et l'afficher le laisserait croire.
  const espaceMairie = location.pathname.startsWith('/mairie');
  // Même principe pour le centre SIGPC (Ministère des Transports) : une
  // autre autorité, une autre session, ni la barre ni l'assistant du guichet.
  const espaceTransport = location.pathname.startsWith('/transport');
  // Le poste d'enrôlement du registre s'ouvre dans son propre onglet : il
  // porte son en-tête, sans la barre ni l'assistant du guichet.
  const espaceRegistre = location.pathname.startsWith('/registre');
  // La page publique d'un service porte son propre en-tête et son pied de
  // page — y compris en aperçu pour un agent ou l'administrateur connecté.
  const pagePublique = location.pathname.startsWith('/services/');
  // Le tableau de bord agent a une barre latérale fixe : il place lui-même
  // le pied de page dans sa zone principale, pour qu'elle ne le recouvre pas.
  const tableauAgent = ['/agent', '/agent/statistiques', '/agent/demandes', '/agent/verification', '/admin', '/admin/statistiques', '/admin/demandes', '/admin/citoyens', '/admin/services', '/admin/partenaires'].includes(location.pathname);
  // L'espace citoyen a sa propre coquille (barre latérale, barre du haut) :
  // ni la barre du guichet ni le pied de page commun n'y apparaissent.
  const espaceCitoyen = location.pathname.startsWith('/citoyen');
  const piedDePage = token && !espaceMairie && !espaceTransport && !tableauAgent && !espaceCitoyen && !espaceRegistre && !pagePublique;

  return (
    <>
      {/* Le tableau de bord agent/admin porte sa propre barre (latérale et haute) */}
      {token && !espaceMairie && !espaceTransport && !espaceCitoyen && !tableauAgent && !espaceRegistre && !pagePublique && <Navbar />}
      <div className={piedDePage ? 'app-contenu' : undefined}>
    <Routes location={location}>
        {/* Accueil public (landing) — redirige vers l'espace si déjà connecté */}
        <Route
          path="/"
          element={token ? <Navigate to={home} replace /> : <HomePage />}
        />
        <Route
          path="/login"
          element={token ? <Navigate to={home} replace /> : <AuthPage key="public" />}
        />
        {/* La page de connexion de l'administrateur, signalée dans « Nos
            espaces » du pied de page */}
        <Route
          path="/admin/connexion"
          element={token ? <Navigate to={home} replace /> : <AuthPage key="admin" espace="admin" />}
        />

        {/* Retour d'authentification MOSIP e-Signet (OIDC) */}
        <Route path="/esignet/callback" element={<EsignetCallbackPage />} />
        <Route path="/verifier" element={<VerifieurPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/services/:code" element={<ServiceDetailPublic />} />

        {/* Espace citoyen */}
        <Route path="/citoyen" element={<Protected roles={['CITOYEN']}><CitoyenProvider><CitoyenLayout><CitoyenPage /></CitoyenLayout></CitoyenProvider></Protected>} />
        <Route path="/citoyen/acte/:id" element={<Protected roles={['CITOYEN']}><CitoyenLayout><ActePage /></CitoyenLayout></Protected>} />
        <Route path="/citoyen/document/:id" element={<Protected roles={['CITOYEN']}><CitoyenLayout><DocumentPage /></CitoyenLayout></Protected>} />
        <Route path="/citoyen/service/:code" element={<Protected roles={['CITOYEN']}><CitoyenProvider><CitoyenLayout><ServiceDetailPage /></CitoyenLayout></CitoyenProvider></Protected>} />
        
        {/* Espace agent / admin (même tableau de bord) */}
        <Route path="/agent" element={<Protected roles={['AGENT', 'ADMIN']}><AgentPage key="dashboard" /></Protected>} />
        <Route path="/agent/statistiques" element={<Protected roles={['AGENT', 'ADMIN']}><AgentPage key="statistiques" section="statistiques" /></Protected>} />
        <Route path="/agent/demandes" element={<Protected roles={['AGENT', 'ADMIN']}><AgentPage key="demandes" section="demandes" /></Protected>} />
        <Route path="/agent/verification" element={<Protected roles={['AGENT', 'ADMIN']}><AgentPage key="verification" section="verification" /></Protected>} />
        <Route path="/admin" element={<Protected roles={['ADMIN']}><AgentPage key="dashboard" /></Protected>} />
        <Route path="/admin/statistiques" element={<Protected roles={['ADMIN']}><AgentPage key="statistiques" section="statistiques" /></Protected>} />
        <Route path="/admin/demandes" element={<Protected roles={['ADMIN']}><AgentPage key="demandes" section="demandes" /></Protected>} />
        {/* Accès au portail des comptes citoyens — pas leur identité,
            qui reste celle du registre national. ADMIN uniquement. */}
        <Route path="/admin/citoyens" element={<Protected roles={['ADMIN']}><AgentPage key="citoyens" section="citoyens" /></Protected>} />
        {/* Le catalogue des démarches et les autorités partenaires (mairie, transport) */}
        <Route path="/admin/services" element={<Protected roles={['ADMIN']}><AgentPage key="services" section="services" /></Protected>} />
        <Route path="/admin/partenaires" element={<Protected roles={['ADMIN']}><AgentPage key="partenaires" section="partenaires" /></Protected>} />
        {/* Le poste d'enrôlement du registre national. Le navigateur y
            parle directement au registre : les images de visages ne
            transitent pas par les serveurs de la plateforme. */}
        <Route path="/registre/enrolement" element={<Protected roles={['AGENT', 'ADMIN']}><EnrolementPage /></Protected>} />

        <Route path="/mairie/*" element={<MairieApp />} />
        <Route path="/transport/*" element={<TransportApp />} />

        <Route path="*" element={<Navigate to={home} replace />} />
      </Routes>   
    </div>
      {piedDePage && <PublicFooter espace={home} />}

      {/* Assistant RAG flottant — pour tout utilisateur connecté (citoyens
          ET agents, qui renseignent les usagers) ET pour le VISITEUR sur la
          page d'accueil.
          Le visiteur est celui qui en a le plus besoin : il cherche quelles
          pièces fournir et combien de temps la démarche prend, justement
          avant de décider s'il crée un compte. Le service d'assistance est
          public — il ne lit que le catalogue, jamais un dossier — de sorte
          que l'ouvrir ici n'expose aucune donnée personnelle. */}
      {(token || location.pathname === '/' || location.pathname.startsWith('/services/')) && !espaceMairie && !espaceTransport && !espaceRegistre && <ChatAssistant />}
    </>
  );
}
