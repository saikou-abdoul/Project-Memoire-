// ══════════════════════════════════════════════════════════════
// LES ACTES DÉLIVRÉS — et leur révocation
//
// Un acte délivré est chez le citoyen ; la mairie ne peut pas le reprendre.
// Elle peut publier qu'il ne vaut plus : un bit dans SA liste de
// révocation, que tout vérificateur lit. Le geste est réversible — rien
// n'est détruit — et il exige un motif dans les deux sens.
//
// Deux familles : les actes signés par la mairie, et ceux que le guichet
// avait signés en son nom avant que la clé ne soit déplacée — la mairie est
// désormais seule à pouvoir les révoquer.
// ══════════════════════════════════════════════════════════════
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Mairie } from '../../api/mairie';
import Icon from '../../components/Icon';
import Modal from '../../components/Modal';
import { useToast } from '../../context/ToastContext';
import { useSessionMairie } from './MairieApp';
import { dateHeure } from './libelles';

function Etat({ statut }) {
  return statut === 'REVOQUE'
    ? <span className="mairie-statut s-rejete">Révoqué</span>
    : <span className="mairie-statut s-delivre">Valide</span>;
}

export default function MairieActes() {
  const { agent } = useSessionMairie();
  const { showToast } = useToast();
  const officier = agent.role === 'OFFICIER_ETAT_CIVIL';
  const [vue, setVue] = useState(null);
  const [cible, setCible] = useState(null);   // { libelle, revoque, faire }
  const [motif, setMotif] = useState('');
  const [enCours, setEnCours] = useState(false);

  const charger = useCallback(async () => {
    const { ok, data } = await Mairie.actes();
    if (ok) setVue(data); else showToast('error', data.message);
  }, [showToast]);
  useEffect(() => { charger(); }, [charger]);

  const executer = async () => {
    setEnCours(true);
    const { ok, data } = await cible.faire(motif.trim());
    setEnCours(false);
    if (!ok) { showToast('error', data.message || 'Refusé'); return; }
    showToast('success', `Acte ${cible.revoque ? 'rétabli' : 'révoqué'} - liste de révocation mise à jour`);
    setCible(null); setMotif('');
    charger();
  };

  const bouton = (libelle, revoque, faire) => officier && (
    <button className={`btn btn-sm ${revoque ? 'btn-outline' : 'btn-danger'}`}
            onClick={() => { setMotif(''); setCible({ libelle, revoque, faire }); }}>
      {revoque ? 'Rétablir' : 'Révoquer'}
    </button>
  );

  if (!vue) return <div className="mairie-vide"><div className="spinner" /></div>;

  return (
    <>
      <div className="mairie-titre">
        <div>
          <h1>Actes délivrés</h1>
          <p>La liste de révocation de la mairie est publique, signée par la mairie, et relue par tout vérificateur
             Inji Verify compris. Une révocation y apparaît immédiatement.</p>
        </div>
      </div>

      <section className="card mairie-carte-table">
        <h2 className="mairie-h2-table"><Icon name="award" size={17} /> Signés par la mairie</h2>
        {vue.actes.length === 0 ? <div className="mairie-vide"><p>Aucun acte signé pour l'instant.</p></div> : (
          <div className="table-wrap">
            <table className="mairie-table">
              <thead><tr><th>Dossier</th><th>Position</th><th>Établi par</th><th>Signé par</th><th>Signé le</th><th>État</th><th /></tr></thead>
              <tbody>
                {vue.actes.map((a) => (
                  <tr key={a.id}>
                    <td className="mono"><Link to={`/mairie/dossiers/${a.dossier_id || ''}`} onClick={(e) => !a.dossier_id && e.preventDefault()}>{a.reference_guichet}</Link></td>
                    <td className="mono">{a.index_statut}</td>
                    <td>{a.etabli_par}</td>
                    <td>{a.signe_par}</td>
                    <td>{dateHeure(a.delivre_le)}</td>
                    <td><Etat statut={a.statut} />{a.motif_revocation && <div className="mairie-motif">{a.motif_revocation}</div>}</td>
                    <td>{bouton(`l'acte du dossier ${a.reference_guichet}`, a.statut === 'REVOQUE',
                      (m) => (a.statut === 'REVOQUE' ? Mairie.retablir(a.id, m) : Mairie.revoquer(a.id, m)))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card mairie-carte-table">
        <h2 className="mairie-h2-table"><Icon name="history" size={17} /> Signés par le guichet avant le déplacement de la clé</h2>
        <p className="mairie-note marge">Repris sans leur contenu ni nom, ni UIN : une position et un état suffisent à les révoquer.</p>
        <div className="table-wrap">
          <table className="mairie-table">
            <thead><tr><th>Identifiant au guichet</th><th>Position</th><th>Délivré le</th><th>État</th><th /></tr></thead>
            <tbody>
              {vue.actes_repris.map((a) => (
                <tr key={a.index_statut}>
                  <td className="mono petit">{a.credential_id}</td>
                  <td className="mono">{a.index_statut}</td>
                  <td>{dateHeure(a.delivre_le)}</td>
                  <td><Etat statut={a.statut} />{a.motif_revocation && <div className="mairie-motif">{a.motif_revocation}</div>}</td>
                  <td>{bouton(`l'acte en position ${a.index_statut}`, a.statut === 'REVOQUE',
                    (m) => (a.statut === 'REVOQUE' ? Mairie.retablirRepris(a.index_statut, m) : Mairie.revoquerRepris(a.index_statut, m)))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {!officier && <p className="mairie-note">La révocation est réservée aux officiers de l'état civil.</p>}

      <Modal open={!!cible} onClose={() => !enCours && setCible(null)} maxWidth={520}>
        {cible && (
          <div className="mairie-dialogue">
            <h2>{cible.revoque ? 'Rétablir' : 'Révoquer'} {cible.libelle}</h2>
            <p>{cible.revoque
              ? 'L\'acte redeviendra valide pour tout vérificateur. Revenir sur une décision se justifie autant que la prendre.'
              : 'L\'acte reste chez son détenteur, mais tout vérificateur le verra révoqué. Le motif est inscrit et transmis au guichet.'}</p>
            <textarea rows={3} value={motif} onChange={(e) => setMotif(e.target.value)} maxLength={500} autoFocus
                      placeholder="Motif (5 caractères au moins)" />
            <div className="mairie-boutons droite">
              <button className="btn btn-outline" onClick={() => setCible(null)} disabled={enCours}>Annuler</button>
              <button className={`btn ${cible.revoque ? 'btn-primary' : 'btn-danger'}`}
                      disabled={enCours || motif.trim().length < 5} onClick={executer}>
                {cible.revoque ? 'Rétablir' : 'Révoquer'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
