import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { useAuth } from './context/AuthContext';
import { CitoyenProvider } from './context/CitoyenContext';
import Navbar from './components/Navbar';
import ChatAssistant from './components/ChatAssistant';

import HomePage from './pages/HomePage';
import AuthPage from './pages/AuthPage';
import EsignetCallbackPage from './pages/EsignetCallbackPage';
import CitoyenPage from './pages/citoyen/CitoyenPage';
import ServiceDetailPage from './pages/citoyen/ServiceDetailPage';
import AgentPage from './pages/agent/AgentPage';
import PreInscriptionsPage from './pages/agent/PreInscriptionsPage';
import EnrolementPage from './pages/agent/EnrolementPage';
import AgentsPage from './pages/agent/AgentsPage';
import VerificationPage from './pages/agent/VerificationPage';

const ROLE_HOME = { CITOYEN: '/citoyen', AGENT: '/agent', ADMIN: '/admin' };
const ROLE_TITLES = {
  CITOYEN: 'Mon Espace Citoyen — Guichet Unique Guinée',
  AGENT:   'Espace Agent — Guichet Unique Guinée',
  ADMIN:   'Administration — Guichet Unique Guinée',
};

// Garde : redirige vers /login si non connecté ou rôle non autorisé
function Protected({ roles, children }) {
  const { token, role } = useAuth();
  if (!token) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(role)) {
    return <Navigate to={ROLE_HOME[role] || '/login'} replace />;
  }
  return children;
}

export default function App() {
  const { token, role } = useAuth();
  const location = useLocation();

  // Met à jour le titre de l'onglet selon le rôle / la page
  useEffect(() => {
    if (!token) {
      document.title = 'Connexion — Guichet Unique Guinée';
    } else {
      document.title = ROLE_TITLES[role] || 'Guichet Unique Guinée';
    }
  }, [token, role, location]);

  const home = token ? (ROLE_HOME[role] || '/') : '/';

  return (
    <>
      {token && <Navbar />}
      <Routes>
        {/* Accueil public (landing) — redirige vers l'espace si déjà connecté */}
        <Route
          path="/"
          element={token ? <Navigate to={home} replace /> : <HomePage />}
        />
        <Route
          path="/login"
          element={token ? <Navigate to={home} replace /> : <AuthPage />}
        />

        {/* Retour d'authentification MOSIP e-Signet (OIDC) */}
        <Route path="/esignet/callback" element={<EsignetCallbackPage />} />

        {/* Espace citoyen */}
        <Route path="/citoyen" element={<Protected roles={['CITOYEN']}><CitoyenProvider><CitoyenPage /></CitoyenProvider></Protected>} />
        <Route path="/citoyen/service/:code" element={<Protected roles={['CITOYEN']}><CitoyenProvider><ServiceDetailPage /></CitoyenProvider></Protected>} />

        {/* Espace agent / admin (même tableau de bord) */}
        <Route path="/agent" element={<Protected roles={['AGENT', 'ADMIN']}><AgentPage /></Protected>} />
        <Route path="/agent/verification" element={<Protected roles={['AGENT', 'ADMIN']}><VerificationPage /></Protected>} />
        <Route path="/admin" element={<Protected roles={['ADMIN']}><AgentPage /></Protected>} />
        {/* Le poste d'enrôlement du registre national. Le navigateur y
            parle directement au registre : les images de visages ne
            transitent pas par les serveurs de la plateforme. */}
        <Route path="/registre/enrolement" element={<Protected roles={['AGENT', 'ADMIN']}><EnrolementPage /></Protected>} />
        <Route path="/admin/preinscriptions" element={<Protected roles={['ADMIN']}><PreInscriptionsPage /></Protected>} />
        <Route path="/admin/agents" element={<Protected roles={['ADMIN']}><AgentsPage /></Protected>} />

        <Route path="*" element={<Navigate to={home} replace />} />
      </Routes>

      {/* Assistant RAG flottant — visible pour tout utilisateur connecté
          (citoyens ET agents/admins, qui renseignent les usagers) */}
      {token && <ChatAssistant />}
    </>
  );
}
