import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Demandes, PreInscriptions } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/helpers';
import Badge from '../../components/Badge';
import Modal from '../../components/Modal';
import Icon from '../../components/Icon';
import DemandeDetailModal from './DemandeDetailModal';

export default function AgentPage() {
  const { user, role } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [stats, setStats] = useState(null);
  const [demandes, setDemandes] = useState([]);
  const [filtre, setFiltre] = useState('');
  const [badgePreinsc, setBadgePreinsc] = useState(0);

  const [detailId, setDetailId] = useState(null);
  const [validId, setValidId] = useState(null);
  const [rejetId, setRejetId] = useState(null);

  const loadStats = useCallback(async () => {
    const { ok, data } = await Demandes.statistiquesDetails();
    if (ok) setStats(data);
  }, []);

  const loadDemandes = useCallback(async (statut = '') => {
    const { ok, data } = await Demandes.lister(statut ? `statut=${statut}` : '');
    setDemandes(ok && data.demandes ? data.demandes : []);
  }, []);

  const loadBadge = useCallback(async () => {
    const { ok, data } = await PreInscriptions.lister('EN_ATTENTE');
    if (ok) setBadgePreinsc(data.preInscriptions?.length || 0);
  }, []);

  useEffect(() => {
    loadStats();
    loadDemandes();
    if (role === 'ADMIN') loadBadge();
  }, [loadStats, loadDemandes, loadBadge, role]);

  const refresh = () => { loadStats(); loadDemandes(filtre); if (role === 'ADMIN') loadBadge(); };

  const onFiltre = (v) => { setFiltre(v); loadDemandes(v); };

  const g = stats?.global || {};
  const total = parseInt(g.total) || 1;

  return (
    <div id="page-agent" className="page active">
      <div className="container">
        {/* En-tête */}
        <div className="card" style={{ marginBottom: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.8rem' }}>
            <div>
              <h2 style={{ color: 'var(--primary)', marginBottom: '0.2rem', fontSize: '1.2rem' }}>
                Bonjour, {user ? `${user.prenom || ''} ${user.nom || user.email || ''}`.trim() : 'Agent'}
                <span style={{ fontSize: '0.72rem', background: 'var(--primary-light)', color: '#fff', padding: '0.2rem 0.6rem', borderRadius: 4, marginLeft: '0.5rem', verticalAlign: 'middle' }}>{role}</span>
              </h2>
              {user?.ministere && <p style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', color: 'var(--muted)', fontSize: '0.88rem' }}><Icon name="landmark" size={15} /> {user.ministere}</p>}
            </div>
            <button className="btn btn-outline btn-sm" onClick={refresh}><Icon name="refresh" size={15} /> Actualiser</button>
            <button className="btn btn-outline btn-sm" onClick={() => navigate('/agent/verification')}>
              <Icon name="shield" size={15} /> Vérifier une identité
            </button>
            {role === 'ADMIN' && (
              <>
                <button className="btn btn-primary btn-sm" onClick={() => navigate('/admin/agents')}><Icon name="users" size={15} /> Gérer les agents</button>
                <button className="btn btn-outline btn-sm" onClick={() => navigate('/admin/preinscriptions')}>
                  <Icon name="sparkles" size={15} /> Pré-inscriptions {badgePreinsc > 0 && <span style={{ background: 'var(--danger)', color: '#fff', borderRadius: 10, padding: '0.1rem 0.4rem', fontSize: '0.7rem', marginLeft: '0.3rem' }}>{badgePreinsc}</span>}
                </button>
              </>
            )}
          </div>
        </div>

        {/* KPIs */}
        <div className="kpi-grid">
          <div className="kpi-card total">
            <div className="kpi-value">{g.total ?? '—'}</div>
            <div className="kpi-label">Total demandes</div>
            {g.delai_moyen_heures && <div className="kpi-delai">Délai moyen : {g.delai_moyen_heures}h</div>}
            <div className="kpi-icon"><Icon name="clipboard" size={24} /></div>
          </div>
          <div className="kpi-card attente"><div className="kpi-value">{g.en_attente ?? '—'}</div><div className="kpi-label">En attente</div><div className="kpi-icon"><Icon name="history" size={24} /></div></div>
          <div className="kpi-card cours"><div className="kpi-value">{g.en_cours ?? '—'}</div><div className="kpi-label">En cours</div><div className="kpi-icon"><Icon name="refresh" size={24} /></div></div>
          <div className="kpi-card valide"><div className="kpi-value">{g.valide ?? '—'}</div><div className="kpi-label">Validées</div><div className="kpi-icon"><Icon name="check" size={24} /></div></div>
          <div className="kpi-card rejete"><div className="kpi-value">{g.rejete ?? '—'}</div><div className="kpi-label">Rejetées</div><div className="kpi-icon"><Icon name="x" size={24} /></div></div>
        </div>

        {/* Graphiques */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
          <div className="card" style={{ marginBottom: 0 }}>
            <div className="card-title"><Icon name="barChart" size={18} /> Par service</div>
            <div className="service-bars">
              {stats?.parService?.length ? stats.parService.map((s, i) => {
                const pct = Math.round((parseInt(s.total) / total) * 100);
                return (
                  <div className="service-bar-row" key={i}>
                    <span className="service-bar-label" title={s.service}>{s.service}</span>
                    <div className="service-bar-track"><div className="service-bar-fill" style={{ width: `${pct}%` }}></div></div>
                    <span className="service-bar-count">{s.total}</span>
                  </div>
                );
              }) : <p style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>Aucune donnée</p>}
            </div>
          </div>

          <div className="card" style={{ marginBottom: 0 }}>
            <div className="card-title"><Icon name="calendar" size={18} /> Soumissions 7 derniers jours</div>
            <div className="chart-7j">
              {stats?.parJour?.length ? (() => {
                const maxVal = Math.max(...stats.parJour.map((j) => parseInt(j.total)), 1);
                return stats.parJour.map((j, i) => {
                  const h = Math.max(Math.round((parseInt(j.total) / maxVal) * 100), 4);
                  const day = new Date(j.jour).toLocaleDateString('fr-GN', { weekday: 'short' });
                  return (
                    <div className="chart-bar-wrap" key={i}>
                      <span className="chart-val">{j.total}</span>
                      <div className="chart-bar" style={{ height: `${h}%` }} title={`${j.jour} : ${j.total} demandes`}></div>
                      <span className="chart-label">{day}</span>
                    </div>
                  );
                });
              })() : <p style={{ color: 'var(--muted)', fontSize: '0.82rem', padding: '1rem' }}>Aucune activité cette semaine</p>}
            </div>
          </div>
        </div>

        {/* Tableau des demandes */}
        <div className="card">
          <div className="card-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}><Icon name="inbox" size={18} /> Demandes</span>
            <select value={filtre} onChange={(e) => onFiltre(e.target.value)}
              style={{ padding: '0.4rem 0.7rem', border: '1.5px solid var(--border)', borderRadius: 6, fontSize: '0.82rem' }}>
              <option value="">Toutes</option>
              <option value="EN_ATTENTE">⏳ En attente</option>
              <option value="EN_COURS">🔄 En cours</option>
              <option value="VALIDE">✅ Validées</option>
              <option value="REJETE">❌ Rejetées</option>
            </select>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>N° Suivi</th><th>Citoyen</th><th>Service</th><th>Statut</th><th>Soumis le</th><th>Actions rapides</th></tr></thead>
              <tbody>
                {demandes.length === 0 ? (
                  <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--muted)', padding: '2.5rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '0.5rem', color: 'var(--border)' }}><Icon name="inbox" size={32} /></div>
                    Aucune demande{filtre ? ' avec ce statut' : ''}
                  </td></tr>
                ) : demandes.map((d) => {
                  const traitable = d.statut === 'EN_ATTENTE' || d.statut === 'EN_COURS';
                  const hasFichiers = d.metadata?.fichiers?.length > 0;
                  return (
                    <tr className="demande-row" key={d.id} onClick={() => setDetailId(d.id)}>
                      <td><code style={{ fontSize: '0.78rem', color: 'var(--primary)' }}>{d.numero_suivi}</code> {hasFichiers && <span title="Contient des fichiers" style={{ color: 'var(--muted)', verticalAlign: 'middle' }}><Icon name="paperclip" size={13} /></span>}</td>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{d.nom} {d.prenom}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>{d.telephone || ''}</div>
                      </td>
                      <td style={{ fontSize: '0.85rem' }}>{d.service}</td>
                      <td><Badge statut={d.statut} /></td>
                      <td style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>{formatDate(d.date_soumission)}</td>
                      <td onClick={(e) => e.stopPropagation()}>
                        {traitable ? (
                          <div style={{ display: 'flex', gap: '0.4rem' }}>
                            <button className="btn btn-success btn-sm" title="Valider" onClick={() => setValidId(d.id)}><Icon name="check" size={15} /></button>
                            <button className="btn btn-danger btn-sm" title="Rejeter" onClick={() => setRejetId(d.id)}><Icon name="x" size={15} /></button>
                            <button className="btn btn-outline btn-sm" title="Voir" onClick={() => setDetailId(d.id)}><Icon name="eye" size={15} /></button>
                          </div>
                        ) : (
                          <button className="btn btn-outline btn-sm" onClick={() => setDetailId(d.id)}><Icon name="eye" size={15} /> Voir</button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {detailId && (
        <DemandeDetailModal id={detailId} onClose={() => setDetailId(null)}
          onValider={(id) => setValidId(id)} onRejeter={(id) => setRejetId(id)} />
      )}

      {validId && (
        <ValidationModal id={validId} onClose={() => setValidId(null)}
          onDone={(msg) => { setValidId(null); showToast('success', msg); refresh(); }} />
      )}

      {rejetId && (
        <RejetModal id={rejetId} onClose={() => setRejetId(null)}
          onDone={() => { setRejetId(null); showToast('error', 'Demande rejetée'); refresh(); }} />
      )}
    </div>
  );
}

// ── Modal validation avec upload optionnel ────────────────────
function ValidationModal({ id, onClose, onDone }) {
  const { showToast } = useToast();
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);

  const confirmer = async () => {
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('action', 'VALIDER');
      if (file) fd.append('document_final', file, file.name);
      const result = await Demandes.traiterAvecDoc(id, fd);
      if (result.ok) {
        const docDispo = !!result.data.demande?.document_final;
        onDone(docDispo
          ? 'Demande validée — document disponible pour le citoyen'
          : 'Demande validée — le citoyen sera invité à retirer son document au guichet');
      } else {
        showToast('error', result.data.message);
      }
    } finally { setBusy(false); }
  };

  return (
    <Modal open onClose={onClose} maxWidth={460}>
      <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--success)' }}><Icon name="check" size={18} /> Valider la demande</div>
      <div className="notice notice-info" style={{ marginBottom: '1rem' }}>
        <div className="notice-icon"><Icon name="lightbulb" size={20} /></div>
        <div>
          <div className="notice-title">Document officiel</div>
          <div className="notice-body">
            Pour les documents <strong>numériques</strong> (attestation, certificat), joignez le PDF signé.<br />
            Pour les documents <strong>physiques</strong> (CNI, passeport), laissez vide.
          </div>
        </div>
      </div>

      <div className="upload-zone" style={file ? { borderColor: 'var(--success)' } : {}} onClick={() => document.getElementById('valid-doc-input').click()}>
        <input type="file" id="valid-doc-input" accept=".pdf" style={{ display: 'none' }} onChange={(e) => setFile(e.target.files?.[0] || null)} />
        <div className="upload-placeholder">
          {file ? (
            <>
              <span style={{ color: 'var(--success)' }}><Icon name="scroll" size={22} /></span>
              <span style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--success)' }}>{file.name}</span>
              <span style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>{(file.size / 1024).toFixed(0)} Ko — Cliquez pour changer</span>
            </>
          ) : (
            <>
              <span style={{ color: 'var(--muted)' }}><Icon name="scroll" size={24} /></span>
              <span style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>Cliquez pour joindre le document officiel (PDF)</span>
              <span style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>Optionnel pour les documents physiques</span>
            </>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', gap: '0.8rem', justifyContent: 'flex-end', marginTop: '1.2rem' }}>
        <button className="btn btn-outline" onClick={onClose} disabled={busy}>Annuler</button>
        <button className="btn btn-success" onClick={confirmer} disabled={busy}>{busy ? 'Validation…' : <><Icon name="check" size={15} /> Confirmer la validation</>}</button>
      </div>
    </Modal>
  );
}

// ── Modal rejet ───────────────────────────────────────────────
function RejetModal({ id, onClose, onDone }) {
  const { showToast } = useToast();
  const [motif, setMotif] = useState('');

  const confirmer = async () => {
    if (!motif.trim()) { showToast('error', 'Veuillez saisir un motif de rejet'); return; }
    const { ok, data } = await Demandes.traiter(id, 'REJETER', motif.trim());
    if (ok) onDone();
    else showToast('error', data.message);
  };

  return (
    <Modal open onClose={onClose} maxWidth={420}>
      <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}><Icon name="x" size={18} /> Motif de rejet</div>
      <div className="form-group">
        <label>Expliquez le motif du rejet *</label>
        <textarea rows={4} placeholder="Ex : Document manquant, informations incorrectes…" style={{ resize: 'vertical' }}
          value={motif} onChange={(e) => setMotif(e.target.value)} />
      </div>
      <div style={{ display: 'flex', gap: '0.8rem', justifyContent: 'flex-end' }}>
        <button className="btn btn-outline" onClick={onClose}>Annuler</button>
        <button className="btn btn-danger" onClick={confirmer}>Confirmer le rejet</button>
      </div>
    </Modal>
  );
}
