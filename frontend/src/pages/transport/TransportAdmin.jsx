// ══════════════════════════════════════════════════════════════
// L'ADMINISTRATEUR DU CENTRE SIGPC — les comptes
//
// Même écran que l'administrateur de la mairie (MairieAdmin.jsx) : il
// n'instruit ni ne signe, il ouvre et ferme les comptes du centre.
// ══════════════════════════════════════════════════════════════
import { useCallback, useEffect, useState } from 'react';
import { Transport } from '../../api/transport';
import Icon from '../../components/Icon';
import { useToast } from '../../context/ToastContext';
import { useSessionTransport } from './TransportApp';
import { ROLES, dateHeure } from './libelles';

const VIDE = { prenom: '', nom: '', email: '', role: 'AGENT_SIGPC', password: '' };

export default function TransportAgents() {
  const { agent: moi } = useSessionTransport();
  const { showToast } = useToast();
  const [agents, setAgents] = useState(null);
  const [nouveau, setNouveau] = useState(VIDE);
  const [enCours, setEnCours] = useState(false);

  const charger = useCallback(async () => {
    const { ok, data } = await Transport.agents();
    if (ok) setAgents(data.agents); else showToast('error', data.message);
  }, [showToast]);
  useEffect(() => { charger(); }, [charger]);

  const creer = async (e) => {
    e.preventDefault();
    setEnCours(true);
    const { ok, data } = await Transport.creerAgent(nouveau);
    setEnCours(false);
    if (!ok) { showToast('error', data.message); return; }
    showToast('success', `Compte créé : ${data.agent.email}`);
    setNouveau(VIDE);
    charger();
  };

  const basculer = async (a) => {
    const { ok, data } = await Transport.basculerAgent(a.id);
    if (!ok) { showToast('error', data.message); return; }
    showToast('success', `${a.prenom || ''} ${a.nom} : compte ${data.agent.actif ? 'réactivé' : 'désactivé'}`);
    charger();
  };

  const champ = (k) => ({ value: nouveau[k], onChange: (e) => setNouveau({ ...nouveau, [k]: e.target.value }) });

  return (
    <>
      <div className="mairie-titre">
        <div>
          <h1>Agents et directeurs</h1>
          <p>Un compte désactivé perd l'accès immédiatement, pas à l'expiration de sa session. Les comptes du
             centre SIGPC sont distincts de ceux du guichet et de la mairie.</p>
        </div>
      </div>

      <section className="card mairie-carte-table">
        {agents === null ? <div className="mairie-vide"><div className="spinner" /></div> : (
          <div className="table-wrap">
            <table className="mairie-table">
              <thead><tr><th>Nom</th><th>Adresse</th><th>Rôle</th><th>Dernière connexion</th><th>État</th><th /></tr></thead>
              <tbody>
                {agents.map((a) => (
                  <tr key={a.id} className={a.actif ? '' : 'inactif'}>
                    <td>{a.prenom} {a.nom}</td>
                    <td>{a.email}</td>
                    <td>{ROLES[a.role]}</td>
                    <td>{dateHeure(a.derniere_connexion)}</td>
                    <td>{a.actif ? <span className="mairie-statut s-delivre">Actif</span> : <span className="mairie-statut s-rejete">Désactivé</span>}</td>
                    <td>{a.id !== moi.id && (
                      <button className={`btn btn-sm ${a.actif ? 'btn-danger' : 'btn-outline'}`} onClick={() => basculer(a)}>
                        {a.actif ? 'Désactiver' : 'Réactiver'}
                      </button>)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <form className="card mairie-carte mairie-formulaire" onSubmit={creer}>
        <h2><Icon name="user" size={17} /> Nouveau compte</h2>
        <div className="mairie-champs">
          <div className="form-group"><label htmlFor="n-prenom">Prénom</label><input id="n-prenom" {...champ('prenom')} /></div>
          <div className="form-group"><label htmlFor="n-nom">Nom</label><input id="n-nom" required {...champ('nom')} /></div>
          <div className="form-group"><label htmlFor="n-email">Adresse</label><input id="n-email" type="email" required {...champ('email')} /></div>
          <div className="form-group">
            <label htmlFor="n-role">Rôle</label>
            <select id="n-role" {...champ('role')}>
              {Object.entries(ROLES).map(([code, libelle]) => <option key={code} value={code}>{libelle}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="n-mdp">Mot de passe provisoire</label>
            <input id="n-mdp" type="password" autoComplete="new-password" minLength={12} required {...champ('password')} />
          </div>
        </div>
        <p className="mairie-note">Douze caractères au moins : le directeur signe des permis de conduire.</p>
        <button className="btn btn-primary mairie-btn" disabled={enCours}>Créer le compte</button>
      </form>
    </>
  );
}
