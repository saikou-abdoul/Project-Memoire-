// La file de travail du centre SIGPC. Un seul type de dossier (demande de
// permis de conduire), contrairement à la mairie : pas de colonne « type »
// ni « qualité » à distinguer.
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Transport } from '../../api/transport';
import Icon from '../../components/Icon';
import { CONTROLES, STATUTS, dateHeure } from './libelles';

const FILTRES = [
  ['RECU', 'Reçus'], ['EN_INSTRUCTION', 'En instruction'], ['A_SIGNER', 'À signer'],
  ['DELIVRE', 'Délivrés'], ['REJETE', 'Rejetés'], ['', 'Tous'],
];

export function StatutDossier({ statut }) {
  const [libelle, cls] = STATUTS[statut] || [statut, 'recu'];
  return <span className={`mairie-statut s-${cls}`}>{libelle}</span>;
}

export function Controle({ resultat }) {
  if (!resultat) return <span className="mairie-controle c-aucun">Non contrôlé</span>;
  const [libelle, cls] = CONTROLES[resultat] || [resultat, 'aucun'];
  return <span className={`mairie-controle c-${cls}`}>{libelle}</span>;
}

export default function TransportDossiers() {
  const navigate = useNavigate();
  const [parametres] = useSearchParams();
  const demande = parametres.get('statut');
  const [filtre, setFiltre] = useState(FILTRES.some(([code]) => code === demande) ? demande : 'RECU');
  const [dossiers, setDossiers] = useState(null);
  const [erreur, setErreur] = useState(null);

  useEffect(() => {
    let vivant = true;
    setDossiers(null);
    Transport.dossiers(filtre).then(({ ok, data }) => {
      if (!vivant) return;
      if (ok) { setDossiers(data.dossiers); setErreur(null); } else setErreur(data.message);
    });
    return () => { vivant = false; };
  }, [filtre]);

  return (
    <>
      <div className="mairie-titre">
        <div>
          <h1>Demandes de permis de conduire</h1>
          <p>Transmises par le guichet. Ouvrir un dossier contrôle l'identité au registre national
             (existence et âge légal) et le résultat de l'examen médical et théorique/pratique.</p>
        </div>
      </div>

      <div className="mairie-filtres" role="tablist">
        {FILTRES.map(([code, libelle]) => (
          <button key={code || 'tous'} role="tab" aria-selected={filtre === code}
                  className={filtre === code ? 'actif' : ''} onClick={() => setFiltre(code)}>
            {libelle}
          </button>
        ))}
      </div>

      {erreur && <div className="alert alert-error">{erreur}</div>}
      <div className="card mairie-carte-table">
        {dossiers === null ? (
          <div className="mairie-vide"><div className="spinner" /></div>
        ) : dossiers.length === 0 ? (
          <div className="mairie-vide"><Icon name="folder" size={28} /><p>Aucun dossier dans cette file.</p></div>
        ) : (
          <div className="table-wrap">
            <table className="mairie-table">
              <thead>
                <tr><th>Référence</th><th>Contrôle</th><th>État</th><th>Reçu le</th><th>Instruit par</th></tr>
              </thead>
              <tbody>
                {dossiers.map((d) => (
                  <tr key={d.id} tabIndex={0} onClick={() => navigate(`/transport/dossiers/${d.id}`)}
                      onKeyDown={(e) => e.key === 'Enter' && navigate(`/transport/dossiers/${d.id}`)}>
                    <td className="mono">{d.reference_guichet}</td>
                    <td><Controle resultat={d.controle_209} /></td>
                    <td><StatutDossier statut={d.statut} /></td>
                    <td>{dateHeure(d.recu_le)}</td>
                    <td>{d.instruit_par || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
