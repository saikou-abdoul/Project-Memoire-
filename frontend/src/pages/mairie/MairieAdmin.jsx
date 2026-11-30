// ══════════════════════════════════════════════════════════════
// L'ADMINISTRATEUR DE LA MAIRIE — les comptes et les événements
//
// Il n'instruit ni ne signe : il ouvre et ferme les comptes, et il regarde
// ce que la file d'événements n'a pas pu remettre au guichet.
// ══════════════════════════════════════════════════════════════
import { useCallback, useEffect, useState } from 'react';
import { Mairie } from '../../api/mairie';
import Icon from '../../components/Icon';
import { useToast } from '../../context/ToastContext';
import { useSessionMairie } from './MairieApp';
import { ROLES, dateHeure } from './libelles';

const VIDE = { prenom: '', nom: '', email: '', role: 'AGENT_ETAT_CIVIL', fonction: '', password: '' };

export function MairieAgents() {
  const { agent: moi } = useSessionMairie();
  const { showToast } = useToast();
  const [agents, setAgents] = useState(null);
  const [nouveau, setNouveau] = useState(VIDE);
  const [enCours, setEnCours] = useState(false);

  const charger = useCallback(async () => {
    const { ok, data } = await Mairie.agents();
    if (ok) setAgents(data.agents); else showToast('error', data.message);
  }, [showToast]);
  useEffect(() => { charger(); }, [charger]);

  const creer = async (e) => {
    e.preventDefault();
    setEnCours(true);
    const { ok, data } = await Mairie.creerAgent(nouveau);
    setEnCours(false);
    if (!ok) { showToast('error', data.message); return; }
    showToast('success', `Compte créé : ${data.agent.email}`);
    setNouveau(VIDE);
    charger();
  };

  const basculer = async (a) => {
    const { ok, data } = await Mairie.basculerAgent(a.id);
    if (!ok) { showToast('error', data.message); return; }
    showToast('success', `${a.prenom || ''} ${a.nom} : compte ${data.agent.actif ? 'réactivé' : 'désactivé'}`);
    charger();
  };

  const champ = (k) => ({ value: nouveau[k], onChange: (e) => setNouveau({ ...nouveau, [k]: e.target.value }) });

  return (
    <>
      <div className="mairie-titre">
        <div>
          <h1>Agents et officiers</h1>
          <p>Un compte désactivé perd l'accès immédiatement, pas à l'expiration de sa session. Les comptes de la
             mairie sont distincts de ceux du guichet.</p>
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
                    <td>{a.prenom} {a.nom}{a.fonction && <div className="mairie-motif">{a.fonction}</div>}</td>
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
          {nouveau.role === 'OFFICIER_ETAT_CIVIL' && (
            <div className="form-group">
              <label htmlFor="n-fonction">Fonction (imprimée sur les actes)</label>
              <input id="n-fonction" placeholder="Maire, Maire adjoint…" {...champ('fonction')} />
            </div>
          )}
          <div className="form-group">
            <label htmlFor="n-mdp">Mot de passe provisoire</label>
            <input id="n-mdp" type="password" autoComplete="new-password" minLength={12} required {...champ('password')} />
          </div>
        </div>
        <p className="mairie-note">Douze caractères au moins : un officier signe des actes d'état civil.</p>
        <button className="btn btn-primary mairie-btn" disabled={enCours}>Créer le compte</button>
      </form>
    </>
  );
}

export function MairieEvenements() {
  const { showToast } = useToast();
  const [evenements, setEvenements] = useState(null);

  const charger = useCallback(async () => {
    const { ok, data } = await Mairie.abandonnes();
    if (ok) setEvenements(data.evenements); else showToast('error', data.message);
  }, [showToast]);
  useEffect(() => { charger(); }, [charger]);

  const relancer = async (e) => {
    const { ok, data } = await Mairie.relancer(e.id);
    if (!ok) { showToast('error', data.message); return; }
    showToast('success', `Événement ${e.type} relancé - remise au guichet en cours`);
    charger();
  };

  return (
    <>
      <div className="mairie-titre">
        <div>
          <h1>Événements abandonnés</h1>
          <p>Ce que le guichet a refusé définitivement un acte qu'il a jugé invalide, par exemple ou n'a jamais
             acquitté après trente essais. Ils bloquent la suite de leur dossier. Corrigez la cause, puis relancez :
             l'événement repart tel quel, et le guichet reconnaîtra s'il l'avait déjà reçu.</p>
        </div>
      </div>
      <section className="card mairie-carte-table">
        {evenements === null ? <div className="mairie-vide"><div className="spinner" /></div>
          : evenements.length === 0 ? (
            <div className="mairie-vide"><Icon name="check" size={28} /><p>Aucun événement abandonné : tout a été remis au guichet.</p></div>
          ) : (
            <div className="table-wrap">
              <table className="mairie-table">
                <thead><tr><th>Dossier</th><th>Événement</th><th>Essais</th><th>Dernière erreur</th><th>Abandonné le</th><th /></tr></thead>
                <tbody>
                  {evenements.map((e) => (
                    <tr key={e.id}>
                      <td className="mono">{e.reference_guichet}</td>
                      <td>{e.type}</td>
                      <td>{e.tentatives}</td>
                      <td className="mairie-erreur">{e.derniere_erreur}</td>
                      <td>{dateHeure(e.abandonne_le)}</td>
                      <td><button className="btn btn-sm btn-primary" onClick={() => relancer(e)}>Relancer</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </section>
    </>
  );
}
