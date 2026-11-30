// ══════════════════════════════════════════════════════════════
// MA SIGNATURE — l'agrément visuel que l'officier dépose lui-même
//
// Ce n'est pas une donnée de sécurité : elle n'entre jamais dans ce que la
// clé signe (migration 008_signature_officier.sql). Un acte reste valide
// sans elle — un officier qui n'en dépose pas verra son nom, sa qualité et
// l'empreinte de sa signature cryptographique, comme avant. C'est un
// agrément, en libre-service, que chacun gère pour soi.
// ══════════════════════════════════════════════════════════════
import { useCallback, useEffect, useRef, useState } from 'react';
import { Mairie } from '../../api/mairie';
import Icon from '../../components/Icon';
import { useToast } from '../../context/ToastContext';

const TAILLE_MAX = 300 * 1024; // 300 Ko, en base64 — large pour un paraphe

export default function MairieSignature() {
  const { showToast } = useToast();
  const [signature, setSignature] = useState(undefined); // undefined = chargement, null = aucune
  const [apercu, setApercu] = useState(null);
  const [enCours, setEnCours] = useState(false);
  const input = useRef(null);

  const charger = useCallback(async () => {
    const { ok, data } = await Mairie.maSignature();
    if (ok) setSignature(data.signature_image); else showToast('error', data.message);
  }, [showToast]);
  useEffect(() => { charger(); }, [charger]);

  const choisirFichier = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (f.type !== 'image/png') {
      showToast('error', 'Seul le format PNG est accepté (fond transparent de préférence)');
      return;
    }
    const lecteur = new FileReader();
    lecteur.onload = () => {
      if (lecteur.result.length > TAILLE_MAX) {
        showToast('error', 'Image trop volumineuse (300 Ko au plus)');
        return;
      }
      setApercu(lecteur.result);
    };
    lecteur.readAsDataURL(f);
  };

  const enregistrer = async () => {
    setEnCours(true);
    const { ok, data } = await Mairie.definirMaSignature(apercu);
    setEnCours(false);
    if (!ok) { showToast('error', data.message || 'Dépôt refusé'); return; }
    showToast('success', 'Signature enregistrée elle paraîtra sur les prochains actes que vous signez');
    setApercu(null);
    charger();
  };

  const supprimer = async () => {
    setEnCours(true);
    const { ok, data } = await Mairie.supprimerMaSignature();
    setEnCours(false);
    if (!ok) { showToast('error', data.message || 'Suppression refusée'); return; }
    showToast('success', 'Signature retirée');
    charger();
  };

  return (
    <>
      <div className="mairie-titre">
        <div>
          <h1>Ma signature</h1>
          <p>Une image de votre signature manuscrite (PNG, fond transparent de préférence), affichée sur les actes
             que vous signez à côté de votre nom et de l'empreinte de la signature électronique, jamais à sa
             place. Un acte reste valide sans elle.</p>
        </div>
      </div>

      <section className="card mairie-carte" style={{ maxWidth: 480 }}>
        <h2><Icon name="edit" size={17} /> Signature actuelle</h2>

        {signature === undefined ? (
          <div className="mairie-vide"><div className="spinner" /></div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{
              border: '1px dashed var(--border)', borderRadius: 8, padding: '1.2rem',
              display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 90,
              background: '#fcfcfc',
            }}>
              {apercu || signature
                ? <img src={apercu || signature} alt="Votre signature" style={{ maxHeight: 70, maxWidth: '100%' }} />
                : <span className="mairie-note">Aucune signature déposée pour l'instant.</span>}
            </div>

            <input ref={input} type="file" accept="image/png" style={{ display: 'none' }} onChange={choisirFichier} />
            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              <button className="btn btn-outline" onClick={() => input.current?.click()} disabled={enCours}>
                <Icon name="paperclip" size={15} /> {signature || apercu ? 'Changer l\'image' : 'Choisir une image'}
              </button>
              {apercu && (
                <button className="btn btn-primary mairie-btn" onClick={enregistrer} disabled={enCours}>
                  {enCours ? 'Enregistrement…' : 'Enregistrer'}
                </button>
              )}
              {apercu && (
                <button className="btn btn-outline" onClick={() => setApercu(null)} disabled={enCours}>Annuler</button>
              )}
              {!apercu && signature && (
                <button className="btn btn-danger" onClick={supprimer} disabled={enCours}>
                  <Icon name="x" size={15} /> Retirer ma signature
                </button>
              )}
            </div>
          </div>
        )}
      </section>
    </>
  );
}
