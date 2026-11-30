import { useEffect, useState } from 'react';
import { Demandes } from '../../api';
import { useToast } from '../../context/ToastContext';
import { formatDate, labelAction } from '../../utils/helpers';
import Badge from '../../components/Badge';
import Icon from '../../components/Icon';

const TL_ICONS = { SOUMISSION: 'mail', VALIDE: 'check', REJETE: 'x', EN_COURS: 'refresh', COMMENTAIRE: 'message' };

// Le formulaire citoyen imbrique certains champs ('declaration.enfant.nom',
// 'declaration.transport.categorie'...), parfois sur plusieurs niveaux.
// On déplie tout, sinon un champ objet se retrouve rendu tel quel en JSX
// et React refuse — c'est l'inverse exact de l'imbrication faite au dépôt.
function aplatir(obj, prefixe = '') {
  return Object.entries(obj).reduce((acc, [cle, valeur]) => {
    const nom = prefixe ? `${prefixe} ${cle}` : cle;
    if (valeur && typeof valeur === 'object' && !Array.isArray(valeur)) {
      Object.assign(acc, aplatir(valeur, nom));
    } else {
      acc[nom] = valeur;
    }
    return acc;
  }, {});
}

export default function DemandeDetailModal({ id, onClose, onValider, onRejeter }) {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      const { ok, data: resp } = await Demandes.getDetail(id);
      if (!ok) { setError(resp.message); return; }
      setData(resp);
    })();
  }, [id]);

  const telechargerFichier = async (e, filename, nom) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(Demandes.fichierUrl(filename), { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error('Fichier introuvable');
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = nom;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch {
      showToast('error', 'Impossible de télécharger le fichier');
    }
  };

  const d = data?.demande;
  const h = data?.historique || [];
  // Les démarches de la mairie et du transport sont instruites et délivrées
  // par eux : le guichet les transmet et en suit l'avancement, il ne les
  // valide ni ne les rejette.
  const traitable = d && !d.partenaire_code && (d.statut === 'EN_ATTENTE' || d.statut === 'EN_COURS');

  let meta = {}, fichiers = [];
  if (d) {
    const brut = { ...d.metadata };
    fichiers = brut.fichiers || [];
    delete brut.fichiers; delete brut.service_code;
    // 'mairie' et 'transport' ne font que reprendre 'declaration' (parfois
    // enrichi d'un ou deux champs calculés, ex. hors_delai) pour l'envoyer
    // à l'autorité partenaire : on ne garde que ce qui n'y figure pas déjà,
    // sinon chaque champ du formulaire s'affiche en double.
    for (const cle of ['mairie', 'transport']) {
      if (brut[cle] && typeof brut[cle] === 'object') {
        const { declaration, ...reste } = brut[cle];
        Object.assign(brut, reste);
        delete brut[cle];
      }
    }
    meta = aplatir(brut);
  }
  const champsMeta = Object.entries(meta).filter(([k]) => k !== 'notes');

  return (
    <div className="modal-overlay open" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-detail">
        <div className="modal-detail-header">
          <div>
            <div className="modal-detail-title">{d ? `${d.service_libelle} ${d.numero_suivi}` : 'Détail de la demande'}</div>
            <div className="modal-detail-sub">
              {d && <><Badge statut={d.statut} /> &nbsp;·&nbsp; Soumis le {formatDate(d.date_soumission)}</>}
            </div>
          </div>
          <button className="modal-close" onClick={onClose} style={{ display: 'inline-flex' }}><Icon name="x" size={20} /></button>
        </div>

        <div className="modal-body">
          {error && <p style={{ color: 'var(--danger)', textAlign: 'center', padding: '2rem' }}>{error}</p>}
          {!data && !error && <p style={{ color: 'var(--muted)', textAlign: 'center', padding: '2rem' }}>Chargement…</p>}

          {d && (
            <>
              <div className="detail-section">
                <div className="detail-section-title" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}><Icon name="user" size={16} /> Citoyen</div>
                <div className="meta-grid">
                  <div className="meta-item"><span className="meta-key">Nom complet</span><span className="meta-val">{d.prenom} {d.nom}</span></div>
                  <div className="meta-item"><span className="meta-key">UIN</span><span className="meta-val">{d.uin}</span></div>
                  <div className="meta-item"><span className="meta-key">Téléphone</span><span className="meta-val">{d.telephone || '-'}</span></div>
                  <div className="meta-item"><span className="meta-key">Email</span><span className="meta-val">{d.email || '-'}</span></div>
                </div>
              </div>

              {champsMeta.length > 0 && (
                <div className="detail-section">
                  <div className="detail-section-title" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}><Icon name="clipboard" size={16} /> Formulaire rempli par le citoyen</div>
                  <div className="meta-grid">
                    {champsMeta.map(([k, v]) => v ? (
                      <div className="meta-item" key={k}>
                        <span className="meta-key">{k.replace(/_/g, ' ')}</span>
                        <span className="meta-val">{v}</span>
                      </div>
                    ) : null)}
                  </div>
                </div>
              )}

              {fichiers.length > 0 && (
                <div className="detail-section">
                  <div className="detail-section-title" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}><Icon name="paperclip" size={16} /> Documents joints ({fichiers.length})</div>
                  <div className="fichiers-list">
                    {fichiers.map((f, i) => (
                      <div className="fichier-item" key={i}>
                        <div className="fichier-info">
                          <span className="fichier-icon" style={{ color: 'var(--primary)' }}><Icon name="scroll" size={18} /></span>
                          <div>
                            <div className="fichier-nom">{f.nom_original}</div>
                            <div className="fichier-taille">{(f.taille / 1024).toFixed(0)} Ko</div>
                          </div>
                        </div>
                        <a className="btn-dl" href="#" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }} onClick={(e) => telechargerFichier(e, f.nom_stockage, f.nom_original)}><Icon name="download" size={14} /> Télécharger</a>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="detail-section">
                <div className="detail-section-title" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}><Icon name="history" size={16} /> Historique des actions</div>
                <div className="timeline">
                  {h.map((ev, i) => (
                    <div className="tl-item" key={i}>
                      <div className={`tl-dot ${ev.action.toLowerCase()}`}><Icon name={TL_ICONS[ev.action] || 'history'} size={13} /></div>
                      <div className="tl-content">
                        <div className="tl-action">{labelAction(ev.action)}</div>
                        <div className="tl-agent">{ev.agent_nom ? `${ev.agent_prenom} ${ev.agent_nom}` : 'Système'}</div>
                        {ev.commentaire && <div className="tl-comment">{ev.commentaire}</div>}
                      </div>
                      <div className="tl-date">{formatDate(ev.created_at)}</div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="modal-actions">
          {traitable ? (
            <>
              <button className="btn btn-outline" onClick={onClose}>Fermer</button>
              <button className="btn btn-danger" onClick={() => { onClose(); onRejeter(d.id); }}><Icon name="x" size={15} /> Rejeter</button>
              <button className="btn btn-success" onClick={() => { onClose(); onValider(d.id); }}><Icon name="check" size={15} /> Valider</button>
            </>
          ) : (
            <button className="btn btn-primary" onClick={onClose}>Fermer</button>
          )}
        </div>
      </div>
    </div>
  );
}
