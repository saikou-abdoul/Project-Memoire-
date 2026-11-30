import { useEffect, useState,  useRef } from 'react';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import { useNavigate, useLocation } from 'react-router-dom';
import { Demandes } from '../api';
import Icon, { ServiceIcon } from '../components/Icon';
import { PublicHeader, PublicFooter } from '../components/PublicLayout';



const ATOUTS = [
  {
    icon: 'folder',
    titre: 'Démarches en ligne',
    desc: 'Déposez vos demandes de documents officiels sans vous déplacer.',
  },
  {
    icon: 'history',
    titre: 'Suivi des dossiers',
    desc: 'Consultez à tout moment l’état d’avancement de vos demandes.',
  },
  {
    icon: 'shield',
    titre: 'Documents vérifiables',
    desc: 'Chaque document délivré peut être contrôlé par l’administration.',
  },
];

// `anim` : icône animée dans public/icons/etapes/ (variante -sombre pour le thème sombre)
const ETAPES = [
  {
    anim: 'etape-connexion',
    titre: 'Connectez-vous',
    desc: 'Identifiez-vous avec votre numéro d’identification national et le code de connexion qui vous est envoyé.',
    repere: 'Identité numérique',
  },
  {
    anim: 'etape-recherche',
    titre: 'Choisissez une démarche',
    desc: 'Parcourez le catalogue : état civil, déclarations en mairie, permis de conduire et autres documents.',
    repere: 'Catalogue des services',
  },
  {
    anim: 'etape-formulaire',
    titre: 'Déposez votre demande',
    desc: 'Remplissez le formulaire en ligne et joignez les pièces justificatives demandées.',
    repere: 'Formulaire guidé',
  },
  {
    anim: 'etape-document',
    titre: 'Recevez votre document',
    desc: 'Suivez votre dossier en temps réel et récupérez votre document signé, vérifiable à tout moment.',
    repere: 'Document vérifiable',
  },
];


const atoutsContainer = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.15,
    },
  },
};

const atoutItem = {
  hidden: {
    opacity: 0,
    y: 30,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.5,
      ease: 'easeOut',
    },
  },
};

const servicesContainer = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.08,
    },
  },
};

const serviceItem = {
  hidden: {
    opacity: 0,
    y: 25,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.45,
      ease: 'easeOut',
    },
  },
};

const stepsContainer = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.15,
    },
  },
};

const stepItem = {
  hidden: {
    opacity: 0,
    y: 35,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.5,
      ease: 'easeOut',
    },
  },
};


export default function HomePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const atoutIconsRef = useRef([]);
  const badgeRef = useRef(null); 
  const titleRef = useRef(null);
  const paragraphRef = useRef(null);
  const actionsRef = useRef(null);
  
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    Demandes.getCatalogue()
      .then(({ ok, data }) => {
        if (ok) setServices(data.services || []);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
  const icons = atoutIconsRef.current;

  if (!icons.length) return;

  gsap.fromTo(
    icons,
    {
      opacity: 0,
      scale: 0.5,
      rotation: -15,
      y: 15,
    },
    {
      opacity: 1,
      scale: 1,
      rotation: 0,
      y: 0,
      duration: 0.7,
      stagger: 0.15,
      ease: 'back.out(1.7)',
    }
  );
}, []);

useEffect(() => {
  if (!badgeRef.current) return;

  gsap.fromTo(
    badgeRef.current.children,
    { opacity: 0, y: 10 },
    {
      opacity: 1,
      y: 0,
      duration: 0.4,
      stagger: 0.02,
      ease: 'power2.out',
      delay: 0.4,
    }
  );
}, []);

  // Arrivée depuis une autre page par un lien du menu (ex. « Services »)
  useEffect(() => {
    const section = location.state?.section;
    if (section) document.getElementById(section)?.scrollIntoView();
  }, [location.state]);

  const query = search.toLowerCase().trim();
  const filteredServices = services.filter((service) =>
    !query ||
    service.libelle?.toLowerCase().includes(query) ||
    service.ministere?.toLowerCase().includes(query) ||
    service.code?.toLowerCase().includes(query)
  );

  return (
    <div className="gov-home">

      <PublicHeader />

      <main>
        {/* HERO */}
        <section id="accueil" className="gov-hero">
          <div className="gov-container gov-hero-inner">
            <motion.div className="gov-hero-text"
              initial={{ opacity: 0, x: -50 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.9, ease: 'easeOut' }}
            >
            <span className="gov-badge" ref={badgeRef}>
              {'Portail national des services publics'.split('').map((char, i) => (
                <span key={i} style={{ display: 'inline-block' }}>
                  {char === ' ' ? '\u00A0' : char}
                </span>
              ))}
            </span>              
            <h1>
                Accédez facilement à vos
                <span>services administratifs</span>
              </h1>
              <p>
                Effectuez vos démarches administratives en ligne, suivez
                l’évolution de vos demandes et recevez vos documents
                officiels sans vous déplacer.
              </p>
              <div className="gov-hero-actions">
                <button className="gov-btn gov-btn-primary gov-btn-lg" onClick={() => navigate('/login')}>
                  Commencer maintenant
                </button>
                <button
                  className="gov-btn gov-btn-light gov-btn-lg"
                  onClick={() => document.getElementById('services')?.scrollIntoView({ behavior: 'smooth' })}
                >
                  Découvrir les services
                </button>
              </div>
            </motion.div>
            <motion.img
              className="gov-hero-photo"
              src="/images/drapeau2.jpeg"
              alt="Bâtiment administratif pavoisé aux couleurs de la République de Guinée"
              animate={{
                scale: [1, 1.215, 1],
                y: [0, -3, 0],
              }}
              transition={{
                duration: 5,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            />
          </div>
        </section>

        {/* À PROPOS */}
        <section id="apropos" className="gov-section">
          <div className="gov-container">
            <div className="gov-apropos">
              <motion.img
                className="gov-apropos-photo"
                src="/images/batiment-officiel.png"
                alt="Bâtiment officiel pavoisé aux couleurs de la République de Guinée"
                initial={{ opacity: 0, x: -40 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
              />
              <motion.div
                className="gov-apropos-texte"
                initial={{ opacity: 0, x: 40 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.6, ease: 'easeOut', delay: 0.1 }}
              >
                <span className="gov-kicker">À propos</span>
                <h2>Un seul portail au service de toutes vos démarches</h2>
                <p>
                  Le Guichet Unique centralise et dématérialise les démarches
                  administratives des citoyens : actes d’état civil,
                  déclarations auprès de la mairie, permis de conduire et
                  autres documents officiels. Chaque citoyen s’identifie avec
                  son identité numérique nationale, dépose sa demande en
                  ligne et suit son dossier jusqu’à la délivrance.
                </p>
                <p>
                  Pour l’administration, la plateforme offre une vision
                  globale et en temps réel des dossiers traités, tandis que
                  chaque document délivré est signé numériquement et peut
                  être vérifié à tout moment.
                </p>
                <button
                  className="gov-btn gov-btn-primary gov-btn-lg"
                  onClick={() => document.getElementById('services')?.scrollIntoView({ behavior: 'smooth' })}
                >
                  Voir les services
                  <Icon name="arrowRight" size={18} />
                </button>
              </motion.div>
            </div>
             <motion.div
                className="gov-atouts"
                variants={atoutsContainer}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.2 }}
              >
                {ATOUTS.map((atout, index) => (
                <motion.article
                  className="gov-atout"
                  key={atout.titre}
                  variants={atoutItem}
                >
                  <div
                className="gov-atout-icon"
                ref={(el) => {
                  atoutIconsRef.current[index] = el;
                }}
                onMouseEnter={() => {
                  gsap.to(atoutIconsRef.current[index], {
                    scale: 1.18,
                    rotate: 8,
                    duration: 0.35,
                    ease: 'power2.out',
                  });
                }}
                onMouseLeave={() => {
                  gsap.to(atoutIconsRef.current[index], {
                    scale: 1,
                    rotate: 0,
                    duration: 0.4,
                    ease: 'elastic.out(1, 0.5)',
                  });
                }}
              >
                <Icon name={atout.icon} size={22} />
              </div>
                  <h3>{atout.titre}</h3>
                  <p>{atout.desc}</p>
                </motion.article>
              ))}
          </motion.div>
          </div>
        </section>

        {/* SERVICES */}
        <section id="services" className="gov-section gov-section-grey">
          <div className="gov-container">
            <div className="gov-section-head">
              <span className="gov-kicker">Services</span>
              <h2>Démarches disponibles</h2>
              <p>Choisissez une démarche pour commencer votre demande.</p>
            </div>

            <div className="gov-search">
              <Icon name="search" size={18} />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Rechercher une démarche (ex. : passeport)"
                aria-label="Rechercher une démarche"
              />
            </div>

            {loading ? (
              <p className="gov-status">Chargement des démarches…</p>
            ) : filteredServices.length === 0 ? (
              <div className="gov-status">
                <p>Aucune démarche ne correspond à « {search} ».</p>
                <button className="gov-link-btn" onClick={() => setSearch('')}>
                  Afficher toutes les démarches
                </button>
              </div>
            ) : (
              <motion.div
                className="gov-services"
                variants={servicesContainer}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, amount: 0.1 }}
              >
                {filteredServices.map((service) => (
                  <motion.button
                    className="gov-service"
                    key={service.code}
                    variants={serviceItem}
                    whileHover={{
                      y: -6,
                      scale: 1.02,
                    }}
                    whileTap={{
                      scale: 0.98,
                    }}
                    transition={{
                      duration: 0.2,
                    }}
                    onClick={() => navigate(`/services/${service.code}`)}
                  >
                    <div className="gov-service-icon">
                      <ServiceIcon code={service.code} size={22} />
                    </div>
                    <h3>{service.libelle}</h3>
                    <span className="gov-service-ministere">
                      {service.ministere || 'Administration publique'}
                    </span>
                    <div className="gov-service-meta">
                      <span>
                        {service.delai_traitement ? `${service.delai_traitement} jours` : 'Délai non précisé'}
                      </span>
                      <strong>{service.cout || 'Gratuit'}</strong>
                    </div>

                  </motion.button>


                ))}
                </motion.div>
            )}
          </div>
        </section>

        {/* ÉTAPES */}
        <section className="gov-section">
          <div className="gov-container">
            <div className="gov-section-head">
              <span className="gov-kicker">Comment ça marche</span>
              <h2>Votre démarche en quatre étapes</h2>
              <p>
                De la connexion à la réception du document, tout se fait en
                ligne, sans vous déplacer.
              </p>
            </div>

            <motion.ol
              className="gov-steps"
              variants={stepsContainer}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.2 }}
            >
              {ETAPES.map((etape, index) => (
                <motion.li
                  className="gov-step"
                  key={etape.titre}
                  variants={stepItem}
                  whileHover={{ y: -6 }}
                >
                  <div className="gov-step-top">
                    <span className="gov-step-icon">
                      {/* Icônes animées Icons8 (style ios), recolorées en
                          WebP transparent : une teinte par thème */}
                      <img className="gov-step-anim" src={`/icons/etapes/${etape.anim}.webp`} alt="" width={32} height={32} />
                      <img className="gov-step-anim gov-step-anim-sombre" src={`/icons/etapes/${etape.anim}-sombre.webp`} alt="" width={32} height={32} />
                      <span className="gov-step-num">{index + 1}</span>
                    </span>
                  </div>
                  <span className="gov-step-label">Étape {index + 1}</span>
                  <h3>{etape.titre}</h3>
                  <p>{etape.desc}</p>
                  <span className="gov-step-repere">
                    <Icon name="check" size={14} />
                    {etape.repere}
                  </span>
                </motion.li>
              ))}
            </motion.ol>
          </div>
        </section>

        {/* CONTACT */}
        <section id="contact" className="gov-cta">
          <div className="gov-container gov-cta-inner">
            <div>
              <h2>Besoin d’aide pour une démarche ?</h2>
              <p>
                Rendez-vous dans la mairie ou la préfecture la plus proche
                pour être accompagné.
              </p>
            </div>
            <button className="gov-btn gov-btn-white gov-btn-lg" onClick={() => navigate('/login')}>
              Connexion
            </button>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
