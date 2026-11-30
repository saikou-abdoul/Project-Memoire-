import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Demandes } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/helpers';
import Badge from '../../components/Badge';
import Modal from '../../components/Modal';
import Icon from '../../components/Icon';
import { KpiCard, PanelHeader } from '../../components/TableauDeBord';
import { PublicFooter } from '../../components/PublicLayout';
import NotificationBell from '../../components/NotificationBell';
import DemandeDetailModal from './DemandeDetailModal';
import { etiquettePartenaire } from '../../data/partenaires';
import CitoyensPage from './CitoyensPage';
import VerificationPage from './VerificationPage';
import ServicesAdminPage from './ServicesAdminPage';
import PartenairesPage from './PartenairesPage';
import '/src/styles/AgentPage.css';

// Pré-inscriptions, révocations et gestion des agents ne passent plus par
// ici : l'enrôlement relève du registre national, les actes d'état civil
// se révoquent à la mairie qui les signe. Le menu ne garde que ce que
// l'agent et l'administrateur du guichet font réellement.
const MENU_ITEMS = [
  { key: 'dashboard',    label: 'Tableau de bord',       icon: 'barChart' },
  { key: 'demandes',     label: 'Demandes',              icon: 'inbox' },
  { key: 'statistiques', label: 'Statistiques',          icon: 'calendar' },
  { key: 'verification', label: 'Vérification identité', icon: 'shield' },
  { key: 'enrolement',   label: 'Enrôlement au registre', icon: 'fingerprint' },
  // Accès au portail des comptes citoyens, pas leur identité — réservé à
  // l'administrateur du guichet, pas à un agent de ministère.
  { key: 'citoyens',     label: 'Comptes citoyens',       icon: 'users', adminOnly: true },
  { key: 'services',     label: 'Catalogue des services', icon: 'folder', adminOnly: true },
  { key: 'partenaires',  label: 'Partenaires',            icon: 'link', adminOnly: true },
];

// `section` : ce que la coquille affiche. Le tableau de bord par défaut ;
// la vérification d'identité et les rubriques de l'administrateur gardent
// ainsi la barre latérale et la barre du haut.
const SECTIONS = {
  dashboard: { titre: 'Tableau de bord' },
  // Statistiques et demandes : chacune sa page, sous /agent ou /admin
  // selon le rôle. Leurs données sont celles du tableau de bord.
  statistiques: { titre: 'Statistiques', sousChemin: 'statistiques' },
  demandes:     { titre: 'Demandes', sousChemin: 'demandes' },
  verification: { titre: 'Vérification identité', page: VerificationPage, chemin: '/agent/verification' },
  citoyens:  { titre: 'Comptes citoyens', page: CitoyensPage, chemin: '/admin/citoyens' },
  services:  { titre: 'Catalogue des services', page: ServicesAdminPage, chemin: '/admin/services' },
  partenaires: { titre: 'Partenaires', page: PartenairesPage, chemin: '/admin/partenaires' },
};

export default function AgentPage({ section = 'dashboard' }) {
  const { user, role, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const accueil = role === 'ADMIN' ? '/admin' : '/agent';
  const Page = SECTIONS[section].page;

  // Dépliée sur grand écran ; sur tablette et mobile, le bouton ☰ l'ouvre.
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth > 900);
  const [activeMenu, setActiveMenu] = useState(section);

  const [stats, setStats] = useState(null);
  const [demandes, setDemandes] = useState([]);
  const [filtre, setFiltre] = useState('');
  const [loading, setLoading] = useState(true);

  const [detailId, setDetailId] = useState(null);
  const [validId, setValidId] = useState(null);
  const [rejetId, setRejetId] = useState(null);

  const loadStats = useCallback(async () => {
    try {
      const { ok, data } = await Demandes.statistiquesDetails();

      if (ok) {
        setStats(data);
      }
    } catch (error) {
      console.error('Erreur statistiques:', error);
    }
  }, []);

  const loadDemandes = useCallback(async (statut = '') => {
    try {
      const { ok, data } = await Demandes.lister(
        statut ? `statut=${statut}` : ''
      );

      setDemandes(
        ok && data?.demandes
          ? data.demandes
          : []
      );
    } catch (error) {
      console.error('Erreur demandes:', error);
      setDemandes([]);
    }
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);

    await Promise.all([
      loadStats(),
      loadDemandes(filtre),
    ]);

    setLoading(false);
  }, [
    loadStats,
    loadDemandes,
    filtre,
    role,
  ]);

  useEffect(() => {
    if (!Page) refresh();
  }, [role]);

  const onFiltre = async (value) => {
    setFiltre(value);
    await loadDemandes(value);
  };

  const handleMenu = (key) => {
    if (key !== 'enrolement') setActiveMenu(key);

    // Le registre national est une autre autorité, avec sa propre session
    // de poste : son écran s'ouvre dans un onglet à part, hors du guichet.
    if (key === 'enrolement') {
      window.open(`${window.location.pathname}#/registre/enrolement`, '_blank', 'noopener');
      return;
    }

    if (SECTIONS[key]?.page) {
      navigate(SECTIONS[key].chemin);
      return;
    }

    if (key === 'dashboard') {
      navigate(accueil);
      return;
    }

    if (SECTIONS[key]?.sousChemin) {
      navigate(`${accueil}/${SECTIONS[key].sousChemin}`);
    }
  };

  const g = stats?.global || {};

  const total = Math.max(
    parseInt(g.total) || 0,
    1
  );

  const nomAgent = user
    ? `${user.prenom || ''} ${user.nom || ''}`.trim()
    : '';

  const displayName =
    nomAgent ||
    user?.email ||
    'Agent';

  return (
    <div className="agent-dashboard">

      {/* =====================================================
          SIDEBAR
      ===================================================== */}

      <aside
        className={`agent-sidebar ${
          sidebarOpen ? 'open mobile-open' : 'collapsed'
        }`}
      >

        <div className="agent-brand">

          <img className="agent-brand-image" src="/logo1-256.jpeg" alt="" width="40" height="40" />

          {sidebarOpen && (
            <div>
              <strong>Guichet Unique</strong>
              <span>République de Guinée</span>
            </div>
          )}

        </div>

        {sidebarOpen && (
          <div className="agent-profile">

            <div className="agent-avatar">
              {user?.prenom?.charAt(0)?.toUpperCase() ||
                user?.email?.charAt(0)?.toUpperCase() ||
                'A'}
            </div>

            <div className="agent-profile-info">
              <strong>{displayName}</strong>

              <span>
                <i className="online-dot" />
                {role === 'ADMIN' ? 'Administrateur' : 'Agent'}
              </span>
            </div>

          </div>
        )}

        {sidebarOpen && (
          <div className="agent-search">

            <Icon name="search" size={16} />

            <input
              placeholder="Rechercher..."
            />

          </div>
        )}

        <div className="agent-nav-title">
          {sidebarOpen && 'NAVIGATION PRINCIPALE'}
        </div>

        <nav className="agent-nav">

          {MENU_ITEMS.filter((item) => !item.adminOnly || role === 'ADMIN').map((item) => (
            <button
              key={item.key}
              className={`agent-nav-item ${
                activeMenu === item.key
                  ? 'active'
                  : ''
              }`}
              onClick={() =>
                handleMenu(item.key)
              }
              title={!sidebarOpen ? item.label : ''}
            >
              <Icon
                name={item.icon}
                size={18}
              />

              {sidebarOpen && (
                <span>{item.label}</span>
              )}
            </button>
          ))}

        </nav>

        <div className="agent-sidebar-bottom">

          <button
            className="agent-nav-item agent-deconnexion"
            onClick={logout}
            title={!sidebarOpen ? 'Déconnexion' : ''}
          >
            <Icon
              name="logout"
              size={18}
            />

            {sidebarOpen && (
              <span>Déconnexion</span>
            )}
          </button>

        </div>

      </aside>


      {/* =====================================================
          CONTENU PRINCIPAL
      ===================================================== */}

      <main
        className={`agent-main ${
          sidebarOpen ? '' : 'sidebar-collapsed'
        }`}
      >

        {/* TOPBAR */}

        <header className="agent-topbar">

          <button
            className="agent-menu-toggle"
            onClick={() =>
              setSidebarOpen((value) => !value)
            }
          >
            <Icon
              name="menu"
              size={21}
            />
          </button>


          <div className="agent-topbar-title">
            <strong>{SECTIONS[section].titre}</strong>
            <span>
              {role === 'ADMIN' ? 'Administration du guichet' : 'Espace agent'}
              {user?.ministere ? ` - ${user.ministere}` : ''}
            </span>
          </div>

          <div className="agent-topbar-droite">
            <NotificationBell />
          </div>


        </header>


        {/* PAGE */}

        <div className="agent-content">

          {/* BREADCRUMB */}

          <div className="agent-breadcrumb">

            <span>
              <Icon
                name="home"
                size={14}
              />
              Accueil
            </span>

            <Icon
              name="chevronRight"
              size={13}
            />

            <strong>
              {SECTIONS[section].titre}
            </strong>

          </div>

          {Page ? <Page /> : (<>

          {/* HERO */}

          <section className="agent-welcome">

            <div>
              <div className="agent-eyebrow">
                {section === 'dashboard' ? 'ESPACE PROFESSIONNEL' : 'ACTIVITÉ DU GUICHET'}
              </div>

              <h1>
                {section === 'statistiques' ? 'Statistiques'
                  : section === 'demandes' ? 'Demandes'
                  : <>Bonjour, {user?.prenom || 'Agent'}</>}
              </h1>

              <p>
                {section === 'statistiques' ? 'L’activité des sept derniers jours et la répartition des demandes par service.'
                  : section === 'demandes' ? 'Les demandes déposées par les citoyens : consultez, filtrez et traitez-les.'
                  : 'Voici un aperçu de l’activité administrative de votre espace.'}
              </p>
            </div>

            <button
              className="agent-refresh-button"
              onClick={refresh}
              disabled={loading}
            >
              <Icon
                name="refresh"
                size={16}
              />

              {loading
                ? 'Actualisation…'
                : 'Actualiser'}
            </button>

          </section>


          {/* =================================================
              KPI
          ================================================= */}

          {section === 'dashboard' && (
          <section className="agent-kpi-grid">

            <KpiCard
              label="Total demandes"
              value={g.total ?? '-'}
              icon="clipboard"
              color="blue"
              description={
                g.delai_moyen_heures
                  ? `Délai moyen : ${g.delai_moyen_heures}h`
                  : 'Toutes les demandes'
              }
            />

            <KpiCard
              label="En attente"
              value={g.en_attente ?? '-'}
              icon="history"
              color="yellow"
              description="À traiter"
            />

            <KpiCard
              label="À la mairie"
              value={g.transmise ?? '-'}
              icon="landmark"
              color="blue"
              description="Actes de naissance transmis"
            />

            <KpiCard
              label="En cours"
              value={g.en_cours ?? '-'}
              icon="refresh"
              color="purple"
              description="Traitement en cours"
            />

            <KpiCard
              label="Validées"
              value={g.valide ?? '-'}
              icon="check"
              color="green"
              description="Demandes acceptées"
            />

            <KpiCard
              label="Rejetées"
              value={g.rejete ?? '-'}
              icon="x"
              color="red"
              description="Demandes rejetées"
            />

          </section>
          )}


          {/* =================================================
              GRAPHIQUES
          ================================================= */}

          {section === 'statistiques' && (
          <section className="agent-chart-grid" id="agent-statistiques">

            {/* Activité */}

            <div className="agent-panel chart-panel">

              <PanelHeader
                icon="calendar"
                title="Activité des demandes"
                subtitle="7 derniers jours"
              />

              <div className="bar-chart">

                {stats?.parJour?.length ? (
                  (() => {
                    const maxVal = Math.max(
                      ...stats.parJour.map(
                        (j) =>
                          parseInt(j.total) || 0
                      ),
                      1
                    );

                    return stats.parJour.map(
                      (j, index) => {

                        const value =
                          parseInt(j.total) || 0;

                        const height =
                          Math.max(
                            (value / maxVal) *
                              100,
                            5
                          );

                        const day =
                          new Date(
                            j.jour
                          ).toLocaleDateString(
                            'fr-FR',
                            {
                              weekday:
                                'short',
                            }
                          );

                        return (
                          <div
                            className="bar-column"
                            key={index}
                          >

                            <span className="bar-value">
                              {value}
                            </span>

                            <div className="bar-track">

                              <div
                                className="bar-fill"
                                style={{
                                  height:
                                    `${height}%`,
                                }}
                              />

                            </div>

                            <span className="bar-label">
                              {day}
                            </span>

                          </div>
                        );
                      }
                    );
                  })()
                ) : (
                  <EmptyState
                    text="Aucune activité cette semaine"
                  />
                )}

              </div>

            </div>


            {/* SERVICES */}

            <div className="agent-panel">

              <PanelHeader
                icon="barChart"
                title="Demandes par service"
                subtitle="Répartition actuelle"
              />

              <div className="service-list">

                {stats?.parService?.length ? (
                  stats.parService.map(
                    (service, index) => {

                      const value =
                        parseInt(
                          service.total
                        ) || 0;

                      const percent =
                        Math.round(
                          (value / total) *
                            100
                        );

                      return (
                        <div
                          className="service-item"
                          key={index}
                        >

                          <div className="service-top">

                            <span>
                              {service.service}
                            </span>

                            <strong>
                              {value}
                            </strong>

                          </div>

                          <div className="service-progress">

                            <div
                              style={{
                                width:
                                  `${Math.min(
                                    percent,
                                    100
                                  )}%`,
                              }}
                            />

                          </div>

                          <small>
                            {percent}% des demandes
                          </small>

                        </div>
                      );
                    }
                  )
                ) : (
                  <EmptyState
                    text="Aucune donnée disponible"
                  />
                )}

              </div>

            </div>

          </section>
          )}


          {/* =================================================
              DEMANDES
          ================================================= */}

          {section === 'demandes' && (
          <section
            className="agent-panel demandes-panel"
            id="agent-demandes"
          >

            <div className="demandes-header">

              <PanelHeader
                icon="inbox"
                title="Demandes récentes"
                subtitle={`${demandes.length} demande${
                  demandes.length > 1
                    ? 's'
                    : ''
                } affichée${
                  demandes.length > 1
                    ? 's'
                    : ''
                }`}
              />

              <div className="demandes-filter">

                <select
                  value={filtre}
                  onChange={(e) =>
                    onFiltre(e.target.value)
                  }
                >
                  <option value="">
                    Toutes les demandes
                  </option>

                  <option value="EN_ATTENTE">
                    En attente
                  </option>

                  <option value="TRANSMISE">
                    Transmises à la mairie
                  </option>

                  <option value="EN_COURS">
                    En cours
                  </option>

                  <option value="VALIDE">
                    Validées
                  </option>

                  <option value="REJETE">
                    Rejetées
                  </option>

                </select>

              </div>

            </div>


            <div className="agent-table-wrap">

              <table className="agent-table">

                <thead>

                  <tr>
                    <th>N° SUIVI</th>
                    <th>CITOYEN</th>
                    <th>SERVICE</th>
                    <th>STATUT</th>
                    <th>SOUMIS LE</th>
                    <th>ACTIONS</th>
                  </tr>

                </thead>

                <tbody>

                  {demandes.length === 0 ? (
                    <tr>

                      <td
                        colSpan={6}
                        className="table-empty"
                      >

                        <Icon
                          name="inbox"
                          size={40}
                        />

                        <strong>
                          Aucune demande
                        </strong>

                        <span>
                          {filtre
                            ? 'Aucune demande ne correspond à ce filtre.'
                            : 'Les nouvelles demandes apparaîtront ici.'}
                        </span>

                      </td>

                    </tr>
                  ) : (
                    demandes.map((d) => {

                      // Les démarches de la mairie et du transport sont
                      // instruites et délivrées par eux : le guichet les
                      // suit, il ne les tranche pas.
                      const partenaire =
                        etiquettePartenaire(d.partenaire_code, d.partenaire_libelle);

                      const traitable =
                        !partenaire &&
                        (d.statut ===
                          'EN_ATTENTE' ||
                        d.statut ===
                          'EN_COURS');

                      const hasFichiers =
                        d.metadata
                          ?.fichiers
                          ?.length > 0;

                      return (
                        <tr
                          key={d.id}
                          onClick={() =>
                            setDetailId(d.id)
                          }
                        >

                          <td>

                            <code className="tracking-number">
                              {d.numero_suivi}
                            </code>

                            {hasFichiers && (
                              <Icon
                                name="paperclip"
                                size={13}
                              />
                            )}

                          </td>

                          <td>

                            <div className="citoyen-cell">

                              <div className="citoyen-avatar">
                                {(
                                  d.prenom ||
                                  d.nom ||
                                  'C'
                                )
                                  .charAt(0)
                                  .toUpperCase()}
                              </div>

                              <div>

                                <strong>
                                  {d.nom}{' '}
                                  {d.prenom}
                                </strong>

                                <span>
                                  {d.telephone ||
                                    '-'}
                                </span>

                              </div>

                            </div>

                          </td>

                          <td>
                            <span className="service-name">
                              {d.service}
                            </span>
                          </td>

                          <td>
                            <Badge
                              statut={d.statut}
                            />
                          </td>

                          <td>
                            <span className="date-cell">
                              {formatDate(
                                d.date_soumission
                              )}
                            </span>
                          </td>

                          <td
                            onClick={(e) =>
                              e.stopPropagation()
                            }
                          >

                            <div className="action-buttons">

                              {partenaire && (
                                <span
                                  className={partenaire.classe}
                                  title={partenaire.titre}
                                >
                                  <Icon name={partenaire.icone} size={12} />
                                  {partenaire.libelle}
                                </span>
                              )}

                              {traitable && (
                                <>
                                  <button
                                    className="table-action success"
                                    title="Valider"
                                    onClick={() =>
                                      setValidId(
                                        d.id
                                      )
                                    }
                                  >
                                    <Icon
                                      name="check"
                                      size={15}
                                    />
                                  </button>

                                  <button
                                    className="table-action danger"
                                    title="Rejeter"
                                    onClick={() =>
                                      setRejetId(
                                        d.id
                                      )
                                    }
                                  >
                                    <Icon
                                      name="x"
                                      size={15}
                                    />
                                  </button>
                                </>
                              )}

                              <button
                                className="table-action"
                                title="Voir"
                                onClick={() =>
                                  setDetailId(
                                    d.id
                                  )
                                }
                              >
                                <Icon
                                  name="eye"
                                  size={15}
                                />
                              </button>

                            </div>

                          </td>

                        </tr>
                      );
                    })
                  )}

                </tbody>

              </table>

            </div>

          </section>
          )}

          </>)}


          {/* =================================================
              FOOTER
          ================================================= */}

          <footer className="agent-footer">

            <span>
              © {new Date().getFullYear()}
              {' '}Guichet Unique - République
              de Guinée
            </span>

            <span>
              <Icon
                name="shield"
                size={13}
              />
              Plateforme sécurisée
            </span>

          </footer>

        </div>

        <PublicFooter espace={accueil} />

      </main>


      {/* =====================================================
          MODALES
      ===================================================== */}

      {detailId && (
        <DemandeDetailModal
          id={detailId}
          onClose={() =>
            setDetailId(null)
          }
          onValider={(id) =>
            setValidId(id)
          }
          onRejeter={(id) =>
            setRejetId(id)
          }
        />
      )}

      {validId && (
        <ValidationModal
          id={validId}
          onClose={() =>
            setValidId(null)
          }
          onDone={(msg) => {
            setValidId(null);
            showToast(
              'success',
              msg
            );
            refresh();
          }}
        />
      )}

      {rejetId && (
        <RejetModal
          id={rejetId}
          onClose={() =>
            setRejetId(null)
          }
          onDone={() => {
            setRejetId(null);
            showToast(
              'error',
              'Demande rejetée'
            );
            refresh();
          }}
        />
      )}

    </div>
  );
}


/* ============================================================
   KPI CARD
============================================================ */



/* ============================================================
   PANEL HEADER
============================================================ */

/* ============================================================
   EMPTY STATE
============================================================ */

function EmptyState({ text }) {
  return (
    <div className="agent-empty">
      <Icon
        name="inbox"
        size={30}
      />
      <span>{text}</span>
    </div>
  );
}


/* ============================================================
   MODAL VALIDATION
============================================================ */

function ValidationModal({
  id,
  onClose,
  onDone,
}) {
  const { showToast } = useToast();

  const [file, setFile] =
    useState(null);

  const [busy, setBusy] =
    useState(false);

  const confirmer = async () => {
    setBusy(true);

    try {
      const fd =
        new FormData();

      fd.append(
        'action',
        'VALIDER'
      );

      if (file) {
        fd.append(
          'document_final',
          file,
          file.name
        );
      }

      const result =
        await Demandes.traiterAvecDoc(
          id,
          fd
        );

      if (result.ok) {
        const docDispo =
          !!result.data?.demande
            ?.document_final;

        onDone(
          docDispo
            ? 'Demande validée - document disponible pour le citoyen'
            : 'Demande validée - le citoyen sera invité à retirer son document au guichet'
        );
      } else {
        showToast(
          'error',
          result.data?.message ||
            'Une erreur est survenue'
        );
      }

    } catch (error) {
      console.error(error);

      showToast(
        'error',
        'Impossible de valider la demande'
      );

    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      maxWidth={460}
    >

      <div className="modal-modern-title">
        <div className="modal-success-icon">
          <Icon
            name="check"
            size={19}
          />
        </div>

        <div>
          <strong>
            Valider la demande
          </strong>

          <span>
            Finaliser le traitement
          </span>
        </div>
      </div>

      <div className="modern-notice">

        <Icon
          name="lightbulb"
          size={20}
        />

        <div>
          <strong>
            Document officiel
          </strong>

          <p>
            Pour les documents numériques,
            joignez le PDF signé.
            Pour les documents physiques,
            laissez ce champ vide.
          </p>
        </div>

      </div>

      <div
        className={`modern-upload ${
          file ? 'has-file' : ''
        }`}
        onClick={() =>
          document
            .getElementById(
              'valid-doc-input'
            )
            ?.click()
        }
      >

        <input
          type="file"
          id="valid-doc-input"
          accept=".pdf"
          hidden
          onChange={(e) =>
            setFile(
              e.target.files?.[0] ||
                null
            )
          }
        />

        <Icon
          name="scroll"
          size={28}
        />

        {file ? (
          <>
            <strong>
              {file.name}
            </strong>

            <span>
              {(
                file.size / 1024
              ).toFixed(0)} Ko
            </span>
          </>
        ) : (
          <>
            <strong>
              Joindre le document officiel
            </strong>

            <span>
              PDF uniquement · Optionnel
            </span>
          </>
        )}

      </div>

      <div className="modal-actions">

        <button
          className="btn btn-outline"
          onClick={onClose}
          disabled={busy}
        >
          Annuler
        </button>

        <button
          className="btn btn-success"
          onClick={confirmer}
          disabled={busy}
        >
          {busy
            ? 'Validation…'
            : (
              <>
                <Icon
                  name="check"
                  size={15}
                />
                Confirmer
              </>
            )}
        </button>

      </div>

    </Modal>
  );
}


/* ============================================================
   MODAL REJET
============================================================ */

function RejetModal({
  id,
  onClose,
  onDone,
}) {
  const { showToast } =
    useToast();

  const [motif, setMotif] =
    useState('');

  const [busy, setBusy] =
    useState(false);

  const confirmer = async () => {

    if (!motif.trim()) {
      showToast(
        'error',
        'Veuillez saisir un motif de rejet'
      );
      return;
    }

    setBusy(true);

    try {

      const {
        ok,
        data,
      } =
        await Demandes.traiter(
          id,
          'REJETER',
          motif.trim()
        );

      if (ok) {
        onDone();
      } else {
        showToast(
          'error',
          data?.message ||
            'Impossible de rejeter la demande'
        );
      }

    } catch (error) {

      console.error(error);

      showToast(
        'error',
        'Une erreur est survenue'
      );

    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      maxWidth={440}
    >

      <div className="modal-modern-title">

        <div className="modal-danger-icon">
          <Icon
            name="x"
            size={19}
          />
        </div>

        <div>
          <strong>
            Rejeter la demande
          </strong>

          <span>
            Motif obligatoire
          </span>
        </div>

      </div>

      <div className="form-group modern-form-group">

        <label>
          Motif du rejet *
        </label>

        <textarea
          rows={5}
          placeholder="Expliquez clairement pourquoi cette demande est rejetée..."
          value={motif}
          onChange={(e) =>
            setMotif(
              e.target.value
            )
          }
        />

      </div>

      <div className="modal-actions">

        <button
          className="btn btn-outline"
          onClick={onClose}
          disabled={busy}
        >
          Annuler
        </button>

        <button
          className="btn btn-danger"
          onClick={confirmer}
          disabled={busy}
        >
          {busy
            ? 'Traitement…'
            : (
              <>
                <Icon
                  name="x"
                  size={15}
                />
                Confirmer le rejet
              </>
            )}
        </button>

      </div>

    </Modal>
  );
}

