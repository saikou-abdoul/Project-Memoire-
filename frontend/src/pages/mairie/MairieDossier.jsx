// ══════════════════════════════════════════════════════════════
// UN DOSSIER — ce que l'agent instruit, ce que l'officier signe
//
// L'état civil affiché est LU AU REGISTRE à l'ouverture de la page ; il
// n'est pas en base à la mairie. Les boutons proposés dépendent de l'état
// du dossier, du rôle, et de QUI l'a instruit : l'officier qui a instruit un
// dossier ne voit pas de bouton « Signer », il voit pourquoi.
//
// Le serveur refuse de toute façon ce que l'écran ne propose pas : l'écran
// évite l'erreur, il ne tient pas lieu de contrôle.
// ══════════════════════════════════════════════════════════════
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Mairie } from '../../api/mairie';
import Icon from '../../components/Icon';
import Modal from '../../components/Modal';
import { useToast } from '../../context/ToastContext';
import { useSessionMairie } from './MairieApp';
import { Controle, StatutDossier } from './MairieDossiers';
import { ACTIONS, QUALITES, date, dateHeure, lien } from './libelles';

const ROLE_PARENT = { PERE: 'Père', MERE: 'Mère', DECLARANT: 'Déclarant' };
const nomComplet = (p) => (p ? [p.prenom, p.nom && String(p.nom).toUpperCase()].filter(Boolean).join(' ') : '-');

function Ligne({ libelle, children }) {
  return (
    <div className="mairie-ligne">
      <span>{libelle}</span>
      <strong>{children || '-'}</strong>
    </div>
  );
}

function Champ({ libelle, children }) {
  return (
    <div className="mairie-champ-lecture">
      <span>{libelle}</span>
      <strong>{children || '-'}</strong>
    </div>
  );
}

function EtatCivil({ registre, avertissement, uin }) {
  if (!registre) {
    return <div className="alert alert-error">{avertissement || 'État civil indisponible'}</div>;
  }
  const c = registre.concerne;
  if (!c) return <div className="alert alert-error">Aucune personne enrôlée sous l'UIN {uin}.</div>;
  const lieu = [c.lieu_naissance, c.sous_prefecture_naissance, c.prefecture_naissance, c.region_naissance]
    .filter(Boolean).filter((v, i, t) => t.indexOf(v) === i).join(', ');
  return (
    <>
      <Ligne libelle="Nom et prénom">{nomComplet(c)}</Ligne>
      <Ligne libelle="Sexe">{c.sexe}</Ligne>
      <Ligne libelle="Né(e) le">{c.date_naissance && `${date(c.date_naissance)}${c.heure_naissance ? ` à ${String(c.heure_naissance).slice(0, 5)}` : ''}`}</Ligne>
      <Ligne libelle="À">{lieu}</Ligne>
      <Ligne libelle="UIN">{<span className="mono">{uin}</span>}</Ligne>
      <Ligne libelle="Acte n°">{c.numero_acte}</Ligne>
      <Ligne libelle="Dressé le">{c.acte_dresse_le && `${date(c.acte_dresse_le)}${c.officier_etat_civil ? `, par ${c.officier_etat_civil}` : ''}`}</Ligne>

      <h3 className="mairie-sous-titre-carte">Filiation</h3>
      {c.filiation?.length ? (
        <table className="mairie-table compacte">
          <thead><tr><th>Qualité</th><th>Nom</th><th>Né(e) le</th><th>Profession</th><th>Relié au registre</th></tr></thead>
          <tbody>
            {c.filiation.map((f) => (
              <tr key={f.role}>
                <td>{ROLE_PARENT[f.role] || f.role}</td>
                <td>{nomComplet(f)}</td>
                <td>{f.date_naissance ? date(f.date_naissance) : '-'}</td>
                <td>{f.profession || '-'}</td>
                <td>{f.relie_au_registre
                  ? <span className="mairie-oui"><Icon name="check" size={13} /> oui</span>
                  : <span className="mairie-non" title="Parent décrit sans numéro d'identification : le lien ne peut pas être contrôlé au registre">non</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="mairie-note">Aucune filiation au registre : l'acte ne pourra pas être signé.</p>}
    </>
  );
}

// La déclaration de décès : la personne concernée est lue au registre comme
// pour une copie (EtatCivil, réutilisé) — elle existe déjà, encore ENROLE au
// moment de l'instruction. Ce que l'agent n'a nulle part ailleurs, ce sont
// les CIRCONSTANCES du décès, déclarées au guichet.
function DecesDeclare({ d }) {
  const { declaration: decl, hors_delai: horsDelai } = d;
  const jugement = decl?.jugement_tribunal;
  return (
    <>
      <Ligne libelle="Date et heure du décès">
        {decl?.date_deces && `${date(decl.date_deces)}${decl.heure_deces ? ` à ${decl.heure_deces}` : ''}`}
      </Ligne>
      <Ligne libelle="Lieu du décès">{decl?.lieu_deces}</Ligne>
      {horsDelai && (
        <div className="alert alert-warning">Déclaration hors délai (plus de trois jours après le décès,
          Code civil) : un jugement du tribunal compétent est exigé pour dresser l'acte.</div>
      )}
      {jugement && (
        <>
          <h3 className="mairie-sous-titre-carte">Jugement du tribunal</h3>
          <Ligne libelle="Numéro">{jugement.numero}</Ligne>
          <Ligne libelle="Tribunal">{jugement.tribunal}</Ligne>
          <Ligne libelle="Date">{jugement.date && date(jugement.date)}</Ligne>
        </>
      )}
    </>
  );
}

// Un conjoint se décrit par son identité propre — jamais sa filiation, qui
// n'a pas sa place sur un acte de mariage (Code civil).
function ConjointCivil({ c, role }) {
  if (!c) return <div className="alert alert-error">Aucune personne enrôlée pour {role}.</div>;
  const lieu = [c.lieu_naissance, c.sous_prefecture_naissance, c.prefecture_naissance, c.region_naissance]
    .filter(Boolean).filter((v, i, t) => t.indexOf(v) === i).join(', ');
  return (
    <>
      <Ligne libelle="Nom et prénom">{nomComplet(c)}</Ligne>
      <Ligne libelle="Sexe">{c.sexe}</Ligne>
      <Ligne libelle="Né(e) le">{c.date_naissance && `${date(c.date_naissance)}${c.heure_naissance ? ` à ${String(c.heure_naissance).slice(0, 5)}` : ''}`}</Ligne>
      <Ligne libelle="À">{lieu}</Ligne>
    </>
  );
}

const LIBELLE_REGIME = { MONOGAME: 'Monogamie', POLYGAME: 'Polygamie' };

// Le mariage lie deux identités déjà enrôlées — les DEUX sont lues au
// registre à égalité, contrairement à une copie (une personne concernée,
// un demandeur) ou un décès (le défunt, puis le déclarant en second plan).
function MariageDeclare({ registre, avertissement, d, uinEpoux, uinEpouse }) {
  if (!registre) return <div className="alert alert-error">{avertissement || 'État civil indisponible'}</div>;
  const decl = d.declaration || {};
  const epoux = decl.epoux || {};
  const epouse = decl.epouse || {};
  const temoin = (t) => {
    const nom = nomComplet(t);
    return t?.piece_identite ? `${nom} (${t.piece_identite})` : nom;
  };
  return (
    <>
      <div className="mairie-deux-colonnes">
        <div>
          <h3 className="mairie-sous-titre-carte">Époux</h3>
          <Ligne libelle="UIN">{<span className="mono">{uinEpoux}</span>}</Ligne>
          <ConjointCivil c={registre.epoux} role="l'époux" />
          <Ligne libelle="Profession">{epoux.profession}</Ligne>
          <Ligne libelle="Nationalité">{epoux.nationalite}</Ligne>
          <Ligne libelle="Domicile">{epoux.domicile}</Ligne>
        </div>
        <div>
          <h3 className="mairie-sous-titre-carte">Épouse</h3>
          <Ligne libelle="UIN">{<span className="mono">{uinEpouse}</span>}</Ligne>
          <ConjointCivil c={registre.epouse} role="l'épouse" />
          <Ligne libelle="Profession">{epouse.profession}</Ligne>
          <Ligne libelle="Nationalité">{epouse.nationalite}</Ligne>
          <Ligne libelle="Domicile">{epouse.domicile}</Ligne>
        </div>
      </div>
      <h3 className="mairie-sous-titre-carte">Mariage déclaré</h3>
      <Ligne libelle="Date du mariage">{decl.date_mariage && date(decl.date_mariage)}</Ligne>
      <Ligne libelle="Lieu du mariage">{decl.lieu_mariage}</Ligne>
      <Ligne libelle="Région / Préfecture">{[decl.region_mariage, decl.prefecture_mariage].filter(Boolean).join(' / ')}</Ligne>
      <Ligne libelle="Centre d'état civil">{decl.sous_prefecture_mariage}</Ligne>
      <Ligne libelle="Régime matrimonial">{LIBELLE_REGIME[decl.regime] || decl.regime}</Ligne>
      {decl.regime === 'POLYGAME' && (
        <Ligne libelle="Consentement polygame déclaré">{decl.consentement_polygame ? 'Oui' : 'Non'}</Ligne>
      )}
      {(decl.dot_especes || decl.dot_nature) && (
        <>
          <Ligne libelle="Dot - espèces">{decl.dot_especes}</Ligne>
          <Ligne libelle="Dot - nature">{decl.dot_nature}</Ligne>
        </>
      )}
      <Ligne libelle="Contrat de mariage">
        {decl.contrat_mariage === 'AVEC_CONTRAT' ? `Avec contrat${decl.notaire ? ` (reçu par ${decl.notaire})` : ''}` : 'Sans contrat'}
      </Ligne>
      {(decl.temoin_epoux?.nom || decl.temoin_epouse?.nom) && (
        <>
          <h3 className="mairie-sous-titre-carte">Témoins</h3>
          {decl.temoin_epoux?.nom && <Ligne libelle="Témoin de l'époux">{temoin(decl.temoin_epoux)}</Ligne>}
          {decl.temoin_epouse?.nom && <Ligne libelle="Témoin de l'épouse">{temoin(decl.temoin_epouse)}</Ligne>}
        </>
      )}
    </>
  );
}

// L'attestation de résidence : ce que le registre ne sait pas de la
// personne (profession, secteur, concession, motif) — l'identité et la
// filiation, elles, sont lues au registre comme pour les autres actes
// (EtatCivil, réutilisé).
function ResidenceDeclare({ d }) {
  const decl = d.declaration || {};
  return (
    <>
      <Ligne libelle="Profession">{decl.profession}</Ligne>
      <Ligne libelle="Secteur">{decl.secteur}</Ligne>
      <Ligne libelle="Concession">{decl.concession}</Ligne>
      <Ligne libelle="Motif">{decl.motif}</Ligne>
    </>
  );
}

function Controle209({ k }) {
  if (!k) {
    return <p className="mairie-note">Le contrôle est fait à l'ouverture de l'instruction.</p>;
  }
  return (
    <>
      <Controle resultat={k.resultat} />
      <p className="mairie-raison">{k.raison}</p>
      {k.lien && <Ligne libelle="Lien établi">{`${lien(k.lien)} (${k.degre === 1 ? '1er' : `${k.degre}e`} degré)`}</Ligne>}
      {k.piece_exigee && <Ligne libelle="Pièce à examiner">{k.piece_exigee}</Ligne>}
      <Ligne libelle="Contrôlé le">{dateHeure(k.controle_le)}</Ligne>
      <p className="mairie-note">Le système qualifie ; c'est l'agent qui décide.</p>
    </>
  );
}

// La déclaration de naissance (lot 8) : rien n'est lu au registre — l'enfant
// n'y existe pas encore —, tout vient de ce que le parent a déclaré au
// guichet. C'est exactement ce que l'acte reprendra à la signature.
function Declaration({ registre }) {
  if (!registre?.declaration) return <div className="alert alert-error">Déclaration indisponible</div>;
  const { enfant, pere, mere, declarant, jugement_suppletif: jugement } = registre.declaration;
  const lieu = [enfant.lieu_naissance, enfant.sous_prefecture_naissance, enfant.prefecture_naissance, enfant.region_naissance]
    .filter(Boolean).filter((v, i, t) => t.indexOf(v) === i).join(', ');
  return (
    <>
      <Ligne libelle="Nom et prénom">{nomComplet(enfant)}</Ligne>
      <Ligne libelle="Sexe">{enfant.sexe}</Ligne>
      <Ligne libelle="Né(e) le">{enfant.date_naissance && `${date(enfant.date_naissance)}${enfant.heure_naissance ? ` à ${enfant.heure_naissance}` : ''}`}</Ligne>
      <Ligne libelle="À">{lieu}</Ligne>

      {registre.hors_delai && (
        <div className="alert alert-warning">Déclaration hors délai (plus de deux mois après la naissance,
          Code de l'Enfant art. 103) : un jugement supplétif est exigé pour dresser l'acte.</div>
      )}
      {jugement && (
        <>
          <h3 className="mairie-sous-titre-carte">Jugement supplétif</h3>
          <Ligne libelle="Numéro">{jugement.numero}</Ligne>
          <Ligne libelle="Tribunal">{jugement.tribunal}</Ligne>
          <Ligne libelle="Date">{jugement.date && date(jugement.date)}</Ligne>
        </>
      )}

      <h3 className="mairie-sous-titre-carte">Filiation déclarée</h3>
      <table className="mairie-table compacte">
        <thead><tr><th>Qualité</th><th>Nom</th><th>Né(e) le</th><th>Nationalité</th><th>Profession</th></tr></thead>
        <tbody>
          {[['PERE', pere], ['MERE', mere], ['DECLARANT', declarant]].filter(([, p]) => p).map(([role, p]) => (
            <tr key={role}>
              <td>{ROLE_PARENT[role]}</td>
              <td>{nomComplet(p)}</td>
              <td>{p.date_naissance ? date(p.date_naissance) : '-'}</td>
              <td>{p.nationalite || '-'}</td>
              <td>{p.profession || (p.lien_parente ? `Lien : ${p.lien_parente}` : '-')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

export default function MairieDossier() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { agent } = useSessionMairie();
  const { showToast } = useToast();
  const [vue, setVue] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [enCours, setEnCours] = useState(false);
  // { type: 'transmettre' | 'rejeter' | 'renvoyer' | 'signer' }
  const [dialogue, setDialogue] = useState(null);
  const [texte, setTexte] = useState('');

  const charger = useCallback(async () => {
    const { ok, data } = await Mairie.dossier(id);
    if (ok) { setVue(data); setErreur(null); } else setErreur(data.message);
  }, [id]);
  useEffect(() => { charger(); }, [charger]);

  // Signé, l'acte est en chemin vers le guichet : on relit jusqu'à son
  // accusé de réception, plutôt que de laisser l'officier recharger.
  const statut = vue?.dossier?.statut;
  useEffect(() => {
    if (statut !== 'SIGNE') return undefined;
    const t = setTimeout(charger, 3000);
    return () => clearTimeout(t);
  }, [statut, vue, charger]);

  const agir = async (appel, succes) => {
    setEnCours(true);
    const { ok, data } = await appel();
    setEnCours(false);
    if (!ok) { showToast('error', data.message || 'Action refusée'); return; }
    showToast('success', succes);
    setDialogue(null); setTexte('');
    charger();
  };

  const ouvrirPiece = async (p) => {
    const r = await Mairie.piece(id, p.id);
    if (!r.ok) { showToast('error', r.message); return; }
    window.open(r.url, '_blank', 'noopener');
    charger();   // la consultation est au journal
  };

  if (erreur) return <div className="alert alert-error">{erreur} - <Link to="/mairie/dossiers">retour aux dossiers</Link></div>;
  if (!vue) return <div className="mairie-vide"><div className="spinner" /></div>;

  const { dossier: d, pieces, historique, registre, avertissement, acte, territoire } = vue;
  const k = d.controle_209;
  const estDeclarationNaissance = d.type_document === 'DeclarationNaissance';
  const estDeclarationDeces = d.type_document === 'DeclarationDeces';
  const estDeclarationMariage = d.type_document === 'DeclarationMariage';
  const estDeclarationResidence = d.type_document === 'DeclarationResidence';
  const estDeclaration = estDeclarationNaissance; // conservé : la naissance a sa propre forme d'affichage
  const [uinEpoux, uinEpouse] = d.qualite_demandeur === 'EPOUX'
    ? [d.uin_demandeur, d.uin_concerne] : [d.uin_concerne, d.uin_demandeur];
  const officier = agent.role === 'OFFICIER_ETAT_CIVIL';
  const instructeur = d.instruit_par === agent.id;
  const nomInstructeur = [...historique].reverse().find((h) => ['EN_INSTRUCTION', 'CONTROLE_209_REFAIT'].includes(h.action))?.agent;

  // ── Les gestes possibles, selon l'état et la personne ────────────────
  // `note` explique la situation (carte « Décision ») ; `boutons` va dans
  // la barre d'actions en bas de page, à côté de « Retour ».
  let note = null;
  let boutons = null;
  const boutonRejeter = (
    <button className="btn btn-danger" disabled={enCours} onClick={() => setDialogue({ type: 'rejeter' })}>
      <Icon name="x" size={15} /> Rejeter
    </button>
  );
  if (d.statut === 'RECU') {
    note = <p className="mairie-note">Ouvrir l'instruction lit l'état civil au registre et contrôle la qualité du demandeur.
      Le dossier vous sera attribué.</p>;
    boutons = (
      <button className="btn btn-primary mairie-btn" disabled={enCours}
              onClick={() => agir(() => Mairie.instruire(id), 'Instruction ouverte')}>
        <Icon name="folder" size={15} /> Ouvrir l'instruction
      </button>
    );
  } else if (d.statut === 'EN_INSTRUCTION') {
    if (instructeur) {
      note = k?.resultat === 'NON_FONDE'
        ? <div className="alert alert-error">Contrôle non fondé : ce dossier ne peut pas être transmis à la signature. Rejetez-le, avec un motif.</div>
        : <p className="mairie-note">Vous instruisez ce dossier. Transmettez-le pour signature une fois les pièces examinées.</p>;
      boutons = (
        <>
          <button className="btn btn-outline" disabled={enCours}
                  onClick={() => agir(() => Mairie.instruire(id), 'Contrôle refait')}>
            <Icon name="refresh" size={15} /> Refaire le contrôle
          </button>
          {boutonRejeter}
          {k?.resultat !== 'NON_FONDE' && (
            <button className="btn btn-primary mairie-btn" disabled={enCours}
                    onClick={() => (k?.resultat === 'A_VERIFIER'
                      ? setDialogue({ type: 'transmettre' })
                      : agir(() => Mairie.transmettre(id), 'Transmis pour signature'))}>
              <Icon name="check" size={15} /> Transmettre pour signature
            </button>
          )}
        </>
      );
    } else {
      note = <p className="mairie-note">En instruction par <strong>{nomInstructeur || 'un autre agent'}</strong> : lui seul peut le transmettre ou le rejeter.</p>;
    }
  } else if (d.statut === 'A_SIGNER') {
    if (!officier) {
      note = <p className="mairie-note">En attente de la signature d'un officier de l'état civil.</p>;
    } else {
      note = instructeur ? (
        <div className="alert alert-info">
          Vous avez instruit ce dossier : <strong>un autre officier doit le signer</strong>.
          Celui qui établit un acte n'est pas celui qui l'engage par sa signature.
        </div>
      ) : <p className="mairie-note">Relisez l'état civil et la filiation avant de signer : votre nom sera inscrit dans l'acte.</p>;
      boutons = (
        <>
          <button className="btn btn-outline" disabled={enCours} onClick={() => setDialogue({ type: 'renvoyer' })}>
            <Icon name="history" size={15} /> Renvoyer en instruction
          </button>
          {boutonRejeter}
          {!instructeur && (
            <button className="btn btn-primary mairie-btn"
                    disabled={enCours || (estDeclarationNaissance ? !registre?.declaration
                      : estDeclarationMariage ? !(registre?.epoux && registre?.epouse)
                      : estDeclarationResidence ? !registre?.demandeur
                      : !registre?.concerne)}
                    onClick={() => setDialogue({ type: 'signer' })}>
              <Icon name="award" size={15} /> Signer l'acte
            </button>
          )}
        </>
      );
    }
  } else if (d.statut === 'SIGNE') {
    note = <p className="mairie-note">Acte signé. Il est en cours de remise au guichet, qui le vérifiera avant de le remettre au citoyen.</p>;
  } else if (d.statut === 'DELIVRE') {
    note = <p className="mairie-note">Acte reçu et vérifié par le guichet. Le dossier est clos ; l'acte se révoque depuis « Actes délivrés ».</p>;
  } else if (d.statut === 'REJETE') {
    note = <p className="mairie-note">Dossier rejeté. Motif communiqué au citoyen : <strong>{d.motif_rejet}</strong></p>;
  }

  // ── Les dialogues ────────────────────────────────────────────────────
  const D = {
    transmettre: {
      titre: 'Transmettre pour signature',
      aide: `Le registre n'établit pas le lien. Indiquez ce que vous avez vérifié sur pièce (${k?.piece_exigee || 'pièce justificative'}). Cette phrase vous engage : elle est inscrite au journal.`,
      min: 10, bouton: 'Transmettre', cls: 'btn-primary',
      faire: () => Mairie.transmettre(id, texte.trim()), succes: 'Transmis pour signature',
    },
    rejeter: {
      titre: 'Rejeter le dossier',
      aide: 'Le motif est communiqué au citoyen par le guichet. Écrivez-le pour lui.',
      min: 5, bouton: 'Rejeter', cls: 'btn-danger',
      faire: () => Mairie.rejeter(id, texte.trim()), succes: 'Dossier rejeté',
    },
    renvoyer: {
      titre: 'Renvoyer en instruction',
      aide: 'Ce n\'est pas un rejet : le citoyen n\'a rien à refaire. Dites à l\'agent ce qui manque.',
      min: 5, bouton: 'Renvoyer', cls: 'btn-primary',
      faire: () => Mairie.renvoyer(id, texte.trim()), succes: 'Dossier renvoyé en instruction',
    },
  };
  const dl = dialogue && D[dialogue.type];
  const c = registre?.concerne;

  return (
    <>
      {/* La demande, en pleine largeur */}
      <section className="mairie-carte">
        <div className="mairie-carte-entete">
          <h2><Icon name="scroll" size={18} /> Service demandé</h2>
          <StatutDossier statut={d.statut} />
        </div>
        <div className="mairie-champs-lecture">
          <Champ libelle="Service">
            {estDeclarationNaissance ? 'Déclaration de naissance'
              : estDeclarationDeces ? 'Déclaration de décès'
                : estDeclarationMariage ? 'Déclaration de mariage'
                : estDeclarationResidence ? 'Attestation de résidence'
                : "Copie d'acte de naissance"}
          </Champ>
          <Champ libelle="Référence guichet"><span className="mono">{d.reference_guichet}</span></Champ>
          <Champ libelle="Reçu du guichet le">{dateHeure(d.recu_le)}</Champ>
          {!estDeclaration && !estDeclarationDeces && !estDeclarationMariage && !estDeclarationResidence
            && <Champ libelle="Copies demandées">{String(d.nb_copies)}</Champ>}
        </div>
      </section>

      <div className="mairie-grille">
        <section className="mairie-carte">
          <h2><Icon name="idCard" size={18} />
            {estDeclarationNaissance ? 'Enfant déclaré' : estDeclarationDeces ? 'Personne décédée'
              : estDeclarationMariage ? 'Les conjoints' : estDeclarationResidence ? 'Demandeur' : 'Personne concernée'}
            {!estDeclarationNaissance && <small>lu au registre national à l'instant</small>}</h2>
          {estDeclarationNaissance ? <Declaration registre={registre} />
            : estDeclarationMariage
              ? <MariageDeclare registre={registre} avertissement={avertissement} d={d} uinEpoux={uinEpoux} uinEpouse={uinEpouse} />
              : estDeclarationResidence
                ? <EtatCivil registre={{ concerne: registre?.demandeur }} avertissement={avertissement} uin={d.uin_demandeur} />
                : <EtatCivil registre={registre} avertissement={avertissement} uin={d.uin_concerne} />}
        </section>

        {estDeclarationDeces && (
          <section className="mairie-carte">
            <h2><Icon name="alert" size={18} /> Décès déclaré</h2>
            <DecesDeclare d={d} />
          </section>
        )}

        {estDeclarationResidence && (
          <section className="mairie-carte">
            <h2><Icon name="home" size={18} /> Résidence déclarée</h2>
            <ResidenceDeclare d={d} />
          </section>
        )}

        {!estDeclarationResidence && (
          <section className="mairie-carte">
            <h2><Icon name="user" size={18} /> Demandeur</h2>
            <Ligne libelle="UIN">{<span className="mono">{d.uin_demandeur}</span>}</Ligne>
            {estDeclarationNaissance ? (
              <Ligne libelle="Déclarant">{registre?.declaration?.declarant
                && `${nomComplet(registre.declaration.declarant)} (${registre.declaration.declarant.lien_parente})`}</Ligne>
            ) : estDeclarationMariage ? (
              <Ligne libelle="Rôle déclaré">
                {d.qualite_demandeur === 'EPOUX' ? 'Époux' : d.qualite_demandeur === 'EPOUSE' ? 'Épouse' : d.qualite_demandeur}
              </Ligne>
            ) : (
              <>
                <Ligne libelle="Nom et prénom">{registre?.demandeur ? nomComplet(registre.demandeur) : '-'}</Ligne>
                <Ligne libelle="Se déclare">{QUALITES[d.qualite_demandeur]}</Ligne>
                {!estDeclarationDeces && <Ligne libelle="Motif">{d.motif}</Ligne>}
              </>
            )}
          </section>
        )}

        <section className="mairie-carte">
          <h2><Icon name="paperclip" size={18} /> Pièces justificatives</h2>
          {pieces.length === 0 ? <p className="mairie-note">Aucune pièce.</p> : (
            <ul className="mairie-pieces">
              {pieces.map((p) => (
                <li key={p.id}>
                  <div>
                    <strong>{p.nom}</strong>
                    {p.type_mime && <span>{p.type_mime}</span>}
                  </div>
                  <button className="btn btn-sm btn-primary mairie-btn" onClick={() => ouvrirPiece(p)}>Voir</button>
                </li>
              ))}
            </ul>
          )}
          <p className="mairie-note">Chaque pièce est lue au guichet et rendue seulement si elle est identique à celle
            déposée (empreinte SHA-256). Chaque consultation est inscrite au journal.</p>
        </section>

        <section className="mairie-carte">
          <h2><Icon name="lock" size={18} />
            {estDeclarationNaissance ? 'Contrôle du délai légal'
              : estDeclarationMariage ? 'Contrôle des conditions du mariage'
              : estDeclarationResidence ? "Contrôle de l'identité"
              : "Contrôle de l'article 209"}</h2>
          <Controle209 k={k} />
        </section>

        {/* Le décès cumule les deux contrôles — qui déclare (art. 209,
            ci-dessus, sur le défunt) ET dans quel délai (trois jours) —
            gardés dans deux colonnes séparées (voir instruction.controller.js). */}
        {estDeclarationDeces && (
          <section className="mairie-carte">
            <h2><Icon name="lock" size={18} /> Contrôle du délai légal</h2>
            <Controle209 k={d.controle_delai} />
          </section>
        )}

        {/* Le ressort : la mairie ne délivre copie que des actes inscrits dans
            les registres de SES communes. L'écran le signale ; il ne bloque
            pas — c'est à l'agent d'en tirer la conséquence. */}
        {d.statut !== 'RECU' && (
          <section className="mairie-carte">
            <h2><Icon name="landmark" size={18} /> Ressort territorial</h2>
            {territoire ? (
              <>
                <span className={`mairie-controle ${territoire.dans_le_ressort ? 'c-confirme' : 'c-non-fonde'}`}>
                  {territoire.dans_le_ressort ? 'Acte inscrit dans le ressort de la mairie' : 'Acte hors du ressort de la mairie'}
                </span>
                <Ligne libelle="Commune de l'acte">{`${territoire.commune} (${territoire.type === 'RURALE' ? 'commune rurale' : 'commune urbaine'})`}</Ligne>
                <Ligne libelle="Préfecture · Région">{`${territoire.prefecture} · ${territoire.region}`}</Ligne>
                {!territoire.dans_le_ressort && (
                  <p className="mairie-note">Ce dossier relève de la mairie qui tient les registres de cette commune
                    {territoire.mairie ? ` (${territoire.mairie})` : ''} : il devrait être rejeté avec ce motif.</p>
                )}
              </>
            ) : (
              <p className="mairie-note">Commune de l'acte non déterminée : soit le dossier a été instruit avant la mise en
                place du référentiel, soit le lieu de naissance inscrit au registre ne correspond à aucune commune connue.
                « Refaire le contrôle » la recherche de nouveau.</p>
            )}
          </section>
        )}

        <section className="mairie-carte mairie-decision">
          <h2><Icon name="checkCircle" size={18} /> Décision</h2>
          {note}
        </section>

        {acte && (
          <section className="mairie-carte">
            <h2><Icon name="award" size={18} /> Acte signé</h2>
            <Ligne libelle="Établi par">{acte.etabli_par && `${nomComplet(acte.etabli_par)}, ${acte.etabli_par.qualite}`}</Ligne>
            <Ligne libelle="Délivré par">{acte.delivre_par && `${nomComplet(acte.delivre_par)}, ${acte.delivre_par.qualite}`}</Ligne>
            <Ligne libelle="Signé le">{dateHeure(acte.delivre_le)}</Ligne>
            <Ligne libelle="Position de révocation">{String(acte.index_statut)}</Ligne>
            <Ligne libelle="État">{acte.statut === 'REVOQUE' ? `Révoqué - ${acte.motif_revocation}` : 'Valide'}</Ligne>
            <Ligne libelle="Émetteur">{<span className="mono petit">{acte.emetteur}</span>}</Ligne>
          </section>
        )}

        <section className="mairie-carte mairie-carte-large">
          <h2><Icon name="history" size={18} /> Journal</h2>
          <ol className="mairie-journal">
            {historique.map((h, i) => (
              <li key={i}>
                <strong>{ACTIONS[h.action] || h.action}</strong>
                <span>{dateHeure(h.cree_le)}{h.agent ? ` - ${h.agent}` : ' - système'}</span>
                {h.commentaire && <em>{h.commentaire}</em>}
              </li>
            ))}
          </ol>
          <p className="mairie-note">Journal en insertion seule : la base refuse qu'une ligne soit modifiée ou effacée.</p>
        </section>
      </div>

      {/* Barre d'actions, en bas à droite */}
      <div className="mairie-barre-actions">
        <button className="btn btn-light" onClick={() => navigate('/mairie/dossiers')}>Retour</button>
        {boutons}
      </div>

      {/* Motif, justification ou renvoi */}
      <Modal open={!!dl} onClose={() => !enCours && setDialogue(null)} maxWidth={520}>
        {dl && (
          <div className="mairie-dialogue">
            <h2>{dl.titre}</h2>
            <p>{dl.aide}</p>
            <textarea rows={4} value={texte} onChange={(e) => setTexte(e.target.value)} maxLength={500} autoFocus />
            <div className="mairie-boutons droite">
              <button className="btn btn-outline" onClick={() => setDialogue(null)} disabled={enCours}>Annuler</button>
              <button className={`btn ${dl.cls}`} disabled={enCours || texte.trim().length < dl.min}
                      onClick={() => agir(dl.faire, dl.succes)}>{dl.bouton}</button>
            </div>
          </div>
        )}
      </Modal>

      {/* La signature : l'officier voit ce qu'il engage avant de l'engager. */}
      <Modal open={dialogue?.type === 'signer'} onClose={() => !enCours && setDialogue(null)} maxWidth={560}>
        {dialogue?.type === 'signer' && (estDeclaration ? registre?.declaration
          : estDeclarationMariage ? (registre?.epoux && registre?.epouse)
          : estDeclarationResidence ? registre?.demandeur : c) && (
          <div className="mairie-dialogue">
            {estDeclaration ? (
              <>
                <h2><Icon name="award" size={18} /> Dresser et signer l'acte de naissance</h2>
                <p>Vous allez dresser, au nom de la <strong>Mairie de Conakry</strong>, l'acte de naissance de :</p>
                <div className="mairie-apercu">
                  <Ligne libelle="Nom et prénom">{nomComplet(registre.declaration.enfant)}</Ligne>
                  <Ligne libelle="Né(e) le">{date(registre.declaration.enfant.date_naissance)}</Ligne>
                  <Ligne libelle="Père">{nomComplet(registre.declaration.pere)}</Ligne>
                  <Ligne libelle="Mère">{nomComplet(registre.declaration.mere)}</Ligne>
                  <Ligne libelle="Établi par">{nomInstructeur}</Ligne>
                  <Ligne libelle="Délivré par">{`${agent.prenom} ${String(agent.nom).toUpperCase()}${agent.fonction ? `, ${agent.fonction}` : ''}`}</Ligne>
                </div>
                <p className="mairie-note">Cet enfant n'existe pas encore au registre national : signer ouvre son
                  dossier, y pose sa filiation, et numérote l'acte pour la première fois. Aucun UIN n'est attribué à
                  ce stade - il viendra, des années plus tard, d'un enrôlement biométrique fondé sur cet acte.</p>
              </>
            ) : estDeclarationDeces ? (
              <>
                <h2><Icon name="award" size={18} /> Dresser et signer l'acte de décès</h2>
                <p>Vous allez dresser, au nom de la <strong>Mairie de Conakry</strong>, l'acte de décès de :</p>
                <div className="mairie-apercu">
                  <Ligne libelle="Nom et prénom">{nomComplet(c)}</Ligne>
                  <Ligne libelle="Né(e) le">{date(c.date_naissance)}</Ligne>
                  <Ligne libelle="Décédé(e) le">{d.declaration?.date_deces && date(d.declaration.date_deces)}</Ligne>
                  <Ligne libelle="Lieu du décès">{d.declaration?.lieu_deces}</Ligne>
                  <Ligne libelle="Établi par">{nomInstructeur}</Ligne>
                  <Ligne libelle="Délivré par">{`${agent.prenom} ${String(agent.nom).toUpperCase()}${agent.fonction ? `, ${agent.fonction}` : ''}`}</Ligne>
                </div>
                <p className="mairie-note">Signer clôt l'identité de cette personne au registre national (statut
                  « décédé ») et numérote l'acte pour la première fois. Son identité, sa filiation et ses documents
                  déjà délivrés restent inchangés — seul son statut devient terminal.</p>
              </>
            ) : estDeclarationMariage ? (
              <>
                <h2><Icon name="award" size={18} /> Dresser et signer l'acte de mariage</h2>
                <p>Vous allez dresser, au nom de la <strong>Mairie de Conakry</strong>, l'acte de mariage de :</p>
                <div className="mairie-apercu">
                  <Ligne libelle="Époux">{nomComplet(registre?.epoux)}</Ligne>
                  <Ligne libelle="Épouse">{nomComplet(registre?.epouse)}</Ligne>
                  <Ligne libelle="Date du mariage">{d.declaration?.date_mariage && date(d.declaration.date_mariage)}</Ligne>
                  <Ligne libelle="Lieu du mariage">{d.declaration?.lieu_mariage}</Ligne>
                  <Ligne libelle="Établi par">{nomInstructeur}</Ligne>
                  <Ligne libelle="Délivré par">{`${agent.prenom} ${String(agent.nom).toUpperCase()}${agent.fonction ? `, ${agent.fonction}` : ''}`}</Ligne>
                </div>
                <p className="mairie-note">Signer enregistre l'union au registre national — ni l'époux ni l'épouse ne
                  changent de statut, seule une ligne apparaît entre les deux identités — et numérote l'acte pour la
                  première fois.</p>
              </>
            ) : estDeclarationResidence ? (
              <>
                <h2><Icon name="award" size={18} /> Dresser et signer l'attestation de résidence</h2>
                <p>Vous allez délivrer, au nom de la <strong>Mairie de Conakry</strong>, l'attestation de résidence de :</p>
                <div className="mairie-apercu">
                  <Ligne libelle="Nom et prénom">{nomComplet(registre?.demandeur)}</Ligne>
                  <Ligne libelle="Secteur">{d.declaration?.secteur}</Ligne>
                  <Ligne libelle="Concession">{d.declaration?.concession}</Ligne>
                  <Ligne libelle="Établi par">{nomInstructeur}</Ligne>
                  <Ligne libelle="Délivré par">{`${agent.prenom} ${String(agent.nom).toUpperCase()}${agent.fonction ? `, ${agent.fonction}` : ''}`}</Ligne>
                </div>
                <p className="mairie-note">Cette attestation ne touche à aucune identité du registre : elle certifie un
                  fait déclaratif (où vit ce citoyen), pas un événement d'état civil.</p>
              </>
            ) : (
              <>
                <h2><Icon name="award" size={18} /> Signer la copie d'acte de naissance</h2>
                <p>Vous allez signer, au nom de la <strong>Mairie de Conakry</strong>, une copie de l'acte de :</p>
                <div className="mairie-apercu">
                  <Ligne libelle="Nom et prénom">{nomComplet(c)}</Ligne>
                  <Ligne libelle="Né(e) le">{date(c.date_naissance)}</Ligne>
                  <Ligne libelle="Père">{nomComplet(c.filiation?.find((f) => f.role === 'PERE'))}</Ligne>
                  <Ligne libelle="Mère">{nomComplet(c.filiation?.find((f) => f.role === 'MERE'))}</Ligne>
                  <Ligne libelle="Établi par">{nomInstructeur}</Ligne>
                  <Ligne libelle="Délivré par">{`${agent.prenom} ${String(agent.nom).toUpperCase()}${agent.fonction ? `, ${agent.fonction}` : ''}`}</Ligne>
                </div>
                <p className="mairie-note">Le registre sera relu au moment de signer. Votre nom et celui de l'agent seront
                  inscrits DANS l'acte, sous la signature de la mairie : on ne pourra pas les modifier sans que la
                  vérification échoue.</p>
              </>
            )}
            <div className="mairie-boutons droite">
              <button className="btn btn-outline" onClick={() => setDialogue(null)} disabled={enCours}>Annuler</button>
              <button className="btn btn-primary mairie-btn" disabled={enCours}
                      onClick={() => agir(() => Mairie.signer(id), 'Acte signé - remise au guichet en cours')}>
                {enCours ? 'Signature…' : 'Signer'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
