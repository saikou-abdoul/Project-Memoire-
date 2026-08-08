import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Auth, PreInscriptions } from '../api';
import { useAuth } from '../context/AuthContext';
import Icon from '../components/Icon';

const ROLE_HOME = { CITOYEN: '/citoyen', AGENT: '/agent', ADMIN: '/admin' };

export default function AuthPage() {
  const [tab, setTab] = useState('citoyen');
  const [alert, setAlert] = useState(null); // { type, msg }
  const { login } = useAuth();
  const navigate = useNavigate();

  const showAlert = (type, msg) => setAlert({ type, msg });

  return (
    <div id="page-auth" className="page active">
      <div className="auth-wrap">
        <div className="auth-card">
          <div className="auth-logo">
            <h1 style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}><Icon name="landmark" size={24} /> Guichet Unique</h1>
            <p>République de Guinée - Services administratifs en ligne</p>
          </div>

          <div className="auth-tabs">
            <div className={`auth-tab ${tab === 'citoyen' ? 'active' : ''}`} onClick={() => setTab('citoyen')} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem' }}><Icon name="user" size={15} /> Citoyen</div>
            <div className={`auth-tab ${tab === 'nouveau' ? 'active' : ''}`} onClick={() => setTab('nouveau')} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem' }}><Icon name="sparkles" size={15} /> Nouveau</div>
            <div className={`auth-tab ${tab === 'agent' ? 'active' : ''}`} onClick={() => setTab('agent')} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem' }}><Icon name="building" size={15} /> Agent</div>
          </div>

          {alert && <div className={`alert alert-${alert.type} show`}>{alert.msg}</div>}

          {tab === 'citoyen' && <CitoyenLogin showAlert={showAlert} onSuccess={(t, u) => { login(t, u, 'CITOYEN'); navigate('/citoyen'); }} />}
          {tab === 'nouveau' && <NouveauCitoyen showAlert={showAlert} goLogin={() => setTab('citoyen')} />}
          {tab === 'agent' && <AgentLogin showAlert={showAlert} onSuccess={(t, u) => { login(t, u, u.role); navigate(ROLE_HOME[u.role] || '/agent'); }} />}
        </div>
      </div>
    </div>
  );
}

// ── Connexion fédérée MOSIP e-Signet (OIDC réel) ──────────────
// Le citoyen quitte la plateforme, s'authentifie sur le service officiel
// MOSIP e-Signet, puis revient avec un code d'autorisation (route /esignet/callback).
function EsignetLogin({ showAlert }) {
  const [loading, setLoading] = useState(false);

  const demarrer = async () => {
    setLoading(true);
    try {
      const { ok, data } = await Auth.esignetUrl();
      if (!ok || !data.url) throw new Error(data.message || 'Service e-Signet indisponible');
      // On mémorise le state pour vérifier le retour (protection CSRF)
      sessionStorage.setItem('esignet_state', data.state);
      window.location.href = data.url;
    } catch (e) {
      showAlert(e.message, 'error');
      setLoading(false);
    }
  };

  return (
    <>
      <div className="auth-separateur"><span>ou</span></div>
      <button className="btn btn-esignet" style={{ width: '100%' }} disabled={loading} onClick={demarrer}>
        <Icon name="shield" size={16} />
        {loading ? 'Redirection…' : 'Se connecter avec MOSIP e-Signet'}
      </button>
    </>
  );
}

// ── Connexion citoyen (OTP ou Empreinte biométrique) ──────────
function CitoyenLogin({ showAlert, onSuccess }) {
  const [method, setMethod] = useState('otp'); // 'otp' | 'bio'
  const [uin, setUin] = useState('');

  return (
    <div id="form-citoyen">
      {/* Sélecteur de méthode d'authentification */}
      <div className="auth-method-tabs">
        <button className={`auth-method-tab ${method === 'otp' ? 'active' : ''}`} onClick={() => setMethod('otp')}>
          Code OTP
        </button>
        <button className={`auth-method-tab ${method === 'bio' ? 'active' : ''}`} onClick={() => setMethod('bio')}>
          Empreinte
        </button>
      </div>

      {method === 'otp'
        ? <OtpLogin uin={uin} setUin={setUin} showAlert={showAlert} onSuccess={onSuccess} />
        : <BiometricLogin uin={uin} setUin={setUin} showAlert={showAlert} onSuccess={onSuccess} />}

      <EsignetLogin showAlert={showAlert} />

      <div className="mosip-badge" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem' }}><Icon name="lock" size={13} /> Authentification sécurisée via MOSIP</div>
    </div>
  );
}

// ── Méthode 1 : OTP ───────────────────────────────────────────
function OtpLogin({ uin, setUin, showAlert, onSuccess }) {
  const [step, setStep] = useState('uin');
  const [otp, setOtp] = useState('');
  const [hint, setHint] = useState('');
  const [loading, setLoading] = useState(false);

  const requestOtp = async () => {
    if (!/^\d{10,20}$/.test(uin.trim())) {
      showAlert('error', 'UIN invalide — saisissez 10 à 20 chiffres'); return;
    }
    setLoading(true);
    try {
      const { ok, data } = await Auth.requestOtp(uin.trim());
      if (!ok) throw new Error(data.message);
      setHint(`OTP envoyé au ${data.maskedMobile}${data.maskedEmail ? ' et ' + data.maskedEmail : ''}`);
      setStep('otp');
      showAlert('info', '⚠️ Mode dev : OTP = 123456');
    } catch (err) {
      showAlert('error', err.message);
    } finally { setLoading(false); }
  };

  const validateOtp = async () => {
    setLoading(true);
    try {
      const { ok, data } = await Auth.validateOtp(uin.trim(), otp.trim());
      if (!ok) throw new Error(data.message || 'OTP incorrect');
      onSuccess(data.token, data.citoyen);
    } catch (err) {
      showAlert('error', err.message);
    } finally { setLoading(false); }
  };

  if (step === 'otp') {
    return (
      <div className="otp-step active">
        <p style={{ fontSize: '0.85rem', color: 'var(--muted)', marginBottom: '1rem', textAlign: 'center' }}>{hint}</p>
        <div className="form-group">
          <label>Code OTP (6 chiffres)</label>
          <input type="text" placeholder="123456" maxLength={6}
            style={{ textAlign: 'center', fontSize: '1.3rem', letterSpacing: '0.4rem' }}
            value={otp} onChange={(e) => setOtp(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && validateOtp()} />
        </div>
        <button className="btn btn-primary" style={{ width: '100%' }} disabled={loading} onClick={validateOtp}>
          {loading ? 'Vérification…' : 'Connexion'}
        </button>
        <button className="btn btn-outline" style={{ width: '100%', marginTop: '0.7rem' }} onClick={() => setStep('uin')}>
          ← Retour
        </button>
      </div>
    );
  }

  return (
    <div className="otp-step active">
      <div className="form-group">
        <label>Numéro d'Identité National (UIN)</label>
        <input type="text" placeholder="Ex : 12345678901234" maxLength={20}
          value={uin} onChange={(e) => setUin(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && requestOtp()} />
      </div>
      <button className="btn btn-primary" style={{ width: '100%' }} disabled={loading} onClick={requestOtp}>
        {loading ? 'Envoi…' : 'Recevoir mon code OTP'}
      </button>
    </div>
  );
}

// ── Méthode 2 : Empreinte biométrique ─────────────────────────
function BiometricLogin({ uin, setUin, showAlert, onSuccess }) {
  const [scan, setScan] = useState('idle'); // idle | scanning | success | error

  const scanner = async () => {
    if (scan === 'scanning') return;
    if (!/^\d{10,20}$/.test(uin.trim())) {
      showAlert('error', 'Saisissez d\'abord votre UIN (10 à 20 chiffres)'); return;
    }

    setScan('scanning');
    // Simule la durée de capture/lecture de l'empreinte (~1,8 s)
    await new Promise((r) => setTimeout(r, 1800));

    try {
      const { ok, data } = await Auth.validateBiometric(uin.trim());
      if (!ok) throw new Error(data.message || 'Empreinte non reconnue');
      setScan('success');
      setTimeout(() => onSuccess(data.token, data.citoyen), 600);
    } catch (err) {
      setScan('error');
      showAlert('error', err.message);
      setTimeout(() => setScan('idle'), 1500);
    }
  };

  const hint = {
    idle:     'Posez votre doigt sur le capteur pour vous authentifier',
    scanning: 'Lecture de l\'empreinte en cours…',
    success:  'Empreinte reconnue — connexion…',
    error:    'Empreinte non reconnue',
  }[scan];

  return (
    <div className="otp-step active">
      <div className="form-group">
        <label>Numéro d'Identité National (UIN)</label>
        <input type="text" placeholder="Ex : 12345678901234" maxLength={20}
          value={uin} onChange={(e) => setUin(e.target.value)} disabled={scan === 'scanning'} />
      </div>

      <div className={`fp-scanner ${scan === 'scanning' ? 'scanning' : ''} ${scan === 'success' ? 'success' : ''} ${scan === 'error' ? 'error' : ''}`}
        onClick={scanner} title="Cliquez pour scanner">
        {scan === 'success' ? (
          <span style={{ color: '#22c55e' }}><Icon name="check" size={60} strokeWidth={2.5} /></span>
        ) : scan === 'error' ? (
          <span style={{ color: '#ef4444' }}><Icon name="x" size={60} strokeWidth={2.5} /></span>
        ) : (
          <div className="fingerprint-wrapper">
            <img
              className={scan === 'scanning' ? 'fingerprint-scanning' : ''}
              src="/images/authentification-par-empreinte-digitale.png"
              alt="Empreinte digitale"
              width="100"
            />
            {scan === 'scanning' && <span className="scan-line" />}
          </div>
        )}
      </div>
      <p className="fp-hint">{hint}</p>

      <button className="btn btn-primary" style={{ width: '100%' }} disabled={scan === 'scanning' || scan === 'success'} onClick={scanner}>
        {scan === 'scanning' ? 'Lecture…' : 'Scanner mon empreinte'}
      </button>
      <p style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem', fontSize: '0.72rem', color: 'var(--muted)', textAlign: 'center', marginTop: '0.6rem' }}>
        <Icon name="shield" size={13} /> Vos empreintes ne quittent jamais le registre MOSIP
      </p>
    </div>
  );
}

// ── Pré-inscription nouveau citoyen ───────────────────────────
function NouveauCitoyen({ showAlert, goLogin }) {
  const [form, setForm] = useState({
    prenom: '', nom: '', date_naissance: '', sexe: '',
    lieu_naissance: '', telephone: '', email: '', adresse: '',
  });
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async () => {
    if (!form.prenom || !form.nom || !form.date_naissance || !form.sexe || !form.lieu_naissance || !form.telephone) {
      showAlert('error', 'Veuillez remplir tous les champs obligatoires (*)'); return;
    }
    setLoading(true);
    try {
      const { ok, data } = await PreInscriptions.soumettre(form);
      if (!ok) throw new Error(data.message);
      setSuccess(true);
    } catch (err) {
      showAlert('error', err.message);
    } finally { setLoading(false); }
  };

  return (
    <div id="form-nouveau">
      <div style={{ background: 'var(--accent)', borderRadius: 8, padding: '0.8rem 1rem', marginBottom: '1.2rem', borderLeft: '4px solid var(--primary-light)' }}>
        <p style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--primary)', marginBottom: '0.2rem' }}> Pré-inscription MOSIP</p>
        <p style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>Remplissez ce formulaire. Un agent validera votre dossier et vous enverra votre UIN par SMS.</p>
      </div>

      {success ? (
        <div style={{ background: '#E8F5E9', borderRadius: 10, padding: '1.2rem', textAlign: 'center', marginBottom: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '0.5rem', color: 'var(--success)' }}><Icon name="check" size={32} strokeWidth={2.5} /></div>
          <div style={{ fontWeight: 700, color: 'var(--success)', marginBottom: '0.3rem' }}>Dossier soumis avec succès !</div>
          <div style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>Vous recevrez votre UIN par SMS dans les 48h ouvrées.</div>
        </div>
      ) : (
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
            <div className="form-group" style={{ marginBottom: '0.7rem' }}>
              <label style={{ fontSize: '0.82rem' }}>Prénom <span style={{ color: 'var(--danger)' }}>*</span></label>
              <input type="text" placeholder="Mamadou" value={form.prenom} onChange={set('prenom')} />
            </div>
            <div className="form-group" style={{ marginBottom: '0.7rem' }}>
              <label style={{ fontSize: '0.82rem' }}>Nom <span style={{ color: 'var(--danger)' }}>*</span></label>
              <input type="text" placeholder="DIALLO" value={form.nom} onChange={set('nom')} />
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
            <div className="form-group" style={{ marginBottom: '0.7rem' }}>
              <label style={{ fontSize: '0.82rem' }}>Date de naissance <span style={{ color: 'var(--danger)' }}>*</span></label>
              <input type="date" value={form.date_naissance} onChange={set('date_naissance')} />
            </div>
            <div className="form-group" style={{ marginBottom: '0.7rem' }}>
              <label style={{ fontSize: '0.82rem' }}>Sexe <span style={{ color: 'var(--danger)' }}>*</span></label>
              <select value={form.sexe} onChange={set('sexe')}>
                <option value="">—</option>
                <option value="Masculin">Masculin</option>
                <option value="Féminin">Féminin</option>
              </select>
            </div>
          </div>
          <div className="form-group" style={{ marginBottom: '0.7rem' }}>
            <label style={{ fontSize: '0.82rem' }}>Lieu de naissance <span style={{ color: 'var(--danger)' }}>*</span></label>
            <input type="text" placeholder="Ex : Conakry, Kindia…" value={form.lieu_naissance} onChange={set('lieu_naissance')} />
          </div>
          <div className="form-group" style={{ marginBottom: '0.7rem' }}>
            <label style={{ fontSize: '0.82rem' }}>Téléphone <span style={{ color: 'var(--danger)' }}>*</span></label>
            <input type="tel" placeholder="+224 6XX XXX XXX" value={form.telephone} onChange={set('telephone')} />
          </div>
          <div className="form-group" style={{ marginBottom: '0.7rem' }}>
            <label style={{ fontSize: '0.82rem' }}>Email (optionnel)</label>
            <input type="email" placeholder="exemple@email.com" value={form.email} onChange={set('email')} />
          </div>
          <div className="form-group" style={{ marginBottom: '1rem' }}>
            <label style={{ fontSize: '0.82rem' }}>Adresse de résidence (optionnel)</label>
            <input type="text" placeholder="Quartier, commune…" value={form.adresse} onChange={set('adresse')} />
          </div>
          <button className="btn btn-primary" style={{ width: '100%' }} disabled={loading} onClick={submit}>
            {loading ? 'Envoi en cours…' : 'Soumettre ma pré-inscription'}
          </button>
        </div>
      )}

      <p style={{ fontSize: '0.72rem', color: 'var(--muted)', textAlign: 'center', marginTop: '0.8rem' }}>
        Déjà inscrit ? <span style={{ color: 'var(--primary)', cursor: 'pointer', fontWeight: 600 }} onClick={goLogin}>Se connecter →</span>
      </p>
    </div>
  );
}

// ── Connexion agent / admin ───────────────────────────────────
function AgentLogin({ showAlert, onSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setLoading(true);
    try {
      const { ok, data } = await Auth.loginAgent(email.trim(), password);
      if (!ok) throw new Error(data.message || 'Identifiants incorrects');
      onSuccess(data.token, data.user);
    } catch (err) {
      showAlert('error', err.message);
    } finally { setLoading(false); }
  };

  return (
    <div id="form-agent">
      <div className="form-group">
        <label>Email</label>
        <input type="email" placeholder="agent@guichet.gov.gn" value={email}
          onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()} />
      </div>
      <div className="form-group">
        <label>Mot de passe</label>
        <input type="password" placeholder="••••••••" value={password}
          onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()} />
      </div>
      <button className="btn btn-primary" style={{ width: '100%' }} disabled={loading} onClick={submit}>
        {loading ? 'Connexion…' : 'Se connecter'}
      </button>
    </div>
  );
}
