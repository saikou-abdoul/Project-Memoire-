import { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import Icon from './Icon';

// Coordonnées officielles — à compléter avant mise en production.
export const COORDONNEES = [
{ icon: 'phone', label: 'Téléphone', valeur: '622 00 00 00' },
  { icon: 'mail', label: 'Email', valeur: 'guichetunique@guinee.gn' },
  { icon: 'landmark', label: 'Adresse', valeur: 'Conakry' },
];

// En-tête et pied de page des pages publiques (accueil, connexion).
// L'app tourne sous HashRouter : un lien « #services » serait lu comme la
// route /services. Les sections se rejoignent donc par défilement, en
// repassant par l'accueil quand on est sur une autre page.
function useAllerA() {
  const navigate = useNavigate();
  const location = useLocation();

  return (cible) => {
    if (cible.startsWith('/')) {
      navigate(cible);
    } else if (location.pathname === '/') {
      document.getElementById(cible)?.scrollIntoView({ behavior: 'smooth' });
    } else {
      navigate('/', { state: { section: cible } });
    }
  };
}

const LIENS = [
  { cible: 'accueil', label: 'Accueil' },
  { cible: 'apropos', label: 'À propos' },
  { cible: 'services', label: 'Services' },
  { cible: '/verifier', label: 'Vérifier un document' },
  { cible: '/contact', label: 'Contact' },
];

// Thème clair / sombre des pages publiques. Le choix est gardé dans le
// navigateur ; à défaut, on suit la préférence du système. index.html
// pose l'attribut avant le premier rendu pour éviter un flash blanc.
function lireTheme() {
  try {
    const choix = localStorage.getItem('theme');
    if (choix === 'dark' || choix === 'light') return choix;
  } catch { /* stockage indisponible */ }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function BoutonTheme() {
  const [theme, setTheme] = useState(lireTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const basculer = () => {
    const suivant = theme === 'dark' ? 'light' : 'dark';
    setTheme(suivant);
    try { localStorage.setItem('theme', suivant); } catch { /* idem */ }
  };

  const sombre = theme === 'dark';
  return (
    <button
      type="button"
      className="gov-theme-btn"
      onClick={basculer}
      aria-label={sombre ? 'Passer en mode clair' : 'Passer en mode sombre'}
      title={sombre ? 'Mode clair' : 'Mode sombre'}
    >
      <Icon name={sombre ? 'sun' : 'moon'} size={18} />
    </button>
  );
}

function Marque({ taille = 40, onClick }) {
  return (
    <button type="button" className="gov-brand" onClick={onClick} aria-label="Guichet Unique - accueil">
      <img className="gov-logo" src="/logo1-256.jpeg" alt="" width={taille} height={taille} />
      <div>
        <strong>Guichet Unique</strong>
        <span>République de Guinée</span>
      </div>
    </button>
  );
}

export function PublicHeader() {
  const navigate = useNavigate();
  const location = useLocation();
  const allerA = useAllerA();
  const [menuOuvert, setMenuOuvert] = useState(false);

  // Sur petit écran, le menu se referme dès qu'on choisit un lien
  const choisir = (cible) => {
    setMenuOuvert(false);
    allerA(cible);
  };

  return (
    <header className="gov-header">
      <div className="gov-container gov-header-inner">
        <Marque onClick={() => choisir('accueil')} />

        <nav
          id="gov-nav"
          className={`gov-nav${menuOuvert ? ' open' : ''}`}
          aria-label="Navigation principale"
        >
          {LIENS.map((lien) => (
            <button
              type="button"
              key={lien.cible}
              className={lien.cible === location.pathname ? 'active' : ''}
              onClick={() => choisir(lien.cible)}
            >
              {lien.label}
            </button>
          ))}
        </nav>

        <div className="gov-header-actions">
          <BoutonTheme />
          <button className="gov-btn gov-btn-primary" onClick={() => navigate('/login')}>
            Connexion
          </button>
          <button
            type="button"
            className="gov-menu-btn"
            aria-expanded={menuOuvert}
            aria-controls="gov-nav"
            aria-label={menuOuvert ? 'Fermer le menu' : 'Ouvrir le menu'}
            onClick={() => setMenuOuvert((o) => !o)}
          >
            <Icon name={menuOuvert ? 'x' : 'menu'} size={22} />
          </button>
        </div>
      </div>
    </header>
  );
}

// `espace` : pied de page des espaces connectés (citoyen, agent, admin).
// Les sections de l'accueil n'y sont pas proposées : un utilisateur
// connecté qui revient sur « / » est renvoyé vers son espace. Sans
// `espace` (visiteur), le pied de page complet se déploie sur 4 colonnes.
export function PublicFooter({ espace = null }) {
  const allerA = useAllerA();
  const navigate = useNavigate();
  const annee = new Date().getFullYear();

  if (espace) {
    const liens = [
      { label: 'Mon espace', action: () => navigate(espace) },
      { label: 'Vérifier un document', action: () => navigate('/verifier') },
    ];
    return (
      <footer className="gov-footer">
        <div className="gov-container gov-footer-inner">
          <Marque taille={34} onClick={() => navigate(espace)} />
          <nav aria-label="Liens du pied de page">
            {liens.map((lien) => (
              <button type="button" key={lien.label} onClick={lien.action}>
                {lien.label}
              </button>
            ))}
          </nav>
          <span className="gov-copy">© {annee} République de Guinée</span>
        </div>
      </footer>
    );
  }

  return (
    <footer className="gov-footer gov-footer-full">
      <div className="gov-container gov-footer-grid">
        <div className="gov-footer-brand">
          <Marque taille={34} onClick={() => allerA('accueil')} />
          <p>Une plateforme numérique pour simplifier les démarches administratives des citoyens guinéens.</p>
        </div>

        <div className="gov-footer-col">
          <h3>Liens utiles</h3>
          <nav aria-label="Liens utiles">
            {LIENS.map((lien) => (
              <button type="button" key={lien.cible} onClick={() => allerA(lien.cible)}>
                {lien.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="gov-footer-col">
          <h3>Nos espaces</h3>
          <nav aria-label="Nos espaces">
            {/* Depuis le bas de page : la page de connexion s'ouvre en haut */}
            
            {/* Nouvel onglet : l'espace administrateur se tient à l'écart du
                site public, et ceux de la mairie et du transport sont
                d'autres autorités, pas une page du guichet. L'app utilise un
                HashRouter (voir main.jsx) : le lien doit porter le "#", sans
                quoi un nouvel onglet ouvre l'accueil du guichet au lieu de
                l'espace visé. */}
            <a href="/#/admin/connexion" target="_blank" rel="noopener noreferrer">Espace administrateur</a>
            <a href="/#/mairie" target="_blank" rel="noopener noreferrer">Espace Mairie</a>
            <a href="/#/transport" target="_blank" rel="noopener noreferrer">Espace Ministère des Transports</a>
          </nav>
        </div>

        <div className="gov-footer-col">
          <h3>Nous contacter</h3>
          <ul className="gov-footer-contact">
            {COORDONNEES.map((c) => (
              <li key={c.label}>
                <Icon name={c.icon} size={15} />
                <span>{c.valeur}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="gov-container gov-footer-bottom">
        <span className="gov-copy">© {annee} République de Guinée - Guichet Unique</span>
        {/* Licence gratuite Icons8 : exige un lien d'attribution visible sur le site. */}
        <a className="gov-attribution" href="https://icons8.com" target="_blank" rel="noopener noreferrer">
          Icônes par Icons8
        </a>
      </div>
    </footer>
  );
}
