// ══════════════════════════════════════════════════════════════
// LE TABLEAU DE BORD DE LA MAIRIE
//
// La mairie ne délivre, à ce jour, qu'une chose : des copies d'actes de
// naissance. Le tableau de bord ne montre donc que cela — pas de décès ni de
// mariage affichés à zéro, qui feraient croire à des services qui n'existent
// pas.
//
// Il commence par ce qui attend CELUI qui regarde : l'agent, les dossiers à
// ouvrir ; l'officier, ceux qu'il peut signer — pas ceux qu'il a instruits ;
// l'administrateur, les événements que le guichet a refusés.
// ══════════════════════════════════════════════════════════════
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mairie } from '../../api/mairie';
import Icon from '../../components/Icon';
import { useSessionMairie } from './MairieApp';
import { ACTIONS, ROLES, dateHeure } from './libelles';

const nombre = (n) => (n ?? 0).toLocaleString('fr-FR');

/** 0,1 h → « 6 min » ; 30 h → « 1,3 jour ». Un délai se lit dans son unité. */
function delai(heures) {
  if (heures == null) return '-';
  if (heures < 1) return `${Math.max(1, Math.round(heures * 60))} min`;
  if (heures < 48) return `${heures.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} h`;
  const j = heures / 24;
  return `${j.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} jour${j >= 2 ? 's' : ''}`;
}

/** Une tuile : un libellé, un chiffre, une précision. Cliquable si elle mène quelque part. */
function Tuile({ libelle, valeur, detail, icone, vers }) {
  const navigate = useNavigate();
  const contenu = (
    <>
      <div className="tdb-tuile-tete">
        <span>{libelle}</span>
        <span className="tdb-tuile-icone"><Icon name={icone} size={16} /></span>
      </div>
      <div className="tdb-tuile-valeur">{valeur}</div>
      {detail && <div className="tdb-tuile-detail">{detail}</div>}
    </>
  );
  return vers
    ? <button type="button" className="tdb-tuile cliquable" onClick={() => navigate(vers)}>{contenu}</button>
    : <div className="tdb-tuile">{contenu}</div>;
}

/** Ce qui attend la personne connectée — le seul grand chiffre de la page. */
function Priorite({ agent, t }) {
  const navigate = useNavigate();
  let valeur; let libelle; let detail; let vers; let bouton;
  if (agent.role === 'OFFICIER_ETAT_CIVIL') {
    valeur = t.pour_moi.signables;
    libelle = valeur > 1 ? 'dossiers que vous pouvez signer' : 'dossier que vous pouvez signer';
    detail = t.pour_moi.instruits_a_signer
      ? `${nombre(t.pour_moi.instruits_a_signer)} autre(s) à signer que vous avez instruit(s) : un autre officier doit s'en charger.`
      : 'Les dossiers que vous avez instruits n\'y figurent pas : un autre officier les signe.';
    vers = '/mairie/dossiers?statut=A_SIGNER'; bouton = 'Voir les dossiers à signer';
  } else if (agent.role === 'AGENT_ETAT_CIVIL') {
    valeur = t.dossiers.RECU;
    libelle = valeur > 1 ? 'dossiers reçus à ouvrir' : 'dossier reçu à ouvrir';
    detail = `${nombre(t.pour_moi.mes_instructions)} dossier(s) en cours d'instruction par vous.`;
    vers = '/mairie/dossiers?statut=RECU'; bouton = 'Ouvrir la file';
  } else {
    valeur = t.evenements.abandonnes;
    libelle = valeur > 1 ? 'événements abandonnés' : 'événement abandonné';
    detail = valeur
      ? 'Le guichet les a refusés ou ne les a jamais acquittés : leur dossier est bloqué jusqu\'à la relance.'
      : 'Tout ce que la mairie a émis a été remis au guichet.';
    vers = '/mairie/evenements'; bouton = 'Voir les événements';
  }
  return (
    <section className="tdb-priorite">
      <div>
        <div className="tdb-priorite-titre">Ce qui vous attend</div>
        <div className="tdb-priorite-chiffre">{nombre(valeur)}</div>
        <div className="tdb-priorite-libelle">{libelle}</div>
        <p>{detail}</p>
      </div>
      <button type="button" className="btn tdb-priorite-bouton" onClick={() => navigate(vers)}>
        {bouton} <Icon name="chevronRight" size={15} />
      </button>
    </section>
  );
}

// Couleurs d'ÉTAT, réservées au résultat du contrôle, et toujours accompagnées
// de leur libellé et de leur nombre — jamais la couleur seule.
const CONTROLES = [
  ['CONFIRME', 'Lien confirmé au registre', '#087F58'],
  ['A_VERIFIER', 'À vérifier sur pièce', '#D69A00'],
  ['NON_FONDE', 'Non fondé', '#C0392B'],
];

/** Barre de répartition du contrôle de l'art. 209. */
function Repartition209({ controles }) {
  const total = CONTROLES.reduce((s, [k]) => s + (controles[k] || 0), 0);
  if (!total) return <p className="mairie-note">Aucun dossier contrôlé pour l'instant.</p>;
  return (
    <>
      <div className="tdb-barre" role="img"
           aria-label={CONTROLES.map(([k, l]) => `${l} : ${controles[k] || 0}`).join(', ')}>
        {CONTROLES.filter(([k]) => controles[k]).map(([k, l, c]) => (
          <span key={k} style={{ flexGrow: controles[k], background: c }} title={`${l} : ${controles[k]}`} />
        ))}
      </div>
      <ul className="tdb-legende">
        {CONTROLES.map(([k, l, c]) => (
          <li key={k}>
            <span className="tdb-pastille" style={{ background: c }} />
            {l}
            <strong>{nombre(controles[k] || 0)}</strong>
            <em>{Math.round(((controles[k] || 0) / total) * 100)} %</em>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Dossiers reçus par jour : une seule série, une info-bulle au survol, un tableau pour les lecteurs d'écran. */
function RecusParJour({ jours }) {
  const [survol, setSurvol] = useState(null);
  // Le graphique est dessiné à sa largeur RÉELLE : réduit d'un bloc, un SVG
  // réduirait aussi son texte, et les dates deviendraient illisibles.
  const cadre = useRef(null);
  const [largeur, setLargeur] = useState(520);
  useEffect(() => {
    const el = cadre.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setLargeur(Math.max(240, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const max = Math.max(1, ...jours.map((j) => j.n));
  const total = jours.reduce((s, j) => s + j.n, 0);
  const L = largeur - 30; const H = 140; const pas = L / jours.length; const larg = Math.min(18, pas - 6);
  // Une date tous les « tous » jours, selon la place : jamais de dates qui se chevauchent.
  const tous = Math.max(1, Math.ceil(58 / pas));
  const libJour = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  const graduations = max <= 4 ? Array.from({ length: max + 1 }, (_, i) => i) : [0, Math.round(max / 2), max];

  return (
    <div className="tdb-histo" ref={cadre}>
      <div className="tdb-histo-total">{nombre(total)} dossier{total > 1 ? 's' : ''} sur {jours.length} jours</div>
      <svg width={L + 30} height={H + 40} viewBox={`0 0 ${L + 30} ${H + 40}`} role="img" aria-label={`Dossiers reçus par jour, ${total} au total`}>
        {/* Marge haute : la graduation du sommet ne doit pas être rognée. */}
        <g transform="translate(0,12)">
        {graduations.map((g) => {
          const y = H - (g / max) * H;
          return (
            <g key={g}>
              <line x1="28" x2={L + 28} y1={y} y2={y} className="tdb-grille" />
              <text x="22" y={y + 4} className="tdb-axe" textAnchor="end">{g}</text>
            </g>
          );
        })}
        {jours.map((j, i) => {
          const h = Math.max(6, (j.n / max) * H);   // une barre non nulle reste visible
          const x = 28 + i * pas + (pas - larg) / 2;
          return (
            <g key={j.jour} onMouseEnter={() => setSurvol(i)} onMouseLeave={() => setSurvol(null)}>
              {/* Zone de survol plus large que la barre : une barre fine reste facile à viser. */}
              <rect x={28 + i * pas} y="0" width={pas} height={H} fill="transparent" />
              {j.n > 0 && (
                <path className={`tdb-colonne${survol === i ? ' active' : ''}`}
                      d={`M${x},${H} v${-(h - 4)} q0,-4 4,-4 h${larg - 8} q4,0 4,4 v${h - 4} z`} />
              )}
              {((jours.length - 1 - i) % tous === 0) && (
                // Centrée sous sa barre, mais jamais au-delà du bord droit.
                <text x={Math.min(x + larg / 2, L + 6)} y={H + 18} className="tdb-axe" textAnchor="middle">{libJour(j.jour)}</text>
              )}
            </g>
          );
        })}
        </g>
      </svg>
      {survol !== null && (
        <div className="tdb-infobulle" style={{ left: `${Math.min(84, Math.max(16, ((28 + survol * pas + pas / 2) / (L + 30)) * 100))}%` }}>
          <strong>{libJour(jours[survol].jour)}</strong>
          {nombre(jours[survol].n)} dossier{jours[survol].n > 1 ? 's' : ''} reçu{jours[survol].n > 1 ? 's' : ''}
        </div>
      )}
      <table className="tdb-invisible">
        <caption>Dossiers reçus par jour</caption>
        <thead><tr><th>Jour</th><th>Dossiers</th></tr></thead>
        <tbody>{jours.map((j) => <tr key={j.jour}><td>{libJour(j.jour)}</td><td>{j.n}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

export default function MairieTableau() {
  const { agent } = useSessionMairie();
  const navigate = useNavigate();
  const [t, setT] = useState(null);
  const [erreur, setErreur] = useState(null);
  const admin = agent.role === 'ADMIN_MAIRIE';

  const charger = useCallback(async () => {
    const { ok, data } = await Mairie.tableau();
    if (ok) { setT(data); setErreur(null); } else setErreur(data.message);
  }, []);
  useEffect(() => { charger(); }, [charger]);

  if (erreur) return <div className="alert alert-error">{erreur}</div>;
  if (!t) return <div className="mairie-vide"><div className="spinner" /></div>;

  // Les dossiers ne s'ouvrent pas depuis le compte administrateur : ses
  // tuiles informent, elles ne mènent nulle part.
  const vers = (statut) => (admin ? null : `/mairie/dossiers?statut=${statut}`);
  const d = t.dossiers;

  return (
    <>
      <div className="mairie-titre">
        <div>
          <h1>Bienvenue</h1>
          <p>Copies d'actes de naissance Mairie de Conakry. Mis à jour le {dateHeure(t.genere_le)}.</p>
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={charger}>
          <Icon name="refresh" size={14} /> Actualiser
        </button>
      </div>

      <Priorite agent={agent} t={t} />

      <h2 className="tdb-section">Dossiers</h2>
      <div className="tdb-tuiles">
        <Tuile libelle="Reçus, à ouvrir" valeur={nombre(d.RECU)} icone="inbox" vers={vers('RECU')} />
        <Tuile libelle="En instruction" valeur={nombre(d.EN_INSTRUCTION)} icone="folder" vers={vers('EN_INSTRUCTION')} />
        <Tuile libelle="À signer" valeur={nombre(d.A_SIGNER)} icone="edit" vers={vers('A_SIGNER')}
               detail={d.SIGNE ? `${nombre(d.SIGNE)} signé(s), en cours de remise` : null} />
        <Tuile libelle="Délivrés" valeur={nombre(d.DELIVRE)} icone="checkCircle" vers={vers('DELIVRE')} />
        <Tuile libelle="Rejetés" valeur={nombre(d.REJETE)} icone="x" vers={vers('REJETE')} />
      </div>

      <h2 className="tdb-section">Actes</h2>
      <div className="tdb-tuiles">
        <Tuile libelle="Actes délivrés" valeur={nombre(t.actes.total)} icone="award"
               detail={`dont ${nombre(t.actes.ce_mois)} ce mois-ci`} vers={admin ? null : '/mairie/actes'} />
        <Tuile libelle="Révoqués" valeur={nombre(t.actes.revoques)} icone="alert"
               detail={`${nombre(t.actes.valides)} valide(s)`} vers={admin ? null : '/mairie/actes'} />
        <Tuile libelle="Délai médian de délivrance" valeur={delai(t.delai_median_heures)} icone="calendar"
               detail={t.delai_base ? `de la réception à la signature, sur ${nombre(t.delai_base)} acte(s)` : 'aucun acte encore'} />
        <Tuile libelle="Actes repris du guichet" valeur={nombre(t.actes_repris.total)} icone="history"
               detail={`signés avant le déplacement de la clé - ${nombre(t.actes_repris.revoques)} révoqué(s)`}
               vers={admin ? null : '/mairie/actes'} />
      </div>

      <div className="tdb-grille-2">
        <section className="card mairie-carte">
          <h2><Icon name="lock" size={17} /> Contrôle de l'article 209</h2>
          <p className="mairie-note tdb-sous">Le résultat que le registre a donné à l'ouverture des dossiers. Le système qualifie ; l'agent décide.</p>
          <Repartition209 controles={t.controle_209} />
        </section>
        <section className="card mairie-carte">
          <h2><Icon name="barChart" size={17} /> Dossiers reçus du guichet</h2>
          <RecusParJour jours={t.recus_par_jour} />
        </section>
      </div>

      <div className="tdb-grille-2">
        <section className="card mairie-carte">
          <h2><Icon name="history" size={17} /> Activité récente</h2>
          {t.activite.length === 0 ? <p className="mairie-note">Aucune activité.</p> : (
            <ol className="tdb-activite">
              {t.activite.map((a, i) => (
                <li key={i}>
                  <div>
                    <strong>{ACTIONS[a.action] || a.action}</strong>
                    {admin ? <span className="mono"> {a.reference_guichet}</span> : (
                      <button type="button" className="tdb-lien mono" onClick={() => navigate(`/mairie/dossiers/${a.dossier_id}`)}>
                        {a.reference_guichet}
                      </button>
                    )}
                  </div>
                  <span>{dateHeure(a.cree_le)} - {a.agent || 'système'}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="card mairie-carte">
          <h2><Icon name="send" size={17} /> Échanges avec le guichet</h2>
          <div className="mairie-ligne"><span>Événements en attente de remise</span><strong>{nombre(t.evenements.en_attente)}</strong></div>
          <div className="mairie-ligne"><span>Événements abandonnés</span>
            <strong className={t.evenements.abandonnes ? 'tdb-alerte' : ''}>
              {t.evenements.abandonnes ? <><Icon name="alert" size={13} /> {nombre(t.evenements.abandonnes)}</> : '0'}
            </strong>
          </div>
          <h3 className="mairie-sous-titre-carte">Comptes actifs</h3>
          {t.agents.map((a) => (
            <div className="mairie-ligne" key={a.role}><span>{ROLES[a.role]}</span><strong>{a.actifs} / {a.total}</strong></div>
          ))}
        </section>
      </div>
    </>
  );
}
