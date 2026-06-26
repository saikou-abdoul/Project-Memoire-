import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Agents } from '../../api';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/helpers';
import Modal from '../../components/Modal';
import Icon from '../../components/Icon';

const MINISTERES = [
  'Ministère de la Justice', "Ministère de l'Intérieur",
  'Ministère des Affaires Étrangères', 'Ministère des Transports', 'Mairie',
];

export default function AgentsPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [agents, setAgents] = useState([]);
  const [fMinistere, setFMinistere] = useState('');
  const [fActif, setFActif] = useState('');
  const [creating, setCreating] = useState(false);
  const [tempPassword, setTempPassword] = useState(null); // { password, label }

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (fMinistere) params.set('ministere', fMinistere);
    if (fActif) params.set('actif', fActif);
    const { ok, data } = await Agents.lister(params.toString());
    setAgents(ok && data.agents ? data.agents : []);
  }, [fMinistere, fActif]);

  useEffect(() => { load(); }, [load]);

  const toggleStatut = async (a) => {
    const { ok, data } = await Agents.toggleStatut(a.id);
    if (ok) { showToast(a.actif ? 'error' : 'success', data.message); load(); }
    else showToast('error', data.message);
  };

  const resetPassword = async (a) => {
    if (!confirm(`Réinitialiser le mot de passe de ${a.prenom} ${a.nom} ?`)) return;
    const { ok, data } = await Agents.resetPassword(a.id);
    if (ok) setTempPassword({ password: data.tempPassword, label: `Agent : ${a.prenom} ${a.nom}` });
    else showToast('error', data.message);
  };

  return (
    <div id="page-agents" className="page active">
      <div className="container">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.8rem' }}>
          <div>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--primary)', fontSize: '1.2rem' }}><Icon name="users" size={20} /> Gestion des agents</h2>
            <p style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>Créer et gérer les comptes des agents administratifs</p>
          </div>
          <div style={{ display: 'flex', gap: '0.6rem' }}>
            <button className="btn btn-outline btn-sm" onClick={load}><Icon name="refresh" size={15} /> Actualiser</button>
            <button className="btn btn-primary" onClick={() => setCreating(true)}>+ Nouvel agent</button>
            <button className="btn btn-outline btn-sm" onClick={() => navigate('/admin')}><Icon name="arrowLeft" size={15} /> Tableau de bord</button>
          </div>
        </div>

        <div className="card" style={{ padding: '1rem', marginBottom: '1rem' }}>
          <div style={{ display: 'flex', gap: '0.8rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <select value={fMinistere} onChange={(e) => setFMinistere(e.target.value)}
              style={{ padding: '0.4rem 0.7rem', border: '1.5px solid var(--border)', borderRadius: 6, fontSize: '0.85rem', flex: 1, minWidth: 200 }}>
              <option value="">Tous les ministères</option>
              {MINISTERES.map((m) => <option key={m}>{m}</option>)}
            </select>
            <select value={fActif} onChange={(e) => setFActif(e.target.value)}
              style={{ padding: '0.4rem 0.7rem', border: '1.5px solid var(--border)', borderRadius: 6, fontSize: '0.85rem' }}>
              <option value="">Tous (actifs + inactifs)</option>
              <option value="true">✅ Actifs seulement</option>
              <option value="false">🚫 Inactifs seulement</option>
            </select>
          </div>
        </div>

        <div className="card">
          <div className="table-wrap">
            <table>
              <thead><tr><th>Nom & Prénom</th><th>Email</th><th>Ministère</th><th>Statut</th><th>Créé le</th><th>Actions</th></tr></thead>
              <tbody>
                {agents.length === 0 ? (
                  <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--muted)', padding: '2rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '0.5rem', color: 'var(--border)' }}><Icon name="users" size={32} /></div>Aucun agent trouvé
                  </td></tr>
                ) : agents.map((a) => (
                  <tr key={a.id}>
                    <td><div style={{ fontWeight: 600 }}>{a.prenom} {a.nom}</div></td>
                    <td style={{ fontSize: '0.85rem' }}>{a.email}</td>
                    <td style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>{a.ministere || '—'}</td>
                    <td>{a.actif ? <span className="badge badge-valide"><Icon name="check" size={13} /> Actif</span> : <span className="badge badge-rejete"><Icon name="x" size={13} /> Inactif</span>}</td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>{formatDate(a.created_at).split(' ')[0]}</td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <button className="btn btn-outline btn-sm" onClick={() => toggleStatut(a)}>{a.actif ? <><Icon name="x" size={14} /> Désactiver</> : <><Icon name="check" size={14} /> Activer</>}</button>
                        <button className="btn btn-outline btn-sm" onClick={() => resetPassword(a)}><Icon name="key" size={14} /> Réinit. MDP</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <Modal open={creating} onClose={() => setCreating(false)} maxWidth={500} zIndex={1500}>
        {creating && <CreerAgentForm onClose={() => setCreating(false)}
          onCreated={(password, label) => { setCreating(false); setTempPassword({ password, label }); load(); showToast('success', '✅ Compte agent créé'); }}
          showToast={showToast} />}
      </Modal>

      <Modal open={!!tempPassword} onClose={() => setTempPassword(null)} maxWidth={420} zIndex={2000}>
        {tempPassword && (
          <div style={{ textAlign: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '0.5rem', color: 'var(--primary)' }}><Icon name="key" size={40} /></div>
            <div className="card-title">Mot de passe temporaire</div>
            <p style={{ color: 'var(--muted)', fontSize: '0.88rem', marginBottom: '1rem' }}>
              Communiquez ce mot de passe à l'agent. Il doit le changer à sa première connexion.
            </p>
            <div style={{ background: 'var(--accent)', border: '2px dashed var(--primary-light)', borderRadius: 10, padding: '1rem', marginBottom: '1rem' }}>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, letterSpacing: '0.2rem', color: 'var(--primary)', fontFamily: 'monospace' }}>{tempPassword.password}</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--muted)', marginTop: '0.3rem' }}>{tempPassword.label}</div>
            </div>
            <button className="btn btn-primary" style={{ width: '100%' }} onClick={() => {
              navigator.clipboard.writeText(tempPassword.password).then(() => { showToast('success', '📋 Mot de passe copié'); setTempPassword(null); });
            }}><Icon name="copy" size={15} /> Copier</button>
            <button className="btn btn-outline" style={{ width: '100%', marginTop: '0.5rem' }} onClick={() => setTempPassword(null)}>Fermer</button>
          </div>
        )}
      </Modal>
    </div>
  );
}

function CreerAgentForm({ onClose, onCreated, showToast }) {
  const [form, setForm] = useState({ prenom: '', nom: '', email: '', ministere: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const generer = () => {
    const chars = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#';
    const mdp = Array.from({ length: 10 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    setForm({ ...form, password: mdp });
  };

  const creer = async () => {
    if (!form.prenom || !form.nom || !form.email || !form.ministere || !form.password) {
      setError('Tous les champs sont obligatoires'); return;
    }
    setBusy(true); setError('');
    try {
      const { ok, data } = await Agents.creer(form);
      if (!ok) throw new Error(data.message);
      onCreated(form.password, `Compte : ${form.email}`);
    } catch (err) {
      setError(err.message);
    } finally { setBusy(false); }
  };

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.2rem' }}>
        <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: 0 }}><Icon name="user" size={18} /> Nouveau compte agent</div>
        <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted)', display: 'flex' }}><Icon name="x" size={20} /></button>
      </div>

      {error && <div className="alert alert-error show">{error}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.8rem' }}>
        <div className="form-group"><label>Prénom <span style={{ color: 'var(--danger)' }}>*</span></label><input type="text" placeholder="Mamadou" value={form.prenom} onChange={set('prenom')} /></div>
        <div className="form-group"><label>Nom <span style={{ color: 'var(--danger)' }}>*</span></label><input type="text" placeholder="DIALLO" value={form.nom} onChange={set('nom')} /></div>
      </div>
      <div className="form-group"><label>Email professionnel <span style={{ color: 'var(--danger)' }}>*</span></label><input type="email" placeholder="agent@guichet.gov.gn" value={form.email} onChange={set('email')} /></div>
      <div className="form-group">
        <label>Ministère / Service <span style={{ color: 'var(--danger)' }}>*</span></label>
        <select value={form.ministere} onChange={set('ministere')}>
          <option value="">-- Sélectionner --</option>
          {MINISTERES.map((m) => <option key={m}>{m}</option>)}
        </select>
      </div>
      <div className="form-group">
        <label>Mot de passe temporaire <span style={{ color: 'var(--danger)' }}>*</span></label>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <input type="text" placeholder="Min. 8 caractères" style={{ flex: 1 }} value={form.password} onChange={set('password')} />
          <button onClick={generer} className="btn btn-outline btn-sm" style={{ whiteSpace: 'nowrap' }}><Icon name="dice" size={14} /> Générer</button>
        </div>
        <p style={{ fontSize: '0.75rem', color: 'var(--muted)', marginTop: '0.3rem' }}>À communiquer à l'agent lors de sa première connexion</p>
      </div>
      <div style={{ display: 'flex', gap: '0.8rem', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
        <button className="btn btn-outline" onClick={onClose} disabled={busy}>Annuler</button>
        <button className="btn btn-primary" onClick={creer} disabled={busy}>{busy ? 'Création…' : 'Créer le compte'}</button>
      </div>
    </>
  );
}
