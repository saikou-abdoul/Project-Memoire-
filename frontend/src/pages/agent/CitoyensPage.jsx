import { useEffect, useState, useCallback } from 'react';
import { Citoyens } from '../../api';
import { useToast } from '../../context/ToastContext';
import Icon from '../../components/Icon';
import { KpiCard, PanelHeader } from '../../components/TableauDeBord';

// Gestion de l'ACCÈS au portail, pas de l'identité : le compte se crée
// de lui-même à la première connexion (OTP, biométrie ou e-Signet), et
// l'UIN en reste la clé — rien à créer ni à modifier ici, seulement à
// activer ou désactiver un accès déjà existant.
//
// Affichée dans la coquille de l'administration (AgentPage, section
// « citoyens ») : même bandeau, mêmes cartes, même tableau que le
// tableau de bord.
export default function CitoyensPage() {
  const { showToast } = useToast();
  const [citoyens, setCitoyens] = useState([]);
  const [tous, setTous] = useState(null);
  const [recherche, setRecherche] = useState('');
  const [fActif, setFActif] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (recherche.trim()) params.set('uin', recherche.trim());
    if (fActif) params.set('actif', fActif);
    const { ok, data } = await Citoyens.lister(params.toString());
    setCitoyens(ok && data.citoyens ? data.citoyens : []);
    setLoading(false);
  }, [recherche, fActif]);

  // Les chiffres du bandeau portent sur tous les comptes, quel que soit
  // le filtre du tableau.
  const loadTotaux = useCallback(async () => {
    const { ok, data } = await Citoyens.lister('');
    setTous(ok && data.citoyens ? data.citoyens : []);
  }, []);

  // La recherche part après une courte pause de frappe, pas à chaque touche
  useEffect(() => {
    const t = setTimeout(load, recherche ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, recherche]);
  useEffect(() => { loadTotaux(); }, [loadTotaux]);

  const actualiser = () => { load(); loadTotaux(); };

  const toggleStatut = async (c) => {
    const action = c.actif ? 'désactiver' : 'réactiver';
    if (!confirm(`Confirmer : ${action} l'accès au guichet de ${c.prenom} ${c.nom} (UIN ${c.uin}) ?`)) return;
    const { ok, data } = await Citoyens.toggleStatut(c.uin);
    if (ok) { showToast(c.actif ? 'error' : 'success', data.message); actualiser(); }
    else showToast('error', data.message);
  };

  const actifs = tous ? tous.filter((c) => c.actif).length : null;
  const filtre = recherche.trim() || fActif;

  return (
    <>
      <section className="agent-welcome">
        <div>
          <div className="agent-eyebrow">ADMINISTRATION DU GUICHET</div>
          <h1>Comptes citoyens</h1>
          <p>Accès au portail uniquement : l'identité reste celle du registre national.</p>
        </div>
        <button className="agent-refresh-button" onClick={actualiser} disabled={loading}>
          <Icon name="refresh" size={16} />
          {loading ? 'Actualisation…' : 'Actualiser'}
        </button>
      </section>

      <section className="agent-kpi-grid">
        <KpiCard label="Comptes" value={tous ? tous.length : '-'} icon="users" color="blue"
                 description="Créés à la première connexion" />
        <KpiCard label="Actifs" value={actifs ?? '-'} icon="checkCircle" color="green"
                 description="Peuvent se connecter" />
        <KpiCard label="Désactivés" value={tous ? tous.length - actifs : '-'} icon="lock" color="red"
                 description="Accès au portail suspendu" />
      </section>

      <section className="agent-panel demandes-panel">
        <div className="demandes-header">
          <PanelHeader
            icon="users"
            title="Liste des comptes"
            subtitle={`${citoyens.length} compte${citoyens.length > 1 ? 's' : ''} affiché${citoyens.length > 1 ? 's' : ''}`}
          />
          <div className="demandes-filter cit-admin-filtres">
            <input
              type="search"
              placeholder="Rechercher par UIN…"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              aria-label="Rechercher par UIN"
            />
            <select value={fActif} onChange={(e) => setFActif(e.target.value)} aria-label="Filtrer par état">
              <option value="">Tous les comptes</option>
              <option value="true">Actifs</option>
              <option value="false">Désactivés</option>
            </select>
          </div>
        </div>

        <div className="agent-table-wrap">
          <table className="agent-table">
            <thead>
              <tr>
                <th>UIN</th>
                <th>CITOYEN</th>
                <th>CONTACT</th>
                <th>STATUT</th>
                <th>PREMIÈRE CONNEXION</th>
                <th>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {citoyens.length === 0 ? (
                <tr>
                  <td colSpan={6} className="table-empty">
                    <Icon name="users" size={40} />
                    <strong>{loading ? 'Chargement…' : 'Aucun compte'}</strong>
                    {!loading && (
                      <span>{filtre ? 'Aucun compte ne correspond à cette recherche.' : 'Les comptes apparaissent à la première connexion des citoyens.'}</span>
                    )}
                  </td>
                </tr>
              ) : citoyens.map((c) => (
                <tr key={c.id}>
                  <td className="mono">{c.uin}</td>
                  <td><strong>{c.prenom} {c.nom}</strong></td>
                  <td>{c.email || c.telephone || '-'}</td>
                  <td>{c.actif
                    ? <span className="badge badge-valide"><Icon name="check" size={13} /> Actif</span>
                    : <span className="badge badge-rejete"><Icon name="x" size={13} /> Désactivé</span>}
                  </td>
                  <td>{c.created_at ? new Date(c.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'}</td>
                  <td>
                    <button className={`btn btn-sm ${c.actif ? 'btn-danger' : 'btn-outline'}`} onClick={() => toggleStatut(c)}>
                      {c.actif ? <><Icon name="x" size={14} /> Désactiver</> : <><Icon name="check" size={14} /> Réactiver</>}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
