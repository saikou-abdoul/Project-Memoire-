// ══════════════════════════════════════════════════════════════
// UN DOSSIER — ce que l'agent SIGPC instruit, ce que le directeur signe
//
// Un seul type de dossier (demande de permis, catégorie B) : pas de
// branches par type_document comme à la mairie. Les deux faits que ni le
// registre ni aucun autre système ne tient — le certificat médical est
// conforme, l'examen théorique/pratique est réussi — sont saisis ici par
// l'agent, qui a le dossier physique sous les yeux (voir
// instruction.controller.js, controlerPermis).
// ══════════════════════════════════════════════════════════════
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Transport } from '../../api/transport';
import Icon from '../../components/Icon';
import Modal from '../../components/Modal';
import { useToast } from '../../context/ToastContext';
import { useSessionTransport } from './TransportApp';
import { Controle, StatutDossier } from './TransportDossiers';
import { ACTIONS, date, dateHeure } from './libelles';

const nomComplet = (p) => (p ? [p.prenom, p.nom && String(p.nom).toUpperCase()].filter(Boolean).join(' ') : '-');
const ROLE_PARENT = { PERE: 'Père', MERE: 'Mère' };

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

function Demandeur({ registre, avertissement, uin }) {
  if (!registre) return <div className="alert alert-error">{avertissement || 'État civil indisponible'}</div>;
  const c = registre.demandeur;
  if (!c) return <div className="alert alert-error">Aucune personne enrôlée sous l'UIN {uin}.</div>;
  return (
    <>
      <Ligne libelle="Nom et prénom">{nomComplet(c)}</Ligne>
      <Ligne libelle="Sexe">{c.sexe}</Ligne>
      <Ligne libelle="Né(e) le">{c.date_naissance && date(c.date_naissance)}</Ligne>
      <Ligne libelle="Lieu de naissance">{c.lieu_naissance}</Ligne>
      <Ligne libelle="UIN"><span className="mono">{uin}</span></Ligne>

      {c.filiation?.length > 0 && (
        <>
          <h3 className="mairie-sous-titre-carte">Filiation</h3>
          <table className="mairie-table compacte">
            <thead><tr><th>Qualité</th><th>Nom</th></tr></thead>
            <tbody>
              {c.filiation.map((f) => (
                <tr key={f.role}><td>{ROLE_PARENT[f.role] || f.role}</td><td>{nomComplet(f)}</td></tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </>
  );
}

function ControlePermis({ k }) {
  if (!k) return <p className="mairie-note">Le contrôle est fait à l'ouverture de l'instruction.</p>;
  return (
    <>
      <Controle resultat={k.resultat} />
      <p className="mairie-raison">{k.raison}</p>
      <Ligne libelle="Certificat médical conforme">{k.certificat_medical_valide ? 'Oui' : 'Non'}</Ligne>
      <Ligne libelle="Examen théorique/pratique réussi">{k.examen_reussi ? 'Oui' : 'Non'}</Ligne>
      {k.date_examen && <Ligne libelle="Date de l'examen">{date(k.date_examen)}</Ligne>}
      <Ligne libelle="Contrôlé le">{dateHeure(k.controle_le)}</Ligne>
      <p className="mairie-note">Le système qualifie à partir de ce que vous saisissez ; c'est vous qui décidez.</p>
    </>
  );
}

export default function TransportDossier() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { agent } = useSessionTransport();
  const { showToast } = useToast();
  const [vue, setVue] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [enCours, setEnCours] = useState(false);
  // { type: 'instruire' | 'rejeter' | 'renvoyer' | 'signer' }
  const [dialogue, setDialogue] = useState(null);
  const [texte, setTexte] = useState('');
  const [certificatMedical, setCertificatMedical] = useState(false);
  const [examenReussi, setExamenReussi] = useState(false);
  const [dateExamen, setDateExamen] = useState('');

  const charger = useCallback(async () => {
    const { ok, data } = await Transport.dossier(id);
    if (ok) { setVue(data); setErreur(null); } else setErreur(data.message);
  }, [id]);
  useEffect(() => { charger(); }, [charger]);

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
    const r = await Transport.piece(id, p.id);
    if (!r.ok) { showToast('error', r.message); return; }
    window.open(r.url, '_blank', 'noopener');
    charger();
  };

  const ouvrirInstruction = () => {
    const k = vue?.dossier?.controle_209;
    setCertificatMedical(Boolean(k?.certificat_medical_valide));
    setExamenReussi(Boolean(k?.examen_reussi));
    setDateExamen(k?.date_examen ? String(k.date_examen).slice(0, 10) : '');
    setDialogue({ type: 'instruire' });
  };

  if (erreur) return <div className="alert alert-error">{erreur} - <Link to="/transport/dossiers">retour aux dossiers</Link></div>;
  if (!vue) return <div className="mairie-vide"><div className="spinner" /></div>;

  const { dossier: d, pieces, historique, registre, avertissement, acte } = vue;
  const k = d.controle_209;
  const directeur = agent.role === 'DIRECTEUR_DNTT';
  const instructeur = d.instruit_par === agent.id;
  const nomInstructeur = [...historique].reverse().find((h) => ['EN_INSTRUCTION', 'CONTROLE_REFAIT'].includes(h.action))?.agent;

  let note = null;
  let boutons = null;
  const boutonRejeter = (
    <button className="btn btn-danger" disabled={enCours} onClick={() => setDialogue({ type: 'rejeter' })}>
      <Icon name="x" size={15} /> Rejeter
    </button>
  );

  if (d.statut === 'RECU') {
    note = <p className="mairie-note">Ouvrir l'instruction lit l'identité au registre national et vous demande de
      confirmer le certificat médical et le résultat d'examen. Le dossier vous sera attribué.</p>;
    boutons = (
      <button className="btn btn-primary mairie-btn" disabled={enCours} onClick={ouvrirInstruction}>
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
          <button className="btn btn-outline" disabled={enCours} onClick={ouvrirInstruction}>
            <Icon name="refresh" size={15} /> Refaire le contrôle
          </button>
          {boutonRejeter}
          {k?.resultat !== 'NON_FONDE' && (
            <button className="btn btn-primary mairie-btn" disabled={enCours}
                    onClick={() => agir(() => Transport.transmettre(id), 'Transmis pour signature')}>
              <Icon name="check" size={15} /> Transmettre pour signature
            </button>
          )}
        </>
      );
    } else {
      note = <p className="mairie-note">En instruction par <strong>{nomInstructeur || 'un autre agent'}</strong> : lui seul peut le transmettre ou le rejeter.</p>;
    }
  } else if (d.statut === 'A_SIGNER') {
    if (!directeur) {
      note = <p className="mairie-note">En attente de la signature du Directeur National (DNTT).</p>;
    } else {
      note = instructeur ? (
        <div className="alert alert-info">
          Vous avez instruit ce dossier : <strong>un autre agent habilité doit le signer</strong>.
        </div>
      ) : <p className="mairie-note">Relisez l'identité avant de signer : votre nom sera inscrit dans le permis.</p>;
      boutons = (
        <>
          <button className="btn btn-outline" disabled={enCours} onClick={() => setDialogue({ type: 'renvoyer' })}>
            <Icon name="history" size={15} /> Renvoyer en instruction
          </button>
          {boutonRejeter}
          {!instructeur && (
            <button className="btn btn-primary mairie-btn" disabled={enCours || !registre?.demandeur}
                    onClick={() => setDialogue({ type: 'signer' })}>
              <Icon name="award" size={15} /> Signer le permis
            </button>
          )}
        </>
      );
    }
  } else if (d.statut === 'SIGNE') {
    note = <p className="mairie-note">Permis signé. Il est en cours de remise au guichet, qui le vérifiera avant de le remettre au citoyen.</p>;
  } else if (d.statut === 'DELIVRE') {
    note = <p className="mairie-note">Permis reçu et vérifié par le guichet. Le dossier est clos ; le permis se révoque depuis « Actes délivrés ».</p>;
  } else if (d.statut === 'REJETE') {
    note = <p className="mairie-note">Dossier rejeté. Motif communiqué au citoyen : <strong>{d.motif_rejet}</strong></p>;
  }

  const D = {
    rejeter: {
      titre: 'Rejeter le dossier',
      aide: 'Le motif est communiqué au citoyen par le guichet. Écrivez-le pour lui.',
      min: 5, bouton: 'Rejeter', cls: 'btn-danger',
      faire: () => Transport.rejeter(id, texte.trim()), succes: 'Dossier rejeté',
    },
    renvoyer: {
      titre: 'Renvoyer en instruction',
      aide: "Ce n'est pas un rejet : le citoyen n'a rien à refaire. Dites à l'agent ce qui manque.",
      min: 5, bouton: 'Renvoyer', cls: 'btn-primary',
      faire: () => Transport.renvoyer(id, texte.trim()), succes: 'Dossier renvoyé en instruction',
    },
  };
  const dl = dialogue && D[dialogue.type];

  return (
    <>
      <section className="mairie-carte">
        <div className="mairie-carte-entete">
          <h2><Icon name="scroll" size={18} /> Service demandé</h2>
          <StatutDossier statut={d.statut} />
        </div>
        <div className="mairie-champs-lecture">
          <Champ libelle="Service">Permis de conduire - catégorie B</Champ>
          <Champ libelle="Référence guichet"><span className="mono">{d.reference_guichet}</span></Champ>
          <Champ libelle="Reçu du guichet le">{dateHeure(d.recu_le)}</Champ>
        </div>
      </section>

      <div className="mairie-grille">
        <section className="mairie-carte">
          <h2><Icon name="idCard" size={18} /> Demandeur<small>lu au registre national à l'instant</small></h2>
          <Demandeur registre={registre} avertissement={avertissement} uin={d.uin_demandeur} />
        </section>

        <section className="mairie-carte">
          <h2><Icon name="paperclip" size={18} /> Pièces justificatives</h2>
          {pieces.length === 0 ? <p className="mairie-note">Aucune pièce.</p> : (
            <ul className="mairie-pieces">
              {pieces.map((p) => (
                <li key={p.id}>
                  <div><strong>{p.nom}</strong>{p.type_mime && <span>{p.type_mime}</span>}</div>
                  <button className="btn btn-sm btn-primary mairie-btn" onClick={() => ouvrirPiece(p)}>Voir</button>
                </li>
              ))}
            </ul>
          )}
          <p className="mairie-note">Chaque pièce est lue au guichet et rendue seulement si elle est identique à celle
            déposée (empreinte SHA-256). Chaque consultation est inscrite au journal.</p>
        </section>

        <section className="mairie-carte">
          <h2><Icon name="lock" size={18} /> Contrôle de la demande</h2>
          <ControlePermis k={k} />
        </section>

        <section className="mairie-carte mairie-decision">
          <h2><Icon name="checkCircle" size={18} /> Décision</h2>
          {note}
        </section>

        {acte && (
          <section className="mairie-carte">
            <h2><Icon name="award" size={18} /> Permis signé</h2>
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

      <div className="mairie-barre-actions">
        <button className="btn btn-light" onClick={() => navigate('/transport/dossiers')}>Retour</button>
        {boutons}
      </div>

      {/* Motif ou renvoi */}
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

      {/* L'instruction : le certificat médical et le résultat d'examen,
          saisis par l'agent — aucun système tiers n'est simulé pour la DNTT
          ou le centre médical. */}
      <Modal open={dialogue?.type === 'instruire'} onClose={() => !enCours && setDialogue(null)} maxWidth={480}>
        {dialogue?.type === 'instruire' && (
          <div className="mairie-dialogue">
            <h2><Icon name="folder" size={18} /> Instruire le dossier</h2>
            <p>D'après le dossier physique du demandeur :</p>
            <label className="mairie-case">
              <input type="checkbox" checked={certificatMedical} onChange={(e) => setCertificatMedical(e.target.checked)} />
              Certificat médical conforme
            </label>
            <label className="mairie-case">
              <input type="checkbox" checked={examenReussi} onChange={(e) => setExamenReussi(e.target.checked)} />
              Examen théorique/pratique réussi (DNTT)
            </label>
            <label className="mairie-champ" htmlFor="date-examen">
              <span>Date de l'examen</span>
              <input id="date-examen" type="date" value={dateExamen} onChange={(e) => setDateExamen(e.target.value)} />
            </label>
            <div className="mairie-boutons droite">
              <button className="btn btn-outline" onClick={() => setDialogue(null)} disabled={enCours}>Annuler</button>
              <button className="btn btn-primary mairie-btn" disabled={enCours}
                      onClick={() => agir(() => Transport.instruire(id, {
                        certificat_medical_valide: certificatMedical,
                        examen_reussi: examenReussi,
                        date_examen: dateExamen || null,
                      }), 'Contrôle effectué')}>
                {enCours ? 'Contrôle…' : 'Valider le contrôle'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* La signature : le directeur voit ce qu'il engage avant de l'engager. */}
      <Modal open={dialogue?.type === 'signer'} onClose={() => !enCours && setDialogue(null)} maxWidth={560}>
        {dialogue?.type === 'signer' && registre?.demandeur && (
          <div className="mairie-dialogue">
            <h2><Icon name="award" size={18} /> Signer le permis de conduire</h2>
            <p>Vous allez délivrer, au nom du <strong>Ministère des Transports</strong>, le permis de conduire de :</p>
            <div className="mairie-apercu">
              <Ligne libelle="Nom et prénom">{nomComplet(registre.demandeur)}</Ligne>
              <Ligne libelle="Né(e) le">{date(registre.demandeur.date_naissance)}</Ligne>
              <Ligne libelle="Catégorie">{d.declaration?.categorie}</Ligne>
              <Ligne libelle="Établi par">{nomInstructeur}</Ligne>
              <Ligne libelle="Délivré par">{`${agent.prenom} ${String(agent.nom).toUpperCase()}`}</Ligne>
            </div>
            <p className="mairie-note">Le registre sera relu au moment de signer. Votre nom sera inscrit DANS le
              permis, sous la signature du centre SIGPC : il ne pourra pas être modifié sans que la vérification échoue.</p>
            <div className="mairie-boutons droite">
              <button className="btn btn-outline" onClick={() => setDialogue(null)} disabled={enCours}>Annuler</button>
              <button className="btn btn-primary mairie-btn" disabled={enCours}
                      onClick={() => agir(() => Transport.signer(id), 'Permis signé - remise au guichet en cours')}>
                {enCours ? 'Signature…' : 'Signer'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
