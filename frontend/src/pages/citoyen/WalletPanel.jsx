import { useState, useEffect } from 'react';
import { Wallet } from '../../api';
import { useCitoyen } from '../../context/CitoyenContext';
import { useToast } from '../../context/ToastContext';
import { formatDate, sansMosip } from '../../utils/helpers';
import {
  VC_META, CHAMPS_META, CHAMPS_MAX_PAR_SERVICE,
} from '../../data/consent';
import Modal from '../../components/Modal';
import Icon from '../../components/Icon';
import TipsAndUpdatesRounded from '@mui/icons-material/TipsAndUpdatesRounded';

// La méthode est lue dans le DID lui-même, et non affichée en dur : depuis le
// passage à Veramo, les citoyens portent un did:key et non plus un did:mosip.
function methodeDid(did) {
  const methode = (did || '').split(':').slice(0, 2).join(':');
  const connues = {
    'did:key':   'did:key - clé Ed25519 auto-contenue (W3C DID Core v1.0)',
    'did:web':   'did:web - adossé à un nom de domaine (W3C DID Core v1.0)',
    'did:mosip': 'did:mosip - identifiant simulé (avant Veramo)',
  };
  return connues[methode] || (did ? `${methode} (W3C DID Core v1.0)` : '-');
}

// ── Export de l'attestation numérique ─────────────────────────
// Le citoyen emporte sa preuve hors de la plateforme : c'est ce qui distingue
// une identité réellement souveraine d'un simple compte en ligne. Le fichier
// comme le QR Code sont vérifiables par un tiers — dont Inji Verify, l'outil
// de vérification de MOSIP — sans accès à la base du guichet.
function ExportAttestation() {
  const { showToast } = useToast();
  const [chargement, setChargement] = useState(false);
  const [donnees, setDonnees]       = useState(null);

  const recuperer = async () => {
    if (donnees) return donnees;
    setChargement(true);
    try {
      const { ok, data } = await Wallet.exporter();
      if (!ok) throw new Error(data.message || 'Export indisponible');
      setDonnees(data);
      return data;
    } catch (e) {
      showToast('error', e.message);
      return null;
    } finally {
      setChargement(false);
    }
  };

  const afficherQr = async () => {
    const d = await recuperer();
    if (!d) return;
    if (!d.qr) showToast('error', 'QR Code indisponible');
  };

  return (
    <div className="ssi-section wallet-action">
      <div className="ssi-title" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
        <Icon name="download" size={15} /> Emporter mon attestation
      </div>

      <p style={{ fontSize: '0.82rem', color: 'var(--muted)', margin: '0.5rem 0 0.9rem' }}>
        Votre attestation est signée par l'État. Vous pouvez l'emporter et la présenter
        à un tiers - banque, employeur, autre administration - qui pourra en vérifier
        l'authenticité <strong>sans consulter le Guichet Unique</strong>.
      </p>

      <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
        <button className="btn btn-primary" disabled={chargement} onClick={afficherQr}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
          <Icon name="idCard" size={15} />
          {chargement ? 'Préparation…' : 'Afficher le QR Code'}
        </button>
      </div>

      {donnees?.qr && (
        <div style={{ marginTop: '1rem', textAlign: 'center' }}>
          <img src={donnees.qr} alt="QR Code de l'attestation"
               style={{ width: 220, height: 220, border: '1px solid var(--border)',
                        borderRadius: 10, background: '#fff', padding: 8 }} />
          <div style={{ fontSize: '0.76rem', color: 'var(--muted)', marginTop: '0.5rem' }}>
            Présentez ce code à un vérificateur. Il contient l'attestation signée,
            compressée au format PixelPass.
          </div>
        </div>
      )}
    </div>
  );
}

// ── Ajout à un portefeuille mobile ────────────────────────────
// Ce QR n'est PAS celui du bloc précédent, et les confondre ne mène nulle
// part : celui-là contient l'attestation elle-même, pour la PRÉSENTER à un
// vérificateur ; celui-ci contient une offre, pour la FAIRE ENTRER dans un
// portefeuille. Un portefeuille à qui l'on présente le premier répond
// « type de QR invalide », et il a raison — ce n'est pas le sien.
function AjouterAuPortefeuille() {
  const { showToast } = useToast();
  const [chargement, setChargement] = useState(false);
  const [offre, setOffre] = useState(null);
  const [reste, setReste] = useState(0);

  // Le code ne vaut que quelques minutes : un QR se photographie par-dessus
  // l'épaule, et le compte à rebours dit au citoyen quand le régénérer
  // plutôt que de le laisser échouer sans explication.
  useEffect(() => {
    if (!offre) return undefined;
    const t = setInterval(() => setReste((r) => (r > 0 ? r - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [offre]);

  const demander = async () => {
    setChargement(true);
    try {
      const { ok, data } = await Wallet.offreMobile();
      if (!ok || !data.qr) throw new Error(data.message || 'Offre indisponible');
      setOffre(data);
      setReste(data.expire_dans || 300);
    } catch (e) {
      showToast('error', e.message);
    } finally {
      setChargement(false);
    }
  };

  const expire = offre && reste === 0;

  return (
    <div className="ssi-section wallet-action">
      <div className="ssi-title" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
        <Icon name="smartphone" size={15} /> Ajouter à mon portefeuille mobile
      </div>

      <p style={{ fontSize: '0.82rem', color: 'var(--muted)', margin: '0.5rem 0 0.9rem' }}>
        Scannez ce code avec votre portefeuille numérique pour y <strong>enregistrer</strong>
        {' '}votre attestation. Votre téléphone doit être sur le même réseau que ce poste.
      </p>

      <button className="btn btn-primary" disabled={chargement} onClick={demander}
        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
        <Icon name="idCard" size={15} />
        {chargement ? 'Préparation…' : offre ? 'Générer un nouveau code' : 'Afficher le code'}
      </button>

      {offre?.qr && (
        <div style={{ marginTop: '1rem', textAlign: 'center' }}>
          <img src={offre.qr} alt="Code à scanner par un portefeuille mobile"
               style={{ width: 220, height: 220, border: '1px solid var(--border)',
                        borderRadius: 10, background: '#fff', padding: 8,
                        opacity: expire ? 0.25 : 1 }} />
          <div style={{ fontSize: '0.76rem', marginTop: '0.5rem',
                        color: expire ? 'var(--danger, #b91c1c)' : 'var(--muted)' }}>
            {expire
              ? 'Code expiré - générez-en un nouveau.'
              : `Valable encore ${Math.floor(reste / 60)} min ${String(reste % 60).padStart(2, '0')} s. `
                + 'À usage unique.'}
          </div>
        </div>
      )}
    </div>
  );
}

export default function WalletPanel() {
  const { wallet } = useCitoyen();
  const [tab, setTab] = useState('vc');

  const tabs = [
    ['vc', 'award', 'Credentials'],
    ['profil', 'user', 'Mon profil'],
    ['consent', 'lock', 'Consentements'],
    ['historique', 'history', 'Historique'],
  ];

  return (
    <>
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', borderBottom: '1px solid var(--border)' }}>
        {tabs.map(([id, icon, label]) => (
          <button key={id} className={`wallet-tab ${tab === id ? 'active' : ''}`} onClick={() => setTab(id)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <Icon name={icon} size={15} /> {label}
          </button>
        ))}
      </div>

      {tab === 'vc' && <CredentialsTab vcs={wallet?.credentials || []} did={wallet?.profil?.did} />}
      {tab === 'profil' && <ProfilTab profil={wallet?.profil || {}} />}
      {tab === 'consent' && <ConsentTab consentements={wallet?.consentements || []} />}
      {tab === 'historique' && <HistoriqueTab historique={wallet?.historique || []} />}
    </>
  );
}

// ── Credentials (VC) ──────────────────────────────────────────
// Repasser à true pour réafficher la carte de l'attestation d'identité.
const IDENTITE_NUMERIQUE_VISIBLE = false;

function CredentialsTab({ vcs, did }) {
  const affichables = ['nom', 'prenom', 'telephone', 'email', 'nationalite'];
  return (
    <div className="wallet-panel">
      {/* Carte « Identité Numérique » masquée : la clé et l'échéance
          figurent déjà sur la carte d'identité en haut de la page. */}
      {IDENTITE_NUMERIQUE_VISIBLE && (
      <div id="vc-list">
        {vcs.length === 0 ? (
          <p style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>Aucun credential disponible.</p>
        ) : vcs.map((vc, i) => {
          const meta = VC_META[vc.type_vc] || { icon: 'award', label: vc.type_vc.replace(/_/g, ' '), note: '' };
          const attrs = vc.attributs || {};
          const expDate = vc.date_expiration
            ? new Date(vc.date_expiration).toLocaleDateString('fr-GN', { year: 'numeric', month: 'long', day: 'numeric' })
            : 'Illimité';
          return (
            <div className="vc-card" key={i}>
              <div className="vc-header">
                <div className="vc-type" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}><Icon name={meta.icon} size={17} /> {meta.label}</div>
                <div className="vc-badge" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}><Icon name="check" size={12} /> {vc.statut}</div>
              </div>
              <div className="vc-body">
                <div className="vc-emetteur" style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}><Icon name="landmark" size={14} /> {sansMosip(vc.emetteur)}</div>
                {meta.note && <div className="vc-note">{meta.note}</div>}
                <div className="vc-attrs">
                  {Object.entries(attrs).filter(([k]) => affichables.includes(k) && attrs[k]).map(([k, v]) => (
                    <div className="vc-attr" key={k}>
                      <div className="vc-attr-key">{k}</div>
                      <div className="vc-attr-val">{v}</div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="vc-footer">
                <span className="vc-sig" title={vc.signature || ''}>{vc.signature || '-'}</span>
                <span className="vc-exp">Expire : {expDate}</span>
              </div>
            </div>
          );
        })}
      </div>
      )}

      <div className="ssi-section" style={{ marginTop: '1rem' }}>
        <div className="ssi-title" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}><Icon name="link" size={15} /> Identifiant Décentralisé (DID)</div>
        <div className="ssi-row">
          <span className="ssi-key">DID</span>
          <span className="ssi-val" style={{ fontFamily: 'monospace', fontSize: '0.78rem', wordBreak: 'break-all' }}>{did || '-'}</span>
        </div>
        <div className="ssi-row"><span className="ssi-key">Méthode DID</span><span className="ssi-val">{methodeDid(did)}</span></div>
        <div className="ssi-row"><span className="ssi-key">Résolution</span><span className="ssi-status-ok" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}><Icon name="check" size={13} /> Active</span></div>
        <div className="ssi-row"><span className="ssi-key">Données biométriques</span><span className="ssi-status-ok" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}><Icon name="shield" size={13} /> Conservées exclusivement dans le registre national</span></div>
        <div className="ssi-row"><span className="ssi-key">Conformité</span><span className="ssi-val">CEDEAO · W3C SSI · Verifiable Credentials</span></div>
      </div>

      {/* Deux façons d'emporter l'attestation, côte à côte */}
      <div className="wallet-actions">
        <ExportAttestation />
        <AjouterAuPortefeuille />
      </div>

      <div className="notice notice-info">
        <div className="notice-icon"><Icon name="shield" size={20} /></div>
        <div>
          <div className="notice-title">Vos données vous appartiennent</div>
          <div className="notice-body">Conformément aux principes SSI, vos données biométriques restent exclusivement dans le registre national. Vous décidez ce que vous partagez et avec qui.</div>
        </div>
      </div>
    </div>
  );
}

// ── Profil ────────────────────────────────────────────────────
function ProfilTab({ profil: p }) {
  const { chargerWallet } = useCitoyen();
  const { showToast } = useToast();
  const [editing, setEditing] = useState(false);

  const champs = [
    ['Nom', p.nom], ['Prénom', p.prenom], ['Téléphone', p.telephone],
    ['Email', p.email || '-'], ['Nationalité', p.nationalite || 'Guinéenne'], ['Adresse', p.adresse || '-'],
  ];

  return (
    <div className="wallet-panel">
      <div className="card">
        <div className="card-title"><Icon name="user" size={18} /> Mes informations personnelles</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.8rem' }}>
          {champs.map(([k, v]) => (
            <div className="meta-item" key={k}>
              <span className="meta-key">{k}</span>
              <span className="meta-val">{v}</span>
            </div>
          ))}
        </div>
        <button className="btn btn-outline btn-sm" style={{ marginTop: '1rem' }} onClick={() => setEditing(true)}>
          <Icon name="edit" size={15} /> Compléter mon profil
        </button>
      </div>

      <div className="card">
        <div className="card-title"><Icon name="idCard" size={18} /> Informations d'identification</div>
        <div className="meta-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div className="meta-item"><span className="meta-key">UIN</span><span className="meta-val" style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>{p.uin || '-'}</span></div>
          <div className="meta-item"><span className="meta-key">N° Passeport</span><span className="meta-val">{p.num_passeport || '-'}</span></div>
          <div className="meta-item"><span className="meta-key">N° Électeur</span><span className="meta-val">{p.num_electeur || '-'}</span></div>
          <div className="meta-item"><span className="meta-key">DID</span><span className="meta-val" style={{ fontFamily: 'monospace', fontSize: '0.72rem', wordBreak: 'break-all' }}>{p.did || '-'}</span></div>
        </div>
      </div>

      <ProfilEditModal open={editing} profil={p} onClose={() => setEditing(false)}
        onSaved={async () => { setEditing(false); showToast('success', 'Profil mis à jour'); await chargerWallet(); }} />
    </div>
  );
}

function ProfilEditModal({ open, profil, onClose, onSaved }) {
  const { showToast } = useToast();
  const [form, setForm] = useState({
    adresse: profil.adresse || '', num_passeport: profil.num_passeport || '',
    num_electeur: profil.num_electeur || '', email: profil.email || '',
  });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = async () => {
    const payload = {
      adresse: form.adresse.trim() || undefined,
      num_passeport: form.num_passeport.trim() || undefined,
      num_electeur: form.num_electeur.trim() || undefined,
      email: form.email.trim() || undefined,
    };
    const { ok, data } = await Wallet.updateProfil(payload);
    if (ok) onSaved();
    else showToast('error', data.message);
  };

  return (
    <Modal open={open} onClose={onClose} maxWidth={520} zIndex={2000}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.2rem' }}>
        <div className="card-title" style={{ marginBottom: 0 }}><Icon name="edit" size={18} /> Compléter mon profil</div>
        <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted)', display: 'flex' }}><Icon name="x" size={20} /></button>
      </div>
      <div className="notice notice-info" style={{ marginBottom: '1rem' }}>
        <div className="notice-icon"><TipsAndUpdatesRounded style={{ fontSize: 20 }} /></div>
        <div><div className="notice-body">Ces informations complètent votre identité. Plus votre profil est complet, plus vos demandes sont traitées rapidement.</div></div>
      </div>
      <div className="form-group"><label>Adresse de résidence</label><input type="text" placeholder="Quartier, commune, ville…" value={form.adresse} onChange={set('adresse')} /></div>
      <div className="form-group"><label>Numéro de passeport</label><input type="text" placeholder="Ex : PB123456" value={form.num_passeport} onChange={set('num_passeport')} /></div>
      <div className="form-group"><label>Numéro électeur</label><input type="text" placeholder="Ex : GN2024XXXXX" value={form.num_electeur} onChange={set('num_electeur')} /></div>
      <div className="form-group"><label>Email</label><input type="email" placeholder="exemple@email.com" value={form.email} onChange={set('email')} /></div>
      <div style={{ display: 'flex', gap: '0.8rem', justifyContent: 'flex-end', marginTop: '1rem' }}>
        <button className="btn btn-outline" onClick={onClose}>Annuler</button>
        <button className="btn btn-primary" onClick={save}><Icon name="check" size={15} /> Sauvegarder</button>
      </div>
    </Modal>
  );
}

// ── Consentements granulaires ─────────────────────────────────
function ConsentTab({ consentements }) {
  return (
    <div className="wallet-panel">
      <div className="card">
        <div className="card-title"><Icon name="lock" size={18} /> Gestion des consentements</div>
        <p style={{ color: 'var(--muted)', fontSize: '0.85rem', marginBottom: '1rem' }}>
          Vous contrôlez qui peut accéder à vos données. Révoquez un accès à tout moment.
        </p>
        <div id="consentements-list">
          {consentements.length === 0
            ? <p style={{ color: 'var(--muted)' }}>Aucun consentement enregistré.</p>
            : consentements.map((c) => <ConsentCard key={c.service_code} consent={c} />)}
        </div>
      </div>
    </div>
  );
}

function ConsentCard({ consent }) {
  const { showToast } = useToast();
  const { chargerWallet } = useCitoyen();
  const champsMax = CHAMPS_MAX_PAR_SERVICE[consent.service_code] || [];
  const [actif, setActif] = useState(consent.actif);
  const [champs, setChamps] = useState(consent.donnees_autorisees || []);
  const [busy, setBusy] = useState(false);

  const toggleService = async () => {
    setBusy(true);
    const { ok, data } = await Wallet.toggleConsentement(consent.service_code);
    if (!ok) { showToast('error', data.message); setBusy(false); return; }
    const newActif = data.consentement?.actif ?? !actif;
    setActif(newActif);
    showToast(newActif ? 'success' : 'error',
      newActif ? `Accès autorisé pour ${data.consentement?.service_nom || consent.service_code}`
               : `Accès révoqué pour ${data.consentement?.service_nom || consent.service_code}`);
    setBusy(false);
    chargerWallet();
  };

  const toggleChamp = async (champ) => {
    if (champ === 'nom' || champ === 'prenom') return; // obligatoires
    const next = champs.includes(champ) ? champs.filter((c) => c !== champ) : [...champs, champ];
    setChamps(next);
    const { ok, data } = await Wallet.updateChamps(consent.service_code, next);
    if (!ok) { showToast('error', data.message || 'Erreur de mise à jour'); setChamps(champs); }
    else setChamps(data.donnees_autorisees);
  };

  return (
    <div className="consent-card">
      <div className="consent-header">
        <div className="consent-info">
          <div className="consent-name">{consent.service_nom || consent.service_code}</div>
          <div className="consent-scope-count">
            {champs.length} champ{champs.length > 1 ? 's' : ''} autorisé{champs.length > 1 ? 's' : ''} sur {champsMax.length} disponible{champsMax.length > 1 ? 's' : ''}
          </div>
        </div>
        <label className="toggle" title={actif ? "Révoquer l'accès" : "Autoriser l'accès"}>
          <input type="checkbox" checked={actif} disabled={busy} onChange={toggleService} />
          <span className="toggle-slider"></span>
        </label>
      </div>

      <div className={`consent-champs ${!actif ? 'consent-champs-hidden' : ''}`}>
        <div className="consent-champs-title" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}><Icon name="lock" size={13} /> Choisissez les données à partager :</div>
        {champsMax.map((champ) => {
          const meta = CHAMPS_META[champ] || { label: champ, icone: '📄' };
          const obligatoire = champ === 'nom' || champ === 'prenom';
          return (
            <label key={champ} className={`champ-consent-row ${!actif ? 'champ-disabled' : ''}`}
              title={obligatoire ? 'Champ obligatoire - non modifiable' : ''}>
              <input type="checkbox" checked={champs.includes(champ)}
                disabled={!actif || obligatoire} onChange={() => toggleChamp(champ)} />
              <span className="champ-icone" style={{ display: 'flex', color: 'var(--primary)' }}><Icon name={meta.icone} size={15} /></span>
              <span className="champ-label">{meta.label}</span>
              {obligatoire && <span className="champ-obligatoire">obligatoire</span>}
            </label>
          );
        })}
      </div>
    </div>
  );
}

// ── Historique des accès ──────────────────────────────────────
function HistoriqueTab({ historique }) {
  const icons = { MOSIP: 'shield', GUICHET_UNIQUE: 'landmark', default: 'search' };
  return (
    <div className="wallet-panel">
      <div className="card">
        <div className="card-title"><Icon name="history" size={18} /> Historique des accès à mes données</div>
        <p style={{ color: 'var(--muted)', fontSize: '0.85rem', marginBottom: '1rem' }}>
          Chaque service qui accède à vos données est enregistré ici.
        </p>
        <div id="historique-acces-list">
          {historique.length === 0 ? (
            <p style={{ color: 'var(--muted)' }}>Aucun accès enregistré.</p>
          ) : historique.map((h, i) => {
            const icon = icons[h.service_code] || icons.default;
            const data = Array.isArray(h.donnees_accedees) ? h.donnees_accedees.join(', ') : '-';
            return (
              <div className="acces-item" key={i}>
                <div className="acces-icon" style={{ color: 'var(--primary)' }}><Icon name={icon} size={16} /></div>
                <div style={{ flex: 1 }}>
                  <div className="acces-service">{sansMosip(h.service_nom) || h.service_code || 'Service inconnu'}</div>
                  <div className="acces-context">{sansMosip(h.contexte)}</div>
                  <span className="acces-data">{data}</span>
                </div>
                <div className="acces-date">{formatDate(h.created_at)}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
