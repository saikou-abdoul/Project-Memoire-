// ══════════════════════════════════════════════════════════════
// LE TABLEAU DE BORD DU CITOYEN
//
// Ce que le citoyen veut savoir en arrivant : où en sont ses demandes, et
// pour chacune, par où elle est passée et ce qui reste à faire. L'itinéraire
// se lit dans l'historique que le guichet tient déjà (historique_demandes) :
// rien n'est deviné, chaque étape franchie porte sa date.
//
// Deux circuits. Les demandes d'état civil (acte, déclaration de naissance)
// quittent le guichet pour la mairie, qui les instruit et les signe ; les
// autres sont traitées au guichet. Le citoyen doit voir chez qui se trouve
// son dossier : c'est à cette administration-là qu'il s'adressera.
// ══════════════════════════════════════════════════════════════
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCitoyen } from '../../context/CitoyenContext';
import { formatDate, sansMosip } from '../../utils/helpers';
import Badge from '../../components/Badge';
import Icon, { ServiceIcon } from '../../components/Icon';
import { KpiCard, PanelHeader } from '../../components/TableauDeBord';
import '../../styles/tableau-citoyen.css';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { useEffect } from 'react';

const SERVICES_MAIRIE = ['ACTE_NAISSANCE', 'DECLARATION_NAISSANCE', 'DECLARATION_DECES', 'DECLARATION_MARIAGE', 'ATTESTATION_RES'];

const CIRCUIT_MAIRIE = [
  { titre: 'Demande déposée', actions: ['SOUMISSION'], icone: 'send',
    aide: 'Votre demande est enregistrée au guichet.' },
  { titre: 'Transmise à la mairie', actions: ['TRANSMISE'], icone: 'landmark',
    aide: 'Le guichet a envoyé votre dossier à la Mairie de Conakry.' },
  { titre: 'Reçue par la mairie', actions: ['MAIRIE_RECU'], icone: 'inbox',
    aide: "Le service de l'état civil a reçu votre dossier." },
  { titre: 'En instruction', actions: ['MAIRIE_EN_INSTRUCTION'], icone: 'search',
    aide: "Un agent de l'état civil vérifie votre dossier au registre." },
  { titre: 'En attente de signature', actions: ['MAIRIE_A_SIGNER'], icone: 'edit',
    aide: "Le dossier attend la signature d'un officier de l'état civil." },
  { titre: 'Document délivré', actions: ['MAIRIE_DELIVRE', 'VALIDE'], icone: 'award',
    aide: 'Votre document est signé et disponible dans votre espace.' },
];

const CIRCUIT_GUICHET = [
  { titre: 'Demande déposée', actions: ['SOUMISSION'], icone: 'send',
    aide: 'Votre demande est enregistrée au guichet.' },
  { titre: 'En cours de traitement', actions: ['EN_COURS', 'PRISE_EN_CHARGE'], icone: 'search',
    aide: 'Un agent du ministère examine votre dossier.' },
  { titre: 'Document délivré', actions: ['VALIDE'], icone: 'award',
    aide: 'Votre document est disponible dans votre espace.' },
];

const ACTIONS_REJET = ['REJETE', 'MAIRIE_REJETE'];

// Les libellés du journal détaillé
const LIBELLES = {
  SOUMISSION: 'Demande déposée',
  TRANSMISE: 'Transmise à la mairie',
  MAIRIE_RECU: 'Reçue par la mairie',
  MAIRIE_EN_INSTRUCTION: 'En instruction à la mairie',
  MAIRIE_A_SIGNER: "En attente de la signature de l'officier",
  MAIRIE_DELIVRE: 'Acte signé et délivré par la mairie',
  MAIRIE_REJETE: 'Rejetée par la mairie',
  MAIRIE_REVOQUE: 'Document révoqué par la mairie',
  MAIRIE_RETABLI: 'Document rétabli par la mairie',
  EN_COURS: 'Prise en charge par un agent',
  PRISE_EN_CHARGE: 'Prise en charge par un agent',
  VALIDE: 'Demande validée',
  REJETE: 'Demande rejetée',
  COMMENTAIRE: 'Commentaire',
};

const EN_COURS = ['EN_ATTENTE', 'TRANSMISE', 'EN_COURS'];

/**
 * L'itinéraire d'une demande : chaque étape du circuit avec son état
 * (« fait », « en cours », « à venir ») et la date à laquelle elle a été
 * franchie. En cas de rejet, le parcours s'arrête là où il a été rejeté.
 */
function itineraire(d) {
  const historique = d.historique || [];
  const mairie = SERVICES_MAIRIE.includes(d.service_code)
    || historique.some((h) => h.action === 'TRANSMISE');
  const circuit = mairie ? CIRCUIT_MAIRIE : CIRCUIT_GUICHET;

  // La dernière date de chaque action (un renvoi en instruction fait
  // repasser par une étape déjà vue).
  const dates = {};
  historique.forEach((h) => { dates[h.action] = h.le; });
  const dateEtape = (e) => e.actions.map((a) => dates[a]).filter(Boolean).sort().pop() || null;

  // L'étape atteinte : celle du DERNIER événement du circuit, non la plus
  // avancée — un dossier renvoyé en instruction n'attend plus la signature.
  let atteinte = 0;
  historique.forEach((h) => {
    const i = circuit.findIndex((e) => e.actions.includes(h.action));
    if (i >= 0) atteinte = i;
  });
  if (d.statut === 'VALIDE') atteinte = circuit.length - 1;
  if (d.statut === 'TRANSMISE' && mairie) atteinte = Math.max(atteinte, 1);

  const rejet = d.statut === 'REJETE'
    ? { le: historique.filter((h) => ACTIONS_REJET.includes(h.action)).pop()?.le || d.date_traitement,
        parMairie: historique.some((h) => h.action === 'MAIRIE_REJETE'),
        motif: d.motif_rejet }
    : null;

  const termine = d.statut === 'VALIDE';
  // Franchies jusqu'à l'étape atteinte ; la suivante est en cours, sauf si
  // la demande est close (délivrée ou rejetée).
  const etapes = circuit.map((e, i) => {
    let etat = 'avenir';
    if (i <= atteinte) etat = 'fait';
    else if (i === atteinte + 1 && !termine && !rejet) etat = 'encours';
    return { ...e, etat, le: etat === 'fait' ? dateEtape(e) : null };
  });

  // Rejetée : on montre le chemin parcouru, puis le rejet — pas les étapes
  // qui n'auront jamais lieu.
  const visibles = rejet ? etapes.slice(0, atteinte + 1) : etapes;
  const derniere = [...historique].reverse().find((h) => ['MAIRIE_REVOQUE', 'MAIRIE_RETABLI'].includes(h.action));

  return {
    mairie,
    etapes: visibles,
    rejet,
    revoque: derniere?.action === 'MAIRIE_REVOQUE',
    progression: rejet ? null : Math.round(((termine ? circuit.length : atteinte + 1) / circuit.length) * 100),
  };
}

export default function TableauBordCitoyen({ allerA }) {
  const { wallet, demandes } = useCitoyen();
  const navigate = useNavigate();
  const prenom = wallet?.profil?.prenom;
  const allerAuxServices = () => allerA('services');

  // Par défaut, la demande la plus récente encore en cours ; sinon la plus récente.
  const parDefaut = useMemo(
    () => (demandes.find((d) => EN_COURS.includes(d.statut)) || demandes[0])?.id,
    [demandes]);
  const [choisie, setChoisie] = useState(null);
  const demande = demandes.find((d) => d.id === (choisie || parDefaut));

  const compte = (...statuts) => demandes.filter((d) => statuts.includes(d.statut)).length;
  const enCours = compte('TRANSMISE', 'EN_COURS');

  return (
    <>
      {/* Accueil — même bannière que l'espace agent */}
      <section className="agent-welcome">
        <div>
          <div className="agent-eyebrow">ESPACE CITOYEN</div>
          <h1>Bonjour{prenom ? `, ${prenom}` : ''}</h1>
          <p>Retrouvez toutes vos démarches administratives et suivez-les jusqu'à la remise du document.</p>
        </div>
        <button className="agent-refresh-button tbc-nouvelle" onClick={allerAuxServices}>
          <Icon name="folder" size={16} /> Nouvelle demande
        </button>
      </section>

      {/* Indicateurs */}
      <section className="agent-kpi-grid tbc-kpi">
        <KpiCard label="Mes demandes" value={demandes.length} icon="clipboard" color="blue"
                 description="Toutes vos démarches" />
        <KpiCard label="En attente" value={compte('EN_ATTENTE')} icon="history" color="yellow"
                 description="Pas encore prises en charge" />
        <KpiCard label="En cours" value={enCours} icon="refresh" color="purple"
                 description="Au guichet ou à la mairie" />
        <KpiCard label="Terminées" value={compte('VALIDE')} icon="checkCircle" color="green"
                 description="Document disponible" />
        <KpiCard label="Rejetées" value={compte('REJETE')} icon="x" color="red"
                 description="Motif consultable" />
      </section>

      {/* Accès rapides */}
      <section className="agent-panel tbc-panneau">
        <PanelHeader icon="gauge" title="Accès rapides" subtitle="Les démarches les plus courantes" />
        <div className="tbc-raccourcis">
          <button type="button" className="tbc-raccourci principal" onClick={allerAuxServices}>
            <Icon name="folder" size={20} />
            <span><strong>Nouvelle demande</strong>Déposer une nouvelle demande administrative.</span>
          </button>
          <button type="button" className="tbc-raccourci" onClick={allerAuxServices}>
            <Icon name="search" size={20} />
            <span><strong>Catalogue des services</strong>Consulter les services disponibles.</span>
          </button>
          <button type="button" className="tbc-raccourci" onClick={() => allerA('demandes')}>
            <Icon name="clipboard" size={20} />
            <span><strong>Mes demandes</strong>Télécharger vos documents délivrés.</span>
          </button>
          <button type="button" className="tbc-raccourci" onClick={() => allerA('identite')}>
            <Icon name="idCard" size={20} />
            <span><strong>Mon identité</strong>Carte numérique et portefeuille.</span>
          </button>
        </div>
      </section>

      {/* Suivi : la liste à gauche, l'itinéraire de la demande choisie à droite */}
      {demandes.length === 0 ? (
        <section className="agent-panel tbc-panneau">
          <PanelHeader icon="history" title="Suivi de mes demandes" subtitle="Itinéraire de chaque démarche" />
          <div className="tbc-vide">Aucune demande trouvée.</div>
        </section>
      ) : (
        <div className="tbc-grille">
          <section className="agent-panel tbc-panneau">
            <PanelHeader icon="clipboard" title="Dernières demandes"
                         subtitle={`${demandes.length} demande${demandes.length > 1 ? 's' : ''} - choisissez-en une`} />
            <div className="tbc-liste">
              <ul>
                {demandes.map((d) => (
                  <li key={d.id}>
                    <button type="button" className={d.id === demande?.id ? 'actif' : ''}
                            onClick={() => setChoisie(d.id)} aria-pressed={d.id === demande?.id}>
                      <span className="tbc-liste-icone"><ServiceIcon code={d.service_code} size={18} /></span>
                      <span className="tbc-liste-texte">
                        <strong>{d.service}</strong>
                        <span className="mono">{d.numero_suivi}</span>
                      </span>
                      <Badge statut={d.statut} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="agent-panel tbc-panneau">
            <PanelHeader icon="history" title="Itinéraire de la demande"
                         subtitle="Du dépôt jusqu'à la remise du document" />
            {demande && <Parcours d={demande} navigate={navigate} allerAuxServices={allerAuxServices} />}
          </section>
        </div>
      )}
    </>
  );
}
function Etape({ etape: e, index }) {
  const estFait = e.etat === 'fait';
  const estEncours = e.etat === 'encours';

  const stepVariants = {
    hidden: { opacity: 0, x: -30 },
    visible: {
      opacity: 1, x: 0,
      transition: { duration: 0.5, ease: 'easeOut' }
    }
  };

  return (
    <motion.li
      className={`tbc-etape ${e.etat}`}
      variants={stepVariants}
      whileHover={{ x: 4, transition: { duration: 0.15 } }}
    >
      <motion.span
        className="tbc-pastille"
        initial={{ scale: 0, rotate: -90 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{
          delay: index * 0.25 + 0.7,
          type: 'spring',
          stiffness: 260,
          damping: 18
        }}
        style={{
          position: 'relative',
          boxShadow: estEncours ? '0 0 0 0 rgba(46, 125, 50, 0.5)' : 'none',
          animation: estEncours ? 'pulseGreen 2s infinite' : 'none',
          borderRadius: '50%',
        }}
      >
        {/* Le ✓ se dessine en SVG si l'étape est faite */}
        {estFait ? (
          <svg viewBox="0 0 24 24" width="15" height="15" style={{ display: 'block' }}>
            <motion.path
              d="M5 13l4 4L19 7"
              stroke="white"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ delay: index * 0.25 + 1, duration: 0.4, ease: 'easeOut' }}
            />
          </svg>
        ) : (
          <Icon name={e.icone} size={15} />
        )}
      </motion.span>
      <div>
        <strong>{e.titre}</strong>
        <span className="tbc-quand">
          {estFait && (e.le ? formatDate(e.le) : 'Étape franchie')}
          {estEncours && 'Étape en cours'}
          {e.etat === 'avenir' && 'À venir'}
        </span>
        {e.etat !== 'avenir' && <p>{e.aide}</p>}
      </div>
    </motion.li>
  );
}

function Parcours({ d, navigate, allerAuxServices }) {
  const [journalOuvert, setJournalOuvert] = useState(false);
  const it = itineraire(d);
  const parcoursKey = d.id;

  useEffect(() => {
  if (d.statut === 'VALIDE' && it.progression === 100) {
    const timer = setTimeout(() => {
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.4 },
        colors: ['#033021', '#056344', '#087F58', '#E6F4EE'],
        scalar: 0.9,
      });
    }, 2000); // après que toutes les étapes soient apparues
    return () => clearTimeout(timer);
  }
}, [d.id, d.statut, it.progression]);
  // C'est le document délivré qui décide de la page, pas le service demandé :
  // une déclaration de naissance, de décès, de mariage ou de résidence
  // signée produit elle aussi un acte dressé par la mairie.
  const ouvrir = () => navigate(['ActeNaissance', 'ActeDeces', 'ActeMariage', 'AttestationResidence', 'PermisConduire'].includes(d.document_final?.type_vc)
    ? `/citoyen/acte/${d.id}` : `/citoyen/document/${d.id}`, { state: { retour: '/citoyen' } });

  return (
    <div className="tbc-parcours">
      <motion.div
        className="tbc-parcours-entete"
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
       >
        <div>
          <h3>{d.service}</h3>
          <p>
            N° <span className="mono">{d.numero_suivi}</span>, déposée le {formatDate(d.date_soumission)}
          </p>
          <p className="tbc-circuit">
            <Icon name={it.mairie ? 'landmark' : 'building'} size={14} />
            {it.mairie
              ? "Circuit : guichet, puis Mairie de Conakry (service de l'état civil)"
              : 'Circuit : traitement au guichet par le ministère'}
          </p>
        </div>
        <Badge statut={d.statut} />
       </motion.div>
      
      {it.progression != null && (
        <div className="tbc-progression" aria-label={`Avancement : ${it.progression} %`}>
          <motion.div
            key={parcoursKey}
            initial={{ width: 0 }}
            animate={{ width: `${it.progression}%` }}
            transition={{ duration: 1.2, ease: "easeOut", delay: 0.3 }}
          /> 
        </div>
      )}
      <div className="tbc-etapes-wrapper" style={{ position: 'relative' }}>
        <motion.div
          key={`line-${parcoursKey}`}
          className="tbc-ligne-animee"
          initial={{ scaleY: 0 }}
          animate={{ scaleY: 1 }}
          transition={{ duration: 0.6 * it.etapes.length, ease: "easeInOut", delay: 0.5 }}
          style={{
            transformOrigin: 'top',
            position: 'absolute',
            left: '13px',           // à ajuster selon ton CSS
            top: '20px',
            bottom: '20px',
            width: '2px',
            background: '#087F58',
            zIndex: 0,
          }}
        />

          {/* ---------- LES ÉTAPES (stagger) ---------- */}
        <motion.ol
          className="tbc-etapes"
          initial="hidden"
          animate="visible"
          variants={{
            hidden: {},
            visible: {
              transition: { staggerChildren: 0.25, delayChildren: 0.6 }
            }
          }}
          style={{ position: 'relative', zIndex: 1 }}
        >
          {it.etapes.map((e, i) => (
            <Etape key={e.titre} etape={e} index={i} />
          ))}
        {it.rejet && (
            <motion.li
              className="tbc-etape rejet"
              initial={{ opacity: 0, x: -30, backgroundColor: 'rgba(220,38,38,0)' }}
              animate={{
                opacity: 1, x: 0,
                backgroundColor: 'rgba(220,38,38,0.08)'
              }}
              transition={{ duration: 0.5, delay: 0.25 * it.etapes.length + 0.4 }}
            >
              <motion.span
                className="tbc-pastille"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.25 * it.etapes.length + 0.6, type: 'spring', stiffness: 300 }}
              >
                                <Icon name="x" size={15} />
              </motion.span>
            <div>
              <strong>{it.rejet.parMairie ? 'Rejetée par la mairie' : 'Demande rejetée'}</strong>
              <span className="tbc-quand">{it.rejet.le ? formatDate(it.rejet.le) : ''}</span>
              {it.rejet.motif && <p>Motif : {it.rejet.motif}</p>}
            </div>
          </motion.li>
        )}
      </motion.ol>
     <AnimatePresence>
      {it.revoque && (
        <motion.div
            className="alert alert-error"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.4 }}
          >
          Le document délivré pour cette demande a été révoqué par la mairie. Il ne fait plus foi.
        </motion.div>
      )}
     </AnimatePresence>
      </div>

      <motion.div
        className="tbc-actions"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25 * it.etapes.length + 0.8, duration: 0.4 }}
      >
        {d.statut === 'VALIDE' && d.document_final?.credential_id && (
          <button className="btn btn-primary" onClick={ouvrir}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <Icon name="scroll" size={15} /> Ouvrir mon document
          </button>
        )}
        {d.statut === 'REJETE' && (
          <button className="btn btn-primary" onClick={allerAuxServices}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <Icon name="refresh" size={15} /> Refaire une demande
          </button>
        )}
        {(d.historique || []).length > 0 && (
          <button className="btn btn-outline" onClick={() => setJournalOuvert((o) => !o)}
                  aria-expanded={journalOuvert}>
            {journalOuvert ? 'Masquer le journal' : 'Voir le journal complet'}
          </button>
        )}
      </motion.div>

      <AnimatePresence>
      {journalOuvert && (
        <motion.ul
            className="tbc-journal"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.35 }}
          >
          {[...d.historique].reverse().map((h, i) => (
            <motion.li
                key={i}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
              >
              <span>{formatDate(h.le)}</span>
              <strong>{LIBELLES[h.action] || h.action}</strong>
              {h.commentaire && <em>{sansMosip(h.commentaire)}</em>}
            </motion.li>
          ))}
        </motion.ul>
      )}
      </AnimatePresence>
      
    </div>
    
  );
  
}
