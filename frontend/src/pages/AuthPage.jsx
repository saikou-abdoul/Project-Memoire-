import { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Auth, PreInscriptions, Verification } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Icon from '../components/Icon';
import { PublicHeader, PublicFooter } from '../components/PublicLayout';
import CheckCircleIcon from "@mui/icons-material/CheckCircle";



const ROLE_HOME = {
  CITOYEN: '/citoyen',
  AGENT: '/agent',
  ADMIN: '/admin',
};

// Conteneurs
const fadeInLeft = {
  hidden: { opacity: 0, x: -40 },
  visible: { opacity: 1, x: 0, transition: { duration: 0.6, ease: 'easeOut' } },
};

const fadeInRight = {
  hidden: { opacity: 0, x: 40 },
  visible: { opacity: 1, x: 0, transition: { duration: 0.6, ease: 'easeOut', delay: 0.15 } },
};

// Cascade pour enfants
const staggerContainer = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.08, delayChildren: 0.2 } },
};

const staggerItem = {
  hidden: { opacity: 0, y: 15 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4 } },
};

// Transition entre onglets
const tabContent = {
  hidden: { opacity: 0, x: 20 },
  visible: { opacity: 1, x: 0, transition: { duration: 0.3 } },
  exit: { opacity: 0, x: -20, transition: { duration: 0.2 } },
};

const redirectAfterLogin = (role) => {
  if (serviceCode && role === 'CITOYEN') {
    navigate(`/citoyen/service/${serviceCode}`, { replace: true });
  } else {
    navigate(ROLE_HOME[role] || '/citoyen', { replace: true });
  }
}; 

// Connexion par empreinte masquée pour le moment : repasser à true pour
// réafficher le choix « Code OTP / Empreinte ».
const EMPREINTE_VISIBLE = false;

// La création de compte (onglet « nouveau », formulaire NouveauCitoyen) est
// masquée : les comptes sont créés par l'administration.
//
// La page publique ne montre que la connexion citoyenne. Les agents ont
// leur formulaire à /login?onglet=agent, l'administrateur le sien à
// /admin/connexion : tous deux signalés dans « Nos espaces » du pied de page.
const ONGLETS = [
  {
    id: 'citoyen',
    label: 'Citoyen',
    titre: 'Connexion à votre espace',
    sousTitre: 'Identifiez-vous pour accéder à vos démarches.',
  },
  {
    id: 'agent',
    label: 'Agent',
    titre: 'Espace agent',
    sousTitre: 'Réservé aux agents de l’administration.',
  },
];

// Hors onglets : la page de l'administrateur
const ADMIN = {
  id: 'admin',
  titre: 'Espace administrateur',
  sousTitre: 'Réservé à l’administrateur de la plateforme.',
};

// Les rôles qu'admet chaque formulaire du personnel
const ROLES_ADMIS = { agent: ['AGENT'], admin: ['ADMIN'] };

// Le panneau de droite de la page de l'administrateur
const AVANTAGES_ADMIN = {
  titre: 'Administration du guichet',
  image: '/images/batiment-officiel.png',
  alt: 'Bâtiment officiel de la République de Guinée',
  points: [
    { titre: 'Comptes et accès', desc: 'Gérez l’accès des citoyens au portail.' },
    { titre: 'Catalogue et partenaires', desc: 'Tenez à jour les démarches et suivez les autorités partenaires.' },
    { titre: 'Accès protégé', desc: 'Les essais de connexion répétés sont bloqués.' },
  ],
};

const AVANTAGES = [
  { titre: 'Démarches en ligne', desc: 'Demandez vos documents officiels sans vous déplacer.' },
  { titre: 'Suivi en temps réel', desc: 'Consultez l’avancement de chacun de vos dossiers.' },
  { titre: 'Connexion sécurisée', desc: 'Authentification par code à usage unique.' },
];

export default function AuthPage({ espace = 'public' }) {
  // L'onglet vit dans l'adresse (?onglet=agent) pour qu'un lien puisse
  // ouvrir directement le bon formulaire.
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = espace === 'admin' ? 'admin'
    : ONGLETS.some((o) => o.id === searchParams.get('onglet')) ? searchParams.get('onglet')
    : 'citoyen';
  const [alert, setAlert] = useState(null);

  const { login } = useAuth();
  const navigate = useNavigate();

  const showAlert = (type, msg) => {
    setAlert({ type, msg });
  };

  useEffect(() => {
    setAlert(null);
  }, [tab]);

  const changeTab = (newTab) => {
    setSearchParams(newTab === 'citoyen' ? {} : { onglet: newTab }, { replace: true });
  };

  const onglet = tab === 'admin' ? ADMIN : ONGLETS.find((o) => o.id === tab);

  const serviceCode = searchParams.get('service') || null;
  const redirectAfterLogin = (role) => {
  if (serviceCode && role === 'CITOYEN') {
    navigate(`/citoyen/service/${serviceCode}`, { replace: true });
  } else {
    navigate(ROLE_HOME[role] || '/citoyen', { replace: true });
  }
};
  return (
    <div id="page-auth" className="gov-home">
      <PublicHeader />

      <main className="gov-auth">
        <div className="gov-container gov-auth-inner">

          {/* FORMULAIRE */}
            <motion.section
              className="gov-auth-card"
              aria-labelledby="gov-auth-titre"
              variants={fadeInLeft}
              initial="hidden"
              animate="visible"
            >
              <motion.div variants={staggerContainer} initial="hidden" animate="visible">
              <motion.h1 id="gov-auth-titre" variants={staggerItem}>
                {onglet.titre}
              </motion.h1>
              <motion.p className="gov-auth-sub" variants={staggerItem}>
                {onglet.sousTitre}
              </motion.p>
            </motion.div>
            <AnimatePresence>
            {alert && (
              <motion.div
              className={`alert alert-${alert.type} show`}
              initial={{ opacity: 0, height: 0, marginBottom: 0 }}
              animate={{ opacity: 1, height: 'auto', marginBottom: '1rem' }}
              exit={{ opacity: 0, height: 0, marginBottom: 0 }}
              transition={{ duration: 0.3 }}
            >
              <div className={`alert alert-${alert.type} show`}>
                {alert.msg}
              </div>
              </motion.div>
            )}
            </AnimatePresence>
          <AnimatePresence mode="wait">
            <motion.div
              key={tab} 
              variants={tabContent}
              initial="hidden"
              animate="visible"
              exit="exit"
            >
            {tab === 'citoyen' && (
              <CitoyenLogin
                showAlert={showAlert}
                onSuccess={(token, user) => {
                  login(token, user, 'CITOYEN');
                  redirectAfterLogin('CITOYEN');
                }}
              />
            )}

            {tab === 'nouveau' && (
              <NouveauCitoyen
                showAlert={showAlert}
                goLogin={() => changeTab('citoyen')}
              />
              )} 
            {(tab === 'agent' || tab === 'admin') && (
              <AgentLogin
                rolesAdmis={ROLES_ADMIS[tab]}
                showAlert={showAlert}
                onSuccess={(token, user) => {
                  login(token, user, user.role);
                  redirectAfterLogin(user.role);
                }}
              />
            )}
          </motion.div>
        </AnimatePresence>
</motion.section>
          {/* INFORMATIONS */}
          <motion.aside
              className="gov-auth-aside"
              variants={fadeInRight}
              initial="hidden"
              animate="visible"
            >
            <motion.div
  className="gov-auth-image-wrap"
  initial={{ clipPath: 'inset(0 100% 0 0)' }}
  animate={{ clipPath: 'inset(0 0% 0 0)' }}
  transition={{ duration: 1, ease: [0.77, 0, 0.175, 1], delay: 0.2 }}
>
  <img
    src={tab === 'admin' ? AVANTAGES_ADMIN.image : '/images/carte.jpeg'}
    alt={tab === 'admin' ? AVANTAGES_ADMIN.alt : 'Carte de la République de Guinée'}
  />
</motion.div>
            <h2>{tab === 'admin' ? AVANTAGES_ADMIN.titre : 'Votre espace citoyen'}</h2>
              <motion.ul variants={staggerContainer} initial="hidden" animate="visible">
              {(tab === 'admin' ? AVANTAGES_ADMIN.points : AVANTAGES).map((a) => (
                <li key={a.titre}>
                  <span className="gov-auth-check"><CheckCircleIcon /></span>
                  <div>
                    <strong>{a.titre}</strong>
                    <span>{a.desc}</span>
                  </div>
                </li>
              ))}
            </motion.ul>
          </motion.aside>

        </div>
      </main>

      <PublicFooter />
    </div>
  );
}


/* ============================================================
   CONNEXION MOSIP e-SIGNET
============================================================ */

function EsignetLogin({ showAlert }) {
  const [loading, setLoading] = useState(false);

  const demarrer = async () => {
    if (loading) return;

    setLoading(true);

    try {
      const { ok, data } = await Auth.esignetUrl();

      if (!ok || !data?.url) {
        throw new Error(
          data?.message ||
          'Service e-Signet indisponible'
        );
      }

      if (data.state) {
        // On conserve une petite liste plutôt qu'un seul état.
        //
        // Un seul suffisait tant qu'on ne cliquait qu'une fois : chaque
        // nouveau clic écrasait le précédent, et terminer un parcours
        // ouvert plus tôt faisait échouer le contrôle avec « state ne
        // correspond pas », alors que rien d'anormal ne s'était produit.
        //
        // La protection reste entière — un attaquant ne peut toujours pas
        // produire un état que nous avons émis. Seule la tolérance aux
        // clics répétés change.
        const emis = JSON.parse(sessionStorage.getItem('esignet_states') || '[]')
          .filter((e) => Date.now() - e.t < 15 * 60 * 1000);   // 15 minutes
        emis.push({ s: data.state, t: Date.now() });
        sessionStorage.setItem('esignet_states', JSON.stringify(emis.slice(-5)));
      }

      window.location.href = data.url;

    } catch (error) {

      showAlert(
        'error',
        error.message || 'Impossible de contacter e-Signet'
      );

      setLoading(false);
    }
  };

  return (
    <>
      <div className="auth-separateur">
        <span>ou</span>
      </div>

      <button
        type="button"
        className="btn btn-esignet"
        style={{ width: '100%' }}
        disabled={loading}
        onClick={demarrer}
      >
        <Icon name="shield" size={16} />

        {loading
          ? 'Redirection…'
          : 'Se connecter avec e-Signet'}
      </button>

      <ConnexionPortefeuille />
    </>
  );
}


/* ============================================================
   CONNEXION PAR LE PORTEFEUILLE

   Le citoyen présente l'attestation que l'État lui a délivrée. Le guichet
   devient ici son propre vérificateur : il contrôle que l'attestation vient
   bien de l'État, qu'elle n'est pas révoquée, et que celui qui la présente
   en est le titulaire. Ces trois contrôles valent une authentification.

   Rien n'est saisi — ni identifiant, ni mot de passe, ni code reçu. Le
   consentement se donne sur le téléphone, comme pour n'importe quel
   vérificateur.
============================================================ */
function ConnexionPortefeuille() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [demande, setDemande] = useState(null);
  const [chargement, setChargement] = useState(false);
  const [reste, setReste] = useState(0);
  const scrutation = useRef(null);

  // On interroge l'état tant que la demande est en attente : le portefeuille
  // répond au SERVEUR, pas à cet écran. Sans cette scrutation, le citoyen
  // resterait devant un code qui ne bouge jamais.
  useEffect(() => {
    if (!demande?.id) return undefined;

    const tick = async () => {
      const { ok, data } = await Verification.etat(demande.id);
      if (!ok) return;

      if (data.etat === 'VERIFIE' && data.session) {
        clearInterval(scrutation.current);
        login(data.session.token, data.session.citoyen, 'CITOYEN');
        const params = new URLSearchParams(window.location.search);
        const sc = params.get('service');

        navigate(sc ? `/citoyen/service/${sc}` : '/citoyen', { replace: true });
        return;
      }
      if (data.etat === 'REFUSE') {
        clearInterval(scrutation.current);
        setDemande(null);
        showToast('error', data.resultat?.motif || 'Présentation refusée');
      }
      if (data.etat === 'EXPIREE') {
        clearInterval(scrutation.current);
        setDemande(null);
      }
    };

    scrutation.current = setInterval(tick, 2000);
    const compte = setInterval(() => setReste((r) => (r > 0 ? r - 1 : 0)), 1000);
    tick();
    return () => { clearInterval(scrutation.current); clearInterval(compte); };
  }, [demande, login, navigate, showToast]);

  const demarrer = async () => {
    setChargement(true);
    const { ok, data } = await Verification.connexion();
    setChargement(false);
    if (!ok || !data.qr) {
      showToast('error', data?.message || 'Connexion par portefeuille indisponible');
      return;
    }
    setDemande(data);
    setReste(data.expire_dans || 300);
  };

  return (
    <>
      <button
        type="button"
        className="btn btn-outline"
        style={{ width: '100%', marginTop: '0.6rem',
                 display: 'inline-flex', alignItems: 'center',
                 justifyContent: 'center', gap: '0.45rem' }}
        disabled={chargement}
        onClick={demarrer}
      >
        <Icon name="smartphone" size={16} />
        {chargement ? 'Préparation…'
          : demande ? 'Générer un nouveau code'
          : 'Se connecter avec mon portefeuille'}
      </button>

      {demande?.qr && (
        <div className="connexion-portefeuille">
          <img src={demande.qr} alt="Code à scanner avec votre portefeuille" />
          <p className="cp-consigne">
            Scannez avec votre portefeuille. Il vous montrera ce qui est demandé
            et attendra votre accord - <strong>aucune donnée ne part sans lui</strong>.
          </p>
          <p className={`cp-delai${reste === 0 ? ' expire' : ''}`}>
            {reste === 0
              ? 'Code expiré - générez-en un nouveau.'
              : `Valable encore ${Math.floor(reste / 60)} min ${String(reste % 60).padStart(2, '0')} s`}
          </p>
        </div>
      )}
    </>
  );
}


/* ============================================================
   CONNEXION CITOYEN
============================================================ */

function CitoyenLogin({
  showAlert,
  onSuccess,
}) {
  const [method, setMethod] = useState('otp');
  const [uin, setUin] = useState('');

  return (
    <div id="form-citoyen">

      {/* MÉTHODES — masquées tant que seule la connexion par code est proposée */}
      {EMPREINTE_VISIBLE && (
      <div className="auth-method-tabs">

        <button
          type="button"
          className={`auth-method-tab ${
            method === 'otp' ? 'active' : ''
          }`}
          onClick={() => setMethod('otp')}
        >
          <Icon name="message" size={15} />
          Code OTP
        </button>

        <button
          type="button"
          className={`auth-method-tab ${
            method === 'bio' ? 'active' : ''
          }`}
          onClick={() => setMethod('bio')}
        >
          <Icon name="fingerprint" size={15} />
          Empreinte
        </button>

      </div>

      )}

      {/* FORMULAIRE */}
      {method === 'otp' || !EMPREINTE_VISIBLE ? (
        <OtpLogin
          uin={uin}
          setUin={setUin}
          showAlert={showAlert}
          onSuccess={onSuccess}
        />
      ) : (
        <BiometricLogin
          uin={uin}
          setUin={setUin}
          showAlert={showAlert}
          onSuccess={onSuccess}
        />
      )}

      {/* e-SIGNET */}
      <EsignetLogin
        showAlert={showAlert}
      />

      {/* BADGE */}
      <div
        className="mosip-badge"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.35rem',
        }}
      >
        <Icon name="lock" size={13} />
        Authentification sécurisée
      </div>

    </div>
  );
}


/* ============================================================
   OTP
============================================================ */

function OtpLogin({
  uin,
  setUin,
  showAlert,
  onSuccess,
}) {
  const [step, setStep] = useState('uin');
  const [otp, setOtp] = useState('');
  const [hint, setHint] = useState('');
  const [loading, setLoading] = useState(false);

  const requestOtp = async () => {

    const cleanUin = uin.trim();

    if (!/^\d{10,20}$/.test(cleanUin)) {
      showAlert(
        'error',
        'UIN invalide - saisissez 10 à 20 chiffres'
      );
      return;
    }

    setLoading(true);

    try {

      const { ok, data } =
        await Auth.requestOtp(cleanUin);

      if (!ok) {
        throw new Error(
          data?.message ||
          'Impossible d’envoyer le code OTP'
        );
      }

      const mobile =
        data?.maskedMobile || 'votre téléphone';

      const email =
        data?.maskedEmail
          ? ` et ${data.maskedEmail}`
          : '';

      setHint(
        `OTP envoyé au ${mobile}${email}`
      );

      setStep('otp');

      /*
       * À supprimer en production.
       * Permet de tester facilement le projet.
       */
      showAlert(
        'info',
        'Mode dev : OTP = 123456'
      );

    } catch (error) {

      showAlert(
        'error',
        error.message || 'Erreur lors de l’envoi du code'
      );

    } finally {
      setLoading(false);
    }
  };


  const validateOtp = async () => {

    const cleanUin = uin.trim();
    const cleanOtp = otp.trim();

    if (!/^\d{6}$/.test(cleanOtp)) {
      showAlert(
        'error',
        'Le code OTP doit contenir 6 chiffres'
      );
      return;
    }

    setLoading(true);

    try {

      const { ok, data } =
        await Auth.validateOtp(
          cleanUin,
          cleanOtp
        );

      if (!ok) {
        throw new Error(
          data?.message ||
          'OTP incorrect'
        );
      }

      onSuccess(
        data.token,
        data.citoyen
      );

    } catch (error) {

      showAlert(
        'error',
        error.message || 'OTP incorrect'
      );

    } finally {
      setLoading(false);
    }
  };


  /* ÉTAPE OTP */
  

    return (
     <AnimatePresence mode="wait">
       {step === 'otp' ? (
       <motion.div
        key="otp"
        className="otp-step active"
        initial={{ opacity: 0, x: 40 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -40 }}
        transition={{ duration: 0.3 }}
       >
        <p
          style={{
            fontSize: '0.85rem',
            color: 'var(--muted)',
            marginBottom: '1rem',
            textAlign: 'center',
          }}
        >
          {hint}
        </p>

        <div className="form-group">

          <label>
            Code OTP (6 chiffres)
          </label>

          <input
            type="text"
            inputMode="numeric"
            placeholder="123456"
            maxLength={6}
            autoFocus
            style={{
              textAlign: 'center',
              fontSize: '1.3rem',
              letterSpacing: '0.4rem',
            }}
            value={otp}
            onChange={(event) => {
              const value =
                event.target.value
                  .replace(/\D/g, '')
                  .slice(0, 6);

              setOtp(value);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                validateOtp();
              }
            }}
          />

        </div>

        <button
          type="button"
          className="btn btn-primary"
          style={{ width: '100%' }}
          disabled={loading}
          onClick={validateOtp}
        >
          {loading
            ? 'Vérification…'
            : 'Connexion'}
        </button>

        <button
          type="button"
          className="btn btn-outline"
          style={{
            width: '100%',
            marginTop: '0.7rem',
          }}
          disabled={loading}
          onClick={() => {
            setStep('uin');
            setOtp('');
          }}
        >
          ← Retour
        </button>

       </motion.div>
        ) : null}
    );
  
 


  /* ÉTAPE UIN */
  return (
      <motion.div
        key="uin"
        className="otp-step active"
        initial={{ opacity: 0, x: 40 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -40 }}
        transition={{ duration: 0.3 }}
      >
      <div className="form-group">

        <label>
          Numéro d'Identité National (UIN)
        </label>

        <input
          type="text"
          inputMode="numeric"
          placeholder="Ex : 12345678901234"
          maxLength={20}
          value={uin}
          onChange={(event) => {
            const value =
              event.target.value
                .replace(/\D/g, '')
                .slice(0, 20);

            setUin(value);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              requestOtp();
            }
          }}
        />

      </div>

      <button
        type="button"
        className="btn btn-primary"
        style={{ width: '100%' }}
        disabled={loading}
        onClick={requestOtp}
      >
        {loading
          ? 'Envoi…'
          : 'Recevoir mon code OTP'}
      </button>

    </motion.div>
  );
    </AnimatePresence>
  );
}


/* ============================================================
   BIOMÉTRIE
============================================================ */

function BiometricLogin({
  uin,
  setUin,
  showAlert,
  onSuccess,
}) {
  const [scan, setScan] = useState('idle');

  const scanner = async () => {

    if (scan === 'scanning') {
      return;
    }

    const cleanUin = uin.trim();

    if (!/^\d{10,20}$/.test(cleanUin)) {
      showAlert(
        'error',
        "Saisissez d'abord votre UIN (10 à 20 chiffres)"
      );
      return;
    }

    setScan('scanning');

    /*
     * Simulation de lecture du capteur.
     * À remplacer par l'intégration biométrique
     * réelle lorsque le matériel/API sera disponible.
     */
    await new Promise((resolve) => {
      setTimeout(resolve, 1800);
    });

    try {

      const { ok, data } =
        await Auth.validateBiometric(
          cleanUin
        );

      if (!ok) {
        throw new Error(
          data?.message ||
          'Empreinte non reconnue'
        );
      }

      setScan('success');

      setTimeout(() => {
        onSuccess(
          data.token,
          data.citoyen
        );
      }, 600);

    } catch (error) {

      setScan('error');

      showAlert(
        'error',
        error.message ||
        'Empreinte non reconnue'
      );

      setTimeout(() => {
        setScan('idle');
      }, 1500);
    }
  };


  const hint = {
    idle: 'Posez votre doigt sur le capteur pour vous authentifier',
    scanning: "Lecture de l'empreinte en cours…",
    success: 'Empreinte reconnue - connexion…',
    error: 'Empreinte non reconnue',
  }[scan];


  return (
    <div className="otp-step active">

      <div className="form-group">

        <label>
          Numéro d'Identité National (UIN)
        </label>

        <input
          type="text"
          inputMode="numeric"
          placeholder="Ex : 12345678901234"
          maxLength={20}
          value={uin}
          disabled={scan === 'scanning'}
          onChange={(event) => {
            const value =
              event.target.value
                .replace(/\D/g, '')
                .slice(0, 20);

            setUin(value);
          }}
        />

      </div>


      {/* SCANNER */}
      <div
        className={`
          fp-scanner
          ${scan === 'scanning' ? 'scanning' : ''}
          ${scan === 'success' ? 'success' : ''}
          ${scan === 'error' ? 'error' : ''}
        `}
        onClick={scanner}
        title="Cliquez pour scanner"
      >

        {scan === 'success' ? (

          <span style={{ color: '#087F58' }}>
            <Icon
              name="check"
              size={60}
              strokeWidth={2.5}
            />
          </span>

        ) : scan === 'error' ? (

          <span style={{ color: '#ef4444' }}>
            <Icon
              name="x"
              size={60}
              strokeWidth={2.5}
            />
          </span>

        ) : (

          <div className="fingerprint-wrapper">

            <div
              className={
                scan === 'scanning'
                  ? 'fingerprint-scanning'
                  : ''
              }
              style={{
                width: '100px',
                height: '100px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--primary)',
              }}
            >
              <Icon
                name="fingerprint"
                size={90}
              />
            </div>

            {scan === 'scanning' && (
              <span className="scan-line" />
            )}

          </div>

        )}

      </div>


      <p className="fp-hint">
        {hint}
      </p>


      <button
        type="button"
        className="btn btn-primary"
        style={{ width: '100%' }}
        disabled={
          scan === 'scanning' ||
          scan === 'success'
        }
        onClick={scanner}
      >
        {scan === 'scanning'
          ? 'Lecture…'
          : 'Scanner mon empreinte'}
      </button>


      <p
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.3rem',
          fontSize: '0.72rem',
          color: 'var(--muted)',
          textAlign: 'center',
          marginTop: '0.6rem',
        }}
      >
        <Icon name="shield" size={13} />
        Vos empreintes ne quittent jamais le registre national
      </p>

    </div>
  );
}


/* ============================================================
   PRÉ-INSCRIPTION NOUVEAU CITOYEN
============================================================ */

function NouveauCitoyen({
  showAlert,
  goLogin,
}) {
  const [form, setForm] = useState({
    prenom: '',
    nom: '',
    date_naissance: '',
    sexe: '',
    lieu_naissance: '',
    telephone: '',
    email: '',
    adresse: '',
  });

  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);


  const setField = (key) => (event) => {
    setForm((previous) => ({
      ...previous,
      [key]: event.target.value,
    }));
  };


  const submit = async () => {

    if (
      !form.prenom ||
      !form.nom ||
      !form.date_naissance ||
      !form.sexe ||
      !form.lieu_naissance ||
      !form.telephone
    ) {
      showAlert(
        'error',
        'Veuillez remplir tous les champs obligatoires (*)'
      );
      return;
    }

    setLoading(true);

    try {

      const { ok, data } =
        await PreInscriptions.soumettre(form);

      if (!ok) {
        throw new Error(
          data?.message ||
          'Impossible de soumettre la pré-inscription'
        );
      }

      setSuccess(true);

    } catch (error) {

      showAlert(
        'error',
        error.message ||
        'Erreur lors de la pré-inscription'
      );

    } finally {
      setLoading(false);
    }
  };


  return (
    <div id="form-nouveau">

      {/* INFO */}
      <div
        style={{
          background: 'var(--accent)',
          borderRadius: 8,
          padding: '0.8rem 1rem',
          marginBottom: '1.2rem',
          borderLeft:
            '4px solid var(--primary-light)',
        }}
      >

        <p
          style={{
            fontSize: '0.82rem',
            fontWeight: 700,
            color: 'var(--primary)',
            marginBottom: '0.2rem',
          }}
        >
          Pré-inscription
        </p>

        <p
          style={{
            fontSize: '0.78rem',
            color: 'var(--muted)',
          }}
        >
          Remplissez ce formulaire. Un agent validera
          votre dossier et vous enverra votre UIN par SMS.
        </p>

      </div>


      {/* SUCCÈS */}
      {success ? (

        <div
          style={{
            background: '#E6F4EE',
            borderRadius: 10,
            padding: '1.2rem',
            textAlign: 'center',
            marginBottom: '1rem',
          }}
        >

          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              marginBottom: '0.5rem',
              color: 'var(--success)',
            }}
          >
            <Icon
              name="check"
              size={32}
              strokeWidth={2.5}
            />
          </div>

          <div
            style={{
              fontWeight: 700,
              color: 'var(--success)',
              marginBottom: '0.3rem',
            }}
          >
            Dossier soumis avec succès !
          </div>

          <div
            style={{
              fontSize: '0.82rem',
              color: 'var(--muted)',
            }}
          >
            Vous recevrez votre UIN par SMS
            dans les 48h ouvrées.
          </div>

        </div>

      ) : (

        <div>

          {/* PRÉNOM / NOM */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '0.6rem',
            }}
          >

            <div
              className="form-group"
              style={{ marginBottom: '0.7rem' }}
            >
              <label style={{ fontSize: '0.82rem' }}>
                Prénom{' '}
                <span style={{ color: 'var(--danger)' }}>
                  *
                </span>
              </label>

              <input
                type="text"
                placeholder="Mamadou"
                value={form.prenom}
                onChange={setField('prenom')}
              />
            </div>


            <div
              className="form-group"
              style={{ marginBottom: '0.7rem' }}
            >
              <label style={{ fontSize: '0.82rem' }}>
                Nom{' '}
                <span style={{ color: 'var(--danger)' }}>
                  *
                </span>
              </label>

              <input
                type="text"
                placeholder="DIALLO"
                value={form.nom}
                onChange={setField('nom')}
              />
            </div>

          </div>


          {/* DATE / SEXE */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '0.6rem',
            }}
          >

            <div
              className="form-group"
              style={{ marginBottom: '0.7rem' }}
            >
              <label style={{ fontSize: '0.82rem' }}>
                Date de naissance{' '}
                <span style={{ color: 'var(--danger)' }}>
                  *
                </span>
              </label>

              <input
                type="date"
                value={form.date_naissance}
                onChange={setField('date_naissance')}
              />
            </div>


            <div
              className="form-group"
              style={{ marginBottom: '0.7rem' }}
            >
              <label style={{ fontSize: '0.82rem' }}>
                Sexe{' '}
                <span style={{ color: 'var(--danger)' }}>
                  *
                </span>
              </label>

              <select
                value={form.sexe}
                onChange={setField('sexe')}
              >
                <option value="">-</option>
                <option value="Masculin">
                  Masculin
                </option>
                <option value="Féminin">
                  Féminin
                </option>
              </select>
            </div>

          </div>


          {/* LIEU */}
          <div
            className="form-group"
            style={{ marginBottom: '0.7rem' }}
          >
            <label style={{ fontSize: '0.82rem' }}>
              Lieu de naissance{' '}
              <span style={{ color: 'var(--danger)' }}>
                *
              </span>
            </label>

            <input
              type="text"
              placeholder="Ex : Conakry, Kindia…"
              value={form.lieu_naissance}
              onChange={setField('lieu_naissance')}
            />
          </div>


          {/* TÉLÉPHONE */}
          <div
            className="form-group"
            style={{ marginBottom: '0.7rem' }}
          >
            <label style={{ fontSize: '0.82rem' }}>
              Téléphone{' '}
              <span style={{ color: 'var(--danger)' }}>
                *
              </span>
            </label>

            <input
              type="tel"
              placeholder="+224 6XX XXX XXX"
              value={form.telephone}
              onChange={setField('telephone')}
            />
          </div>


          {/* EMAIL */}
          <div
            className="form-group"
            style={{ marginBottom: '0.7rem' }}
          >
            <label style={{ fontSize: '0.82rem' }}>
              Email (optionnel)
            </label>

            <input
              type="email"
              placeholder="exemple@email.com"
              value={form.email}
              onChange={setField('email')}
            />
          </div>


          {/* ADRESSE */}
          <div
            className="form-group"
            style={{ marginBottom: '1rem' }}
          >
            <label style={{ fontSize: '0.82rem' }}>
              Adresse de résidence (optionnel)
            </label>

            <input
              type="text"
              placeholder="Quartier, commune…"
              value={form.adresse}
              onChange={setField('adresse')}
            />
          </div>


          {/* SUBMIT */}
          <button
            type="button"
            className="btn btn-primary"
            style={{ width: '100%' }}
            disabled={loading}
            onClick={submit}
          >
            {loading
              ? 'Envoi en cours…'
              : 'Soumettre ma pré-inscription'}
          </button>

        </div>
      )}


      {/* RETOUR CONNEXION */}
      <p
        style={{
          fontSize: '0.72rem',
          color: 'var(--muted)',
          textAlign: 'center',
          marginTop: '0.8rem',
        }}
      >
        Déjà inscrit ?{' '}

        <span
          style={{
            color: 'var(--primary)',
            cursor: 'pointer',
            fontWeight: 600,
          }}
          onClick={goLogin}
        >
          Se connecter →
        </span>

      </p>

    </div>
  );
}


/* ============================================================
   AGENT / ADMIN
============================================================ */

function AgentLogin({
  rolesAdmis,
  showAlert,
  onSuccess,
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);


  const submit = async () => {

    if (!email.trim() || !password) {
      showAlert(
        'error',
        'Veuillez saisir votre email et votre mot de passe'
      );
      return;
    }

    setLoading(true);

    try {

      const { ok, data } =
        await Auth.loginAgent(
          email.trim(),
          password
        );

      if (!ok) {
        throw new Error(
          data?.message ||
          'Identifiants incorrects'
        );
      }

      // L'onglet Agent n'admet que les agents, la page de l'administrateur
      // que l'administrateur. Le message ne dit pas où est l'autre accès.
      if (rolesAdmis && !rolesAdmis.includes(data.user?.role)) {
        throw new Error('Ce compte ne peut pas se connecter ici.');
      }

      onSuccess(
        data.token,
        data.user
      );

    } catch (error) {

      showAlert(
        'error',
        error.message ||
        'Identifiants incorrects'
      );

    } finally {
      setLoading(false);
    }
  };


  return (
    <div id="form-agent">

      {/* EMAIL */}
      <div className="form-group">

        <label>Email</label>

        <input
          type="email"
          placeholder={rolesAdmis?.includes('ADMIN') ? 'admin@guichet.gov.gn' : 'agent@guichet.gov.gn'}
          value={email}
          onChange={(event) =>
            setEmail(event.target.value)
          }
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              submit();
            }
          }}
        />

      </div>


      {/* MOT DE PASSE */}
      <div className="form-group">

        <label>Mot de passe</label>

        <input
          type="password"
          placeholder="••••••••"
          value={password}
          onChange={(event) =>
            setPassword(event.target.value)
          }
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              submit();
            }
          }}
        />

      </div>


      {/* CONNEXION */}
      <motion.button
      type="button"
      className="btn btn-primary"
      style={{ width: '100%' }}
      disabled={loading}
      onClick={submit}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
    >
        {loading
          ? 'Connexion…'
          : 'Se connecter'}
      </motion.button>

    </div>
  );
}