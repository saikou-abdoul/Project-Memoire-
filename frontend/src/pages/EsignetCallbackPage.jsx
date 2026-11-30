// ══════════════════════════════════════════════════════════════
// RETOUR D'AUTHENTIFICATION MOSIP e-SIGNET
//
// e-Signet redirige le citoyen ici avec « ?code=…&state=… ». Cette page
// transmet le code à l'auth-service, qui l'échange contre un jeton puis
// récupère l'identité vérifiée (UserInfo). Le citoyen n'a jamais transmis
// ses identifiants à la plateforme : c'est tout l'intérêt du fédéré.
// ══════════════════════════════════════════════════════════════
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Auth } from '../api';
import { useAuth } from '../context/AuthContext';
import Icon from '../components/Icon';

export default function EsignetCallbackPage() {
  const navigate  = useNavigate();
  const { login } = useAuth();
  const [erreur, setErreur] = useState(null);
  const lance = useRef(false);   // évite un double appel en mode strict React

  useEffect(() => {
    if (lance.current) return;
    lance.current = true;

    (async () => {
      // Avec HashRouter, les paramètres arrivent après le hash : #/esignet/callback?code=…
      const hash   = window.location.hash;
      const query  = hash.includes('?') ? hash.slice(hash.indexOf('?')) : window.location.search;
      const params = new URLSearchParams(query);

      const code       = params.get('code');
      const state      = params.get('state');
      const erreurOidc = params.get('error_description') || params.get('error');

      if (erreurOidc) return setErreur(`e-Signet a refusé la connexion : ${erreurOidc}`);
      if (!code)      return setErreur("Aucun code d'autorisation reçu d'e-Signet.");

      // Protection CSRF : le state renvoyé doit être celui qu'on a émis
      const emis = JSON.parse(sessionStorage.getItem('esignet_states') || '[]');
      if (emis.length && state && !emis.some((e) => e.s === state)) {
        return setErreur(
          "Le paramètre « state » ne correspond à aucune demande de cette session - "
          + 'connexion interrompue par sécurité. Relancez la connexion depuis cet onglet.');
      }
      // L'état consommé est retiré : il ne doit pas resservir.
      sessionStorage.setItem('esignet_states',
        JSON.stringify(emis.filter((e) => e.s !== state)));

      const { ok, data } = await Auth.esignetCallback(code, state);
      if (!ok) return setErreur(data.message || "Échec de l'authentification e-Signet.");

      login(data.token, data.citoyen, 'CITOYEN');
      navigate('/citoyen', { replace: true });
    })();
  }, [login, navigate]);

  return (
    <div className="auth-container" style={{ maxWidth: 480, margin: '4rem auto', textAlign: 'center' }}>
      {erreur ? (
        <div className="card" style={{ padding: '2rem' }}>
          <Icon name="alert" size={40} />
          <h2 style={{ marginTop: '1rem' }}>Connexion e-Signet échouée</h2>
          <p style={{ color: 'var(--gris-texte, #666)', marginTop: '0.6rem' }}>{erreur}</p>
          <button className="btn btn-primary" style={{ marginTop: '1.4rem' }} onClick={() => navigate('/login')}>
            Retour à la connexion
          </button>
        </div>
      ) : (
        <div className="card" style={{ padding: '2.5rem' }}>
          <div className="spinner" style={{ margin: '0 auto' }} />
          <h2 style={{ marginTop: '1.2rem' }}>Authentification en cours…</h2>
          <p style={{ color: 'var(--gris-texte, #666)', marginTop: '0.5rem' }}>
            Vérification de votre identité auprès du service e-Signet.
          </p>
        </div>
      )}
    </div>
  );
}
