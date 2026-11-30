// ══════════════════════════════════════════════════════════════
// LES AUTRES DOCUMENTS OFFICIELS, TELS QU'ILS S'IMPRIMENT
//
// L'acte de naissance a sa propre page, parce qu'il a sa propre forme : un
// registre d'état civil se présente d'une manière qu'un officier reconnaît.
// Les quatre autres documents — carte d'identité, passeport, attestation de
// résidence, permis de conduire — n'ont pas cette contrainte de forme
// héritée, et leur donner chacun une page serait quatre fois le même code.
//
// Cette page est donc GÉNÉRIQUE : elle se compose à partir de ce que
// l'attestation contient, sans rien savoir du type de document. Elle affiche
// les mentions présentes, dans un ordre stable, et ignore les autres. Ajouter
// un sixième service ne demandera aucune ligne ici.
//
// Ce qu'elle partage avec l'acte, et qui compte davantage que la mise en
// page : le code de vérification porte l'attestation ELLE-MÊME, et le bouton
// d'envoi au portefeuille produit un second code, d'une nature différente —
// une offre, valable cinq minutes. Confondre les deux est l'erreur que cette
// page s'emploie à rendre impossible.
// ══════════════════════════════════════════════════════════════
import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Demandes, Wallet } from '../../api';
import Icon from '../../components/Icon';
import { SignatureDelivrance, Sceau } from '../../components/SignatureDelivrance';
import '../../styles/acte.css';
import '../../styles/document.css';

// Les libellés des mentions, par NOM DE CHAMP et non par type de document :
// « nom » se dit « Nom » sur un passeport comme sur un permis. Une mention
// inconnue n'est pas masquée — elle s'affiche sous sa clé remise en forme,
// parce qu'un champ signé qui disparaîtrait de l'écran serait pire qu'un
// champ mal intitulé.
const LIBELLES = {
  nom:             'Nom',
  prenom:          'Prénom',
  date_naissance:  'Date de naissance',
  lieu_naissance:  'Lieu de naissance',
  nationalite:     'Nationalité',
  adresse:         'Adresse déclarée',
  categories:      'Catégories',
  numero_document: 'Numéro du document',
  uin:             "Numéro d'identité (UIN)",
  sexe:            'Sexe',
  categorie_permis: 'Catégorie',
  date_examen:     "Date de l'examen",
};

// L'ordre d'affichage. Il est fixe : deux exemplaires du même document
// doivent se lire de la même façon, et un ordre qui suivrait les clés de
// l'objet JSON changerait au gré de l'émission.
const ORDRE = ['nom', 'prenom', 'sexe', 'date_naissance', 'lieu_naissance',
               'nationalite', 'adresse', 'categories', 'categorie_permis',
               'numero_document', 'uin', 'date_examen'];

// Les mentions que la page traite à part, et qui n'ont donc rien à faire
// dans la liste : le portrait s'affiche comme une image. Les deux résultats
// d'examen (médical, théorique/pratique) sont des faits de contrôle interne
// à l'instruction — couverts par la signature, mais pas à imprimer.
const HORS_LISTE = new Set(['face', 'delivre_par', 'etabli_par', 'examen_medical_valide', 'examen_reussi']);

export default function DocumentPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [doc, setDoc] = useState(null);
  const [erreur, setErreur] = useState(null);

  // L'offre à scanner par un portefeuille, demandée seulement au clic : le
  // code est à usage unique et de courte durée.
  const [offre, setOffre] = useState(null);
  const [reste, setReste] = useState(0);
  const [prepare, setPrepare] = useState(false);

  useEffect(() => {
    if (!offre) return undefined;
    const t = setInterval(() => setReste((r) => (r > 0 ? r - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [offre]);

  useEffect(() => {
    (async () => {
      const { ok, data } = await Demandes.acte(id);
      if (!ok) return setErreur(data?.message || 'Document indisponible');
      setDoc(data.acte);
    })();
  }, [id]);

  // Le PDF est composé par le serveur (acte.pdf.service.js) : même mise en
  // page que cet écran, avec l'attestation signée dans le QR et en pièce
  // jointe du fichier.
  const [telechargement, setTelechargement] = useState(false);
  const telechargerPdf = async () => {
    setTelechargement(true);
    try {
      const res = await fetch(Demandes.documentUrl(id), {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
      });
      if (!res.ok) {
        let msg = 'Téléchargement impossible';
        try { msg = (await res.json()).message || msg; } catch { /* corps non JSON */ }
        setErreur(msg);
        return;
      }
      const entete = res.headers.get('content-disposition') || '';
      const nom = (entete.match(/filename="([^"]+)"/) || [])[1] || `${doc?.service || 'document'}.pdf`;
      const url = URL.createObjectURL(await res.blob());
      const lien = document.createElement('a');
      lien.href = url;
      lien.download = nom;
      document.body.appendChild(lien);
      lien.click();
      lien.remove();
      URL.revokeObjectURL(url);
    } finally {
      setTelechargement(false);
    }
  };

  const envoyerAuPortefeuille = async () => {
    setPrepare(true);
    const { ok, data } = await Wallet.offreMobile(doc?.credential_id);
    setPrepare(false);
    if (!ok || !data.qr) { setErreur(data?.message || 'Offre indisponible'); return; }
    setOffre(data);
    setReste(data.expire_dans || 300);
  };

  if (erreur) {
    return (
      <div className="acte-ecran">
        <div className="acte-erreur">
          <Icon name="alert" size={28} />
          <p>{erreur}</p>
          <button className="btn btn-outline" onClick={() => navigate('/citoyen')}>
            Retour à mon espace
          </button>
        </div>
      </div>
    );
  }

  if (!doc) return <div className="acte-ecran"><div className="spinner" /></div>;

  const a = doc.attributs || {};

  // Les mentions effectivement présentes : celles de l'ordre connu d'abord,
  // puis celles que la page ne connaissait pas, pour ne rien perdre.
  const connues  = ORDRE.filter((c) => a[c] != null && a[c] !== '');
  const inconnues = Object.keys(a).filter(
    (c) => !ORDRE.includes(c) && !HORS_LISTE.has(c) && a[c] != null && a[c] !== ''
           && typeof a[c] !== 'object');
  const mentions = [...connues, ...inconnues];

  const perime = doc.expire_le && new Date(doc.expire_le) < new Date();

  return (
    <div className="acte-ecran">
      <div className="acte-actions">
        <button className="btn btn-outline" onClick={() => navigate('Retour')}>
          <Icon name="arrowLeft" size={15} /> Retour
        </button>
        <div style={{ display: 'flex', gap: '0.6rem' }}>
          {/* Deux gestes distincts, et ils doivent le rester : imprimer
              PRÉSENTE le document, l'envoyer au portefeuille le RANGE. */}
          <button className="btn btn-outline" disabled={prepare || doc.revoque}
                  onClick={envoyerAuPortefeuille}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <Icon name="smartphone" size={15} />
            {prepare ? 'Préparation…' : offre ? 'Nouveau code' : 'Envoyer au portefeuille'}
          </button>
          <button className="btn btn-outline" onClick={() => window.print()}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <Icon name="clipboard" size={15} /> Imprimer
          </button>
          <button className="btn btn-primary" disabled={telechargement} onClick={telechargerPdf}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <Icon name="download" size={15} />
            {telechargement ? 'Préparation…' : 'Télécharger le PDF'}
          </button>
        </div>
      </div>

      {offre?.qr && (
        <div className="acte-offre">
          <img src={offre.qr} alt="Code à scanner par un portefeuille" />
          <div>
            <strong>Scannez avec votre portefeuille</strong>
            <p>
              Ce code n'est pas celui du document : il sert à <strong>enregistrer</strong>
              {' '}le document dans votre téléphone, quand celui du document sert à le
              {' '}<strong>vérifier</strong>.
            </p>
            <p className={reste <= 30 ? 'expire' : undefined}>
              Valable encore {Math.floor(reste / 60)} min {String(reste % 60).padStart(2, '0')} s
              {' '}- à usage unique.
            </p>
          </div>
        </div>
      )}

      {doc.revoque && (
        <div className="acte-revoque-bandeau">
          Ce document a été révoqué par l'autorité qui l'a délivré. Il ne fait plus foi.
        </div>
      )}

      {!doc.revoque && perime && (
        <div className="doc-perime-bandeau">
          Ce document est arrivé à expiration le {formatDate(doc.expire_le)}.
          Sa signature reste valide, mais il n'atteste plus rien.
        </div>
      )}

      <article className={`acte doc${doc.revoque ? ' est-revoque' : ''}`}>
        <div className="acte-cadre">
          {/* Les armoiries en filigrane, comme sur l'acte et le PDF */}
          <img className="acte-filigrane" src="/images/icon.png" alt="" aria-hidden="true" />

          <header className="acte-entete">
            <div className="acte-refs">
              <div><span>Référence</span> {a.numero_document || doc.numero_suivi}</div>
              <div><span>Numéro d'identification national</span> {a.uin || '-'}</div>
            </div>

            <div className="acte-armoiries" aria-hidden="true">
              <span className="acte-drapeau" />
            </div>

            <h1>{doc.service}</h1>
            <div className="acte-republique">République de Guinée</div>
            {doc.ministere && <div className="doc-ministere">{doc.ministere}</div>}
          </header>

          <div className={`doc-corps${a.face ? ' avec-portrait' : ''}`}>
            {a.face && (
              <div className="doc-portrait">
                <img src={a.face} alt="Portrait du titulaire" />
                <p>Portrait</p>
              </div>
            )}

            <section className="acte-section doc-mentions">
              <div className="acte-section-titre">Titulaire</div>
              <div className="acte-section-corps">
                {mentions.map((c) => (
                  <Ligne key={c} l={libelle(c)} v={valeur(a[c], c)} />
                ))}
                {/* La grille compte deux colonnes : un nombre impair de
                    mentions laisserait la dernière demi-case au ton des
                    séparateurs, ce qui se lit comme une valeur effacée. */}
                {mentions.length % 2 === 1 && <div className="acte-ligne" aria-hidden="true" />}
              </div>
            </section>
          </div>

          <div className="acte-lieu">
            <div><span>Délivré le</span> {formatDate(doc.delivre_le)}</div>
            <div>
              <span>Valable jusqu'au</span>
              {' '}{doc.expire_le ? formatDate(doc.expire_le) : 'sans expiration'}
            </div>
          </div>

          <footer className="acte-pied">
            <SignatureDelivrance doc={doc} attributs={a} />
            <Sceau autorite={doc.autorite} />

            <div className="acte-preuve">
              {doc.qr
                ? <img src={doc.qr} alt="Code de vérification du document" />
                : <div className="acte-qr-absent">Code indisponible</div>}
              <p>
                Scannez pour vérifier.<br />
                Ce code <strong>contient le document signé</strong> - sa vérification
                ne nécessite aucun accès à l'administration.
              </p>
            </div>
          </footer>

        </div>
      </article>
    </div>
  );
}

function libelle(cle) {
  if (LIBELLES[cle]) return LIBELLES[cle];
  // Une clé inconnue plutôt qu'un champ escamoté.
  return cle.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
}

// Les catégories d'un permis arrivent en liste ; une date arrive en ISO.
function valeur(v, cle) {
  if (Array.isArray(v)) return v.join(', ');
  if (cle.startsWith('date_') || cle.endsWith('_le')) return formatDate(v);
  return String(v);
}

function Ligne({ l, v }) {
  return (
    <div className="acte-ligne">
      <span>{l}</span>
      <strong>{v || '-'}</strong>
    </div>
  );
}

function formatDate(d) {
  if (!d) return null;
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return String(d);
  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
