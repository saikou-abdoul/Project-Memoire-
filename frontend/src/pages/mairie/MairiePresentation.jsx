// ══════════════════════════════════════════════════════════════
// PRÉSENTATION PUBLIQUE DE L'ESPACE MAIRIE
//
// Avant de demander un mot de passe, la plateforme dit qui elle est : le
// service de l'état civil de la Mairie de Conakry, réservé aux agents et
// officiers de la commune. C'est l'équivalent, côté mairie, de la page
// d'accueil publique du guichet.
// ══════════════════════════════════════════════════════════════
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import Icon from '../../components/Icon';

const conteneur = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.12 } },
};
const item = {
  hidden: { opacity: 0, y: 28 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: 'easeOut' } },
};

const FONCTIONNALITES = [
  {
    icone: 'folder',
    titre: 'Dossiers transmis par le guichet',
    texte: "Les déclarations de naissance déposées sur le Guichet Unique arrivent directement dans la file de l'agent d'état civil.",
  },
  {
    icone: 'edit',
    titre: "Signature électronique",
    texte: "L'officier d'état civil instruit et signe les actes depuis la plateforme, sans impression ni déplacement.",
  },
  {
    icone: 'award',
    titre: 'Actes délivrés et traçables',
    texte: 'Chaque acte de naissance délivré reste consultable et vérifiable, avec son historique complet.',
  },
  {
    icone: 'users',
    titre: 'Gestion des comptes',
    texte: "L'administrateur de la mairie gère les comptes des agents et suit les dossiers abandonnés.",
  },
];

const NAV = [
  { cible: 'accueil', label: 'Accueil' },
  { cible: 'presentation', label: 'Présentation' },
  { cible: 'fonctionnalites', label: 'Fonctionnalités' },
  { cible: 'contact', label: 'Contact' },
];

function allerA(cible) {
  document.getElementById(cible)?.scrollIntoView({ behavior: 'smooth' });
}

export default function MairiePresentation() {
  const navigate = useNavigate();
  const [menuOuvert, setMenuOuvert] = useState(false);

  const choisir = (cible) => { setMenuOuvert(false); allerA(cible); };

  return (
    <div className="mp-page">
      <header className="mp-entete">
        <div className="mp-entete-inner">
          <div className="mp-marque">
            <img src="/images/armoirie.png" alt="" width={36} height={40} />
            <div>
              <strong>Mairie de Conakry</strong>
              <span>Service de l'état civil</span>
            </div>
          </div>

          <nav className={`mp-nav${menuOuvert ? ' open' : ''}`} aria-label="Navigation">
            {NAV.map((n) => (
              <button type="button" key={n.cible} onClick={() => choisir(n.cible)}>{n.label}</button>
            ))}
          </nav>

          <div className="mp-entete-actions">
            <button type="button" className="mp-btn mp-btn-primary" onClick={() => navigate('/mairie/connexion')}>
              <Icon name="shield" size={15} /> Accéder à la plateforme <Icon name="chevronRight" size={15} />
            </button>
            <button type="button" className="mp-burger" aria-label="Ouvrir le menu" onClick={() => setMenuOuvert((o) => !o)}>
              <Icon name={menuOuvert ? 'x' : 'menu'} size={20} />
            </button>
          </div>
        </div>
      </header>

      <main>
        <section id="accueil" className="mp-hero">
          <motion.div
            className="mp-hero-inner"
            variants={conteneur}
            initial="hidden"
            animate="visible"
          >
            <div>
              <motion.span className="mp-badge" variants={item}><Icon name="checkCircle" size={13} /> Plateforme officielle</motion.span>
              <motion.h1 variants={item}>Mairie de Conakry<br /><span>Service de l'état civil</span></motion.h1>
              <motion.p variants={item}>
                Plateforme sécurisée destinée aux agents et officiers de l'état civil de la
                commune pour l'instruction et la signature des actes de naissance.
              </motion.p>
              <motion.div className="mp-hero-actions" variants={item}>
                <motion.button
                  type="button" className="mp-btn mp-btn-primary mp-btn-lg" onClick={() => navigate('/mairie/connexion')}
                  whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                >
                  Accéder à la plateforme <Icon name="chevronRight" size={16} />
                </motion.button>
                <motion.button
                  type="button" className="mp-btn mp-btn-outline mp-btn-lg" onClick={() => allerA('presentation')}
                  whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                >
                  Découvrir
                </motion.button>
              </motion.div>
            </div>

            <motion.div
              className="mp-hero-photo"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, ease: 'easeOut', delay: 0.2 }}
            >
              <img src="/images/nim1.jpeg" alt="Bâtiment de la Mairie de Conakry" />
              <div className="mp-hero-carte">
                <span className="mp-badge mp-badge-clair">Accès sécurisé</span>
                <strong>Espace réservé aux administrations</strong>
                <p>Cette plateforme est destinée exclusivement aux agents de l'état civil de la Mairie de Conakry.</p>
                <div className="mp-hero-carte-icone"><Icon name="shield" size={18} /></div>
              </div>
            </motion.div>
          </motion.div>
        </section>

        <section id="presentation" className="mp-section">
          <motion.div
            className="mp-section-inner"
            variants={conteneur}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.3 }}
          >
            <motion.h2 variants={item}>Un espace propre à la mairie</motion.h2>
            <motion.p className="mp-section-intro" variants={item}>
              Le Guichet Unique reçoit les démarches des citoyens ; la Mairie de Conakry
              instruit et signe celles qui relèvent de l'état civil. Les deux plateformes
              partagent le même code, mais pas le même compte, ni la même autorité : ce qui
              est signé ici l'est au nom de la commune.
            </motion.p>
          </motion.div>
        </section>

        <section id="fonctionnalites" className="mp-section mp-section-grise">
          <motion.div
            className="mp-section-inner"
            variants={conteneur}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
          >
            <motion.h2 variants={item}>Fonctionnalités</motion.h2>
            <div className="mp-fonctions-grille">
              {FONCTIONNALITES.map((f) => (
                <motion.div className="mp-fonction-carte" key={f.titre} variants={item}>
                  <div className="mp-fonction-icone"><Icon name={f.icone} size={20} /></div>
                  <h3>{f.titre}</h3>
                  <p>{f.texte}</p>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </section>

        <section id="contact" className="mp-section">
          <motion.div
            className="mp-section-inner mp-contact-grille"
            variants={conteneur}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.3 }}
          >
            <motion.div className="mp-contact-carte" variants={item}><Icon name="phone" size={18} /><div><span>Téléphone</span><strong>622 11 11 11</strong></div></motion.div>
            <motion.div className="mp-contact-carte" variants={item}><Icon name="mail" size={18} /><div><span>Email</span><strong>mairie@mairie.gn</strong></div></motion.div>
            <motion.div className="mp-contact-carte" variants={item}><Icon name="landmark" size={18} /><div><span>Adresse</span><strong>Conakry</strong></div></motion.div>
          </motion.div>
        </section>
      </main>

      <footer className="mp-pied">
        <span>© {new Date().getFullYear()} République de Guinée - Mairie de Conakry</span>
      </footer>
    </div>
  );
}
