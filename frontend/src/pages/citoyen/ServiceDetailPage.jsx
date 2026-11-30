import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Demandes } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useCitoyen } from '../../context/CitoyenContext';
import { useToast } from '../../context/ToastContext';
import Icon, { ServiceIcon } from '../../components/Icon';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import TipsAndUpdatesRounded from '@mui/icons-material/TipsAndUpdatesRounded';
import DemandeFormModal from './DemandeFormModal';

// Les autorités qui ont leur propre espace agent, distinct du guichet. Un
// service relevant d'une autre administration (ministère de l'Intérieur,
// Affaires étrangères…) n'a pas encore le sien : pas de carte à afficher.
const ESPACES_AGENT = {
  Mairie: { route: '/mairie', label: 'Vous êtes agent de la mairie ?', sujet: "les dossiers de l'état civil" },
  'Ministère des Transports': { route: '/transport', label: 'Vous êtes agent du centre SIGPC ?', sujet: 'les dossiers du permis de conduire' },
};

export default function ServiceDetailPage() {
  const { code } = useParams();
  const navigate = useNavigate();
  const { token, role } = useAuth();
  // Seul un citoyen connecté dépose ; un agent ou l'administrateur qui
  // ouvre la page la consulte en aperçu, comme un visiteur.
  const citoyen = Boolean(token) && role === 'CITOYEN';
  const apercu = Boolean(token) && !citoyen;
  const { chargerDemandes } = useCitoyen();
  const { showToast } = useToast();

  const [service, setService] = useState(null);
  const [catalogue, setCatalogue] = useState([]);
  const [tab, setTab] = useState('apercu');
  const [descOpen, setDescOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState(null);
  const [showForm, setShowForm] = useState(false);

  // Accessible sans connexion : un visiteur consulte la fiche avant de
  // décider de créer un compte, il ne s'authentifie qu'au moment de déposer.
  useEffect(() => {
    (async () => {
      const { ok, data } = await Demandes.getServiceDetail(code);
      if (!ok) { showToast('error', 'Service introuvable'); navigate(citoyen ? '/citoyen' : '/'); return; }
      setService(data.service);
      setTab('apercu');
    })();
  }, [code]); // eslint-disable-line

  useEffect(() => {
    (async () => {
      const { ok, data } = await Demandes.getCatalogue();
      if (ok) setCatalogue(data.services || []);
    })();
  }, []);

  const demarrer = () => {
    if (apercu) { showToast('info', 'Aperçu : seul un citoyen peut déposer une demande'); return; }
    if (!token) { navigate(`/login?service=${code}`); return; }
    setShowForm(true);
  };

  if (!service) {
    return <div className="container" style={{ padding: '2rem', color: 'var(--muted)' }}>Chargement…</div>;
  }

  const s = service;
  const prereq = s.prerequis || s.documents_requis || [];
  const etapes = s.etapes || [];
  const faq = s.faq || [];
  const lies = (s.services_lies || []).map((c) => catalogue.find((x) => x.code === c)).filter(Boolean);
  const espaceAgent = ESPACES_AGENT[s.ministere];

  const detailTabs = [['apercu', 'Aperçu'], ['prerequis', 'Prérequis'], ['processus', 'Processus'], ['faq', 'FAQ'], ['lies', 'Services liés']];

  return (
    <div id="page-detail" className="page active">
      <div className="detail-header">
        <div className="detail-header-photo" aria-hidden="true">
          <img src="/images/batiment-officiel.png" alt="" />
        </div>
        <div className="container">
          <button className="back-btn" onClick={() => navigate(citoyen ? '/citoyen' : '/')} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}><Icon name="arrowLeft" size={16} /> Retour aux services</button>
          <motion.div
            className="detail-title-row"
            key={s.code}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
          >
            <span className="detail-icon-badge"><ServiceIcon code={s.code} size={26} color="ffffff" /></span>
            <div>
              <div className="detail-title">{s.libelle}</div>
              <div className="detail-meta">
                <span className="detail-meta-item" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}><Icon name="landmark" size={14} /> {s.ministere}</span>
                <span className="detail-meta-item" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}><Icon name="paperclip" size={14} /> {s.documents_requis?.length || 0} documents requis</span>
                {/*<span className="detail-vues">👁 {s.vues} personnes ont consulté ce service récemment</span>*/}
              </div>
            </div>
          </motion.div>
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
            <AnimatePresence mode="wait">
              {tab === 'apercu' && (
                <motion.div
                  className="tab-content active" key="apercu"
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.25, ease: 'easeOut' }}
                >
                  <div className="card">
                    <div className="card-title">Description du service</div>
                    <div className="desc-text">
                      <div className={descOpen ? '' : 'desc-truncated'}>{s.description_longue || s.description || ''}</div>
                      <button className="voir-plus" onClick={() => setDescOpen(!descOpen)}>{descOpen ? 'Voir moins ↑' : 'Voir plus ↓'}</button>
                    </div>
                  </div>
                  <div className="notice notice-warning">
                    <div className="notice-icon"><ErrorOutlineRounded style={{ fontSize: 20 }} /></div>
                    <div>
                      <div className="notice-title">Information importante</div>
                      <div className="notice-body">Assurez-vous que tous vos documents sont au format demandé et clairement lisibles pour éviter tout retard.</div>
                    </div>
                  </div>
                  <div className="notice notice-info">
                    <div className="notice-icon"><TipsAndUpdatesRounded style={{ fontSize: 20 }} /></div>
                    <div>
                      <div className="notice-title">Conseil utile</div>
                      <div className="notice-body">Suivez l'avancement de votre demande en temps réel grâce aux notifications email et SMS.</div>
                    </div>
                  </div>
                </motion.div>
              )}

              {tab === 'prerequis' && (
                <motion.div
                  className="tab-content active" key="prerequis"
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.25, ease: 'easeOut' }}
                >
                  <div className="card">
                    <div className="card-title"><Icon name="paperclip" size={18} /> Documents requis</div>
                    <ul className="prereq-list">
                      {prereq.map((p, i) => (
                        <li className="prereq-item" key={i}><span className="prereq-icon" style={{ color: 'var(--primary)' }}><Icon name="scroll" size={16} /></span><span>{p}</span></li>
                      ))}
                    </ul>
                  </div>
                </motion.div>
              )}

              {tab === 'processus' && (
                <motion.div
                  className="tab-content active" key="processus"
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.25, ease: 'easeOut' }}
                >
                  <div className="card">
                    <div className="card-title"><Icon name="refresh" size={18} /> Étapes du processus</div>
                    <div className="steps">
                      {etapes.map((e, i) => (
                        <motion.div
                          className="step" key={i}
                          initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.3, delay: i * 0.08 }}
                        >
                          <div className="step-left"><div className="step-num">{e.numero}</div><div className="step-line"></div></div>
                          <div className="step-content"><div className="step-title">{e.titre}</div><div className="step-desc">{e.description}</div></div>
                        </motion.div>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}

              {tab === 'faq' && (
                <motion.div
                  className="tab-content active" key="faq"
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.25, ease: 'easeOut' }}
                >
                  <div className="card">
                    <div className="card-title"><Icon name="message" size={18} /> Questions fréquentes</div>
                    <div className="faq-list">
                      {faq.map((f, i) => (
                        <div className={`faq-item ${openFaq === i ? 'open' : ''}`} key={i}>
                          <div className="faq-question" onClick={() => setOpenFaq(openFaq === i ? null : i)}>
                            <span>{f.question}</span>
                            <motion.span className="faq-arrow" animate={{ rotate: openFaq === i ? 180 : 0 }} transition={{ duration: 0.2 }}>▼</motion.span>
                          </div>
                          <AnimatePresence initial={false}>
                            {openFaq === i && (
                              <motion.div
                                className="faq-reponse-wrap"
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.25, ease: 'easeOut' }}
                                style={{ overflow: 'hidden' }}
                              >
                                <div className="faq-reponse">{f.reponse}</div>
                              </motion.div>
                            )}
                          </AnimatePresence>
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
                </motion.div>
              )}

              {tab === 'lies' && (
                <motion.div
                  className="tab-content active" key="lies"
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.25, ease: 'easeOut' }}
                >
                  <div className="card">
                    <div className="card-title"><Icon name="link" size={18} /> Services administratifs connexes</div>
                    <div className="related-grid">
                      {lies.length ? lies.map((l) => (
                        <motion.div
                          className="related-card" key={l.code}
                          onClick={() => navigate(citoyen ? `/citoyen/service/${l.code}` : `/services/${l.code}`)}
                          whileHover={{ y: -3 }} whileTap={{ scale: 0.98 }}
                        >
                          <div className="related-icon" style={{ color: 'var(--primary)' }}><ServiceIcon code={l.code} size={20} /></div>
                          <div className="related-name">{l.libelle}</div>
                          <div className="related-min">{l.ministere}</div>
                        </motion.div>
                      )) : <p style={{ color: 'var(--muted)', fontSize: '0.88rem' }}>Aucun service lié</p>}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Sidebar */}
            <motion.div
              initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.1, ease: 'easeOut' }}
            >
              <div className="info-card">
                <div className="info-card-header">Informations clés</div>
                <div className="info-row">
                  <span className="info-row-label"><span className="info-icon"><Icon name="calendar" size={15} /></span><span className="info-label">Délai de traitement</span></span>
                  <span className="info-value">{s.delai_traitement} jour(s) ouvrable(s)</span>
                </div>
                <div className="info-row">
                  <span className="info-row-label"><span className="info-icon"><Icon name="banknote" size={15} /></span><span className="info-label">Coût</span></span>
                  <span className="info-value gratuit">{s.cout || 'Gratuit'}</span>
                </div>
                <div className="info-row">
                  <span className="info-row-label"><span className="info-icon"><Icon name="history" size={15} /></span><span className="info-label">Validité</span></span>
                  <span className="info-value">{s.validite || '-'}</span>
                </div>
                <div className="info-row" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '0.4rem' }}>
                  <span className="info-row-label"><span className="info-icon"><Icon name="gauge" size={15} /></span><span className="info-label">Taux de réussite</span></span>
                  <div style={{ width: '100%' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.3rem' }}>
                      <span style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>Basé sur les demandes récentes</span>
                      <span className="info-value" style={{ fontSize: '1rem' }}>{s.taux_reussite}%</span>
                    </div>
                    <div className="taux-bar"><div className="taux-fill" style={{ width: `${s.taux_reussite}%` }}></div></div>
                  </div>
                </div>
              </div>
              <motion.button
                className="btn-cta" onClick={demarrer}
                whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
              >
                Faire une demande →
              </motion.button>
              <p style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem', fontSize: '0.75rem', color: 'var(--muted)', marginTop: '0.6rem' }}><Icon name="lock" size={13} /> Authentification sécurisée</p>
            </motion.div>
          </div>
        </div>
      </div>

      {showForm && (
        <DemandeFormModal
          service={s}
          onClose={() => setShowForm(false)}
          onSubmitted={async (numero) => {
            setShowForm(false);
            showToast('success', `Demande soumise avec succès ! N° de suivi : ${numero}`);
            // Sans ce rechargement, le tableau de bord et « Mes demandes »
            // continuent d'afficher la liste chargée à l'ouverture de la
            // session — la nouvelle demande n'apparaît qu'après un F5.
            await chargerDemandes();
            navigate('/citoyen');
          }}
        />
      )}
    </div>
  );
}
