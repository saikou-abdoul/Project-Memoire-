// La file de travail. Aucun nom n'y figure — et c'est normal : la base de
// la mairie n'en contient pas. Les noms sont lus au registre à l'ouverture
// d'un dossier, pas recopiés ici.
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Mairie } from '../../api/mairie';
import Icon from '../../components/Icon';
import { useSessionMairie } from './MairieApp';
import { CONTROLES, QUALITES, STATUTS, dateHeure } from './libelles';

// L'officier arrive sur ce qui l'attend : les dossiers à signer.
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

export default function MairieDossiers() {
  const navigate = useNavigate();
  const { agent } = useSessionMairie();
  // Le filtre peut venir d'une tuile du tableau de bord (?statut=…).
  const [parametres] = useSearchParams();
  const demande = parametres.get('statut');
  const [filtre, setFiltre] = useState(
    FILTRES.some(([code]) => code === demande) ? demande
      : agent.role === 'OFFICIER_ETAT_CIVIL' ? 'A_SIGNER' : 'RECU');
  const [dossiers, setDossiers] = useState(null);
  const [erreur, setErreur] = useState(null);

  useEffect(() => {
    let vivant = true;
    setDossiers(null);
    Mairie.dossiers(filtre).then(({ ok, data }) => {
      if (!vivant) return;
      if (ok) { setDossiers(data.dossiers); setErreur(null); } else setErreur(data.message);
    });
    return () => { vivant = false; };
  }, [filtre]);

  return (
    <>
      <div className="mairie-titre">
        <div>
          <h1>Dossiers transmis par le guichet</h1>
          <p>Copies d'actes déjà dressés et déclarations de naissance. Ouvrir un dossier contrôle la qualité du
             demandeur au registre (Code civil, art. 209) pour une copie, ou le délai légal (Code de l'Enfant,
             art. 103) pour une déclaration.</p>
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
                <tr><th>Référence</th><th>Type</th><th>Le demandeur est</th><th>Contrôle</th><th>État</th><th>Reçu le</th><th>Instruit par</th></tr>
              </thead>
              <tbody>
                {dossiers.map((d) => (
                  <tr key={d.id} tabIndex={0} onClick={() => navigate(`/mairie/dossiers/${d.id}`)}
                      onKeyDown={(e) => e.key === 'Enter' && navigate(`/mairie/dossiers/${d.id}`)}>
                    <td className="mono">{d.reference_guichet}</td>
                    <td>{d.type_document === 'DeclarationNaissance' ? 'Décl. naissance'
                      : d.type_document === 'DeclarationDeces' ? 'Décl. décès'
                      : d.type_document === 'DeclarationMariage' ? 'Décl. mariage'
                      : d.type_document === 'DeclarationResidence' ? 'Attest. résidence' : 'Copie'}</td>
                    <td>{d.type_document === 'DeclarationMariage'
                      ? (d.qualite_demandeur === 'EPOUX' ? 'Époux' : d.qualite_demandeur === 'EPOUSE' ? 'Épouse' : '-')
                      : ['DeclarationNaissance', 'DeclarationResidence'].includes(d.type_document) ? '-'
                      : QUALITES[d.qualite_demandeur] || d.qualite_demandeur}</td>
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
