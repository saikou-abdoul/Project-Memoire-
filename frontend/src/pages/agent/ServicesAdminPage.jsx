import { useEffect, useState, useCallback } from 'react';
import { Administration } from '../../api';
import { useToast } from '../../context/ToastContext';
import Icon, { ServiceIcon } from '../../components/Icon';
import Modal from '../../components/Modal';
import { KpiCard, PanelHeader } from '../../components/TableauDeBord';

// Le catalogue des démarches, vu par l'administrateur du guichet.
//
// Il retouche ce que le citoyen lit et peut retirer une démarche du
// catalogue (plus de nouvelle demande ; celles en cours suivent leur
// cours). Il n'en crée pas : chaque code est câblé au formulaire, à
// l'autorité qui instruit et au document délivré.
export default function ServicesAdminPage() {
  const { showToast } = useToast();
  const [services, setServices] = useState(null);
  const [edition, setEdition] = useState(null);
  const [fiche, setFiche] = useState(null);

  const load = useCallback(async () => {
    const { ok, data } = await Administration.services();
    if (ok) setServices(data.services);
    else { setServices([]); showToast('error', data.message); }
  }, [showToast]);
  useEffect(() => { load(); }, [load]);

  const basculer = async (s) => {
    const verbe = s.actif ? 'retirer du catalogue' : 'remettre au catalogue';
    const suite = s.actif ? '\nLes citoyens ne pourront plus la demander ; les demandes en cours suivent leur cours.' : '';
    if (!confirm(`Confirmer : ${verbe} « ${s.libelle} » ?${suite}`)) return;
    const { ok, data } = await Administration.basculerService(s.code);
    if (!ok) { showToast('error', data.message); return; }
    showToast('success', `${s.libelle} : ${data.service.actif ? 'remis au catalogue' : 'retiré du catalogue'}`);
    load();
  };

  // La page du service, telle que le citoyen la voit, dans un onglet à part.
  // Une démarche retirée n'a plus de page publique : on montre sa fiche.
  const voir = (s) => {
    if (s.actif) window.open(`${window.location.pathname}#/services/${s.code}`, '_blank', 'noopener');
    else setFiche(s.code);
  };

  const liste = services || [];
  const actifs = liste.filter((s) => s.actif).length;
  const enCours = liste.reduce((n, s) => n + s.en_cours, 0);

  return (
    <>
      <section className="agent-welcome">
        <div>
          <div className="agent-eyebrow">ADMINISTRATION DU GUICHET</div>
          <h1>Catalogue des services</h1>
          <p>Ce que le citoyen voit avant de déposer sa demande : libellé, délai, coût et pièces.</p>
        </div>
        <button className="agent-refresh-button" onClick={load} disabled={services === null}>
          <Icon name="refresh" size={16} /> Actualiser
        </button>
      </section>

      <section className="agent-kpi-grid">
        <KpiCard label="Démarches" value={services ? liste.length : '-'} icon="folder" color="blue"
                 description="Au catalogue du guichet" />
        <KpiCard label="Ouvertes" value={services ? actifs : '-'} icon="checkCircle" color="green"
                 description="Proposées aux citoyens" />
        <KpiCard label="Retirées" value={services ? liste.length - actifs : '-'} icon="lock" color="red"
                 description="Plus de nouvelle demande" />
        <KpiCard label="Demandes en cours" value={services ? enCours : '-'} icon="history" color="yellow"
                 description="Toutes démarches confondues" />
      </section>

      <section className="agent-panel demandes-panel">
        <div className="demandes-header">
          <PanelHeader icon="folder" title="Démarches"
                       subtitle={`${liste.length} démarche${liste.length > 1 ? 's' : ''}`} />
        </div>
        <div className="agent-table-wrap">
          <table className="agent-table">
            <thead>
              <tr>
                <th>DÉMARCHE</th>
                <th>AUTORITÉ</th>
                <th>DÉLAI</th>
                <th>COÛT</th>
                <th>DEMANDES</th>
                <th>STATUT</th>
                <th>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {liste.length === 0 ? (
                <tr>
                  <td colSpan={7} className="table-empty">
                    <Icon name="folder" size={40} />
                    <strong>{services === null ? 'Chargement…' : 'Aucune démarche'}</strong>
                  </td>
                </tr>
              ) : liste.map((s) => (
                <tr key={s.code} className={s.actif ? '' : 'adm-ligne-retiree'}>
                  <td>
                    <div className="adm-service">
                      <span className="adm-service-icone"><ServiceIcon code={s.code} size={20} /></span>
                      <div>
                        <strong>{s.libelle}</strong>
                        <span className="mono">{s.code}</span>
                      </div>
                    </div>
                  </td>
                  <td>{s.ministere || '-'}</td>
                  <td>{s.delai_traitement != null ? `${s.delai_traitement} j` : '-'}</td>
                  <td>{s.cout || '-'}</td>
                  <td>{s.demandes}{s.en_cours > 0 && <span className="adm-sous"> dont {s.en_cours} en cours</span>}</td>
                  <td>{s.actif
                    ? <span className="badge badge-valide"><Icon name="check" size={13} /> Ouverte</span>
                    : <span className="badge badge-rejete"><Icon name="x" size={13} /> Retirée</span>}
                  </td>
                  <td>
                    <div className="adm-actions">
                      <button className="btn btn-outline btn-sm" onClick={() => voir(s)}
                              title={s.actif ? 'Ouvrir la page du service, telle que le citoyen la voit' : 'Démarche retirée : pas de page publique, voir sa fiche'}>
                        <Icon name="eye" size={14} /> Voir
                      </button>
                      <button className="btn btn-outline btn-sm" onClick={() => setEdition(s)}>
                        <Icon name="edit" size={14} /> Modifier
                      </button>
                      <button className={`btn btn-sm ${s.actif ? 'btn-danger' : 'btn-outline'}`} onClick={() => basculer(s)}>
                        {s.actif ? <><Icon name="x" size={14} /> Retirer</> : <><Icon name="check" size={14} /> Remettre</>}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {fiche && (
        <FicheService code={fiche} libelles={Object.fromEntries(liste.map((s) => [s.code, s.libelle]))}
                      onClose={() => setFiche(null)}
                      onModifier={(s) => { setFiche(null); setEdition(s); }} />
      )}

      {edition && (
        <EditionService service={edition} onClose={() => setEdition(null)}
                        onEnregistre={() => { setEdition(null); load(); }} />
      )}
    </>
  );
}

function EditionService({ service, onClose, onEnregistre }) {
  const { showToast } = useToast();
  const [f, setF] = useState({
    libelle: service.libelle || '',
    description: service.description || '',
    ministere: service.ministere || '',
    delai_traitement: service.delai_traitement ?? '',
    cout: service.cout || '',
    validite: service.validite || '',
  });
  const [enCours, setEnCours] = useState(false);
  const champ = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });

  const enregistrer = async (e) => {
    e.preventDefault();
    setEnCours(true);
    const { ok, data } = await Administration.modifierService(service.code,
      { ...f, delai_traitement: Number(f.delai_traitement) });
    setEnCours(false);
    if (!ok) { showToast('error', data.message); return; }
    showToast('success', `${data.service.libelle} : modifications enregistrées`);
    onEnregistre();
  };

  return (
    <Modal open onClose={onClose} maxWidth={560}>
      <form onSubmit={enregistrer}>
        <div className="modal-modern-title">
          <div className="modal-success-icon"><Icon name="edit" size={19} /></div>
          <div>
            <strong>Modifier la démarche</strong>
            <span className="mono">{service.code}</span>
          </div>
        </div>

        <div className="adm-formulaire">
          <div className="form-group modern-form-group adm-large">
            <label htmlFor="s-libelle">Libellé</label>
            <input id="s-libelle" required maxLength={200} {...champ('libelle')} />
          </div>
          <div className="form-group modern-form-group adm-large">
            <label htmlFor="s-desc">Description</label>
            <textarea id="s-desc" rows={3} {...champ('description')} />
          </div>
          <div className="form-group modern-form-group adm-large">
            <label htmlFor="s-min">Autorité</label>
            <input id="s-min" maxLength={150} {...champ('ministere')} />
          </div>
          <div className="form-group modern-form-group">
            <label htmlFor="s-delai">Délai de traitement (jours)</label>
            <input id="s-delai" type="number" min={0} max={365} required {...champ('delai_traitement')} />
          </div>
          <div className="form-group modern-form-group">
            <label htmlFor="s-cout">Coût</label>
            <input id="s-cout" maxLength={100} placeholder="Gratuit, 5 000 GNF…" {...champ('cout')} />
          </div>
          <div className="form-group modern-form-group adm-large">
            <label htmlFor="s-validite">Validité du document</label>
            <input id="s-validite" maxLength={100} placeholder="10 ans, illimitée…" {...champ('validite')} />
          </div>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-outline" onClick={onClose}>Annuler</button>
          <button className="btn btn-success" disabled={enCours}>{enCours ? 'Enregistrement…' : 'Enregistrer'}</button>
        </div>
      </form>
    </Modal>
  );
}

// La fiche d'une démarche : tout ce que le citoyen lit avant de déposer,
// et ce que le guichet en a fait.
const RETRAIT = { NUMERIQUE: 'Document numérique', GUICHET: 'Retrait au guichet' };

function FicheService({ code, libelles, onClose, onModifier }) {
  const { showToast } = useToast();
  const [s, setS] = useState(null);

  useEffect(() => {
    Administration.service(code).then(({ ok, data }) => {
      if (ok) setS(data.service);
      else { showToast('error', data.message); onClose(); }
    });
    // onClose change à chaque rendu du parent : la fiche ne se recharge
    // que si l'on ouvre une autre démarche.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, showToast]);

  const liste = (v) => (Array.isArray(v) ? v : []);

  return (
    <Modal open onClose={onClose} maxWidth={780} align="start">
      {!s ? <div className="adm-vide"><div className="spinner" /></div> : (
        <div className="adm-fiche">
          <div className="adm-fiche-tete">
            <span className="adm-service-icone grand"><ServiceIcon code={s.code} size={28} /></span>
            <div>
              <h2>{s.libelle}</h2>
              <span className="mono">{s.code}</span>
            </div>
            {s.actif
              ? <span className="badge badge-valide"><Icon name="check" size={13} /> Ouverte</span>
              : <span className="badge badge-rejete"><Icon name="x" size={13} /> Retirée</span>}
          </div>

          {s.description && <p className="adm-fiche-resume">{s.description}</p>}

          <div className="adm-chiffres adm-chiffres-6">
            <div><strong>{s.demandes}</strong><span>Demandes</span></div>
            <div><strong>{s.en_cours}</strong><span>En cours</span></div>
            <div><strong>{s.delivrees}</strong><span>Délivrées</span></div>
            <div><strong>{s.rejetees}</strong><span>Rejetées</span></div>
            <div><strong>{s.vues ?? 0}</strong><span>Consultations</span></div>
            <div><strong>{s.taux_reussite != null ? `${s.taux_reussite} %` : '-'}</strong><span>Taux de réussite</span></div>
          </div>

          <dl className="adm-details">
            <dt>Autorité</dt><dd>{s.ministere || '-'}</dd>
            <dt>Délai de traitement</dt><dd>{s.delai_traitement != null ? `${s.delai_traitement} jour(s)` : '-'}</dd>
            <dt>Coût</dt><dd>{s.cout || '-'}</dd>
            <dt>Validité du document</dt><dd>{s.validite || '-'}</dd>
            <dt>Remise</dt><dd>{RETRAIT[s.mode_retrait] || s.mode_retrait || '-'}</dd>
          </dl>

          {s.description_longue && (
            <section className="adm-fiche-bloc">
              <h3>Présentation</h3>
              <p>{s.description_longue}</p>
            </section>
          )}

          <div className="adm-fiche-colonnes">
            {liste(s.documents_requis).length > 0 && (
              <section className="adm-fiche-bloc">
                <h3>Pièces à joindre</h3>
                <ul className="adm-fiche-liste">
                  {liste(s.documents_requis).map((d, i) => <li key={i}><Icon name="paperclip" size={13} /> {d}</li>)}
                </ul>
              </section>
            )}
            {liste(s.prerequis).length > 0 && (
              <section className="adm-fiche-bloc">
                <h3>Prérequis</h3>
                <ul className="adm-fiche-liste">
                  {liste(s.prerequis).map((d, i) => <li key={i}><Icon name="check" size={13} /> {d}</li>)}
                </ul>
              </section>
            )}
          </div>

          {liste(s.etapes).length > 0 && (
            <section className="adm-fiche-bloc">
              <h3>Étapes</h3>
              <ol className="adm-fiche-etapes">
                {liste(s.etapes).map((e, i) => (
                  <li key={i}>
                    <span>{e.numero ?? i + 1}</span>
                    <div><strong>{e.titre}</strong>{e.description && <p>{e.description}</p>}</div>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {liste(s.faq).length > 0 && (
            <section className="adm-fiche-bloc">
              <h3>Questions fréquentes</h3>
              {liste(s.faq).map((q, i) => (
                <details key={i} className="adm-fiche-faq">
                  <summary>{q.question}</summary>
                  <p>{q.reponse}</p>
                </details>
              ))}
            </section>
          )}

          {liste(s.services_lies).length > 0 && (
            <section className="adm-fiche-bloc">
              <h3>Démarches liées</h3>
              {liste(s.services_lies).map((c) => <span key={c} className="adm-puce">{libelles[c] || c}</span>)}
            </section>
          )}

          <div className="modal-actions">
            <button type="button" className="btn btn-outline" onClick={onClose}>Fermer</button>
            <button type="button" className="btn btn-success" onClick={() => onModifier(s)}>
              <Icon name="edit" size={14} /> Modifier
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
