import { useEffect, useRef, useState, useCallback } from 'react';
import Icon from '../../components/Icon';
import { Registre, jetonPoste } from '../../api/registre';
import '../../styles/enrolement.css';

// Les cinq jalons de l'enrôlement. Ils suivent l'ordre du service, et
// l'ordre compte : le contrôle d'usurpation passe avant celui de la
// qualité, car un tirage papier bien éclairé obtient d'excellents scores.
const JALONS = [
  { cle: 'dossier',   titre: 'Ouverture du dossier',   aide: 'Identité civile saisie' },
  { cle: 'capture',   titre: 'Capture et contrôles',   aide: 'Usurpation puis qualité' },
  { cle: 'gabarit',   titre: 'Extraction du gabarit',  aide: "L'image est effacée ensuite" },
  { cle: 'dedup',     titre: 'Déduplication 1:N',      aide: 'Comparaison à tout le registre' },
  { cle: 'uin',       titre: 'Identifiant national',   aide: 'Délivré si aucun doublon' },
  // Indépendante du reste — un père n'attend pas la biométrie de son enfant.
  // Peut se remplir avant, pendant ou après la capture ; « facultative »
  // parce qu'un acte de naissance en manque parfois, sans que ce soit une
  // raison de refuser l'enrôlement lui-même.
  { cle: 'filiation', titre: 'Filiation (facultative)', aide: 'Parents et déclarant' },
];

const VIDE = {
  nom: '', prenom: '', date_naissance: '', sexe: '',
  lieu_naissance: '', telephone: '', email: '',
};

const PARENT_VIDE = { nom: '', prenom: '', date_naissance: '', nationalite: 'Guinéenne', numero_identification: '' };
const FILIATION_VIDE = { pere: { ...PARENT_VIDE }, mere: { ...PARENT_VIDE },
  decl: { nom: '', prenom: '', lien_parente: '' } };

const formaterUin = (u) => (u ? (u.match(/.{1,4}/g) || []).join(' ') : '');

// L'en-tête du poste : l'écran s'ouvre dans un onglet à part, hors du
// guichet — il dit donc lui-même où l'on est, et comment en sortir.
function EnteteRegistre({ onFermer }) {
  // Un onglet ouvert par le guichet se ferme ; ouvert à la main (adresse
  // tapée, favori), le navigateur refuse — on rentre alors à son espace.
  const fermerOnglet = () => {
    window.close();
    setTimeout(() => { window.location.hash = '#/'; }, 150);
  };
  return (
    <header className="enr-barre">
      <div className="enr-barre-marque">
        <img src="/images/armoiries-guinee.png" alt="" width="34" height="38" />
        <div>
          <strong>Registre national</strong>
          <span>Poste d'enrôlement - République de Guinée</span>
        </div>
      </div>
      <div className="enr-barre-actions">
        {onFermer && (
          <button type="button" className="btn btn-outline btn-sm" onClick={onFermer}>
            <Icon name="lock" size={14} /> Fermer la session du poste
          </button>
        )}
        <button type="button" className="btn btn-outline btn-sm" onClick={fermerOnglet}>
          <Icon name="x" size={14} /> Fermer l'onglet
        </button>
      </div>
    </header>
  );
}

export default function EnrolementPage() {

  const [identite, setIdentite] = useState(VIDE);
  const [dossier, setDossier] = useState(null);
  const [etapes, setEtapes] = useState({});
  const [avis, setAvis] = useState(null);
  const [mesures, setMesures] = useState(null);
  const [resultat, setResultat] = useState(null);
  const [filiation, setFiliation] = useState(FILIATION_VIDE);
  const [filiationEnregistree, setFiliationEnregistree] = useState(false);
  const [service, setService] = useState(null);
  const [camera, setCamera] = useState('inactive');
  const [fige, setFige] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [apercu, setApercu] = useState(null);

  // Session du poste, distincte de celle du guichet : ce sont deux
  // autorités, et être agent ici n'autorise pas à enrôler là-bas.
  const [session, setSession] = useState(() => !!jetonPoste());
  const [creds, setCreds] = useState({ identifiant: 'poste-1', cle: '' });
  const [erreurSession, setErreurSession] = useState(null);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const fluxRef = useRef(null);

  const jalon = (cle, etat, detail) =>
    setEtapes((e) => ({ ...e, [cle]: { etat, detail } }));

  // ── état du service : quel modèle, anti-usurpation active ?
  useEffect(() => {
    Registre.sante().then(({ ok, data }) => setService(ok ? data : null));
  }, []);

  const arreterCamera = useCallback(() => {
    if (fluxRef.current) {
      fluxRef.current.getTracks().forEach((t) => t.stop());
      fluxRef.current = null;
    }
    setCamera('inactive');
  }, []);

  useEffect(() => arreterCamera, [arreterCamera]);

  const demarrerCamera = useCallback(async () => {
    try {
      const flux = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 960 } },
      });
      fluxRef.current = flux;
      if (videoRef.current) videoRef.current.srcObject = flux;
      setCamera('active');
    } catch {
      setCamera('refusee');
      setAvis({ type: 'ko', titre: 'Caméra inaccessible',
        texte: "Autorisez l'accès à la caméra, ou branchez une webcam." });
    }
  }, []);

  // ── 1. ouvrir le dossier
  const ouvrir = async () => {
    if (!identite.nom.trim() || !identite.prenom.trim() || !identite.date_naissance) {
      setAvis({ type: 'ko', titre: 'Champs manquants',
        texte: 'Nom, prénom et date de naissance sont obligatoires.' });
      return;
    }
    setOccupe(true);
    jalon('dossier', 'encours');
    const corps = Object.fromEntries(
      Object.entries(identite).map(([k, v]) => [k, v === '' ? null : v]));
    const { ok, status, data } = await Registre.ouvrirDossier(corps);
    setOccupe(false);
    if (status === 401) { Registre.fermerSession(); setSession(false); return; }
    if (!ok) {
      jalon('dossier', 'ko');
      setAvis({ type: 'ko', titre: 'Ouverture refusée', texte: data.detail || 'Erreur du registre' });
      return;
    }
    setDossier(data.id);
    jalon('dossier', 'ok', `${identite.prenom} ${identite.nom}`);
    setAvis({ type: 'info', titre: 'Dossier ouvert',
      texte: "Aucun identifiant n'est attribué à ce stade - il se mérite après la déduplication." });
    demarrerCamera();
  };

  // ── 2. capturer, puis enchaîner les contrôles
  const connecterPoste = async (e) => {
    e.preventDefault();
    setOccupe(true); setErreurSession(null);
    const { ok, data } = await Registre.ouvrirSession(creds.identifiant, creds.cle);
    setOccupe(false);
    if (!ok) { setErreurSession(data.detail || 'Identifiant ou clé incorrects'); return; }
    setCreds({ ...creds, cle: '' });   // la clé ne reste pas en mémoire
    setSession(true);
  };

  const capturer = async () => {
    const v = videoRef.current, c = canvasRef.current;
    if (!v || !c || !v.videoWidth) return;
    // Résolution native : agrandir une image détruit la netteté au lieu
    // d'en créer, et le contrôle de qualité la refuse ensuite.
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext('2d').drawImage(v, 0, 0);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.95));
    setApercu((u) => { if (u) URL.revokeObjectURL(u); return URL.createObjectURL(blob); });
    setFige(true);
    arreterCamera();
    await enchainer(blob);
  };

  const reprendre = () => {
    setFige(false);
    setApercu((u) => { if (u) URL.revokeObjectURL(u); return null; });
    ['capture', 'gabarit', 'dedup', 'uin'].forEach((k) => jalon(k, null, null));
    setMesures(null); setResultat(null); setAvis(null);
    demarrerCamera();
  };

  const enchainer = async (blob) => {
    setOccupe(true);
    try {
      // Capture — détection, usurpation, qualité
      jalon('capture', 'encours');
      const cap = await Registre.capturer(dossier, blob);
      setMesures(cap.data.mesures || null);
      if (cap.status === 401) { Registre.fermerSession(); setSession(false); return; }
      if (!cap.ok) {
        jalon('capture', 'ko', cap.data.motif || cap.data.detail);
        // Le motif est affiché tel quel : sans lui, l'agent recommence
        // à l'aveugle sans savoir quoi corriger.
        setAvis({ type: 'ko', titre: 'Capture refusée',
          texte: cap.data.motif || 'Reprenez la photo.' });
        return;
      }
      const doute = cap.data.verdict_passif === 'DOUTE';
      jalon('capture', 'ok',
        `qualité ${cap.data.score_qualite} · ${cap.data.detecteur}${doute ? ' · vivacité douteuse' : ''}`);

      // Gabarit — et effacement de l'image
      jalon('gabarit', 'encours');
      const gab = await Registre.extraire(dossier);
      if (!gab.ok) {
        jalon('gabarit', 'ko', gab.data.detail);
        setAvis({ type: 'ko', titre: 'Extraction impossible', texte: gab.data.detail });
        return;
      }
      jalon('gabarit', 'ok',
        `${gab.data.modele} · ${gab.data.dimension} dimensions · image effacée`);

      // Déduplication — la fonction qui donne son sens au registre
      jalon('dedup', 'encours');
      const ded = await Registre.dedupliquer(dossier);
      if (!ded.ok) {
        jalon('dedup', 'ko', ded.data.detail);
        setAvis({ type: 'ko', titre: 'Déduplication impossible', texte: ded.data.detail });
        return;
      }
      const v = ded.data;
      const proche = v.rapproche ? `${v.rapproche.prenom} ${v.rapproche.nom}` : null;
      setResultat(v);

      if (v.decision === 'DOUBLON') {
        jalon('dedup', 'ko', `doublon · distance ${v.distance}${proche ? ` · ${proche}` : ''}`);
        jalon('uin', 'ko', 'aucun identifiant');
        setAvis({ type: 'ko', titre: 'Enrôlement refusé',
          texte: `Cette personne est déjà enrôlée${proche ? ` sous l'identité de ${proche}` : ''}.` });
      } else if (v.decision === 'LITIGE') {
        jalon('dedup', 'attente', `litige · distance ${v.distance}${proche ? ` · ${proche}` : ''}`);
        jalon('uin', 'attente', 'en attente de décision');
        setAvis({ type: 'attente', titre: 'Rapprochement incertain',
          texte: `Distance ${v.distance}${proche ? ` avec ${proche}` : ''}. `
               + `Un agent doit trancher avant toute délivrance.` });
      } else {
        jalon('dedup', 'ok', `aucun rapprochement · ${v.compares} comparés`);
        jalon('uin', 'ok');
        setAvis({ type: 'ok', titre: 'Enrôlement accepté',
          texte: "L'identifiant national a été délivré." });
      }
    } finally {
      setOccupe(false);
    }
  };

  const recommencer = () => {
    arreterCamera();
    setApercu((u) => { if (u) URL.revokeObjectURL(u); return null; });
    setIdentite(VIDE); setDossier(null); setEtapes({});
    setAvis(null); setMesures(null); setResultat(null); setFige(false);
    setFiliation(FILIATION_VIDE); setFiliationEnregistree(false);
  };

  // ── filiation — sans lien avec la biométrie, peut se poser à tout moment
  const champFil = (role, cle) => ({
    value: filiation[role][cle],
    onChange: (e) => setFiliation((f) => ({ ...f, [role]: { ...f[role], [cle]: e.target.value } })),
  });

  const enregistrerFiliation = async () => {
    const net = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v != null));
    const parents = [];
    if (filiation.pere.nom.trim()) parents.push({ role: 'PERE', ...net(filiation.pere) });
    if (filiation.mere.nom.trim()) parents.push({ role: 'MERE', ...net(filiation.mere) });
    if (filiation.decl.nom.trim()) parents.push({ role: 'DECLARANT', ...net(filiation.decl) });
    if (!parents.length) {
      setAvis({ type: 'ko', titre: 'Rien à enregistrer', texte: 'Renseignez au moins un nom (père, mère ou déclarant).' });
      return;
    }
    setOccupe(true);
    jalon('filiation', 'encours');
    const { ok, status, data } = await Registre.poserFiliation(dossier, { parents });
    setOccupe(false);
    if (status === 401) { Registre.fermerSession(); setSession(false); return; }
    if (!ok) {
      jalon('filiation', 'ko', data.detail || 'Refusée par le registre');
      setAvis({ type: 'ko', titre: 'Filiation refusée', texte: data.detail || 'Erreur du registre' });
      return;
    }
    jalon('filiation', 'ok', parents.map((p) => p.role).join(', '));
    setFiliationEnregistree(true);
    setAvis({ type: 'ok', titre: 'Filiation enregistrée',
      texte: "Elle sera lue par la mairie à l'instruction d'une copie d'acte de naissance." });
  };

  const champ = (cle) => ({
    value: identite[cle],
    onChange: (e) => setIdentite({ ...identite, [cle]: e.target.value }),
    disabled: !!dossier,
  });

  const initiales = `${identite.prenom[0] || ''}${identite.nom[0] || ''}`.toUpperCase() || '-';
  const bio = service?.biometrie;

  if (!session) {
    return (
      <>
      <EnteteRegistre />
      <div className="enr-layout" style={{ gridTemplateColumns: '1fr' }}>
        <main style={{ maxWidth: 460, margin: '2rem auto', width: '100%' }}>
          <div className="enr-entete">
            <div>
              <span className="enr-sur">Registre national</span>
              <h2>Connexion du poste</h2>
              <p>Le registre est une autorité distincte : votre session
                 du guichet n'y donne pas accès.</p>
            </div>
          </div>
          <form className="enr-carte" onSubmit={connecterPoste}>
            <div className="enr-carte-titre">Identification du poste</div>
            <label style={{ display: 'block', marginBottom: '.8rem' }}>
              <span style={{ display: 'block', marginBottom: '.35rem', fontSize: '.72rem', fontWeight: 700 }}>
                Identifiant du poste
              </span>
              <input value={creds.identifiant} autoComplete="username"
                     onChange={(e) => setCreds({ ...creds, identifiant: e.target.value })} />
            </label>
            <label style={{ display: 'block' }}>
              <span style={{ display: 'block', marginBottom: '.35rem', fontSize: '.72rem', fontWeight: 700 }}>
                Clé du poste
              </span>
              <input type="password" value={creds.cle} autoComplete="current-password"
                     placeholder="Fournie à l'installation du poste"
                     onChange={(e) => setCreds({ ...creds, cle: e.target.value })} />
            </label>
            {erreurSession && (
              <div className="enr-avis ko" style={{ marginTop: '.9rem' }}>
                <div className="ic"><Icon name="x" size={13} /></div>
                <div><strong>Connexion refusée</strong>{erreurSession}</div>
              </div>
            )}
            <div className="enr-actions">
              <div className="enr-note">
                <div className="ic"><Icon name="lock" size={14} /></div>
                <div>
                  <strong>Session de huit heures</strong>
                  <small>Le journal du registre enregistre ce poste, non l'agent du guichet.</small>
                </div>
              </div>
              <button className="btn btn-primary" type="submit" disabled={occupe || !creds.cle}>
                {occupe ? 'Connexion…' : <>Ouvrir la session <Icon name="send" size={15} /></>}
              </button>
            </div>
          </form>
        </main>
      </div>
      </>
    );
  }

  return (
    <>
    <EnteteRegistre onFermer={() => { Registre.fermerSession(); setSession(false); }} />
    <div className="enr-layout">

        {/* ── les cinq jalons ── */}
        <aside className="enr-etapes">
          <div className="enr-etapes-titre">Déroulé</div>
          <ul className="enr-liste">
            {JALONS.map((j, i) => {
              const e = etapes[j.cle] || {};
              const marque = e.etat === 'ok' ? '✓'
                : e.etat === 'ko' ? '✕'
                : e.etat === 'encours' ? '…'
                : e.etat === 'attente' ? '!' : i + 1;
              return (
                <li key={j.cle} className={`enr-etape ${e.etat || ''}`}>
                  <span className="enr-puce">{marque}</span>
                  <span>
                    <strong>{j.titre}</strong>
                    <small>{e.detail || j.aide}</small>
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="enr-rappel">
            <div className="ic"><Icon name="lock" size={14} /></div>
            <div>
              <strong>Image transitoire</strong>
              <span>Conservée le temps des contrôles, puis effacée à l'extraction du gabarit.</span>
            </div>
          </div>
        </aside>

        <main>
          <div className="enr-entete">
            <div>
              <span className="enr-sur">Registre national</span>
              <h2>{dossier ? `${identite.prenom} ${identite.nom}` : 'Nouveau dossier'}</h2>
              <p>{dossier
                ? 'Réalisez la capture biométrique pour poursuivre.'
                : "Saisissez l'identité civile, puis capturez le visage."}</p>
            </div>
            <div className={`enr-badge ${bio?.gabarit ? '' : 'hs'}`}>
              <i />
              {bio?.gabarit
                ? `${bio.modele_gabarit} · anti-usurpation ${bio.anti_usurpation ? 'active' : 'désactivée'}`
                : 'registre injoignable'}
            </div>
          </div>

          <div className="enr-contenu">
            <section>

              {/* ── 1 · identité civile ── */}
              <div className="enr-carte">
                <div className="enr-carte-titre">1 · Identité civile</div>
                <div className="enr-grille">
                  <label><span>Nom *</span><input placeholder="BARRY" {...champ('nom')} /></label>
                  <label><span>Prénom *</span><input placeholder="Kadiatou" {...champ('prenom')} /></label>
                  <label><span>Date de naissance *</span><input type="date" {...champ('date_naissance')} /></label>
                  <label><span>Sexe</span>
                    <select {...champ('sexe')}>
                      <option value="">Non renseigné</option>
                      <option value="F">Féminin</option>
                      <option value="M">Masculin</option>
                    </select>
                  </label>
                  <label className="enr-large"><span>Lieu de naissance</span>
                    <input placeholder="Labé" {...champ('lieu_naissance')} /></label>
                  <label><span>Téléphone</span><input placeholder="+224…" {...champ('telephone')} /></label>
                  <label><span>Courriel</span><input type="email" placeholder="nom@exemple.gn" {...champ('email')} /></label>
                </div>
                <div className="enr-actions">
                  <div className="enr-note">
                    <div className="ic"><Icon name="check" size={14} /></div>
                    <div>
                      <strong>Identifiant non attribué</strong>
                      <small>Il sera délivré après la déduplication biométrique.</small>
                    </div>
                  </div>
                  {!dossier ? (
                    <button className="btn btn-primary" onClick={ouvrir} disabled={occupe}>
                      {occupe ? 'Ouverture…' : <>Ouvrir le dossier <Icon name="send" size={15} /></>}
                    </button>
                  ) : (
                    <button className="btn btn-outline" onClick={recommencer}>
                      <Icon name="refresh" size={15} /> Nouveau dossier
                    </button>
                  )}
                </div>
              </div>

              {/* ── 2 · capture ── */}
              {dossier && (
                <div className="enr-carte">
                  <div className="enr-cam-entete">
                    <div>
                      <div className="enr-carte-titre">2 · Capture biométrique</div>
                      <h3>Positionnez le visage dans le cadre</h3>
                      <p>Regardez la caméra, expression neutre, évitez les contre-jours.</p>
                    </div>
                    <div className={`enr-cam-etat ${camera === 'active' ? '' : 'hs'}`}>
                      <i />
                      {camera === 'active' ? 'Caméra active'
                        : camera === 'refusee' ? 'Caméra refusée' : 'Caméra inactive'}
                    </div>
                  </div>

                  <div className="enr-cam">
                    <video ref={videoRef} autoPlay playsInline muted
                           style={{ display: fige ? 'none' : 'block' }} />
                    <canvas ref={canvasRef} style={{ display: fige ? 'block' : 'none' }} />
                    {camera === 'refusee' && !fige && (
                      <div className="enr-cam-vide">
                        Caméra inaccessible.<br />Autorisez l'accès, ou branchez une webcam.
                      </div>
                    )}
                    {!fige && camera === 'active' && <div className="enr-cadre" />}
                    <div className="enr-cam-tag">ZONE DE CAPTURE</div>
                  </div>

                  <div className="enr-cam-actions">
                    {!fige ? (
                      <button className="btn btn-primary" onClick={capturer}
                              disabled={camera !== 'active' || occupe}>
                        <Icon name="user" size={15} /> Capturer le visage
                      </button>
                    ) : (
                      <button className="btn btn-outline" onClick={reprendre} disabled={occupe}>
                        <Icon name="refresh" size={15} /> Reprendre
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* ── 3 · filiation (facultative) ── */}
              {dossier && (
                <div className="enr-carte">
                  <div className="enr-carte-titre">3 · Filiation <small style={{ fontWeight: 400 }}>- facultative, pour un acte de naissance</small></div>
                  <p style={{ fontSize: '.82rem', color: 'var(--muted, #71827C)', margin: '0 0 .9rem' }}>
                    Sans elle, une mairie ne pourra délivrer qu'un extrait d'identité, pas un acte de naissance.
                    Le numéro d'identification n'est à remplir que si le parent est lui-même enrôlé - c'est lui
                    qui permet à la mairie de confirmer automatiquement le lien (Code civil, art. 209).
                  </p>

                  {['pere', 'mere'].map((role) => (
                    <div key={role} className="enr-grille" style={{ marginBottom: '.9rem' }}>
                      <div className="filiation-sous-titre" style={{ gridColumn: '1 / -1', fontWeight: 700, fontSize: '.78rem', textTransform: 'uppercase', letterSpacing: '.04em' }}>
                        {role === 'pere' ? 'Père' : 'Mère'}
                      </div>
                      <label><span>Nom</span><input {...champFil(role, 'nom')} /></label>
                      <label><span>Prénom</span><input {...champFil(role, 'prenom')} /></label>
                      <label><span>Date de naissance</span><input type="date" {...champFil(role, 'date_naissance')} /></label>
                      <label><span>Nationalité</span><input {...champFil(role, 'nationalite')} /></label>
                      <label className="enr-large"><span>N° d'identification (si déjà enrôlé)</span>
                        <input placeholder="14 chiffres" {...champFil(role, 'numero_identification')} /></label>
                    </div>
                  ))}

                  <div className="enr-grille">
                    <div className="filiation-sous-titre" style={{ gridColumn: '1 / -1', fontWeight: 700, fontSize: '.78rem', textTransform: 'uppercase', letterSpacing: '.04em' }}>
                      Déclarant
                    </div>
                    <label><span>Nom</span><input {...champFil('decl', 'nom')} /></label>
                    <label><span>Prénom</span><input {...champFil('decl', 'prenom')} /></label>
                    <label><span>Lien de parenté</span><input placeholder="Père, mère, tuteur…" {...champFil('decl', 'lien_parente')} /></label>
                  </div>

                  <div className="enr-actions">
                    <div className="enr-note">
                      <div className="ic"><Icon name="scroll" size={14} /></div>
                      <div>
                        <strong>Remplace entièrement l'existant</strong>
                        <small>Reposer la filiation efface la précédente : un individu n'a qu'un père.</small>
                      </div>
                    </div>
                    <button className="btn btn-primary" onClick={enregistrerFiliation} disabled={occupe}>
                      {filiationEnregistree ? <><Icon name="check" size={15} /> Filiation enregistrée - mettre à jour</>
                        : <>Enregistrer la filiation <Icon name="send" size={15} /></>}
                    </button>
                  </div>
                </div>
              )}

              {/* ── avis ── */}
              {avis && (
                <div className={`enr-avis ${avis.type}`}>
                  <div className="ic">
                    <Icon name={avis.type === 'ok' ? 'check' : avis.type === 'ko' ? 'x' : 'bell'} size={13} />
                  </div>
                  <div>
                    <strong>{avis.titre}</strong>
                    {avis.texte}
                  </div>
                </div>
              )}

              {/* ── identifiant délivré ── */}
              {resultat?.uin && (
                <div className="enr-uin">
                  <div className="l">Identifiant national</div>
                  <div className="n">{formaterUin(resultat.uin)}</div>
                  <div className="who">{identite.prenom} {identite.nom}</div>
                </div>
              )}
            </section>

            {/* ── résumé ── */}
            <aside className="enr-carte enr-resume">
              <div className="enr-carte-titre">Résumé du dossier</div>
              {!dossier ? (
                <div className="enr-vide">
                  <div className="num">01</div>
                  <strong>En attente du dossier</strong>
                  <p>Les informations apparaîtront ici après ouverture.</p>
                </div>
              ) : (
                <>
                  <div className="enr-personne">
                    <div className="enr-avatar">
                      {apercu ? <img src={apercu} alt="" /> : initiales}
                    </div>
                    <div>
                      <strong>{identite.prenom} {identite.nom}</strong>
                      <span>{identite.lieu_naissance || 'Lieu non renseigné'}</span>
                    </div>
                  </div>
                  <div className="enr-ligne"><span>Naissance</span><strong>{identite.date_naissance || '-'}</strong></div>
                  <div className="enr-ligne"><span>Sexe</span>
                    <strong>{{ F: 'Féminin', M: 'Masculin' }[identite.sexe] || '-'}</strong></div>
                  <div className="enr-ligne"><span>Téléphone</span><strong>{identite.telephone || '-'}</strong></div>

                  {mesures && (
                    <>
                      <div className="enr-carte-titre" style={{ marginTop: '1.1rem' }}>
                        Mesures de qualité
                      </div>
                      <div className="enr-mesures">
                        {Object.entries(mesures).filter(([k]) => !k.startsWith('_')).map(([k, v]) => (
                          <div key={k} className={`enr-mesure ${v < 25 ? 'faible' : ''}`}>
                            <div className="n">{Math.round(v)}</div>
                            <div className="l">{k}</div>
                          </div>
                        ))}
                      </div>
                      {mesures._variance_laplacien !== undefined && (
                        <div className="enr-ligne" style={{ marginTop: '.6rem' }}>
                          <span>Netteté brute</span>
                          <strong>{mesures._variance_laplacien} / {mesures._reference_nettete}</strong>
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
            </aside>
          </div>
      </main>
    </div>
    </>
  );
}
