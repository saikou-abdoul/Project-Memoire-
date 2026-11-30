import { useState } from 'react';
import { Auth } from '../../api';
import Icon from '../../components/Icon';
import { PanelHeader } from '../../components/TableauDeBord';

// Vérification cryptographique d'une identité numérique (Verifiable Credential).
// L'agent contrôle l'authenticité du credential d'un usager AVANT de traiter
// son dossier. La vérification est cryptographique : elle ne dépend pas de la
// base de données, mais de la signature du credential.
//
// Affichée dans la coquille de l'espace agent/admin (AgentPage, section
// « verification ») : même bandeau et mêmes panneaux que les autres rubriques.
export default function VerificationPage() {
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
      setErreur('Erreur réseau - vérifiez votre connexion');
    } finally { setBusy(false); }
  };

  const reinitialiser = () => { setResultat(null); setErreur(''); setUin(''); setJwt(''); };

  return (
    <>
      <section className="agent-welcome">
        <div>
          <div className="agent-eyebrow">CONTRÔLE AVANT TRAITEMENT</div>
          <h1>Vérification d'identité numérique</h1>
          <p>Contrôlez l'authenticité du credential d'un usager avant de traiter son dossier.</p>
        </div>
      </section>

      <div className="modern-notice verif-notice">
        <Icon name="lightbulb" size={20} />
        <div>
          <strong>Vérification cryptographique</strong>
          <p>
            L'authenticité est prouvée par la <strong>signature cryptographique</strong> du
            credential (Ed25519), et non par une consultation de la base. Un document
            altéré, même d'un seul caractère, est immédiatement détecté.
          </p>
        </div>
      </div>

      <section className="agent-panel">
        <PanelHeader icon="search" title="Contrôler un credential"
                     subtitle="Par le numéro d'identité de l'usager, ou par le credential qu'il présente" />

        <div className="verif-corps">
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
              <label htmlFor="verif-uin">Numéro d'Identité Unique (UIN) de l'usager</label>
              <input id="verif-uin" type="text" placeholder="Ex : 12345678901234" maxLength={20}
                value={uin} onChange={(e) => setUin(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && verifier()} />
            </div>
          ) : (
            <div className="form-group">
              <label htmlFor="verif-jwt">Credential signé (JWT) présenté par l'usager</label>
              <textarea id="verif-jwt" rows={5} placeholder="eyJhbGciOiJFZERTQSIsInR5cCI6IkpXVCJ9…"
                style={{ fontFamily: 'monospace', fontSize: '0.78rem' }}
                value={jwt} onChange={(e) => setJwt(e.target.value)} />
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.7rem', flexWrap: 'wrap' }}>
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
      </section>

      {resultat && <ResultatVerification data={resultat} />}
    </>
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
            {/* « (État) » n'était plus exact : l'état civil est signé par la
                commune, qui a son propre DID et sa propre liste d'état. */}
            <div><span>Autorité émettrice</span><code>{data.contenu.emetteur}</code></div>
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
  if (!iso) return '-';
  return new Date(iso).toLocaleDateString('fr-GN', { year: 'numeric', month: 'long', day: 'numeric' });
}
