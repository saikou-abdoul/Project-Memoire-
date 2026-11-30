import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useCitoyen } from '../../context/CitoyenContext';
import { useToast } from '../../context/ToastContext';
import { Demandes } from '../../api';
import { formatDate, formatUin } from '../../utils/helpers';
import Badge from '../../components/Badge';
import Icon, { ServiceIcon } from '../../components/Icon';
import Modal from '../../components/Modal';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import WalletPanel from './WalletPanel';
import TableauBordCitoyen from './TableauBordCitoyen';

// Les actes d'état civil dressés par la mairie, qui ont leur mise en page
// propre (ActePage.jsx) — les autres documents (titres, attestations)
// restent à l'écran générique.
const ACTES_ETAT_CIVIL = ['ActeNaissance', 'ActeDeces', 'ActeMariage', 'AttestationResidence', 'PermisConduire'];

export default function CitoyenPage() {
  const { wallet } = useCitoyen();
  // La rubrique vit dans l'adresse (?onglet=…) : le menu latéral
  // (CitoyenLayout) y mène depuis n'importe quelle page de l'espace.
  const [params, setParams] = useSearchParams();
  const tab = params.get('onglet') || 'tableau';
  const setTab = (id) => setParams(id === 'tableau' ? {} : { onglet: id });
  const p = wallet?.profil || {};

  return (
    <div id="page-citoyen" className="page active">
      <div className="container">
        {tab === 'tableau' && <TableauBordCitoyen allerA={setTab} />}
        {tab === 'identite' && (
          <div className="citoyen-tab">
            <IdCard
              p={p}
              vc={(wallet?.credentials || []).find((v) => v.type_vc === 'IDENTITE_NATIONALE')}
            />
            <WalletPanel />
          </div>
        )}
        {tab === 'demandes' && <DemandesTab />}
        {tab === 'services' && <ServicesTab />}
      </div>
    </div>
  );
}

// ── Carte d'identité numérique ────────────────────────────────
function IdCard({ p, vc }) {
  const { showToast } = useToast();
  // Clé, échéance et signature sont masquées par défaut : la carte reste
  // lisible par quelqu'un qui regarde l'écran par-dessus l'épaule.
  const [visible, setVisible] = useState(false);
  const cle = p.did || '';
  const signature = vc?.signature || '';
  const expiration = vc?.date_expiration
    ? new Date(vc.date_expiration).toLocaleDateString('fr-FR')
    : null;

  const copier = async (texte, quoi) => {
    try {
      await navigator.clipboard.writeText(texte);
      showToast('success', `${quoi} copiée`);
    } catch {
      showToast('error', 'Copie impossible');
    }
  };

  const boutonCopier = (texte, quoi) => visible && texte && (
    <button type="button" onClick={() => copier(texte, quoi)} aria-label={`Copier la ${quoi.toLowerCase()}`} title={`Copier la ${quoi.toLowerCase()}`}>
      <Icon name="copy" size={16} />
    </button>
  );

  return (
    <div className="id-card">
      <div className="id-card-header">
        <div className="id-card-country">
          <span className="id-card-flag">🇬🇳</span>
          <div>
            <div className="id-card-title">République de Guinée</div>
            <div className="id-card-sub">Identité Numérique Souveraine</div>
          </div>
        </div>
        <div className="mosip-badge-card"><span className="mosip-dot"></span>Vérifié · Registre national</div>
      </div>

      <div className="id-card-body">
        {/* Le portrait vient du registre, jamais du citoyen : c'est ce qui
            distingue une pièce d'identité d'un profil. À défaut — dossier
            enrôlé avant que le portrait existe — on garde la silhouette
            plutôt qu'un trou dans la carte. */}
        <div className="id-avatar">
          {p.photo_url
            ? <img src={p.photo_url} alt={`Portrait de ${p.prenom || ''} ${p.nom || ''}`.trim()} />
            : <Icon name="user" size={30} />}
        </div>
        <div className="id-info">
          <div className="id-nom">{p.nom || '-'}</div>
          <div className="id-prenom">{p.prenom || '-'}</div>
          <div className="id-fields">
            <div>
              <div className="id-field-label">Téléphone</div>
              <div className="id-field-value">{p.telephone || '-'}</div>
            </div>
            <div>
              <div className="id-field-label">Email</div>
              <div className="id-field-value" style={{ fontSize: '0.72rem' }}>{p.email || '-'}</div>
            </div>
          </div>
        </div>
      </div>

      <div className="id-uin-section">
        <div>
          <div className="id-uin-label">Numéro d'Identité Unique (UIN)</div>
          <div className="id-uin-value">{formatUin(p.uin)}</div>
        </div>
        <div className="id-verified-seal">
          <div className="id-seal-icon"><Icon name="shield" size={26} /></div>
          <div className="id-seal-text">Identité<br />certifiée</div>
        </div>
      </div>

      {/* Clé, échéance et signature de l'attestation, en pied de carte */}
      <div className="id-secret">
        <div className="id-secret-row">
          <div className="id-secret-field id-secret-grow">
            <span className="id-field-label">Clé d'identité numérique</span>
            <span className="id-secret-value">
              {!cle ? '-' : visible ? cle : '•••• •••• •••• •••• ••••'}
            </span>
          </div>
          <div className="id-secret-field">
            <span className="id-field-label">Expire le</span>
            <span className="id-secret-value">
              {!expiration ? '-' : visible ? expiration : '••/••/••••'}
            </span>
          </div>
          <div className="id-secret-actions">
            {boutonCopier(cle, 'Clé')}
            <button
              type="button"
              onClick={() => setVisible((v) => !v)}
              aria-pressed={visible}
              aria-label={visible ? 'Masquer la clé, la date et la signature' : 'Afficher la clé, la date et la signature'}
              title={visible ? 'Masquer' : 'Afficher'}
            >
              <Icon name={visible ? 'eyeOff' : 'eye'} size={16} />
            </button>
          </div>
        </div>
        <div className="id-secret-row">
          <div className="id-secret-field id-secret-grow">
            <span className="id-field-label">Signature</span>
            <span className="id-secret-value id-secret-sig" title={visible ? signature : undefined}>
              {!signature ? '-' : visible ? signature : '•••• •••• •••• •••• •••• •••• ••••'}
            </span>
          </div>
          <div className="id-secret-actions">
            {boutonCopier(signature, 'Signature')}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Onglet Mes Demandes ───────────────────────────────────────
function DemandesTab() {
  const { demandes: toutes } = useCitoyen();
  // La recherche de la barre du haut arrive ici (?q=…) : numéro ou service.
  const [params, setParams] = useSearchParams();
  // Sans accents ni majuscules : « declaration » trouve « Déclaration ».
  const norme = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const q = norme(params.get('q')).trim();
  const demandes = q
    ? toutes.filter((d) => norme(d.numero_suivi).includes(q) || norme(d.service).includes(q))
    : toutes;
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [dlId, setDlId] = useState(null);
  // La demande dont on affiche le motif de rejet — une seule à la fois.
  const [motifOuvert, setMotifOuvert] = useState(null);

  const telecharger = async (d) => {
    setDlId(d.id);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(Demandes.documentUrl(d.id), { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) {
        let msg = 'Erreur lors du téléchargement';
        try { const err = await res.json(); msg = err.message || msg; } catch { /* ignore */ }
        showToast('error', msg); return;
      }
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      // Le nom annoncé par le serveur l'emporte sur celui figé en base :
      // les dossiers validés avant le passage au PDF portent encore une
      // extension « .jsonld » qui ne correspond plus au fichier reçu.
      const entete = res.headers.get('content-disposition') || '';
      const nomServeur = decodeURIComponent(
        (entete.match(/filename\*=UTF-8''([^;]+)/) || [])[1]
        || (entete.match(/filename="([^"]+)"/) || [])[1] || '');
      a.download = nomServeur || d.document_final?.nom_original || 'document.pdf';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);
      showToast('success', 'Téléchargement démarré');
    } catch {
      showToast('error', 'Erreur réseau - vérifiez votre connexion');
    } finally { setDlId(null); }
  };

  return (
    <div className="citoyen-tab">
      <div className="card" style={{ marginBottom: '1rem' }}>
        <div className="card-title">  <span className="doc-icon-anim">
       <img
          src="/public/icons/icons8-document (1).gif"
          alt="Document"
          width={18}
          height={18}
          style={{ verticalAlign: 'middle', marginRight: 6 }}
        />  </span> Mes demandes</div>
        {q && (
          <p style={{ fontSize: '0.85rem', color: 'var(--muted)', margin: '-0.3rem 0 0.8rem' }}>
            {demandes.length} résultat{demandes.length > 1 ? 's' : ''} pour « {params.get('q')} » -{' '}
            <button className="btn-lien" onClick={() => setParams({ onglet: 'demandes' })}
                    style={{ border: 0, background: 'none', padding: 0, color: 'var(--primary)', cursor: 'pointer', textDecoration: 'underline', font: 'inherit' }}>
              tout afficher
            </button>
          </p>
        )}
        <div className="table-wrap">
          <table>
            <thead><tr><th>N° Suivi</th><th>Service</th><th>Statut</th><th>Soumis le</th><th>Traité le</th><th>Document</th></tr></thead>
            <tbody>
              {demandes.length === 0 ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--muted)', padding: '2.5rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '0.5rem', color: 'var(--border)' }}><Icon name="inbox" size={32} /></div>
                  {q ? 'Aucune demande ne correspond à votre recherche.' : <>
                    Aucune demande pour le moment.<br />
                    <span style={{ fontSize: '0.82rem' }}>Consultez le catalogue de services pour commencer.</span>
                  </>}
                </td></tr>
              ) : demandes.map((d) => (
                <tr key={d.id}>
                  <td><code style={{ fontSize: '0.78rem', color: 'var(--primary)' }}>{d.numero_suivi}</code></td>
                  <td style={{ fontSize: '0.88rem' }}>{d.service}</td>
                  <td>
                    <Badge statut={d.statut} />
                    {/* Le motif existe déjà côté serveur depuis toujours — il n'était
                        simplement jamais montré au citoyen, qui ne savait donc pas
                        pourquoi sa demande avait été rejetée. En modale plutôt qu'en
                        clair dans le tableau : la ligne reste compacte, et un motif
                        long ne déforme pas les colonnes voisines. */}
                    {d.statut === 'REJETE' && d.motif_rejet && (
                      <div>
                        <button className="btn btn-outline btn-sm" style={{ marginTop: '0.35rem' }}
                                onClick={() => setMotifOuvert(d)}>
                          <ErrorOutlineRounded style={{ fontSize: 15 }} /> Voir le motif
                        </button>
                      </div>
                    )}
                  </td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>{formatDate(d.date_soumission)}</td>
                  <td style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>{d.date_traitement ? formatDate(d.date_traitement) : '-'}</td>
                  <td>
                    {d.statut === 'VALIDE' && d.document_final && (
                      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                        {/* La page du document existait et sa route aussi, mais
                            rien n'y menait : le citoyen ne pouvait que
                            télécharger le PDF, et n'a donc jamais vu l'écran qui
                            permet de ranger le document dans son portefeuille.
                            Deux destinations : l'acte de naissance a sa mise en
                            page propre, les autres se composent génériquement. */}
                        {/* Seulement si une attestation est attachée. Les
                            demandes antérieures à la signature cryptographique
                            ne portent qu'un PDF : leur ouvrir cette page ne
                            donnerait qu'un message d'erreur, là où « Télécharger »
                            leur rend encore leur document. */}
                        {d.document_final?.credential_id && (
                          <button className="btn btn-outline btn-sm"
                                  onClick={() => navigate(
                                    // C'est le DOCUMENT délivré qui décide de la page, pas le
                                    // service demandé : une déclaration de naissance ou de décès
                                    // signée produit elle aussi un acte d'état civil (voir
                                    // partenaires.controller.js), et mérite la même mise en
                                    // page officielle qu'une copie — pas l'écran générique.
                                    ACTES_ETAT_CIVIL.includes(d.document_final?.type_vc)
                                      ? `/citoyen/acte/${d.id}`
                                      : `/citoyen/document/${d.id}`,
                                    // Le retour ramène ici, à « Mes demandes »
                                    { state: { retour: '/citoyen?onglet=demandes' } })}>
                            <Icon name="scroll" size={15} />
                            {ACTES_ETAT_CIVIL.includes(d.document_final?.type_vc) ? " Ouvrir l'acte" : ' Ouvrir'}
                          </button>
                        )}
                        <button className="btn btn-success btn-sm" disabled={dlId === d.id} onClick={() => telecharger(d)}>
                          {dlId === d.id ? '…' : <><Icon name="download" size={15} /> Télécharger</>}
                        </button>
                      </div>
                    )}
                    {d.statut === 'VALIDE' && !d.document_final && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.78rem', color: 'var(--success)', fontWeight: 600 }}><Icon name="building" size={15} /> Retrait au guichet</span>
                    )}
                    {d.statut === 'REJETE' && (
                      <button className="btn btn-outline btn-sm" onClick={() => navigate(`/citoyen/service/${d.service_code || ''}`)}><Icon name="refresh" size={15} /> Nouvelle demande</button>
                    )}
                    {d.statut !== 'VALIDE' && d.statut !== 'REJETE' && '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={!!motifOuvert} onClose={() => setMotifOuvert(null)} maxWidth={440}>
        {motifOuvert && (
          <div style={{ padding: '1.6rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', marginBottom: '1.2rem' }}>
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                width: 44, height: 44, borderRadius: '50%',
                background: 'rgba(217,83,79,0.12)', color: 'var(--danger)',
              }}>
                <ErrorOutlineRounded style={{ fontSize: 24 }} />
              </div>
              <div>
                <strong style={{ display: 'block', fontSize: '1.05rem' }}>Demande rejetée</strong>
                <span style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                  {motifOuvert.service} <code>{motifOuvert.numero_suivi}</code>
                </span>
              </div>
            </div>
            <p style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--muted)', marginBottom: '0.4rem' }}>
              Motif communiqué
            </p>
            <p style={{
              fontSize: '0.94rem', lineHeight: 1.55, color: 'var(--text)',
              background: 'rgba(217,83,79,0.07)', borderLeft: '3px solid var(--danger)',
              borderRadius: '8px', padding: '0.85rem 1rem',
            }}>
              {motifOuvert.motif_rejet}
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '1.3rem' }}>
              <button className="btn btn-outline btn-sm" onClick={() => setMotifOuvert(null)}>Fermer</button>
              <button className="btn btn-primary btn-sm"
                      onClick={() => { navigate(`/citoyen/service/${motifOuvert.service_code || ''}`); setMotifOuvert(null); }}>
                <Icon name="refresh" size={14} /> Faire une nouvelle demande
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

// ── Onglet Services (catalogue) ───────────────────────────────
function ServicesTab() {
  const { catalogue } = useCitoyen();
  const navigate = useNavigate();

  return (
    <div className="citoyen-tab">
      <div className="card">
        <div className="card-title"><Icon name="folder" size={18} /> Choisissez un service administratif</div>
        <div className="services-grid">
          {catalogue.length === 0 ? (
            <p style={{ color: 'var(--muted)' }}>Chargement du catalogue…</p>
          ) : catalogue.map((s) => (
            <div className="service-card" key={s.code} onClick={() => navigate(`/citoyen/service/${s.code}`)}>
              <div className="service-icon" style={{ color: 'var(--primary)' }}><ServiceIcon code={s.code} /></div>
              <div className="service-name">{s.libelle}</div>
              <div className="service-ministry">{s.ministere}</div>
              <div className="service-delay">Délai : {s.delai_traitement} j · {s.cout || 'Gratuit'}</div>
            {/* {s.vues ? <div style={{ fontSize: '0.75rem', color: 'var(--muted)', marginTop: '0.3rem' }}>👁 {s.vues} consultations</div> : null} */}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
