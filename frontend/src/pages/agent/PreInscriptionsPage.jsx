import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { PreInscriptions } from '../../api';
import { useToast } from '../../context/ToastContext';
import { formatDate, formatUin } from '../../utils/helpers';
import Modal from '../../components/Modal';
import Icon from '../../components/Icon';

const STATUT_BADGE = {
  EN_ATTENTE: ['badge-attente', 'history', 'En attente'],
  VALIDE:     ['badge-valide', 'check', 'Validée'],
  REJETE:     ['badge-rejete', 'x', 'Rejetée'],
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
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--primary)', fontSize: '1.2rem' }}><Icon name="sparkles" size={20} /> Pré-inscriptions citoyens</h2>
            <p style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>Dossiers soumis par les nouveaux citoyens - validation et assignation de l'UIN</p>
          </div>
          <div style={{ display: 'flex', gap: '0.6rem' }}>
            <select value={filtre} onChange={(e) => onFiltre(e.target.value)}
              style={{ padding: '0.4rem 0.7rem', border: '1.5px solid var(--border)', borderRadius: 6, fontSize: '0.85rem' }}>
              <option value="">Toutes</option>
              <option value="EN_ATTENTE">⏳ En attente</option>
              <option value="VALIDE">✅ Validées</option>
              <option value="REJETE">❌ Rejetées</option>
            </select>
            <button className="btn btn-outline btn-sm" onClick={() => load(filtre)}><Icon name="refresh" size={15} /> Actualiser</button>
            <button className="btn btn-outline btn-sm" onClick={() => navigate('/admin')}><Icon name="arrowLeft" size={15} /> Tableau de bord</button>
          </div>
        </div>

        <div className="card">
          <div className="table-wrap">
            <table>
              <thead><tr><th>Nom & Prénom</th><th>Date naissance</th><th>Téléphone</th><th>Statut</th><th>Soumis le</th><th>Identifiant</th><th>Actions</th></tr></thead>
              <tbody>
                {liste.length === 0 ? (
                  <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--muted)', padding: '2.5rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '0.5rem', color: 'var(--border)' }}><Icon name="sparkles" size={32} /></div>Aucune pré-inscription
                  </td></tr>
                ) : liste.map((p) => {
                  const [cls, bIcon, label] = STATUT_BADGE[p.statut] || ['', 'history', p.statut];
                  return (
                    <tr key={p.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{p.prenom} {p.nom}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>{p.sexe} · {p.lieu_naissance}</div>
                      </td>
                      <td style={{ fontSize: '0.85rem' }}>{new Date(p.date_naissance).toLocaleDateString('fr-GN')}</td>
                      <td style={{ fontSize: '0.85rem' }}>{p.telephone}</td>
                      <td><span className={`badge ${cls}`}><Icon name={bIcon} size={13} /> {label}</span></td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>{formatDate(p.created_at).split(' ')[0]}</td>
                      <td style={{ fontFamily: 'monospace', fontSize: '0.82rem', color: 'var(--primary)', fontWeight: 700 }}>
                        {p.uin_assigne ? p.uin_assigne.match(/.{1,4}/g).join(' ') : '-'}
                      </td>
                      <td>
                        {p.statut === 'EN_ATTENTE' ? (
                          <div style={{ display: 'flex', gap: '0.4rem' }}>
                            <button className="btn btn-success btn-sm" onClick={() => setValider({ id: p.id, nom: `${p.prenom} ${p.nom}`, telephone: p.telephone })}><Icon name="check" size={14} /> Valider</button>
                            <button className="btn btn-danger btn-sm" onClick={() => setRejeter(p.id)}><Icon name="x" size={14} /> Rejeter</button>
                          </div>
                        ) : '-'}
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
          onValidated={(uin, nom) => { setValider(null); setUinAssigne({ uin, nom }); load(filtre); showToast('success', `Dossier validé - UIN : ${uin}`); }}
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
      <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--success)' }}><Icon name="check" size={18} /> Valider la pré-inscription</div>
      <div style={{ background: 'var(--accent)', borderRadius: 8, padding: '1rem', marginBottom: '1rem', fontSize: '0.88rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, marginBottom: '0.3rem' }}><Icon name="user" size={16} /> {data.nom}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--muted)' }}><Icon name="phone" size={15} /> {data.telephone}</div>
      </div>
      <div className="notice notice-info" style={{ marginBottom: '1rem' }}>
        <div className="notice-icon"><Icon name="key" size={20} /></div>
        <div>
          <div className="notice-title">Convocation au centre d'enrôlement</div>
          <div className="notice-body">Valider reconnaît le dossier recevable. L'identité sera établie au centre d'enrôlement, après capture biométrique et déduplication - c'est le registre national qui délivre l'identifiant, pas cette plateforme.</div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: '0.8rem', justifyContent: 'flex-end' }}>
        <button className="btn btn-outline" onClick={onClose} disabled={busy}>Annuler</button>
        <button className="btn btn-success" onClick={valider} disabled={busy}>{busy ? 'Validation…' : <><Icon name="check" size={15} /> Valider et convoquer</>}</button>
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
      <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--danger)' }}><Icon name="x" size={18} /> Rejeter la pré-inscription</div>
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

function UinAssigneContenu({ data, onClose }) {
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '0.5rem', color: 'var(--success)' }}><Icon name="party" size={40} /></div>
      <div className="card-title">Dossier recevable</div>
      <p style={{ color: 'var(--muted)', fontSize: '0.88rem', marginBottom: '1rem' }}>
        Convoquez le citoyen au centre d'enrôlement. Son identifiant national lui sera
        délivré après capture biométrique et déduplication.
      </p>
      <div style={{ background: 'linear-gradient(135deg,#033021,#087F58)', borderRadius: 12, padding: '1.2rem', marginBottom: '1rem' }}>
        <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '0.4rem' }}>Prochaine étape</div>
        <div style={{ color: '#E6F4EE', fontSize: '1.05rem', fontWeight: 700 }}>Enrôlement biométrique</div>
        <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.8rem', marginTop: '0.4rem' }}>{data.nom}</div>
      </div>
      <button className="btn btn-outline" style={{ width: '100%' }} onClick={onClose}>Fermer</button>
    </div>
  );
}
