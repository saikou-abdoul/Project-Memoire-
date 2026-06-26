import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Demandes } from '../api';
import Icon, { ServiceIcon } from '../components/Icon';

const FEATURES = [
  { icon: 'shield',  titre: 'Identité Numérique Souveraine', desc: "Vos données vous appartiennent. Identifiant décentralisé (DID), credentials vérifiables et consentement contrôlé." },
  { icon: 'idCard',  titre: 'Authentification MOSIP',         desc: "Connexion sécurisée par OTP ou empreinte biométrique, adossée au registre national d'identité." },
  { icon: 'folder',  titre: 'Démarches 100 % en ligne',       desc: "Demandez, suivez et téléchargez vos documents officiels sans vous déplacer." },
  { icon: 'bot',     titre: 'Assistant intelligent',          desc: "Un assistant IA répond à vos questions sur les services à partir des référentiels officiels." },
];

const STEPS = [
  { n: 1, titre: 'Connexion sécurisée', desc: "Authentifiez-vous avec votre UIN via OTP ou empreinte (MOSIP)." },
  { n: 2, titre: 'Choisissez un service', desc: "Parcourez le catalogue et remplissez le formulaire en ligne." },
  { n: 3, titre: 'Donnez votre consentement', desc: "Vous décidez quelles données sont partagées, et avec qui." },
  { n: 4, titre: 'Suivez et téléchargez', desc: "Suivez l'avancement et récupérez votre document signé (QR code)." },
];

export default function HomePage() {
  const navigate = useNavigate();
  const [services, setServices] = useState([]);

  useEffect(() => {
    Demandes.getCatalogue().then(({ ok, data }) => { if (ok) setServices(data.services || []); });
  }, []);

  return (
    <div className="home">
      {/* ── Barre supérieure publique ── */}
      <header className="home-topbar">
        <div className="home-brand"><Icon name="landmark" size={22} /> Guichet <span>Unique</span> Guinée</div>
        <button className="btn btn-primary btn-sm" onClick={() => navigate('/login')}>Se connecter</button>
      </header>

      {/* ── Hero ── */}
      <section className="home-hero">
        <div className="home-hero-inner">
          <div className="home-flag">🇬🇳 République de Guinée</div>
          <h1 className="home-title">Guichet Unique de<br /><span>l'Identité Souveraine</span></h1>
          <p className="home-sub">
            La plateforme nationale qui réunit vos services administratifs en un seul endroit —
            sécurisée par MOSIP, fondée sur l'identité numérique souveraine.
          </p>
          <div className="home-cta">
            <button className="btn btn-primary" onClick={() => navigate('/login')}>
              <Icon name="user" size={16} /> Accéder à mon espace
            </button>
            <button className="btn btn-outline home-cta-light" onClick={() => navigate('/login')}>
              <Icon name="sparkles" size={16} /> Nouveau citoyen
            </button>
          </div>
          <div className="home-trust">
            <span><Icon name="shield" size={14} /> Conforme W3C SSI</span>
            <span><Icon name="lock" size={14} /> Sécurisé MOSIP</span>
            <span><Icon name="check" size={14} /> Données souveraines</span>
          </div>
        </div>
      </section>

      <div className="home-body container">
        {/* ── Atouts ── */}
        <section className="home-section">
          <h2 className="home-h2">Pourquoi le Guichet Unique ?</h2>
          <div className="home-features">
            {FEATURES.map((f) => (
              <div className="home-feature" key={f.titre}>
                <div className="home-feature-ic"><Icon name={f.icon} size={24} /></div>
                <div className="home-feature-title">{f.titre}</div>
                <div className="home-feature-desc">{f.desc}</div>
              </div>
            ))}
          </div>
        </section>

        {/* ── Services ── */}
        <section className="home-section">
          <h2 className="home-h2">Services disponibles</h2>
          <div className="services-grid">
            {services.length === 0 ? (
              <p style={{ color: 'var(--muted)' }}>Chargement du catalogue…</p>
            ) : services.map((s) => (
              <div className="service-card" key={s.code} onClick={() => navigate('/login')}>
                <div className="service-icon" style={{ color: 'var(--primary)' }}><ServiceIcon code={s.code} /></div>
                <div className="service-name">{s.libelle}</div>
                <div className="service-ministry">{s.ministere}</div>
                <div className="service-delay">Délai : {s.delai_traitement} j · {s.cout || 'Gratuit'}</div>
              </div>
            ))}
          </div>
        </section>

        {/* ── Comment ça marche ── */}
        <section className="home-section">
          <h2 className="home-h2">Comment ça marche</h2>
          <div className="home-steps">
            {STEPS.map((s) => (
              <div className="home-step" key={s.n}>
                <div className="home-step-num">{s.n}</div>
                <div>
                  <div className="home-step-title">{s.titre}</div>
                  <div className="home-step-desc">{s.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── Appel à l'action final ── */}
        <section className="home-final">
          <h2>Prêt à commencer ?</h2>
          <p>Accédez à vos démarches administratives en quelques clics.</p>
          <button className="btn btn-primary" onClick={() => navigate('/login')}>
            <Icon name="user" size={16} /> Se connecter à mon espace
          </button>
        </section>
      </div>

      {/* ── Pied de page ── */}
      <footer className="home-footer">
        <div className="home-brand"><Icon name="landmark" size={18} /> Guichet Unique — République de Guinée</div>
        <div className="home-footer-meta">Plateforme nationale des services en ligne · Propulsé par MOSIP</div>
      </footer>
    </div>
  );
}
