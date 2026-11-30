import { useEffect, useMemo, useRef, useState } from 'react';
import { Demandes } from '../../api';
import { useCitoyen } from '../../context/CitoyenContext';
import { useToast } from '../../context/ToastContext';
import { FORMULAIRES } from '../../data/formulaires';
import { MINISTERE_TO_CODE, CHAMPS_META, TOUS_LES_CHAMPS } from '../../data/consent';
import { montantDepuisCout, OPERATEURS, formatMontant } from '../../data/paiement';
import Icon from '../../components/Icon';

/** Écrit `valeur` à `obj.a.b.c` pour un identifiant `'a.b.c'`, en créant les
 * objets intermédiaires — un identifiant sans point reste une clé plate. */
function definirChamp(obj, chemin, valeur) {
  const etapes = chemin.split('.');
  let courant = obj;
  for (let i = 0; i < etapes.length - 1; i++) {
    courant[etapes[i]] = courant[etapes[i]] || {};
    courant = courant[etapes[i]];
  }
  courant[etapes[etapes.length - 1]] = valeur;
}

// Modal en 2 étapes : 1) formulaire dynamique  2) confirmation de consentement SSI
export default function DemandeFormModal({ service, onClose, onSubmitted }) {
  const { wallet } = useCitoyen();
  const { showToast } = useToast();
  const profil = wallet?.profil || {};
  const schema = FORMULAIRES[service.code];
  const docsRequis = service.documents_requis || [];

  const kyc = {
    nom: profil.nom || '', prenom: profil.prenom || '',
    telephone: profil.telephone || '', email: profil.email || '',
    date_naissance: profil.date_naissance || '', lieu_naissance: profil.lieu_naissance || '',
  };

  // Le brouillon : tant que la demande n'est pas soumise, fermer ce modal
  // (ou naviguer ailleurs) ne doit rien effacer — le citoyen reprend là où
  // il s'était arrêté. Les champs fromKyc n'y ont pas leur place : ils sont
  // toujours redérivés du registre, jamais ressaisis.
  const cleBrouillon = `brouillon_demande_${profil.uin || profil.id || 'anon'}_${service.code}`;
  const lireBrouillon = () => {
    try { return JSON.parse(localStorage.getItem(cleBrouillon) || 'null') || {}; }
    catch { return {}; }
  };

  // Valeurs initiales : préremplissage MOSIP d'abord, brouillon ensuite
  // pour le reste — jamais l'inverse, un champ du registre ne doit pas se
  // figer sur une valeur de brouillon périmée.
  const initialValues = useMemo(() => {
    const brouillon = lireBrouillon();
    const v = {};
    if (schema) {
      schema.sections.forEach((sec) => sec.champs.forEach((ch) => {
        const depuisKyc = ch.fromKyc && kyc[ch.fromKyc];
        v[ch.id] = ch.type === 'checkbox' ? Boolean(depuisKyc ? false : brouillon[ch.id])
          : depuisKyc ? kyc[ch.fromKyc] : (brouillon[ch.id] ?? '');
      }));
    } else {
      v.notes = brouillon.notes ?? '';
    }
    return v;
  }, [service.code]); // eslint-disable-line

  const [values, setValues] = useState(initialValues);

  // Sauvegarde continue : un champ saisi survit à la fermeture du modal.
  // Les fichiers joints n'y figurent pas — un File ne se sérialise pas en
  // JSON, et les reproposer au prochain passage n'aurait pas de sens
  // (l'utilisateur doit de toute façon rouvrir le sélecteur).
  useEffect(() => {
    try { localStorage.setItem(cleBrouillon, JSON.stringify(values)); } catch { /* quota, navigation privée... */ }
  }, [values, cleBrouillon]);

  const effacerBrouillon = () => {
    try { localStorage.removeItem(cleBrouillon); } catch { /* rien à faire */ }
  };
  const [files, setFiles] = useState({});         // index → File
  const [formError, setFormError] = useState('');
  const [step, setStep] = useState('form');        // 'form' | 'paiement' | 'consent'
  const [submitting, setSubmitting] = useState(false);

  // Un service payant se paie avant le dépôt, jamais après : `paiement`
  // porte la référence une fois le paiement simulé réussi.
  const montantDu = montantDepuisCout(service.cout);
  const [paiement, setPaiement] = useState(null);

  // Le message d'erreur s'affiche en haut du modal — invisible si l'on
  // reste en bas, près du bouton qu'on vient de cliquer. Sans ce défilement,
  // une erreur de validation ressemble à un clic sans effet.
  const overlayRef = useRef(null);
  const signalerErreur = (message) => {
    setFormError(message);
    overlayRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const setVal = (id) => (e) => setValues({ ...values, [id]: e.target.value });
  const setValCheckbox = (id) => (e) => setValues({ ...values, [id]: e.target.checked });
  const setFile = (i) => (e) => setFiles({ ...files, [i]: e.target.files?.[0] || null });

  // Construit le FormData et valide
  const buildFormData = () => {
    const erreurs = [];
    const metadata = { service_code: service.code };

    if (schema) {
      schema.sections.forEach((sec) => sec.champs.forEach((ch) => {
        // Une case cochée ou non est toujours une valeur valide — jamais
        // une valeur manquante, même quand le champ est « required ».
        if (ch.type === 'checkbox') { definirChamp(metadata, ch.id, Boolean(values[ch.id])); return; }
        const val = (values[ch.id] || '').trim();
        if (ch.required && !val) erreurs.push(ch.label);
        // Un identifiant en « a.b.c » s'imbrique dans les métadonnées — ce
        // qui permet à un formulaire comme la déclaration de naissance
        // (enfant, père, mère…) de rester décrit ici, sans composant à part.
        definirChamp(metadata, ch.id, val);
      }));
    } else {
      metadata.notes = values.notes || '';
    }

    const fd = new FormData();
    fd.append('type_service_id', service.id);

    docsRequis.forEach((doc, i) => {
      const f = files[i];
      if (!f) erreurs.push(`Fichier requis : "${doc}"`);
      else fd.append('fichiers', f, f.name);
    });

    if (erreurs.length) throw new Error(erreurs.join('\n'));
    fd.append('metadata', JSON.stringify(metadata));
    if (paiement) fd.append('paiement_id', paiement.id);
    return fd;
  };

  // Étape 1 → valider, puis payer (si le service est payant) avant le consentement
  const goToConsent = () => {
    try {
      buildFormData(); // valide seulement
      setFormError('');
      setStep(montantDu && !paiement ? 'paiement' : 'consent');
    } catch (err) {
      signalerErreur(err.message);
    }
  };

  // Étape 2 → envoi réel
  const confirmer = async () => {
    setSubmitting(true);
    try {
      const fd = buildFormData();
      const { ok, data } = await Demandes.soumettreFormData(fd);
      if (!ok) throw new Error(data.message);
      effacerBrouillon();
      onSubmitted(data.demande.numero_suivi);
    } catch (err) {
      setStep('form');
      signalerErreur(err.message);
    } finally { setSubmitting(false); }
  };

  if (step === 'paiement') {
    return <PaiementStep service={service} montant={montantDu}
      onCancel={() => setStep('form')}
      onPaye={(p) => { setPaiement(p); setStep('consent'); }} />;
  }

  if (step === 'consent') {
    return <ConsentStep ministere={service.ministere} wallet={wallet}
      onCancel={() => setStep(montantDu ? 'paiement' : 'form')} onConfirm={confirmer} submitting={submitting} />;
  }

  return (
    <div ref={overlayRef} style={overlay('flex-start', 1000)} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="card" style={{ width: '100%', maxWidth: 620, margin: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.2rem' }}>
          <div>
            <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.2rem' }}><Icon name="edit" size={18} /> {service.libelle}</div>
            <p style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>Remplissez tous les champs marqués <span style={{ color: 'var(--danger)' }}>*</span></p>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted)', display: 'flex' }}><Icon name="x" size={22} /></button>
        </div>

        <div style={{ background: 'var(--accent)', borderRadius: 8, padding: '0.8rem 1rem', marginBottom: '1.2rem', borderLeft: '4px solid var(--primary-light)' }}>
          <p style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.82rem', fontWeight: 700, color: 'var(--primary)', marginBottom: '0.4rem' }}><Icon name="paperclip" size={15} /> Documents à préparer :</p>
          <ul style={{ fontSize: '0.82rem', paddingLeft: '1.2rem', color: 'var(--text)', margin: 0, lineHeight: 1.8 }}>
            {docsRequis.length ? docsRequis.map((d, i) => <li key={i}>{d}</li>) : <li>Aucun document spécifique requis</li>}
          </ul>
        </div>

        {formError && <div className="alert alert-error show" style={{ whiteSpace: 'pre-line' }}>{formError}</div>}

        {/* Formulaire dynamique */}
        {schema ? (
          <>
            <h3 style={{ color: 'var(--primary)', fontSize: '1rem', marginBottom: '1.2rem', paddingBottom: '0.5rem', borderBottom: '2px solid var(--accent)' }}>{schema.titre}</h3>
            {schema.sections.map((sec, si) => (
              <div key={si} style={{ marginBottom: '1.5rem' }}>
                <p style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '0.8rem' }}>{sec.titre}</p>
                {sec.note && (
                  <p style={{ fontSize: '0.8rem', color: 'var(--muted)', fontStyle: 'italic', marginTop: '-0.4rem', marginBottom: '0.8rem' }}>{sec.note}</p>
                )}
                {sec.champs.map((ch) => {
                  const fromMosip = ch.fromKyc && kyc[ch.fromKyc];
                  if (ch.type === 'checkbox') {
                    return (
                      <div className="form-group" key={ch.id} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem' }}>
                        <input type="checkbox" id={`chk_${ch.id}`} checked={!!values[ch.id]} onChange={setValCheckbox(ch.id)}
                          style={{ marginTop: '0.2rem', width: 'auto' }} />
                        <label htmlFor={`chk_${ch.id}`} style={{ marginBottom: 0 }}>{ch.label}</label>
                      </div>
                    );
                  }
                  return (
                    <div className="form-group" key={ch.id}>
                      <label>
                        {ch.label} {ch.required ? <span style={{ color: 'var(--danger)' }}>*</span> : '(optionnel)'}
                        {fromMosip && <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', fontSize: '0.7rem', background: '#E6F4EE', color: '#087F58', padding: '0.1rem 0.4rem', borderRadius: 4, marginLeft: '0.4rem' }}><Icon name="check" size={11} /> Registre</span>}
                      </label>
                      {ch.type === 'select' ? (
                        <select value={values[ch.id] || ''} onChange={setVal(ch.id)} disabled={!!fromMosip}>
                          <option value="">-- Sélectionner --</option>
                          {ch.options.map((o) => {
                            const valeur = typeof o === 'object' ? o.value : o;
                            const libelle = typeof o === 'object' ? o.label : o;
                            return <option key={valeur} value={valeur}>{libelle}</option>;
                          })}
                        </select>
                      ) : ch.type === 'textarea' ? (
                        <textarea rows={3} placeholder={ch.placeholder || ''} value={values[ch.id] || ''} onChange={setVal(ch.id)} />
                      ) : (
                        <input type={ch.type} placeholder={ch.placeholder || ''} value={values[ch.id] || ''} onChange={setVal(ch.id)} disabled={!!fromMosip} />
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </>
        ) : (
          <div className="form-group">
            <label>Informations complémentaires</label>
            <textarea rows={4} placeholder="Décrivez votre demande..." value={values.notes || ''} onChange={setVal('notes')} />
          </div>
        )}

        {/* Uploads */}
        {docsRequis.length > 0 && (
          <div style={{ marginBottom: '1.5rem' }}>
            <p style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '0.8rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}><Icon name="paperclip" size={14} /> Pièces jointes (PDF, JPG, PNG - max 5 Mo chacune)</span>
            </p>
            {docsRequis.map((doc, i) => (
              <div className="form-group" key={i}>
                <label>{doc} <span style={{ color: 'var(--danger)' }}>*</span></label>
                <div className="upload-zone" style={files[i] ? { borderColor: 'var(--success)', background: '#F0FFF4' } : {}}
                  onClick={() => document.getElementById(`fichier_${i}`).click()}>
                  <input type="file" id={`fichier_${i}`} accept=".pdf,.jpg,.jpeg,.png" style={{ display: 'none' }} onChange={setFile(i)} />
                  {files[i] ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', padding: '0.3rem' }}>
                      <span style={{ color: 'var(--success)' }}><Icon name="scroll" size={20} /></span>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--success)' }}>{files[i].name}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>{(files[i].size / 1024 / 1024).toFixed(2)} Mo · Cliquez pour changer</div>
                      </div>
                    </div>
                  ) : (
                    <div className="upload-placeholder">
                      <span style={{ color: 'var(--muted)' }}><Icon name="scroll" size={22} /></span>
                      <span style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>Cliquez pour choisir un fichier</span>
                      <span style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>{doc}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <div style={{ display: 'flex', gap: '0.8rem', justifyContent: 'flex-end', marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid var(--border)' }}>
          <button className="btn btn-outline" onClick={onClose}>Annuler</button>
          <button className="btn btn-primary" onClick={goToConsent}>
            {montantDu && !paiement ? `Payer ${formatMontant(montantDu)} →` : 'Soumettre ma demande →'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Étape de paiement (simulé) ────────────────────────────────
// Aucune passerelle Mobile Money n'est jointe : le paiement est toujours
// accepté une fois le numéro valide. Le délai avant l'appel n'est là que
// pour donner au geste la même consistance qu'un vrai paiement — pas pour
// imiter un comportement serveur qui n'existe pas.
function PaiementStep({ service, montant, onCancel, onPaye }) {
  const [operateur, setOperateur] = useState(OPERATEURS[0].code);
  const [numero, setNumero] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState('');

  const payer = async () => {
    setErreur('');
    if (!/^(\+?224)?6\d{8}$/.test(numero.replace(/[\s-]/g, ''))) {
      setErreur('Numéro de téléphone invalide (ex : 6XX XXX XXX)');
      return;
    }
    setEnCours(true);
    // Un faux délai, pour qu'un paiement « instantané » ne paraisse pas
    // suspect — rien de plus : la réussite est acquise dès l'appel réel.
    await new Promise((r) => setTimeout(r, 1500));
    try {
      const { ok, data } = await Demandes.simulerPaiement(service.id, operateur, numero.replace(/[\s-]/g, ''));
      if (!ok) throw new Error(data.message);
      onPaye(data.paiement);
    } catch (err) {
      setErreur(err.message);
      setEnCours(false);
    }
  };

  return (
    <div style={overlay('center', 1100)} onMouseDown={(e) => e.target === e.currentTarget && !enCours && onCancel()}>
      <div className="card" style={{ width: '100%', maxWidth: 440, margin: 'auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', marginBottom: '1.2rem' }}>
          <div style={{ width: 42, height: 42, borderRadius: '50%', background: 'linear-gradient(135deg,#FF6600,#FFCB05)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name="smartphone" size={20} /></div>
          <div>
            <div style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--text)' }}>Paiement Mobile Money</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--muted)', marginTop: '0.1rem' }}>{service.libelle}</div>
          </div>
        </div>

        <div style={{ background: 'var(--accent)', borderRadius: 8, padding: '0.8rem 1rem', marginBottom: '1.2rem', textAlign: 'center' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Montant à payer</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--primary)' }}>{formatMontant(montant)}</div>
        </div>

        {erreur && <div className="alert alert-error show">{erreur}</div>}

        <div className="form-group">
          <label>Opérateur</label>
          <div style={{ display: 'flex', gap: '0.6rem' }}>
            {OPERATEURS.map((o) => (
              <button key={o.code} type="button" disabled={enCours}
                onClick={() => setOperateur(o.code)}
                className={`btn ${operateur === o.code ? 'btn-primary' : 'btn-outline'}`}
                style={{ flex: 1 }}>
                {o.libelle}
              </button>
            ))}
          </div>
        </div>

        <div className="form-group">
          <label>Numéro {OPERATEURS.find((o) => o.code === operateur)?.libelle}</label>
          <input type="tel" placeholder="6XX XXX XXX" value={numero} disabled={enCours}
            onChange={(e) => setNumero(e.target.value)} />
        </div>

        <p style={{ fontSize: '0.75rem', color: 'var(--muted)', marginBottom: '1.2rem' }}>
          Paiement simulé à des fins d'étude — aucun débit réel n'est effectué.
        </p>

        <div style={{ display: 'flex', gap: '0.8rem', justifyContent: 'flex-end' }}>
          <button className="btn btn-outline" onClick={onCancel} disabled={enCours}>Retour</button>
          <button className="btn btn-primary" onClick={payer} disabled={enCours || !numero}>
            {enCours ? 'Paiement en cours…' : `Payer ${formatMontant(montant)}`}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Étape de consentement SSI ─────────────────────────────────
function ConsentStep({ ministere, wallet, onCancel, onConfirm, submitting }) {
  const serviceCode = MINISTERE_TO_CODE[ministere];
  const consent = wallet?.consentements?.find((c) => c.service_code === serviceCode);
  const partages = consent?.donnees_autorisees || [];
  const nonPartages = TOUS_LES_CHAMPS.filter((c) => !partages.includes(c));

  return (
    <div style={overlay('center', 1100)} onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="card" style={{ width: '100%', maxWidth: 480, margin: 'auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', marginBottom: '1.2rem' }}>
          <div style={{ width: 42, height: 42, borderRadius: '50%', background: 'linear-gradient(135deg,#087F58,#056344)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name="lock" size={20} /></div>
          <div>
            <div style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--text)' }}>Partage de données personnelles</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--muted)', marginTop: '0.1rem' }}>Confirmez ce que vous autorisez à partager</div>
          </div>
        </div>

        <div style={{ background: '#E6F4EE', border: '1px solid rgba(8,127,88,0.35)', borderRadius: 8, padding: '0.7rem 1rem', marginBottom: '1rem', fontSize: '0.85rem', color: '#087F58', fontWeight: 600 }}>
          <Icon name="landmark" size={15} style={{ verticalAlign: 'middle', marginRight: '0.3rem' }} />Pour traiter cette demande, <strong>{ministere}</strong> va accéder à vos données suivantes :
        </div>

        <div style={{ marginBottom: '0.8rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 700, color: 'var(--success)', marginBottom: '0.5rem' }}><Icon name="check" size={13} /> Données qui seront transmises</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            {partages.length ? partages.map((champ) => {
              const meta = CHAMPS_META[champ] || { label: champ, icone: '📄' };
              return (
                <div key={champ} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.4rem 0.7rem', background: '#E6F4EE', border: '1px solid rgba(8,127,88,0.35)', borderRadius: 6, fontSize: '0.85rem' }}>
                  <span style={{ display: 'flex' }}><Icon name={meta.icone} size={16} /></span>
                  <span style={{ fontWeight: 600, color: '#056344' }}>{meta.label}</span>
                  <span style={{ marginLeft: 'auto', fontSize: '0.72rem', color: 'var(--success)', fontWeight: 700 }}>PARTAGÉ</span>
                </div>
              );
            }) : <div style={{ fontSize: '0.82rem', color: 'var(--muted)', padding: '0.3rem 0' }}>Aucune donnée identifiée pour ce service.</div>}
          </div>
        </div>

        {nonPartages.length > 0 && (
          <div style={{ marginBottom: '1.2rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 700, color: 'var(--muted)', marginBottom: '0.5rem' }}><Icon name="x" size={13} /> Non transmises (principe de minimisation)</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              {nonPartages.map((champ) => {
                const meta = CHAMPS_META[champ] || { label: champ, icone: '📄' };
                return (
                  <div key={champ} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.4rem 0.7rem', background: '#FAFAFA', border: '1px solid var(--border)', borderRadius: 6, fontSize: '0.85rem', opacity: 0.7 }}>
                    <span style={{ display: 'flex' }}><Icon name={meta.icone} size={16} /></span>
                    <span style={{ color: 'var(--muted)' }}>{meta.label}</span>
                    <span style={{ marginLeft: 'auto', fontSize: '0.72rem', color: 'var(--muted)', fontWeight: 700 }}>NON TRANSMIS</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div style={{ background: '#FFF8E1', borderLeft: '3px solid var(--warning)', borderRadius: '0 6px 6px 0', padding: '0.5rem 0.8rem', marginBottom: '1.2rem', fontSize: '0.75rem', color: '#7a5c00', lineHeight: 1.5 }}>
          En confirmant, vous accordez un accès ponctuel à ces données conformément aux principes du <strong>Self-Sovereign Identity (SSI)</strong>. Vous pouvez révoquer ce consentement à tout moment depuis votre Wallet numérique.
        </div>

        <div style={{ display: 'flex', gap: '0.8rem', justifyContent: 'flex-end' }}>
          <button className="btn btn-outline" onClick={onCancel} disabled={submitting}><Icon name="x" size={15} /> Annuler</button>
          <button className="btn btn-primary" onClick={onConfirm} disabled={submitting}>
            {submitting ? 'Envoi en cours…' : <><Icon name="check" size={15} /> Confirmer et soumettre</>}
          </button>
        </div>
      </div>
    </div>
  );
}

function overlay(align, zIndex) {
  return {
    position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex,
    display: 'flex', alignItems: align === 'start' ? 'flex-start' : (align === 'flex-start' ? 'flex-start' : 'center'),
    justifyContent: 'center', overflowY: 'auto', padding: '1.5rem 1rem',
  };
}
