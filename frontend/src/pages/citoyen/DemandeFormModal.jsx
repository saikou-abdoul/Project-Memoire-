import { useMemo, useState } from 'react';
import { Demandes } from '../../api';
import { useCitoyen } from '../../context/CitoyenContext';
import { useToast } from '../../context/ToastContext';
import { FORMULAIRES } from '../../data/formulaires';
import { MINISTERE_TO_CODE, CHAMPS_META, TOUS_LES_CHAMPS } from '../../data/consent';
import Icon from '../../components/Icon';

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
  };

  // Valeurs initiales (préremplissage MOSIP)
  const initialValues = useMemo(() => {
    const v = {};
    if (schema) {
      schema.sections.forEach((sec) => sec.champs.forEach((ch) => {
        v[ch.id] = ch.fromKyc && kyc[ch.fromKyc] ? kyc[ch.fromKyc] : '';
      }));
    } else {
      v.notes = '';
    }
    return v;
  }, [service.code]); // eslint-disable-line

  const [values, setValues] = useState(initialValues);
  const [files, setFiles] = useState({});         // index → File
  const [formError, setFormError] = useState('');
  const [step, setStep] = useState('form');        // 'form' | 'consent'
  const [submitting, setSubmitting] = useState(false);

  const setVal = (id) => (e) => setValues({ ...values, [id]: e.target.value });
  const setFile = (i) => (e) => setFiles({ ...files, [i]: e.target.files?.[0] || null });

  // Construit le FormData et valide
  const buildFormData = () => {
    const erreurs = [];
    const metadata = { service_code: service.code };

    if (schema) {
      schema.sections.forEach((sec) => sec.champs.forEach((ch) => {
        const val = (values[ch.id] || '').trim();
        if (ch.required && !val) erreurs.push(ch.label);
        metadata[ch.id] = val;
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
    return fd;
  };

  // Étape 1 → valider puis afficher le consentement
  const goToConsent = () => {
    try {
      buildFormData(); // valide seulement
      setFormError('');
      setStep('consent');
    } catch (err) {
      setFormError(err.message);
    }
  };

  // Étape 2 → envoi réel
  const confirmer = async () => {
    setSubmitting(true);
    try {
      const fd = buildFormData();
      const { ok, data } = await Demandes.soumettreFormData(fd);
      if (!ok) throw new Error(data.message);
      onSubmitted(data.demande.numero_suivi);
    } catch (err) {
      setStep('form');
      setFormError(err.message);
    } finally { setSubmitting(false); }
  };

  if (step === 'consent') {
    return <ConsentStep ministere={service.ministere} wallet={wallet}
      onCancel={() => setStep('form')} onConfirm={confirmer} submitting={submitting} />;
  }

  return (
    <div style={overlay('flex-start', 1000)} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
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
                {sec.champs.map((ch) => {
                  const fromMosip = ch.fromKyc && kyc[ch.fromKyc];
                  return (
                    <div className="form-group" key={ch.id}>
                      <label>
                        {ch.label} {ch.required ? <span style={{ color: 'var(--danger)' }}>*</span> : '(optionnel)'}
                        {fromMosip && <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', fontSize: '0.7rem', background: '#E6F4EE', color: '#087F58', padding: '0.1rem 0.4rem', borderRadius: 4, marginLeft: '0.4rem' }}><Icon name="check" size={11} /> MOSIP</span>}
                      </label>
                      {ch.type === 'select' ? (
                        <select value={values[ch.id] || ''} onChange={setVal(ch.id)} disabled={!!fromMosip}>
                          <option value="">-- Sélectionner --</option>
                          {ch.options.map((o) => <option key={o} value={o}>{o}</option>)}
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
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}><Icon name="paperclip" size={14} /> Pièces jointes (PDF, JPG, PNG — max 5 Mo chacune)</span>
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
          <button className="btn btn-primary" onClick={goToConsent}>Soumettre ma demande →</button>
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
          <div style={{ width: 42, height: 42, borderRadius: '50%', background: 'linear-gradient(135deg,#087F58,#12A374)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon name="lock" size={20} /></div>
          <div>
            <div style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--text)' }}>Partage de données personnelles</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--muted)', marginTop: '0.1rem' }}>Confirmez ce que vous autorisez à partager</div>
          </div>
        </div>

        <div style={{ background: 'linear-gradient(90deg,#ECF6F1,#F5FAF7)', border: '1px solid #B7E0CD', borderRadius: 8, padding: '0.7rem 1rem', marginBottom: '1rem', fontSize: '0.85rem', color: '#087F58', fontWeight: 600 }}>
          <Icon name="landmark" size={15} style={{ verticalAlign: 'middle', marginRight: '0.3rem' }} />Pour traiter cette demande, <strong>{ministere}</strong> va accéder à vos données suivantes :
        </div>

        <div style={{ marginBottom: '0.8rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 700, color: 'var(--success)', marginBottom: '0.5rem' }}><Icon name="check" size={13} /> Données qui seront transmises</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            {partages.length ? partages.map((champ) => {
              const meta = CHAMPS_META[champ] || { label: champ, icone: '📄' };
              return (
                <div key={champ} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.4rem 0.7rem', background: '#F0FFF4', border: '1px solid #C8E6C9', borderRadius: 6, fontSize: '0.85rem' }}>
                  <span style={{ display: 'flex' }}><Icon name={meta.icone} size={16} /></span>
                  <span style={{ fontWeight: 600, color: '#2E7D32' }}>{meta.label}</span>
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
