// ══════════════════════════════════════════════════════════════
// ÉCRAN DU VÉRIFICATEUR — OpenID4VP
//
// C'est l'écran d'un tiers : une banque, un employeur, une autre
// administration. Il affiche un code, le citoyen le scanne avec son
// portefeuille, et le résultat s'affiche ici.
//
// Deux choses méritent d'être vues à l'usage. D'abord, ce que le
// vérificateur ne fait pas : il n'a pas de compte, n'interroge aucune base,
// et ne sait rien du citoyen avant qu'il ne se présente. Ensuite, ce qu'il
// ne décide pas : le consentement est demandé sur le téléphone du citoyen,
// par son portefeuille, et rien n'arrive ici sans ce geste.
// ══════════════════════════════════════════════════════════════
import { useState, useEffect, useRef } from 'react';
import { Verification } from '../api';
import Icon from '../components/Icon';

// Les documents qu'un vérificateur peut réclamer. La liste fait foi côté
// serveur (presentation.service.js) : un type inconnu y est ramené à
// l'identité, et le document présenté doit être celui demandé.
const DOCUMENTS = [
  ['IdentiteNationale',      "Attestation d'identité"],
  ['ActeNaissance',          'Acte de naissance'],
  ['CarteIdentiteNationale', "Carte nationale d'identité"],
  ['PasseportBiometrique',   'Passeport'],
  ['AttestationResidence',   'Attestation de résidence'],
  ['PermisConduire',         'Permis de conduire'],
];
const libelleDocument = (type) =>
  (DOCUMENTS.find(([t]) => t === type) || [null, 'Document'])[1];

// Les mentions affichées, par nom de champ et dans un ordre fixe : deux
// présentations du même document doivent se lire de la même façon. Une
// mention inconnue s'affiche sous sa clé plutôt que de disparaître.
const LIBELLES = {
  nom: 'Nom', prenom: 'Prénom', sexe: 'Sexe', date_naissance: 'Date de naissance',
  heure_naissance: 'Heure de naissance', lieu_naissance: 'Lieu de naissance',
  sous_prefecture_naissance: 'Sous-préfecture', prefecture_naissance: 'Préfecture',
  region_naissance: 'Région', nationalite: 'Nationalité', adresse: 'Adresse déclarée',
  categories: 'Catégories', numero_acte: "Numéro de l'acte",
  numero_document: 'Numéro du document', uin: "Numéro d'identité (UIN)",
  pere: 'Père', mere: 'Mère', declarant: 'Déclarant', officier_etat_civil: "Officier d'état civil",
};
const ORDRE = Object.keys(LIBELLES);
const HORS_LISTE = new Set(['id', 'face']);

function valeurLisible(v, cle) {
  if (v == null || v === '') return null;
  if (Array.isArray(v)) return v.join(', ');
  // Un parent ou un déclarant est un objet : on en lit le nom.
  if (typeof v === 'object') return [v.prenom, v.nom].filter(Boolean).join(' ') || null;
  if (cle.startsWith('date_')) {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleDateString('fr-FR');
  }
  return String(v);
}

export default function VerifieurPage() {
  const [demandeur, setDemandeur] = useState('');
  const [type, setType]           = useState('IdentiteNationale');
  const [demande, setDemande]     = useState(null);
  const [etat, setEtat]           = useState(null);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur]       = useState(null);
  const scrutation = useRef(null);

  // On interroge l'état tant que la demande est en attente. Le portefeuille
  // répond au serveur, pas à cet écran : sans cette scrutation, le
  // vérificateur ne saurait jamais que le citoyen a accepté.
  useEffect(() => {
    if (!demande?.id) return undefined;
    const tick = async () => {
      const { ok, data } = await Verification.etat(demande.id);
      if (!ok) return;
      setEtat(data);
      if (data.etat !== 'ATTENTE') clearInterval(scrutation.current);
    };
    scrutation.current = setInterval(tick, 2000);
    tick();
    return () => clearInterval(scrutation.current);
  }, [demande]);

  const ouvrir = async () => {
    setChargement(true); setErreur(null); setEtat(null);
    const { ok, data } = await Verification.ouvrir(demandeur.trim() || 'Vérificateur', type);
    setChargement(false);
    if (!ok || !data.qr) { setErreur(data.message || 'Demande impossible'); return; }
    setDemande(data);
  };

  const resultat = etat?.resultat;
  const attente  = etat?.etat === 'ATTENTE';

  return (
    <div className="page active">
      <div className="container" style={{ maxWidth: 780, margin: '2rem auto' }}>
        <div className="card" style={{ padding: '1.6rem' }}>
          <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Icon name="shield" size={19} /> Vérifier un document
          </div>

          <p style={{ fontSize: '0.86rem', color: 'var(--muted)', margin: '0.6rem 0 1.2rem' }}>
            Choisissez le document à demander, puis affichez le code au citoyen. Son
            portefeuille lui montrera le document réclamé et lui demandera son accord.
            <strong> Aucune donnée n'est consultée dans un fichier</strong> : ce qui
            s'affiche ici vient du document que le citoyen présente, et sa signature
            est vérifiée.
          </p>

          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <select className="input" value={type} onChange={(e) => setType(e.target.value)}
                    aria-label="Document demandé" style={{ flex: '0 1 230px' }}>
              {DOCUMENTS.map(([t, l]) => <option key={t} value={t}>{l}</option>)}
            </select>
            <input
              className="input"
              placeholder="Nom de votre organisme - ex : Banque Atlantique"
              value={demandeur}
              onChange={(e) => setDemandeur(e.target.value)}
              style={{ flex: '1 1 260px' }}
            />
            <button className="btn btn-primary" disabled={chargement} onClick={ouvrir}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <Icon name="idCard" size={15} />
              {chargement ? 'Préparation…' : demande ? 'Nouvelle demande' : 'Afficher le code'}
            </button>
          </div>

          {erreur && (
            <div className="notice notice-error" style={{ marginTop: '1rem' }}>{erreur}</div>
          )}

          {demande?.qr && !resultat && (
            <div style={{ marginTop: '1.4rem', textAlign: 'center' }}>
              {/* 320 px pour environ 5 pixels par module : en deçà, un appareil
                  photo ne décode pas un code de cette densité, et le téléphone
                  reste muet sans dire pourquoi. */}
              <img src={demande.qr} alt="Code de demande de vérification"
                   style={{ width: 320, height: 320, border: '1px solid var(--border)',
                            borderRadius: 12, background: '#fff', padding: 12 }} />
              <div style={{ marginTop: '0.7rem', fontSize: '0.82rem', color: 'var(--muted)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.45rem' }}>
                {attente && <span className="spinner" style={{ width: 14, height: 14 }} />}
                {etat?.etat === 'EXPIREE'
                  ? 'Demande expirée - affichez un nouveau code.'
                  : 'En attente de l’accord du citoyen sur son téléphone…'}
              </div>
            </div>
          )}

          {resultat && etat?.etat === 'VERIFIE' && (
            <div style={{ marginTop: '1.4rem' }}>
              <div className="notice notice-success" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Icon name="checkCircle" size={18} />
                {libelleDocument(etat.type)} vérifié - signature de l’État valide
              </div>

              <div className="id-fields" style={{ marginTop: '1rem', gridTemplateColumns: '1fr 1fr' }}>
                {mentions(resultat.attributs).map(([cle, v]) => (
                  <Champ key={cle} label={LIBELLES[cle] || cle.replace(/_/g, ' ')} valeur={v} />
                ))}
              </div>

              {resultat.attributs?.face && (
                <div style={{ marginTop: '1rem' }}>
                  <div className="id-field-label">Portrait</div>
                  <img src={resultat.attributs.face} alt="Portrait présenté"
                       style={{ width: 96, height: 120, objectFit: 'cover',
                                borderRadius: 8, marginTop: '0.35rem' }} />
                </div>
              )}

              <details style={{ marginTop: '1.1rem', fontSize: '0.8rem', color: 'var(--muted)' }}>
                <summary style={{ cursor: 'pointer' }}>Ce qui a été vérifié</summary>
                <div style={{ marginTop: '0.5rem', lineHeight: 1.6 }}>
                  <div><strong>Émetteur</strong> - <code>{resultat.emetteur}</code></div>
                  <div><strong>Porteur</strong> - <code>{resultat.porteur}</code></div>
                  {resultat.expire_le && <div><strong>Expire le</strong> - {new Date(resultat.expire_le).toLocaleDateString('fr-FR')}</div>}
                  <p style={{ marginTop: '0.5rem' }}>
                    Deux signatures emboîtées ont été contrôlées : celle du porteur,
                    qui prouve que la présentation vient du portefeuille auquel
                    l’attestation a été délivrée, et celle de l’État, qui prouve que
                    l’attestation est authentique.
                  </p>
                </div>
              </details>
            </div>
          )}

          {etat?.etat === 'REFUSE' && (
            <div className="notice notice-error" style={{ marginTop: '1.4rem' }}>
              Présentation refusée - {resultat?.motif || 'signature invalide'}.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Les mentions présentes, dans l'ordre connu, puis celles que la page ne
// connaissait pas — pour qu'aucun champ signé ne disparaisse de l'écran.
function mentions(attributs = {}) {
  const cles = [...ORDRE.filter((c) => c in attributs),
                ...Object.keys(attributs).filter((c) => !ORDRE.includes(c) && !HORS_LISTE.has(c))];
  return cles.map((c) => [c, valeurLisible(attributs[c], c)]).filter(([, v]) => v);
}

function Champ({ label, valeur }) {
  return (
    <div>
      <div className="id-field-label" style={{ color: 'var(--muted)' }}>{label}</div>
      <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>{valeur || '-'}</div>
    </div>
  );
}
