import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { PreInscriptions } from '../../api';
import { useToast } from '../../context/ToastContext';
import { formatDate, formatUin } from '../../utils/helpers';
import Modal from '../../components/Modal';

const STATUT_BADGE = {
  EN_ATTENTE: ['badge-attente', '⏳ En attente'],
  VALIDE:     ['badge-valide', '✅ Validée'],
  REJETE:     ['badge-rejete', '❌ Rejetée'],
};

export default function PreInscriptionsPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [liste, setListe] = useState([]);
  const [filtre, setFiltre] = useState('');
  const [valider, setValider] = useState(null);   // { id, nom, telephone }
  const [rejeter, setRejeter] = useState(null);   // id
  const [uinAssigne, setUinAssigne] = useState(null); // { uin, nom }

  const load = useCallback(async (statut = '') => {
    const { ok, data } = await PreInscriptions.lister(statut);
    setListe(ok && data.preInscriptions ? data.preInscriptions : []);
  }, []);

  useEffect(() => { load(); }, [load]);
  const onFiltre = (v) => { setFiltre(v); load(v); };

  return (
    <div id="page-preinscriptions" className="page active">
      <div className="container">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.8rem' }}>
          <div>
            <h2 style={{ color: 'var(--primary)', fontSize: '1.2rem' }}>✨ Pré-inscriptions citoyens</h2>
            <p style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>Dossiers soumis par les nouveaux citoyens — validation et assignation de l'UIN</p>
          </div>
          <div style={{ display: 'flex', gap: '0.6rem' }}>
            <select value={filtre} onChange={(e) => onFiltre(e.target.value)}
              style={{ padding: '0.4rem 0.7rem', border: '1.5px solid var(--border)', borderRadius: 6, fontSize: '0.85rem' }}>
              <option value="">Toutes</option>
              <option value="EN_ATTENTE">⏳ En attente</option>
              <option value="VALIDE">✅ Validées</option>
              <option value="REJETE">❌ Rejetées</option>
            </select>
            <button className="btn btn-outline btn-sm" onClick={() => load(filtre)}>🔄 Actualiser</button>
            <button className="btn btn-outline btn-sm" onClick={() => navigate('/admin')}>← Tableau de bord</button>
          </div>
        </div>

        <div className="card">
          <div className="table-wrap">
            <table>
              <thead><tr><th>Nom & Prénom</th><th>Date naissance</th><th>Téléphone</th><th>Statut</th><th>Soumis le</th><th>UIN assigné</th><th>Actions</th></tr></thead>
              <tbody>
                {liste.length === 0 ? (
                  <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--muted)', padding: '2.5rem' }}>
                    <div style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>✨</div>Aucune pré-inscription
                  </td></tr>
                ) : liste.map((p) => {
                  const [cls, label] = STATUT_BADGE[p.statut] || ['', p.statut];
                  return (
                    <tr key={p.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{p.prenom} {p.nom}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>{p.sexe} · {p.lieu_naissance}</div>
                      </td>
                      <td style={{ fontSize: '0.85rem' }}>{new Date(p.date_naissance).toLocaleDateString('fr-GN')}</td>
                      <td style={{ fontSize: '0.85rem' }}>{p.telephone}</td>
                      <td><span className={`badge ${cls}`}>{label}</span></td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>{formatDate(p.created_at).split(' ')[0]}</td>
                      <td style={{ fontFamily: 'monospace', fontSize: '0.82rem', color: 'var(--primary)', fontWeight: 700 }}>
                        {p.uin_assigne ? p.uin_assigne.match(/.{1,4}/g).join(' ') : '—'}
                      </td>
                      <td>
                        {p.statut === 'EN_ATTENTE' ? (
                          <div style={{ display: 'flex', gap: '0.4rem' }}>
                            <button className="btn btn-success btn-sm" onClick={() => setValider({ id: p.id, nom: `${p.prenom} ${p.nom}`, telephone: p.telephone })}>✅ Valider</button>
                            <button className="btn btn-danger btn-sm" onClick={() => setRejeter(p.id)}>❌ Rejeter</button>
                          </div>
                        ) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modal validation */}
      <Modal open={!!valider} onClose={() => setValider(null)} maxWidth={480} zIndex={2000}>
        {valider && <ValiderContenu data={valider} onClose={() => setValider(null)}
          onValidated={(uin, nom) => { setValider(null); setUinAssigne({ uin, nom }); load(filtre); showToast('success', `✅ Dossier validé — UIN : ${uin}`); }}
          showToast={showToast} />}
      </Modal>

      {/* Modal rejet */}
      <Modal open={!!rejeter} onClose={() => setRejeter(null)} maxWidth={420} zIndex={2000}>
        {rejeter && <RejeterContenu id={rejeter} onClose={() => setRejeter(null)}
          onRejected={() => { setRejeter(null); load(filtre); showToast('error', 'Dossier rejeté'); }}
          showToast={showToast} />}
      </Modal>

      {/* Modal UIN assigné */}
      <Modal open={!!uinAssigne} onClose={() => setUinAssigne(null)} maxWidth={420} zIndex={3000}>
        {uinAssigne && <UinAssigneContenu data={uinAssigne} onClose={() => setUinAssigne(null)} showToast={showToast} />}
      </Modal>
    </div>
  );
}

function ValiderContenu({ data, onClose, onValidated, showToast }) {
  const [busy, setBusy] = useState(false);
  const valider = async () => {
    setBusy(true);
    try {
      const { ok, data: resp } = await PreInscriptions.traiter(data.id, 'VALIDER');
      if (!ok) throw new Error(resp.message);
      onValidated(resp.uin, `${resp.citoyen.prenom} ${resp.citoyen.nom}`);
    } catch (err) {
      showToast('error', err.message);
    } finally { setBusy(false); }
  };
  return (
    <>
      <div className="card-title" style={{ color: 'var(--success)' }}>✅ Valider la pré-inscription</div>
      <div style={{ background: 'var(--accent)', borderRadius: 8, padding: '1rem', marginBottom: '1rem', fontSize: '0.88rem' }}>
        <div style={{ fontWeight: 700, marginBottom: '0.3rem' }}>👤 {data.nom}</div>
        <div style={{ color: 'var(--muted)' }}>📱 {data.telephone}</div>
      </div>
      <div className="notice notice-info" style={{ marginBottom: '1rem' }}>
        <div className="notice-icon">🔑</div>
        <div>
          <div className="notice-title">Assignation d'un UIN</div>
          <div className="notice-body">Un UIN unique sera généré et le citoyen créé. Communiquez-lui son UIN par SMS pour qu'il puisse se connecter.</div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: '0.8rem', justifyContent: 'flex-end' }}>
        <button className="btn btn-outline" onClick={onClose} disabled={busy}>Annuler</button>
        <button className="btn btn-success" onClick={valider} disabled={busy}>{busy ? 'Validation…' : "✅ Valider et assigner l'UIN"}</button>
      </div>
    </>
  );
}

function RejeterContenu({ id, onClose, onRejected, showToast }) {
  const [motif, setMotif] = useState('');
  const rejeter = async () => {
    if (!motif.trim()) { showToast('error', 'Veuillez saisir un motif de rejet'); return; }
    const { ok, data } = await PreInscriptions.traiter(id, 'REJETER', motif.trim());
    if (ok) onRejected();
    else showToast('error', data.message);
  };
  return (
    <>
      <div className="card-title" style={{ color: 'var(--danger)' }}>❌ Rejeter la pré-inscription</div>
      <div className="form-group">
        <label>Motif du rejet *</label>
        <textarea rows={3} placeholder="Ex : Documents insuffisants, informations incorrectes…" value={motif} onChange={(e) => setMotif(e.target.value)} />
      </div>
      <div style={{ display: 'flex', gap: '0.8rem', justifyContent: 'flex-end' }}>
        <button className="btn btn-outline" onClick={onClose}>Annuler</button>
        <button className="btn btn-danger" onClick={rejeter}>Confirmer le rejet</button>
      </div>
    </>
  );
}

function UinAssigneContenu({ data, onClose, showToast }) {
  const copier = () => {
    navigator.clipboard.writeText(data.uin).then(() => {
      showToast('success', '📋 UIN copié dans le presse-papier');
      onClose();
    });
  };
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>🎉</div>
      <div className="card-title">UIN assigné avec succès !</div>
      <p style={{ color: 'var(--muted)', fontSize: '0.88rem', marginBottom: '1rem' }}>
        Communiquez cet UIN au citoyen par SMS. Il pourra l'utiliser pour se connecter.
      </p>
      <div style={{ background: 'linear-gradient(135deg,#0D2137,#1F4E79)', borderRadius: 12, padding: '1.2rem', marginBottom: '1rem' }}>
        <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '0.4rem' }}>Numéro d'Identité Unique (UIN)</div>
        <div style={{ color: '#90CAF9', fontFamily: 'monospace', fontSize: '1.4rem', fontWeight: 800, letterSpacing: '0.2rem' }}>{formatUin(data.uin)}</div>
        <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.8rem', marginTop: '0.4rem' }}>{data.nom}</div>
      </div>
      <button className="btn btn-primary" style={{ width: '100%' }} onClick={copier}>📋 Copier l'UIN</button>
      <button className="btn btn-outline" style={{ width: '100%', marginTop: '0.5rem' }} onClick={onClose}>Fermer</button>
    </div>
  );
}
