import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Auth, PreInscriptions } from '../api';
import { useAuth } from '../context/AuthContext';
import Icon from '../components/Icon';
import sovereignIdentity from '../assets/identity-sovereign-guinea.jpeg';

const ROLE_HOME = {
  CITOYEN: '/citoyen',
  AGENT: '/agent',
  ADMIN: '/admin',
};

export default function AuthPage() {
  const [tab, setTab] = useState('citoyen');
  const [alert, setAlert] = useState(null);

  const { login } = useAuth();
  const navigate = useNavigate();

  const showAlert = (type, msg) => {
    setAlert({ type, msg });
  };

  const changeTab = (newTab) => {
    setTab(newTab);
    setAlert(null);
  };

  return (
    <div id="page-auth" className="auth-page">

      {/* =====================================================
          BACKGROUND
      ===================================================== */}
      <div className="auth-background">
        <div className="auth-grid" />
        <div className="auth-orb auth-orb-1" />
        <div className="auth-orb auth-orb-2" />
      </div>

      <div className="auth-layout">

        {/* ===================================================
            PARTIE GAUCHE — AUTHENTIFICATION
        =================================================== */}
        <div className="auth-panel">

          {/* LOGO */}
          <div className="auth-logo">

            <div className="auth-logo-mark">
              <Icon name="landmark" size={23} />
            </div>

            <div>
              <h1>Guichet Unique</h1>
              <p>Services administratifs en ligne</p>
            </div>

          </div>

          {/* TITRE */}
          <div className="auth-heading">

            <span className="auth-eyebrow">
              <span className="auth-status-dot" />
              ESPACE SÉCURISÉ
            </span>

            <h2>
              Bienvenue sur votre
              <span> espace citoyen.</span>
            </h2>

            <p>
              Accédez simplement et en toute sécurité à vos services
              administratifs numériques.
            </p>

          </div>

          {/* =================================================
              CARTE AUTH
          ================================================= */}
          <div className="auth-card">

            {/* ONGLETS */}
            <div className="auth-tabs">

              <button
                type="button"
                className={`auth-tab ${
                  tab === 'citoyen' ? 'active' : ''
                }`}
                onClick={() => changeTab('citoyen')}
              >
                <Icon name="user" size={15} />
                <span>Citoyen</span>
              </button>

              <button
                type="button"
                className={`auth-tab ${
                  tab === 'nouveau' ? 'active' : ''
                }`}
                onClick={() => changeTab('nouveau')}
              >
                <Icon name="sparkles" size={15} />
                <span>Nouveau</span>
              </button>

              <button
                type="button"
                className={`auth-tab ${
                  tab === 'agent' ? 'active' : ''
                }`}
                onClick={() => changeTab('agent')}
              >
                <Icon name="building" size={15} />
                <span>Agent</span>
              </button>

            </div>

            {/* ALERT */}
            {alert && (
              <div className={`alert alert-${alert.type} show`}>
                {alert.msg}
              </div>
            )}

            {/* =================================================
                CITOYEN
            ================================================= */}
            {tab === 'citoyen' && (
              <CitoyenLogin
                showAlert={showAlert}
                onSuccess={(token, user) => {
                  login(token, user, 'CITOYEN');
                  navigate('/citoyen');
                }}
              />
            )}

            {/* =================================================
                NOUVEAU CITOYEN
            ================================================= */}
            {tab === 'nouveau' && (
              <NouveauCitoyen
                showAlert={showAlert}
                goLogin={() => changeTab('citoyen')}
              />
            )}

            {/* =================================================
                AGENT / ADMIN
            ================================================= */}
            {tab === 'agent' && (
              <AgentLogin
                showAlert={showAlert}
                onSuccess={(token, user) => {
                  login(token, user, user.role);
                  navigate(
                    ROLE_HOME[user.role] || '/agent'
                  );
                }}
              />
            )}

          </div>

          {/* FOOTER */}
          <div className="auth-footer">

            <Icon name="lock" size={13} />

            <span>Connexion sécurisée</span>

            <i />

            <span>République de Guinée</span>

          </div>

        </div>

        {/* ===================================================
            PARTIE DROITE — VISUEL
        =================================================== */}
        <div className="auth-visual">

          <div className="auth-visual-glow" />

          {/* PAYS */}
          <div className="auth-country">

            <span className="auth-flag-green" />
            <span className="auth-flag-yellow" />
            <span className="auth-flag-red" />

            République de Guinée

          </div>

          {/* CONTENU */}
          <div className="auth-visual-content">

            <span className="auth-visual-eyebrow">
              IDENTITÉ NUMÉRIQUE SOUVERAINE
            </span>

            <h2>
              Une identité.
              <br />
              <span>Des services.</span>
              <br />
              Un accès simplifié.
            </h2>

            <p>
              Votre identité numérique vous permet d'accéder aux
              services publics avec une authentification fiable,
              sécurisée et respectueuse de vos données.
            </p>

            {/* VISUEL SANS IMAGE EXTERNE */}
            <div className="auth-identity-visual">
             
              <div className="identity-circle identity-circle-1" />
              
              <div className="identity-circle identity-circle-2" />
               <img
                src={sovereignIdentity}
                alt="Identité numérique souveraine de Guinée"
                className="auth-identity-image"
              />

              <div className="identity-center">
                <Icon name="fingerprint" size={72} />
              </div>

              <div className="identity-ring identity-ring-1" />
              <div className="identity-ring identity-ring-2" />

            </div>

            {/* BADGE SÉCURITÉ */}
            <div className="auth-floating-card auth-floating-secure">

              <div className="auth-floating-icon green">
                <Icon name="shield" size={16} />
              </div>

              <div>
                <strong>Authentification sécurisée</strong>
                <span>Protection MOSIP</span>
              </div>

            </div>

            {/* BADGE IDENTITÉ */}
            <div className="auth-floating-card auth-floating-digital">

              <div className="auth-floating-icon yellow">
                <Icon name="fingerprint" size={16} />
              </div>

              <div>
                <strong>Identité numérique</strong>
                <span>Simple et fiable</span>
              </div>

            </div>

          </div>

          {/* STATISTIQUES */}
          <div className="auth-visual-bottom">

            <div>
              <strong>100%</strong>
              <span>Numérique</span>
            </div>

            <div>
              <strong>24/24</strong>
              <span>Disponible</span>
            </div>

            <div>
              <strong>1</strong>
              <span>Portail unique</span>
            </div>

          </div>

        </div>

      </div>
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
          : 'Se connecter avec MOSIP e-Signet'}
      </button>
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

      {/* MÉTHODES */}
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

      {/* FORMULAIRE */}
      {method === 'otp' ? (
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
        Authentification sécurisée via MOSIP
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
        'UIN invalide — saisissez 10 à 20 chiffres'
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
        '⚠️ Mode dev : OTP = 123456'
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
  if (step === 'otp') {

    return (
      <div className="otp-step active">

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

      </div>
    );
  }


  /* ÉTAPE UIN */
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

    </div>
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
    success: 'Empreinte reconnue — connexion…',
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

          <span style={{ color: '#22c55e' }}>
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
        Vos empreintes ne quittent jamais le registre MOSIP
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
          Pré-inscription MOSIP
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
            background: '#E8F5E9',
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
                <option value="">—</option>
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
          placeholder="agent@guichet.gov.gn"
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
      <button
        type="button"
        className="btn btn-primary"
        style={{ width: '100%' }}
        disabled={loading}
        onClick={submit}
      >
        {loading
          ? 'Connexion…'
          : 'Se connecter'}
      </button>

    </div>
  );
}