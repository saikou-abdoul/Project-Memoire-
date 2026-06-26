import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Demandes } from '../../api';
import { useCitoyen } from '../../context/CitoyenContext';
import { useToast } from '../../context/ToastContext';
import Icon, { ServiceIcon } from '../../components/Icon';
import DemandeFormModal from './DemandeFormModal';

export default function ServiceDetailPage() {
  const { code } = useParams();
  const navigate = useNavigate();
  const { catalogue, chargerDemandes } = useCitoyen();
  const { showToast } = useToast();

  const [service, setService] = useState(null);
  const [tab, setTab] = useState('apercu');
  const [descOpen, setDescOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState(null);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    (async () => {
      const { ok, data } = await Demandes.getServiceDetail(code);
      if (!ok) { showToast('error', 'Service introuvable'); navigate('/citoyen'); return; }
      setService(data.service);
      setTab('apercu');
    })();
  }, [code]); // eslint-disable-line

  if (!service) {
    return <div className="container" style={{ padding: '2rem', color: 'var(--muted)' }}>Chargement…</div>;
  }

  const s = service;
  const prereq = s.prerequis || s.documents_requis || [];
  const etapes = s.etapes || [];
  const faq = s.faq || [];
  const lies = (s.services_lies || []).map((c) => catalogue.find((x) => x.code === c)).filter(Boolean);

  const detailTabs = [['apercu', 'Aperçu'], ['prerequis', 'Prérequis'], ['processus', 'Processus'], ['faq', 'FAQ'], ['lies', 'Services liés']];

  return (
    <div id="page-detail" className="page active">
      <div className="detail-header">
        <div className="container">
          <button className="back-btn" onClick={() => navigate('/citoyen')} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}><Icon name="arrowLeft" size={16} /> Retour aux services</button>
          <div className="detail-title">{s.libelle}</div>
          <div className="detail-meta">
            <span className="detail-meta-item" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}><Icon name="landmark" size={14} /> {s.ministere}</span>
            <span className="detail-meta-item" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}><Icon name="paperclip" size={14} /> {s.documents_requis?.length || 0} documents requis</span>
            {/*<span className="detail-vues">👁 {s.vues} personnes ont consulté ce service récemment</span>*/}
          </div>
          <div className="detail-tabs">
            {detailTabs.map(([id, label]) => (
              <div key={id} className={`detail-tab ${tab === id ? 'active' : ''}`} onClick={() => setTab(id)}>{label}</div>
            ))}
          </div>
        </div>
      </div>

      <div className="detail-body">
        <div className="container" style={{ paddingTop: '1.5rem' }}>
          <div className="detail-grid">
            <div>
              {tab === 'apercu' && (
                <div className="tab-content active">
                  <div className="card">
                    <div className="card-title">Description du service</div>
                    <div className="desc-text">
                      <div className={descOpen ? '' : 'desc-truncated'}>{s.description_longue || s.description || ''}</div>
                      <button className="voir-plus" onClick={() => setDescOpen(!descOpen)}>{descOpen ? 'Voir moins ↑' : 'Voir plus ↓'}</button>
                    </div>
                  </div>
                  <div className="notice notice-warning">
                    <div className="notice-icon"><Icon name="alert" size={20} /></div>
                    <div>
                      <div className="notice-title">Information importante</div>
                      <div className="notice-body">Assurez-vous que tous vos documents sont au format demandé et clairement lisibles pour éviter tout retard.</div>
                    </div>
                  </div>
                  <div className="notice notice-info">
                    <div className="notice-icon"><Icon name="lightbulb" size={20} /></div>
                    <div>
                      <div className="notice-title">Conseil utile</div>
                      <div className="notice-body">Suivez l'avancement de votre demande en temps réel grâce aux notifications email et SMS.</div>
                    </div>
                  </div>
                </div>
              )}

              {tab === 'prerequis' && (
                <div className="tab-content active">
                  <div className="card">
                    <div className="card-title"><Icon name="paperclip" size={18} /> Documents requis</div>
                    <ul className="prereq-list">
                      {prereq.map((p, i) => (
                        <li className="prereq-item" key={i}><span className="prereq-icon" style={{ color: 'var(--primary)' }}><Icon name="scroll" size={16} /></span><span>{p}</span></li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {tab === 'processus' && (
                <div className="tab-content active">
                  <div className="card">
                    <div className="card-title"><Icon name="refresh" size={18} /> Étapes du processus</div>
                    <div className="steps">
                      {etapes.map((e, i) => (
                        <div className="step" key={i}>
                          <div className="step-left"><div className="step-num">{e.numero}</div><div className="step-line"></div></div>
                          <div className="step-content"><div className="step-title">{e.titre}</div><div className="step-desc">{e.description}</div></div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {tab === 'faq' && (
                <div className="tab-content active">
                  <div className="card">
                    <div className="card-title"><Icon name="message" size={18} /> Questions fréquentes</div>
                    <div className="faq-list">
                      {faq.map((f, i) => (
                        <div className={`faq-item ${openFaq === i ? 'open' : ''}`} key={i}>
                          <div className="faq-question" onClick={() => setOpenFaq(openFaq === i ? null : i)}>
                            <span>{f.question}</span><span className="faq-arrow">▼</span>
                          </div>
                          <div className="faq-reponse">{f.reponse}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="notice notice-info">
                    <div className="notice-icon"><Icon name="phone" size={20} /></div>
                    <div>
                      <div className="notice-title">Besoin d'aide ?</div>
                      <div className="notice-body">Contactez notre centre de support au <strong>+224 622 000 000</strong> du lundi au vendredi de 8h à 17h.</div>
                    </div>
                  </div>
                </div>
              )}

              {tab === 'lies' && (
                <div className="tab-content active">
                  <div className="card">
                    <div className="card-title"><Icon name="link" size={18} /> Services administratifs connexes</div>
                    <div className="related-grid">
                      {lies.length ? lies.map((l) => (
                        <div className="related-card" key={l.code} onClick={() => navigate(`/citoyen/service/${l.code}`)}>
                          <div className="related-icon" style={{ color: 'var(--primary)' }}><ServiceIcon code={l.code} size={20} /></div>
                          <div className="related-name">{l.libelle}</div>
                          <div className="related-min">{l.ministere}</div>
                        </div>
                      )) : <p style={{ color: 'var(--muted)', fontSize: '0.88rem' }}>Aucun service lié</p>}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Sidebar */}
            <div>
              <div className="info-card">
                <div className="info-card-header">Informations clés</div>
                <div className="info-row"><span className="info-label">Délai de traitement</span><span className="info-value">{s.delai_traitement} jour(s) ouvrable(s)</span></div>
                <div className="info-row"><span className="info-label">Coût</span><span className="info-value gratuit">{s.cout || 'Gratuit'}</span></div>
                <div className="info-row"><span className="info-label">Validité</span><span className="info-value">{s.validite || '—'}</span></div>
                <div className="info-row" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '0.4rem' }}>
                  <span className="info-label">Taux de réussite</span>
                  <div style={{ width: '100%' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.3rem' }}>
                      <span style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>Basé sur les demandes récentes</span>
                      <span className="info-value" style={{ fontSize: '1rem' }}>{s.taux_reussite}%</span>
                    </div>
                    <div className="taux-bar"><div className="taux-fill" style={{ width: `${s.taux_reussite}%` }}></div></div>
                  </div>
                </div>
              </div>
              <button className="btn-cta" onClick={() => setShowForm(true)}>Faire une demande →</button>
              <p style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem', fontSize: '0.75rem', color: 'var(--muted)', marginTop: '0.6rem' }}><Icon name="lock" size={13} /> Authentification sécurisée via MOSIP</p>
            </div>
          </div>
        </div>
      </div>

      {showForm && (
        <DemandeFormModal
          service={s}
          onClose={() => setShowForm(false)}
          onSubmitted={async (numero) => {
            setShowForm(false);
            await chargerDemandes();
            showToast('success', `✅ Demande soumise avec succès ! N° de suivi : ${numero}`);
            navigate('/citoyen');
          }}
        />
      )}
    </div>
  );
}
