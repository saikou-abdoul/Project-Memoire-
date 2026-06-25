import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCitoyen } from '../../context/CitoyenContext';
import { useToast } from '../../context/ToastContext';
import { Demandes } from '../../api';
import { formatDate, formatUin } from '../../utils/helpers';
import Badge from '../../components/Badge';
import Icon, { ServiceIcon } from '../../components/Icon';
import WalletPanel from './WalletPanel';

export default function CitoyenPage() {
  const { wallet } = useCitoyen();
  const [tab, setTab] = useState('identite');
  const p = wallet?.profil || {};

  const topTabs = [
    ['identite', 'idCard',    'Mon Identité'],
    ['demandes', 'clipboard', 'Mes Demandes'],
    ['services', 'folder',    'Services'],
  ];

  return (
    <div id="page-citoyen" className="page active">
      <div className="container">
        {/* Onglets principaux */}
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', borderBottom: '2px solid var(--border)' }}>
          {topTabs.map(([id, icon, label]) => {
            const active = tab === id;
            return (
              <button key={id} onClick={() => setTab(id)} style={{
                display: 'inline-flex', alignItems: 'center', gap: '0.4rem',
                padding: '0.6rem 1.2rem', border: 'none', background: 'none',
                fontWeight: active ? 700 : 600, fontSize: '0.88rem', cursor: 'pointer',
                color: active ? 'var(--primary)' : 'var(--muted)',
                borderBottom: active ? '3px solid var(--primary)' : '3px solid transparent',
                marginBottom: '-2px',
              }}><Icon name={icon} size={17} /> {label}</button>
            );
          })}
        </div>

        {tab === 'identite' && (
          <div className="citoyen-tab">
            <IdCard p={p} />
            <WalletPanel />
          </div>
        )}
        {tab === 'demandes' && <DemandesTab />}
        {tab === 'services' && <ServicesTab />}
      </div>
    </div>
  );
}

// ── Carte d'identité numérique ────────────────────────────────
function IdCard({ p }) {
  return (
    <div className="id-card">
      <div className="id-card-header">
        <div className="id-card-country">
          <span className="id-card-flag">🇬🇳</span>
          <div>
            <div className="id-card-title">République de Guinée</div>
            <div className="id-card-sub">Identité Numérique Souveraine</div>
          </div>
        </div>
        <div className="mosip-badge-card"><span className="mosip-dot"></span>Vérifié · MOSIP</div>
      </div>

      <div className="id-card-body">
        <div className="id-avatar"><Icon name="user" size={30} /></div>
        <div className="id-info">
          <div className="id-nom">{p.nom || '—'}</div>
          <div className="id-prenom">{p.prenom || '—'}</div>
          <div className="id-fields">
            <div>
              <div className="id-field-label">Téléphone</div>
              <div className="id-field-value">{p.telephone || '—'}</div>
            </div>
            <div>
              <div className="id-field-label">Email</div>
              <div className="id-field-value" style={{ fontSize: '0.72rem' }}>{p.email || '—'}</div>
            </div>
          </div>
        </div>
      </div>

      <div className="id-uin-section">
        <div>
          <div className="id-uin-label">Numéro d'Identité Unique (UIN)</div>
          <div className="id-uin-value">{formatUin(p.uin)}</div>
        </div>
        <div className="id-verified-seal">
          <div className="id-seal-icon"><Icon name="shield" size={26} /></div>
          <div className="id-seal-text">Identité<br />certifiée</div>
        </div>
      </div>
    </div>
  );
}

// ── Onglet Mes Demandes ───────────────────────────────────────
function DemandesTab() {
  const { demandes } = useCitoyen();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [dlId, setDlId] = useState(null);

  const telecharger = async (d) => {
    setDlId(d.id);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(Demandes.documentUrl(d.id), { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) {
        let msg = 'Erreur lors du téléchargement';
        try { const err = await res.json(); msg = err.message || msg; } catch { /* ignore */ }
        showToast('error', msg); return;
      }
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = d.document_final?.nom_original || 'document.pdf';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);
      showToast('success', '✅ Téléchargement démarré');
    } catch {
      showToast('error', 'Erreur réseau — vérifiez votre connexion');
    } finally { setDlId(null); }
  };

  return (
    <div className="citoyen-tab">
      <div className="card" style={{ marginBottom: '1rem' }}>
        <div className="card-title"><Icon name="clipboard" size={18} /> Mes demandes</div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>N° Suivi</th><th>Service</th><th>Statut</th><th>Soumis le</th><th>Traité le</th><th>Document</th></tr></thead>
            <tbody>
              {demandes.length === 0 ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--muted)', padding: '2.5rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '0.5rem', color: 'var(--border)' }}><Icon name="inbox" size={32} /></div>
                  Aucune demande pour le moment.<br />
                  <span style={{ fontSize: '0.82rem' }}>Consultez le catalogue de services pour commencer.</span>
                </td></tr>
              ) : demandes.map((d) => (
                <tr key={d.id}>
                  <td><code style={{ fontSize: '0.78rem', color: 'var(--primary)' }}>{d.numero_suivi}</code></td>
                  <td style={{ fontSize: '0.88rem' }}>{d.service}</td>
                  <td><Badge statut={d.statut} /></td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>{formatDate(d.date_soumission)}</td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>{d.date_traitement ? formatDate(d.date_traitement) : '—'}</td>
                  <td>
                    {d.statut === 'VALIDE' && d.document_final && (
                      <button className="btn btn-success btn-sm" disabled={dlId === d.id} onClick={() => telecharger(d)}>
                        {dlId === d.id ? '…' : <><Icon name="download" size={15} /> Télécharger</>}
                      </button>
                    )}
                    {d.statut === 'VALIDE' && !d.document_final && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.78rem', color: 'var(--success)', fontWeight: 600 }}><Icon name="building" size={15} /> Retrait au guichet</span>
                    )}
                    {d.statut === 'REJETE' && (
                      <button className="btn btn-outline btn-sm" onClick={() => navigate(`/citoyen/service/${d.service_code || ''}`)}><Icon name="refresh" size={15} /> Nouvelle demande</button>
                    )}
                    {d.statut !== 'VALIDE' && d.statut !== 'REJETE' && '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ── Onglet Services (catalogue) ───────────────────────────────
function ServicesTab() {
  const { catalogue } = useCitoyen();
  const navigate = useNavigate();

  return (
    <div className="citoyen-tab">
      <div className="card">
        <div className="card-title"><Icon name="folder" size={18} /> Choisissez un service administratif</div>
        <div className="services-grid">
          {catalogue.length === 0 ? (
            <p style={{ color: 'var(--muted)' }}>Chargement du catalogue…</p>
          ) : catalogue.map((s) => (
            <div className="service-card" key={s.code} onClick={() => navigate(`/citoyen/service/${s.code}`)}>
              <div className="service-icon" style={{ color: 'var(--primary)' }}><ServiceIcon code={s.code} /></div>
              <div className="service-name">{s.libelle}</div>
              <div className="service-ministry">{s.ministere}</div>
              <div className="service-delay">Délai : {s.delai_traitement} j · {s.cout || 'Gratuit'}</div>
            {/* {s.vues ? <div style={{ fontSize: '0.75rem', color: 'var(--muted)', marginTop: '0.3rem' }}>👁 {s.vues} consultations</div> : null} */}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
