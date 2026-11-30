import { useEffect, useState, useCallback } from 'react';
import { Administration } from '../../api';
import { useToast } from '../../context/ToastContext';
import Icon from '../../components/Icon';
import Modal from '../../components/Modal';
import { KpiCard, PanelHeader } from '../../components/TableauDeBord';

// Les autorités partenaires : celles qui instruisent et signent pour le
// guichet, inscrites au registre. L'administrateur les supervise —
// joignable ou non, clés utilisables ou non, ce qui attend chez elles — et
// les tient à jour : ajouter, modifier, suspendre, renouveler les clés.
//
// Deux sortes : la mairie et le transport sont « intégrés » (leur format de
// dossier est dans le code, leurs clés dans la configuration du serveur :
// on n'en change que le nom, le rôle et l'adresse) ; un partenaire ajouté
// ici est « raccordé » (clés générées par le guichet, dossier au format
// générique) et doit parler le protocole commun.
const dateHeure = (v) => (v ? new Date(v).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }) : 'jamais');

const ACTIONS_JOURNAL = {
  CREE: 'Ajouté', MODIFIE: 'Modifié', SUSPENDU: 'Suspendu', REACTIVE: 'Réactivé',
  CLES_RENOUVELEES: 'Clés renouvelées', SUPPRIME: 'Supprimé',
};

export default function PartenairesPage() {
  const { showToast } = useToast();
  const [donnees, setDonnees] = useState(null);
  const [enCours, setEnCours] = useState(true);
  const [formulaire, setFormulaire] = useState(null);   // { p } — p absent : création
  const [cles, setCles] = useState(null);               // { titre, cles, raccordement }

  const load = useCallback(async () => {
    setEnCours(true);
    const { ok, data } = await Administration.partenaires();
    setEnCours(false);
    if (ok) setDonnees(data);
    else showToast('error', data.message);
  }, [showToast]);
  useEffect(() => { load(); }, [load]);

  const basculer = async (p) => {
    const message = p.actif
      ? `Suspendre « ${p.libelle} » ?\nPlus aucun dossier ne lui sera transmis : ses démarches attendront sa réactivation. Les dossiers déjà chez lui pourront encore aboutir.`
      : `Réactiver « ${p.libelle} » ? Les dossiers en attente lui seront transmis.`;
    if (!confirm(message)) return;
    const { ok, data } = await Administration.basculerPartenaire(p.code);
    if (!ok) { showToast('error', data.message); return; }
    showToast('success', `${p.libelle} : ${data.actif ? 'réactivé' : 'suspendu'}`);
    load();
  };

  const renouveler = async (p) => {
    if (!confirm(`Renouveler les clés de « ${p.libelle} » ?\nLes clés actuelles cessent de valoir immédiatement : le partenaire devra installer les nouvelles avant son prochain échange.`)) return;
    const { ok, data } = await Administration.renouvelerCles(p.code);
    if (!ok) { showToast('error', data.message); return; }
    setCles({ titre: `Nouvelles clés de « ${p.libelle} »`, cles: data.cles, raccordement: data.raccordement });
    load();
  };

  const supprimer = async (p) => {
    if (!confirm(`Supprimer « ${p.libelle} » ?\nSes démarches reviendront au guichet. Cette action est définitive.`)) return;
    const { ok, data } = await Administration.supprimerPartenaire(p.code);
    if (!ok) { showToast('error', data.message); return; }
    showToast('success', `${p.libelle} supprimé`);
    load();
  };

  const partenaires = donnees?.partenaires || [];
  const actifs = partenaires.filter((p) => p.actif);
  const joignables = actifs.filter((p) => p.sante.joignable).length;
  const somme = (k) => partenaires.reduce((n, p) => n + p.demandes[k], 0);

  return (
    <>
      <section className="agent-welcome">
        <div>
          <div className="agent-eyebrow">ADMINISTRATION DU GUICHET</div>
          <h1>Partenaires</h1>
          <p>Les autorités qui instruisent et signent les documents demandés au guichet.</p>
        </div>
        <div className="adm-entete-actions">
          <button className="agent-refresh-button" onClick={load} disabled={enCours}>
            <Icon name="refresh" size={16} /> {enCours ? 'Test en cours…' : 'Tester les connexions'}
          </button>
          <button className="btn btn-success" onClick={() => setFormulaire({})} disabled={!donnees}>
            <Icon name="link" size={15} /> Ajouter un partenaire
          </button>
        </div>
      </section>

      <section className="agent-kpi-grid">
        <KpiCard label="Partenaires" value={donnees ? partenaires.length : '-'} icon="landmark" color="blue"
                 description={donnees ? `${actifs.length} actif(s)` : 'Autorités raccordées'} />
        <KpiCard label="Joignables" value={donnees ? `${joignables} / ${actifs.length}` : '-'} icon="checkCircle"
                 color={donnees && joignables < actifs.length ? 'red' : 'green'}
                 description={donnees ? `Testé le ${dateHeure(donnees.genere_le)}` : 'Test en cours'} />
        <KpiCard label="À transmettre" value={donnees ? somme('a_transmettre') : '-'} icon="send" color="yellow"
                 description="En file au guichet" />
        <KpiCard label="Chez les partenaires" value={donnees ? somme('chez_le_partenaire') : '-'} icon="history" color="purple"
                 description="En instruction ou à signer" />
      </section>

      {!donnees && <div className="agent-panel adm-vide"><div className="spinner" /></div>}

      <div className="adm-partenaires">
        {partenaires.map((p) => (
          <CartePartenaire key={p.code} p={p}
                           onModifier={() => setFormulaire({ p })}
                           onBasculer={() => basculer(p)}
                           onRenouveler={() => renouveler(p)}
                           onSupprimer={() => supprimer(p)} />
        ))}
      </div>

      {formulaire && (
        <FormulairePartenaire
          p={formulaire.p}
          servicesDisponibles={donnees.services_disponibles}
          consentements={donnees.consentements}
          onClose={() => setFormulaire(null)}
          onCree={(r) => {
            setFormulaire(null);
            setCles({ titre: `« ${r.partenaire.libelle} » est ajouté`, cles: r.cles, raccordement: r.raccordement });
            load();
          }}
          onModifie={() => { setFormulaire(null); load(); }}
        />
      )}

      {cles && <FenetreCles {...cles} onClose={() => setCles(null)} />}
    </>
  );
}

function CartePartenaire({ p, onModifier, onBasculer, onRenouveler, onSupprimer }) {
  const ok = p.sante.joignable && (p.sante.base === 'ok' || p.sante.base === null);
  const clesOk = p.cles.every((c) => c.definie);
  // Pliée par défaut : la page montre d'abord la liste des partenaires et
  // leur état ; le détail s'ouvre à la demande.
  const [ouvert, setOuvert] = useState(false);
  const idCorps = `partenaire-${p.code}`;
  return (
    <section className={`agent-panel adm-partenaire ${p.actif ? '' : 'adm-partenaire-suspendu'} ${ouvert ? 'ouvert' : 'plie'}`}>
      <div className="demandes-header adm-partenaire-tete" role="button" tabIndex={0}
           aria-expanded={ouvert} aria-controls={idCorps}
           title={ouvert ? 'Replier' : 'Déplier'}
           onClick={() => setOuvert((o) => !o)}
           onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOuvert((o) => !o); } }}>
        <PanelHeader icon={p.code === 'TRANSPORT' ? 'car' : p.code === 'MAIRIE' ? 'landmark' : 'link'}
                     title={p.libelle} subtitle={p.role || p.code} />
        <div className="adm-etat-partenaire">
          <span className={`adm-type ${p.integre ? 'integre' : 'raccorde'}`}
                title={p.integre ? 'Format de dossier et clés gérés par le code et la configuration du serveur'
                                 : 'Ajouté depuis l\'administration : format de dossier générique, clés générées par le guichet'}>
            {p.integre ? 'Intégré' : 'Raccordé'}
          </span>
          {!p.actif ? <span className="badge badge-rejete"><Icon name="lock" size={13} /> Suspendu</span>
            : ok ? <span className="badge badge-valide"><Icon name="check" size={13} /> Joignable{p.sante.latence_ms != null && ` · ${p.sante.latence_ms} ms`}</span>
            : <span className="badge badge-rejete"><Icon name="x" size={13} /> Injoignable ({p.sante.erreur || 'base'})</span>}
          <span className="adm-chevron" aria-hidden="true"><Icon name="chevronDown" size={18} /></span>
        </div>
      </div>

      {!ouvert && (
        <div className="adm-resume">
          <span><strong>{p.demandes.a_transmettre}</strong> à transmettre</span>
          <span><strong>{p.demandes.chez_le_partenaire}</strong> chez le partenaire</span>
          <span><strong>{p.demandes.delivrees}</strong> délivrées</span>
          <span><strong>{p.services.length}</strong> démarche{p.services.length > 1 ? 's' : ''} confiée{p.services.length > 1 ? 's' : ''}</span>
        </div>
      )}

      {ouvert && (
      <div className="adm-partenaire-corps" id={idCorps}>
        <div className="adm-chiffres">
          <div><strong>{p.demandes.a_transmettre}</strong><span>À transmettre</span></div>
          <div><strong>{p.demandes.chez_le_partenaire}</strong><span>Chez le partenaire</span></div>
          <div><strong>{p.demandes.delivrees}</strong><span>Délivrées</span></div>
          <div><strong>{p.demandes.rejetees}</strong><span>Rejetées</span></div>
        </div>

        <dl className="adm-details">
          <dt>Code</dt><dd className="mono">{p.code}</dd>
          <dt>Adresse de l'API</dt><dd className="mono">{p.api}</dd>
          <dt>Identifiant de signature</dt><dd className="mono">{p.did}</dd>
          <dt>Clés partagées</dt>
          <dd>
            {p.cles.map((c) => (
              <span key={c.sens} className={`adm-cle ${c.definie ? 'ok' : 'manquante'}`}>
                <Icon name={c.definie ? 'key' : 'alert'} size={12} /> {c.sens} : {c.definie ? 'utilisable' : 'manquante'}
              </span>
            ))}
            {p.cles_env && <p className="adm-note">Dans la configuration du serveur : <span className="mono">{p.cles_env.join(', ')}</span></p>}
            {!clesOk && <p className="adm-alerte">Sans ses deux clés, le guichet ne peut ni transmettre ni recevoir d'événement.</p>}
          </dd>
          <dt>Événements reçus</dt>
          <dd>{p.evenements.total} au total, {p.evenements.sept_jours} ces 7 derniers jours. Dernier : {dateHeure(p.evenements.dernier)}</dd>
          <dt>Démarches confiées</dt>
          <dd>
            {p.services.length === 0 && <span className="adm-note">Aucune : rien ne lui sera transmis.</span>}
            {p.services.map((s) => (
              <span key={s.code} className={`adm-puce ${s.actif ? '' : 'retiree'}`} title={s.actif ? '' : 'Retirée du catalogue'}>
                {s.libelle}
              </span>
            ))}
          </dd>
          <dt>Documents délivrés</dt>
          <dd>{p.types_documents.map((t) => <span key={t} className="adm-puce mono">{t}</span>)}</dd>
          {!p.integre && (
            <>
              <dt>Raccordement</dt>
              <dd>
                En-tête <span className="mono">X-Partenaire: {p.raccordement.en_tete_partenaire}</span> ; événements à{' '}
                <span className="mono">{p.raccordement.url_evenements}</span>
              </dd>
            </>
          )}
          {p.journal.length > 0 && (
            <>
              <dt>Journal</dt>
              <dd>
                <ul className="adm-journal">
                  {p.journal.map((j, i) => (
                    <li key={i}>{ACTIONS_JOURNAL[j.action] || j.action} <span>{dateHeure(j.cree_le)}</span></li>
                  ))}
                </ul>
              </dd>
            </>
          )}
        </dl>

        <div className="adm-partenaire-actions">
          <button className="btn btn-outline btn-sm" onClick={onModifier}><Icon name="edit" size={14} /> Modifier</button>
          <button className={`btn btn-sm ${p.actif ? 'btn-danger' : 'btn-outline'}`} onClick={onBasculer}>
            {p.actif ? <><Icon name="lock" size={14} /> Suspendre</> : <><Icon name="check" size={14} /> Réactiver</>}
          </button>
          {!p.integre && (
            <button className="btn btn-outline btn-sm" onClick={onRenouveler}><Icon name="key" size={14} /> Renouveler les clés</button>
          )}
          {p.supprimable && (
            <button className="btn btn-outline btn-sm adm-supprimer" onClick={onSupprimer}><Icon name="x" size={14} /> Supprimer</button>
          )}
        </div>
      </div>
      )}
    </section>
  );
}

function FormulairePartenaire({ p, servicesDisponibles, consentements, onClose, onCree, onModifie }) {
  const { showToast } = useToast();
  const creation = !p;
  const verrouille = p?.integre;
  const [f, setF] = useState({
    code: '',
    libelle: p?.libelle || '',
    role: p?.role || '',
    api_url: p?.api || '',
    did: p?.did_saisi || '',
    consentement_code: p?.consentement_code || '',
    types_documents: (p?.types_documents || []).join(', '),
    services: (p?.services || []).map((s) => s.code),
  });
  const [confirmation, setConfirmation] = useState(null);   // le code à retaper, si demandé
  const [enCours, setEnCours] = useState(false);
  const champ = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });

  // Les démarches qu'on peut lui confier : les siennes, et celles que le
  // guichet traite encore lui-même.
  const choix = [...(p?.services || []), ...servicesDisponibles];
  const cocher = (code) => setF({ ...f, services: f.services.includes(code)
    ? f.services.filter((c) => c !== code) : [...f.services, code] });

  const envoyer = async (e) => {
    e.preventDefault();
    const corps = verrouille
      ? { libelle: f.libelle, role: f.role, api_url: f.api_url }
      : { ...f, types_documents: f.types_documents.split(',').map((t) => t.trim()).filter(Boolean) };
    if (!creation) delete corps.code;
    if (confirmation !== null) corps.confirmation = confirmation;
    setEnCours(true);
    const { ok, status, data } = creation
      ? await Administration.creerPartenaire(corps)
      : await Administration.modifierPartenaire(p.code, corps);
    setEnCours(false);
    if (status === 428) { setConfirmation(''); showToast('info', data.message); return; }
    if (!ok) { showToast('error', data.message); return; }
    if (creation) onCree(data);
    else { showToast('success', `${f.libelle} : modifications enregistrées`); onModifie(); }
  };

  return (
    <Modal open onClose={onClose} maxWidth={640} align="start">
      <form onSubmit={envoyer}>
        <div className="modal-modern-title">
          <div className="modal-success-icon"><Icon name={creation ? 'link' : 'edit'} size={19} /></div>
          <div>
            <strong>{creation ? 'Ajouter un partenaire' : `Modifier « ${p.libelle} »`}</strong>
            <span>{creation ? 'Une autorité qui parle le protocole commun du guichet' : p.code}</span>
          </div>
        </div>

        {creation && (
          <div className="modern-notice verif-notice">
            <Icon name="lightbulb" size={20} />
            <div>
              <strong>Avant d'ajouter</strong>
              <p>
                Le partenaire doit déjà avoir son système : recevoir les dossiers signés à son adresse,
                renvoyer ses événements au guichet, signer ses documents sous son propre DID. Ses clés vous
                seront montrées une seule fois, à transmettre par un canal sûr.
              </p>
            </div>
          </div>
        )}
        {verrouille && (
          <p className="adm-note">Partenaire intégré : son identifiant de signature, ses démarches et ses clés
            sont fixés par le code et la configuration du serveur.</p>
        )}

        <div className="adm-formulaire">
          {creation && (
            <div className="form-group modern-form-group">
              <label htmlFor="p-code">Code</label>
              <input id="p-code" required maxLength={20} placeholder="INTERIEUR" {...champ('code')}
                     onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} />
            </div>
          )}
          <div className={`form-group modern-form-group ${creation ? '' : 'adm-large'}`}>
            <label htmlFor="p-libelle">Nom</label>
            <input id="p-libelle" required maxLength={150} placeholder="Ministère de l'Intérieur" {...champ('libelle')} />
          </div>
          <div className="form-group modern-form-group adm-large">
            <label htmlFor="p-role">Rôle</label>
            <input id="p-role" maxLength={500} placeholder="Instruit et délivre la carte d'identité" {...champ('role')} />
          </div>
          <div className="form-group modern-form-group adm-large">
            <label htmlFor="p-api">Adresse de son API</label>
            <input id="p-api" required type="url" placeholder="https://api.interieur.gov.gn/guichet" {...champ('api_url')} />
          </div>
          {!verrouille && (
            <>
              <div className="form-group modern-form-group adm-large">
                <label htmlFor="p-did">Identifiant de signature (DID)</label>
                <input id="p-did" required placeholder="did:web:interieur.gov.gn" {...champ('did')} />
              </div>
              <div className="form-group modern-form-group">
                <label htmlFor="p-consent">Consentement du citoyen requis</label>
                <select id="p-consent" required {...champ('consentement_code')}>
                  <option value="">Choisir…</option>
                  {Object.entries(consentements).map(([code, nom]) => <option key={code} value={code}>{nom}</option>)}
                </select>
              </div>
              <div className="form-group modern-form-group">
                <label htmlFor="p-types">Documents qu'il délivre</label>
                <input id="p-types" required placeholder="CarteIdentite, Passeport" {...champ('types_documents')} />
              </div>
              <div className="form-group modern-form-group adm-large">
                <label>Démarches confiées</label>
                {choix.length === 0 ? <p className="adm-note">Toutes les démarches sont déjà confiées à un partenaire.</p> : (
                  <div className="adm-cases">
                    {choix.map((s) => (
                      <label key={s.code} className="adm-case">
                        <input type="checkbox" checked={f.services.includes(s.code)} onChange={() => cocher(s.code)} />
                        {s.libelle}
                      </label>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
          {confirmation !== null && (
            <div className="form-group modern-form-group adm-large adm-confirmation">
              <label htmlFor="p-confirm">
                L'adresse change : les dossiers des citoyens partiront vers cette nouvelle machine.
                Retapez le code <strong className="mono">{p.code}</strong> pour confirmer.
              </label>
              <input id="p-confirm" required autoFocus value={confirmation}
                     onChange={(e) => setConfirmation(e.target.value.toUpperCase())} />
            </div>
          )}
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-outline" onClick={onClose}>Annuler</button>
          <button className="btn btn-success" disabled={enCours}>
            {enCours ? 'Enregistrement…' : creation ? 'Ajouter' : confirmation !== null ? 'Confirmer et enregistrer' : 'Enregistrer'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function FenetreCles({ titre, cles, raccordement, onClose }) {
  const { showToast } = useToast();
  const copier = async (texte) => {
    try { await navigator.clipboard.writeText(texte); showToast('success', 'Copié'); }
    catch { showToast('error', 'Copie impossible : sélectionnez le texte'); }
  };
  const ligne = (libelle, valeur) => (
    <div className="adm-cle-ligne">
      <span>{libelle}</span>
      <code>{valeur}</code>
      <button type="button" className="btn btn-outline btn-sm" onClick={() => copier(valeur)}><Icon name="copy" size={13} /> Copier</button>
    </div>
  );
  return (
    <Modal open onClose={onClose} maxWidth={720} align="start">
      <div className="modal-modern-title">
        <div className="modal-success-icon"><Icon name="key" size={19} /></div>
        <div>
          <strong>{titre}</strong>
          <span>Ses clés et la fiche de raccordement</span>
        </div>
      </div>
      <p className="adm-alerte adm-alerte-forte">
        Ces clés ne seront plus jamais affichées. Transmettez-les au partenaire par un canal sûr, puis fermez cette fenêtre.
      </p>
      {ligne('Le guichet signe ses dépôts avec', cles.guichet_vers_partenaire)}
      {ligne('Le partenaire signe ses événements avec', cles.partenaire_vers_guichet)}
      <h4 className="adm-sous-titre">Raccordement</h4>
      {ligne('En-tête X-Partenaire', raccordement.en_tete_partenaire)}
      {ligne('Le guichet dépose ses dossiers à', raccordement.url_depot)}
      {ligne('Le partenaire envoie ses événements à', raccordement.url_evenements)}
      {ligne('Le partenaire lit les pièces à', raccordement.url_pieces)}
      <p className="adm-note">Signature : {raccordement.signature}.</p>
      <div className="modal-actions">
        <button type="button" className="btn btn-success" onClick={onClose}>J'ai transmis les clés</button>
      </div>
    </Modal>
  );
}
