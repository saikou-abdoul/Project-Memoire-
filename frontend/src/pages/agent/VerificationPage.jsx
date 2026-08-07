import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Auth } from '../../api';
import Icon from '../../components/Icon';

// Vérification cryptographique d'une identité numérique (Verifiable Credential).
// L'agent contrôle l'authenticité du credential d'un usager AVANT de traiter
// son dossier. La vérification est cryptographique : elle ne dépend pas de la
// base de données, mais de la signature du credential.
export default function VerificationPage() {
  const navigate = useNavigate();
  const [mode, setMode]       = useState('uin');   // 'uin' | 'jwt'
  const [uin, setUin]         = useState('');
  const [jwt, setJwt]         = useState('');
  const [busy, setBusy]       = useState(false);
  const [resultat, setResultat] = useState(null);  // { authentique, message, contenu, erreur }
  const [erreur, setErreur]   = useState('');

  const verifier = async () => {
    setErreur(''); setResultat(null);
    const payload = mode === 'uin' ? { uin: uin.trim() } : { jwt: jwt.trim() };
    if (!payload.uin && !payload.jwt) {
      setErreur(mode === 'uin' ? "Saisissez l'UIN de l'usager" : 'Collez le credential (JWT)');
      return;
    }
    setBusy(true);
    try {
      const { ok, data } = await Auth.verifierVC(payload);
      if (!ok) { setErreur(data.message || 'Vérification impossible'); return; }
      setResultat(data);
    } catch {
      setErreur('Erreur réseau — vérifiez votre connexion');
    } finally { setBusy(false); }
  };

  const reinitialiser = () => { setResultat(null); setErreur(''); setUin(''); setJwt(''); };

  return (
    <div className="page active">
      <div className="container">
        {/* En-tête */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.8rem' }}>
          <div>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--primary)', fontSize: '1.2rem' }}>
              <Icon name="shield" size={20} /> Vérification d'identité numérique
            </h2>
            <p style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>
              Contrôlez l'authenticité du credential d'un usager avant de traiter son dossier
            </p>
          </div>
          <button className="btn btn-outline btn-sm" onClick={() => navigate(-1)}>
            <Icon name="arrowLeft" size={15} /> Tableau de bord
          </button>
        </div>

        {/* Explication */}
        <div className="notice notice-info" style={{ marginBottom: '1rem' }}>
          <div className="notice-icon"><Icon name="lightbulb" size={20} /></div>
          <div>
            <div className="notice-title">Vérification cryptographique</div>
            <div className="notice-body">
              L'authenticité est prouvée par la <strong>signature cryptographique</strong> du
              credential (Ed25519), et non par une consultation de la base. Un document
              altéré, même d'un seul caractère, est immédiatement détecté.
            </div>
          </div>
        </div>

        {/* Formulaire */}
        <div className="card">
          <div className="card-title"><Icon name="search" size={18} /> Contrôler un credential</div>

          <div className="auth-method-tabs" style={{ maxWidth: 420 }}>
            <button className={`auth-method-tab ${mode === 'uin' ? 'active' : ''}`} onClick={() => { setMode('uin'); setResultat(null); }}>
              Par UIN
            </button>
            <button className={`auth-method-tab ${mode === 'jwt' ? 'active' : ''}`} onClick={() => { setMode('jwt'); setResultat(null); }}>
              Par credential (JWT)
            </button>
          </div>

          {erreur && <div className="alert alert-error show">{erreur}</div>}

          {mode === 'uin' ? (
            <div className="form-group">
              <label>Numéro d'Identité Unique (UIN) de l'usager</label>
              <input type="text" placeholder="Ex : 12345678901234" maxLength={20}
                value={uin} onChange={(e) => setUin(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && verifier()} />
            </div>
          ) : (
            <div className="form-group">
              <label>Credential signé (JWT) présenté par l'usager</label>
              <textarea rows={5} placeholder="eyJhbGciOiJFZERTQSIsInR5cCI6IkpXVCJ9…"
                style={{ fontFamily: 'monospace', fontSize: '0.78rem' }}
                value={jwt} onChange={(e) => setJwt(e.target.value)} />
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.7rem' }}>
            <button className="btn btn-primary" onClick={verifier} disabled={busy}>
              {busy ? 'Vérification…' : <><Icon name="shield" size={15} /> Vérifier</>}
            </button>
            {(resultat || erreur) && (
              <button className="btn btn-outline" onClick={reinitialiser}>
                <Icon name="refresh" size={15} /> Nouvelle vérification
              </button>
            )}
          </div>
        </div>

        {/* Résultat */}
        {resultat && <ResultatVerification data={resultat} />}
      </div>
    </div>
  );
}

// ── Bandeau de résultat ───────────────────────────────────────
function ResultatVerification({ data }) {
  const ok = data.authentique;

  return (
    <div className={`vc-verif ${ok ? 'ok' : 'ko'}`}>
      <div className="vc-verif-head">
        <span className="vc-verif-ic"><Icon name={ok ? 'checkCircle' : 'alert'} size={30} /></span>
        <div>
          <div className="vc-verif-title">
            {ok ? 'Credential authentique' : 'Credential non authentique'}
          </div>
          <div className="vc-verif-sub">{data.message}</div>
        </div>
      </div>

      {!ok && data.erreur && (
        <div className="vc-verif-err">Détail technique : {data.erreur}</div>
      )}

      {data.contenu && (
        <div className="vc-verif-body">
          <div className="vc-verif-section">Identité attestée</div>
          <div className="meta-grid">
            {Object.entries(data.contenu.attributs || {})
              .filter(([k]) => k !== 'id')
              .map(([k, v]) => (
                <div className="meta-item" key={k}>
                  <span className="meta-key">{k.replace(/_/g, ' ')}</span>
                  <span className="meta-val">{String(v)}</span>
                </div>
              ))}
          </div>

          <div className="vc-verif-section" style={{ marginTop: '1rem' }}>Preuve cryptographique</div>
          <div className="vc-verif-tech">
            <div><span>Émetteur (État)</span><code>{data.contenu.emetteur}</code></div>
            <div><span>Titulaire</span><code>{data.contenu.sujet}</code></div>
            <div><span>Type</span><code>{(data.contenu.type || []).join(' · ')}</code></div>
            <div><span>Émis le</span><code>{fmt(data.contenu.emis_le)}</code></div>
            <div><span>Expire le</span><code>{fmt(data.contenu.expire_le)}</code></div>
          </div>
        </div>
      )}
    </div>
  );
}

function fmt(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('fr-GN', { year: 'numeric', month: 'long', day: 'numeric' });
}
