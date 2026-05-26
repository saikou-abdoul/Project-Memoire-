// ══════════════════════════════════════════════════════════════
// CONSENTEMENT SSI — mapping ministère → service_code
// (miroir côté frontend du MINISTERE_TO_CODE du backend)
// ══════════════════════════════════════════════════════════════
const MINISTERE_TO_CODE = {
  "Ministère de l'Intérieur":          'MINISTERE_INTERIEUR',
  "Ministère de la Justice":            'MINISTERE_JUSTICE',
  "Ministère des Affaires Étrangères":  'MINISTERE_AFF_ETRANGERES',
  "Ministère des Transports":           'MINISTERE_TRANSPORTS',
  "Mairie":                             'MAIRIE',
};

// Libellés et icônes humains pour chaque champ de données
const CHAMPS_META = {
  nom:           { label: 'Nom de famille',               icone: '👤' },
  prenom:        { label: 'Prénom',                       icone: '👤' },
  uin:           { label: 'Identifiant biométrique (UIN)', icone: '🪪' },
  telephone:     { label: 'Numéro de téléphone',          icone: '📞' },
  email:         { label: 'Adresse e-mail',               icone: '📧' },
  adresse:       { label: 'Adresse de résidence',         icone: '🏠' },
  nationalite:   { label: 'Nationalité',                  icone: '🌍' },
  num_passeport: { label: 'Numéro de passeport',          icone: '🛂' },
};
const TOUS_LES_CHAMPS = Object.keys(CHAMPS_META);

// Champs maximum que chaque ministère peut potentiellement demander
// (miroir de CHAMPS_AUTORISES_MAX dans auth.controller.js)
const CHAMPS_MAX_PAR_SERVICE = {
  GUICHET_UNIQUE:           ['nom','prenom','telephone','email'],
  MINISTERE_INTERIEUR:      ['nom','prenom','uin','telephone','email','nationalite','adresse'],
  MINISTERE_JUSTICE:        ['nom','prenom','uin','adresse','telephone','email'],
  MINISTERE_AFF_ETRANGERES: ['nom','prenom','uin','num_passeport','nationalite','telephone','email'],
  MINISTERE_TRANSPORTS:     ['nom','prenom','uin','adresse','telephone','email'],
  MAIRIE:                   ['nom','prenom','uin','adresse','telephone','email'],
};

// ══════════════════════════════════════════════════════════════
// ROUTAGE HASH — chaque rôle a son propre fragment d'URL
// Citoyen → #/citoyen  |  Agent → #/agent  |  Admin → #/admin
// ══════════════════════════════════════════════════════════════
const ROLE_ROUTES = {
  CITOYEN: '#/citoyen',
  AGENT:   '#/agent',
  ADMIN:   '#/admin',
};

const ROLE_TITLES = {
  CITOYEN: 'Mon Espace Citoyen — Guichet Unique Guinée',
  AGENT:   'Espace Agent — Guichet Unique Guinée',
  ADMIN:   'Administration — Guichet Unique Guinée',
};

// ── Initialisation ─────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  const { token, role } = getSession();
  if (token) {
    showApp(role);
  } else {
    showAuth();
  }
});

// ── Garde de navigation hashchange ────────────────────────────
// Empêche un rôle d'accéder à l'espace d'un autre
window.addEventListener('hashchange', () => {
  const { token, role } = getSession();
  if (!token) { showAuth(); return; }
  const expected = ROLE_ROUTES[role?.toUpperCase()];
  if (expected && window.location.hash !== expected) {
    history.replaceState(null, '', expected);
  }
});

// ── Gestion des pages ──────────────────────────────────────────
function showAuth() {
  history.replaceState(null, '', '#/login');
  document.title = 'Connexion — Guichet Unique Guinée';
  setActivePage('page-auth');
  document.querySelector('.navbar').style.display = 'none';
}

function showApp(role) {
  const r     = role?.toUpperCase() || 'AGENT';
  const route = ROLE_ROUTES[r] || '#/agent';
  history.replaceState(null, '', route);
  document.title = ROLE_TITLES[r] || 'Guichet Unique Guinée';
  document.querySelector('.navbar').style.display = 'flex';
  updateNavbar(role);
  r === 'CITOYEN' ? loadCitoyenDashboard() : loadAgentDashboard();
}

function setActivePage(id) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById(id)?.classList.add('active');
}

function updateNavbar(role) {
  const { user } = getSession();
  document.getElementById('nav-username').textContent =
    user ? `${user.prenom || ''} ${user.nom || user.email || ''}`.trim() : '';
  document.getElementById('nav-role').textContent = role === 'CITOYEN' ? 'Citoyen' : (role || '');
}

// ════════════════════════════════════════════════════════════════
// AUTH — Onglets Citoyen / Agent
// ════════════════════════════════════════════════════════════════
let currentUin = '';

function switchAuthTab(tab) {
  document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
  document.querySelector(`[data-tab="${tab}"]`)?.classList.add('active');
  document.getElementById('form-citoyen').style.display = tab === 'citoyen' ? 'block' : 'none';
  document.getElementById('form-nouveau').style.display = tab === 'nouveau' ? 'block' : 'none';
  document.getElementById('form-agent').style.display   = tab === 'agent'   ? 'block' : 'none';
}

// ── Pré-inscription nouveau citoyen ──────────────────────────
async function soumettrePreInscription() {
  const data = {
    prenom:         document.getElementById('n-prenom').value.trim(),
    nom:            document.getElementById('n-nom').value.trim(),
    date_naissance: document.getElementById('n-dob').value,
    sexe:           document.getElementById('n-sexe').value,
    lieu_naissance: document.getElementById('n-lieu').value.trim(),
    telephone:      document.getElementById('n-tel').value.trim(),
    email:          document.getElementById('n-email').value.trim(),
    adresse:        document.getElementById('n-adresse').value.trim(),
  };

  if (!data.prenom || !data.nom || !data.date_naissance || !data.sexe || !data.lieu_naissance || !data.telephone) {
    showAlert('auth-alert', 'error', 'Veuillez remplir tous les champs obligatoires (*)');
    return;
  }

  const btn = document.getElementById('btn-preinscription');
  btn.disabled = true; btn.textContent = 'Envoi en cours…';

  try {
    const { ok, data: resp } = await PreInscriptions.soumettre(data);
    if (!ok) throw new Error(resp.message);

    // Afficher le message de succès
    document.getElementById('nouveau-form').style.display    = 'none';
    document.getElementById('nouveau-success').style.display = 'block';
  } catch (err) {
    showAlert('auth-alert', 'error', err.message);
  } finally {
    btn.disabled = false; btn.textContent = 'Soumettre ma pré-inscription';
  }
}

// Étape 1 — Demande OTP
async function handleRequestOtp() {
  const uin = document.getElementById('uin-input').value.trim();
  if (!uin || !/^\d{10,20}$/.test(uin)) {
    showAlert('auth-alert', 'error', 'UIN invalide — saisissez 10 à 20 chiffres'); return;
  }

  const btn = document.getElementById('btn-request-otp');
  btn.disabled = true; btn.textContent = 'Envoi…';

  try {
    const { ok, data } = await Auth.requestOtp(uin);
    if (!ok) throw new Error(data.message);

    currentUin = uin;
    document.getElementById('otp-hint').textContent =
      `OTP envoyé au ${data.maskedMobile}${data.maskedEmail ? ' et ' + data.maskedEmail : ''}`;
    document.getElementById('step-uin').classList.remove('active');
    document.getElementById('step-otp').classList.add('active');
    showAlert('auth-alert', 'info', '⚠️ Mode dev : OTP = 123456');
  } catch (err) {
    showAlert('auth-alert', 'error', err.message);
  } finally {
    btn.disabled = false; btn.textContent = 'Recevoir mon code OTP';
  }
}

// Étape 2 — Validation OTP
async function handleValidateOtp() {
  const otp = document.getElementById('otp-input').value.trim();
  const btn = document.getElementById('btn-validate-otp');
  btn.disabled = true; btn.textContent = 'Vérification…';

  try {
    const { ok, data } = await Auth.validateOtp(currentUin, otp);
    if (!ok) throw new Error(data.message || 'OTP incorrect');

    saveSession(data.token, data.citoyen, 'CITOYEN');
    showApp('citoyen');
  } catch (err) {
    showAlert('auth-alert', 'error', err.message);
  } finally {
    btn.disabled = false; btn.textContent = 'Connexion';
  }
}

// Login agent
async function handleLoginAgent() {
  const email    = document.getElementById('agent-email').value.trim();
  const password = document.getElementById('agent-password').value;
  const btn      = document.getElementById('btn-login-agent');
  btn.disabled = true; btn.textContent = 'Connexion…';

  try {
    const { ok, data } = await Auth.loginAgent(email, password);
    if (!ok) throw new Error(data.message || 'Identifiants incorrects');

    saveSession(data.token, data.user, data.user.role);
    showApp(data.user.role);
  } catch (err) {
    showAlert('auth-alert', 'error', err.message);
  } finally {
    btn.disabled = false; btn.textContent = 'Se connecter';
  }
}

// ════════════════════════════════════════════════════════════════
// DASHBOARD CITOYEN
// ════════════════════════════════════════════════════════════════
async function loadCitoyenDashboard() {
  setActivePage('page-citoyen');
  const { user } = getSession();

  // Remplir la carte d'identité numérique
  if (user) {
    // Carte principale
    document.getElementById('idc-nom').textContent      = user.nom     || '—';
    document.getElementById('idc-prenom').textContent   = user.prenom  || '—';
    document.getElementById('idc-telephone').textContent= user.telephone || '—';
    document.getElementById('idc-email').textContent    = user.email   || '—';

    // UIN formaté par groupes de 4
    const uin = user.uin || '';
    document.getElementById('idc-uin').textContent =
      uin.match(/.{1,4}/g)?.join(' · ') || '—';

  }

  // Afficher l'onglet identité par défaut
  switchCitoyenTab('identite');
  await Promise.all([chargerWallet(), loadMesDemandes(), loadCatalogue()]);
}

// ════════════════════════════════════════════════════════════════
// WALLET NUMÉRIQUE — Identité Souveraine
// ════════════════════════════════════════════════════════════════
let _walletData = null;

async function chargerWallet() {
  const { ok, data } = await Wallet.get();
  if (!ok) return;
  _walletData = data.wallet;

  // DID
  document.getElementById('did-display').textContent = _walletData.profil?.did || '—';

  // Mettre à jour la carte d'identité avec les données complètes
  const p = _walletData.profil;
  if (p) {
    document.getElementById('idc-nom').textContent      = p.nom     || '—';
    document.getElementById('idc-prenom').textContent   = p.prenom  || '—';
    document.getElementById('idc-telephone').textContent= p.telephone || '—';
    document.getElementById('idc-email').textContent    = p.email   || '—';
    const uin = p.uin || '';
    document.getElementById('idc-uin').textContent      = uin.match(/.{1,4}/g)?.join(' · ') || '—';
    renderProfilView(p);

    // Resynchroniser le localStorage avec les données fraîches de l'API
    // Évite que les formulaires lisent des données périmées du token initial
    const { token, role } = getSession();
    const currentUser = getSession().user || {};
    saveSession(token, {
      ...currentUser,
      nom:       p.nom,
      prenom:    p.prenom,
      telephone: p.telephone,
      email:     p.email,
      uin:       p.uin,
      did:       p.did,
    }, role);
  }

  renderVCs(_walletData.credentials || []);
  renderConsentements(_walletData.consentements || []);
  renderHistoriqueAcces(_walletData.historique || []);
}

// ── Métadonnées par type de credential ────────────────────────
const VC_META = {
  IDENTITE_NUMERIQUE_MOSIP: {
    icon:  '🛡️',
    label: 'Identité Numérique MOSIP',
    note:  'Attestation automatique délivrée par le registre biométrique national lors de votre enrôlement MOSIP. Ce credential prouve la vérification de votre identité — il ne remplace pas la Carte d\'Identité Nationale physique.',
  },
  IDENTITE_NATIONALE: {
    icon:  '🛡️',
    label: 'Identité Numérique MOSIP',
    note:  'Attestation automatique délivrée par le registre biométrique national lors de votre enrôlement MOSIP. Ce credential prouve la vérification de votre identité — il ne remplace pas la Carte d\'Identité Nationale physique.',
  },
  CARTE_IDENTITE: {
    icon:  '🪪',
    label: 'Carte d\'Identité Nationale',
    note:  'Document officiel délivré par le Ministère de l\'Intérieur suite à l\'instruction de votre demande.',
  },
  NAISSANCE:   { icon: '📜', label: 'Acte de Naissance',        note: 'Extrait d\'acte de naissance certifié électroniquement.' },
  RESIDENCE:   { icon: '🏠', label: 'Attestation de Résidence',  note: 'Attestation de résidence délivrée par votre commune.' },
  PASSEPORT:   { icon: '🛂', label: 'Passeport Biométrique',     note: 'Passeport certifié électroniquement.' },
  DIPLOME:     { icon: '🎓', label: 'Diplôme Certifié',          note: 'Diplôme certifié par l\'établissement émetteur.' },
};

function renderVCs(vcs) {
  const el = document.getElementById('vc-list');
  if (!vcs.length) {
    el.innerHTML = '<p style="color:var(--muted);font-size:0.85rem">Aucun credential disponible.</p>';
    return;
  }
  el.innerHTML = vcs.map(vc => {
    const meta    = VC_META[vc.type_vc] || { icon: '📋', label: vc.type_vc.replace(/_/g,' '), note: '' };
    const attrs   = vc.attributs || {};
    const expDate = vc.date_expiration ? new Date(vc.date_expiration).toLocaleDateString('fr-GN',{year:'numeric',month:'long',day:'numeric'}) : 'Illimité';
    const affichables = ['nom','prenom','telephone','email','nationalite'];
    const attrHtml = Object.entries(attrs)
      .filter(([k]) => affichables.includes(k) && attrs[k])
      .map(([k,v]) => `<div class="vc-attr"><div class="vc-attr-key">${k}</div><div class="vc-attr-val">${v}</div></div>`)
      .join('');
    return `
    <div class="vc-card">
      <div class="vc-header">
        <div class="vc-type">${meta.icon} ${meta.label}</div>
        <div class="vc-badge">✅ ${vc.statut}</div>
      </div>
      <div class="vc-body">
        <div class="vc-emetteur">🏛 ${vc.emetteur}</div>
        ${meta.note ? `<div class="vc-note">${meta.note}</div>` : ''}
        <div class="vc-attrs">${attrHtml}</div>
      </div>
      <div class="vc-footer">
        <span class="vc-sig" title="${vc.signature || ''}">${vc.signature || '—'}</span>
        <span class="vc-exp">Expire : ${expDate}</span>
      </div>
    </div>`;
  }).join('');
}

function renderProfilView(p) {
  const fieldsEl = document.getElementById('profil-fields-view');
  const idsEl    = document.getElementById('profil-ids-view');
  if (!fieldsEl || !idsEl) return;

  const champsBases = [
    ['Nom',          p.nom],
    ['Prénom',       p.prenom],
    ['Téléphone',    p.telephone],
    ['Email',        p.email || '—'],
    ['Nationalité',  p.nationalite || 'Guinéenne'],
    ['Adresse',      p.adresse || '—'],
  ];
  fieldsEl.innerHTML = champsBases.map(([k,v]) => `
    <div class="meta-item">
      <span class="meta-key">${k}</span>
      <span class="meta-val">${v}</span>
    </div>`).join('');

  idsEl.innerHTML = `
    <div class="meta-grid" style="grid-template-columns:1fr 1fr">
      <div class="meta-item"><span class="meta-key">UIN MOSIP</span><span class="meta-val" style="font-family:monospace;font-size:0.8rem">${p.uin || '—'}</span></div>
      <div class="meta-item"><span class="meta-key">N° Passeport</span><span class="meta-val">${p.num_passeport || '—'}</span></div>
      <div class="meta-item"><span class="meta-key">N° Électeur</span><span class="meta-val">${p.num_electeur || '—'}</span></div>
      <div class="meta-item"><span class="meta-key">DID</span><span class="meta-val" style="font-family:monospace;font-size:0.72rem;word-break:break-all">${p.did || '—'}</span></div>
    </div>`;
}

function renderConsentements(consentements) {
  const el = document.getElementById('consentements-list');
  if (!consentements.length) {
    el.innerHTML = '<p style="color:var(--muted)">Aucun consentement enregistré.</p>';
    return;
  }

  el.innerHTML = consentements.map(c => {
    const champsMax       = CHAMPS_MAX_PAR_SERVICE[c.service_code] || [];
    const champsAutorisees = c.donnees_autorisees || [];
    const isActif          = c.actif;

    // Champs à cocher : tous les champs max du ministère
    const champsHtml = champsMax.map(champ => {
      const meta    = CHAMPS_META[champ] || { label: champ, icone: '📄' };
      const checked = champsAutorisees.includes(champ);
      // nom et prénom toujours obligatoires (identité minimale)
      const obligatoire = champ === 'nom' || champ === 'prenom';
      return `
        <label class="champ-consent-row ${!isActif ? 'champ-disabled' : ''}"
               title="${obligatoire ? 'Champ obligatoire — non modifiable' : ''}">
          <input type="checkbox"
            data-service="${c.service_code}"
            data-champ="${champ}"
            ${checked    ? 'checked'   : ''}
            ${!isActif || obligatoire ? 'disabled' : ''}
            onchange="toggleChampConsentement('${c.service_code}', this)">
          <span class="champ-icone">${meta.icone}</span>
          <span class="champ-label">${meta.label}</span>
          ${obligatoire ? '<span class="champ-obligatoire">obligatoire</span>' : ''}
        </label>`;
    }).join('');

    return `
    <div class="consent-card" id="consent-card-${c.service_code}">
      <!-- En-tête : nom du service + toggle ON/OFF -->
      <div class="consent-header">
        <div class="consent-info">
          <div class="consent-name">${c.service_nom || c.service_code}</div>
          <div class="consent-scope-count">
            ${champsAutorisees.length} champ${champsAutorisees.length > 1 ? 's' : ''} autorisé${champsAutorisees.length > 1 ? 's' : ''}
            sur ${champsMax.length} disponible${champsMax.length > 1 ? 's' : ''}
          </div>
        </div>
        <label class="toggle" title="${isActif ? 'Révoquer l\'accès' : 'Autoriser l\'accès'}">
          <input type="checkbox" ${isActif ? 'checked' : ''}
            onchange="toggleConsentement('${c.service_code}', this)">
          <span class="toggle-slider"></span>
        </label>
      </div>

      <!-- Champs granulaires — visibles seulement si consentement actif -->
      <div class="consent-champs ${!isActif ? 'consent-champs-hidden' : ''}">
        <div class="consent-champs-title">🎛 Choisissez les données à partager :</div>
        ${champsHtml}
      </div>
    </div>`;
  }).join('');
}

// ── Toggle granulaire d'un champ ──────────────────────────────
async function toggleChampConsentement(serviceCode, checkbox) {
  // Récupérer tous les champs cochés pour ce service
  const allChecks = document.querySelectorAll(
    `input[type="checkbox"][data-service="${serviceCode}"]`
  );
  const champsCoches = Array.from(allChecks)
    .filter(cb => cb.checked)
    .map(cb => cb.dataset.champ);

  checkbox.disabled = true; // éviter double-clic

  const { ok, data } = await Wallet.updateChamps(serviceCode, champsCoches);

  if (!ok) {
    // Annuler le changement visuellement
    checkbox.checked = !checkbox.checked;
    showAlert('citoyen-alert', 'error', data.message || 'Erreur de mise à jour');
  } else {
    // Mettre à jour le compteur dans _walletData
    const consent = _walletData?.consentements?.find(c => c.service_code === serviceCode);
    if (consent) consent.donnees_autorisees = data.donnees_autorisees;

    // Rafraîchir juste le compteur
    const card = document.getElementById(`consent-card-${serviceCode}`);
    const counter = card?.querySelector('.consent-scope-count');
    if (counter) {
      const n   = data.donnees_autorisees.length;
      const max = (CHAMPS_MAX_PAR_SERVICE[serviceCode] || []).length;
      counter.textContent = `${n} champ${n > 1 ? 's' : ''} autorisé${n > 1 ? 's' : ''} sur ${max} disponible${max > 1 ? 's' : ''}`;
    }
  }

  checkbox.disabled = false;
}

async function toggleConsentement(code, checkbox) {
  const { ok, data } = await Wallet.toggleConsentement(code);
  if (!ok) {
    checkbox.checked = !checkbox.checked;
    showAlert('citoyen-alert', 'error', data.message);
    return;
  }

  // Mettre à jour l'état dans _walletData
  const consent = _walletData?.consentements?.find(c => c.service_code === code);
  if (consent) consent.actif = data.consentement?.actif ?? checkbox.checked;

  // Activer/désactiver les cases à cocher des champs
  const card = document.getElementById(`consent-card-${code}`);
  if (card) {
    const champsZone = card.querySelector('.consent-champs');
    const champs     = card.querySelectorAll('input[data-champ]');
    const isActif    = data.consentement?.actif ?? checkbox.checked;

    champsZone?.classList.toggle('consent-champs-hidden', !isActif);
    champs.forEach(cb => {
      const obligatoire = cb.dataset.champ === 'nom' || cb.dataset.champ === 'prenom';
      cb.disabled = !isActif || obligatoire;
    });
  }

  const msg = data.consentement?.actif
    ? `✅ Accès autorisé pour ${data.consentement?.service_nom || code}`
    : `🔒 Accès révoqué pour ${data.consentement?.service_nom || code}`;
  showAlert('citoyen-alert', data.consentement?.actif ? 'success' : 'error', msg);
}

function renderHistoriqueAcces(historique) {
  const el = document.getElementById('historique-acces-list');
  if (!historique.length) {
    el.innerHTML = '<p style="color:var(--muted)">Aucun accès enregistré.</p>';
    return;
  }
  const icons = { MOSIP:'🛡', GUICHET_UNIQUE:'🏛', default:'🔍' };
  el.innerHTML = historique.map(h => {
    const icon = icons[h.service_code] || icons.default;
    const data = Array.isArray(h.donnees_accedees) ? h.donnees_accedees.join(', ') : '—';
    return `
    <div class="acces-item">
      <div class="acces-icon">${icon}</div>
      <div style="flex:1">
        <div class="acces-service">${h.service_nom || h.service_code || 'Service inconnu'}</div>
        <div class="acces-context">${h.contexte || ''}</div>
        <span class="acces-data">📦 ${data}</span>
      </div>
      <div class="acces-date">${formatDate(h.created_at)}</div>
    </div>`;
  }).join('');
}

async function toggleConsentement(code, checkbox) {
  const { ok, data } = await Wallet.toggleConsentement(code);
  if (!ok) {
    checkbox.checked = !checkbox.checked; // annuler
    showAlert('citoyen-alert', 'error', data.message);
  } else {
    showAlert('citoyen-alert', ok && data.consentement?.actif ? 'success' : 'error', data.message);
  }
}

function switchWalletTab(tab) {
  ['vc','profil','consent','historique'].forEach(t => {
    document.getElementById(`wallet-${t}`)?.style && (document.getElementById(`wallet-${t}`).style.display = t === tab ? 'block' : 'none');
    const btn = document.getElementById(`wtab-${t}`);
    if (btn) { btn.classList.toggle('active', t === tab); }
  });
}

function ouvrirEditionProfil() {
  const p = _walletData?.profil;
  if (p) {
    document.getElementById('ep-adresse').value  = p.adresse       || '';
    document.getElementById('ep-passeport').value= p.num_passeport || '';
    document.getElementById('ep-electeur').value = p.num_electeur  || '';
    document.getElementById('ep-email').value    = p.email         || '';
  }
  document.getElementById('modal-profil-edit').style.display = 'flex';
}

function fermerEditionProfil() {
  document.getElementById('modal-profil-edit').style.display = 'none';
}

async function sauvegarderProfil() {
  const payload = {
    adresse:       document.getElementById('ep-adresse').value.trim()   || undefined,
    num_passeport: document.getElementById('ep-passeport').value.trim() || undefined,
    num_electeur:  document.getElementById('ep-electeur').value.trim()  || undefined,
    email:         document.getElementById('ep-email').value.trim()     || undefined,
  };
  const { ok, data } = await Wallet.updateProfil(payload);
  if (ok) {
    fermerEditionProfil();
    showAlert('citoyen-alert', 'success', '✅ Profil mis à jour');
    await chargerWallet();
  } else {
    showAlert('citoyen-alert', 'error', data.message);
  }
}

function switchCitoyenTab(tab) {
  const tabs = ['identite', 'demandes', 'services'];
  tabs.forEach(t => {
    const el  = document.getElementById(`tab-${t}`);
    const btn = document.getElementById(`tab-btn-${t}`);
    if (!el || !btn) return;
    const isActive = t === tab;
    el.style.display  = isActive ? 'block' : 'none';
    btn.style.color   = isActive ? 'var(--primary)'      : 'var(--muted)';
    btn.style.fontWeight    = isActive ? '700' : '600';
    btn.style.borderBottom  = isActive ? '3px solid var(--primary)' : '3px solid transparent';
  });
}

async function loadMesDemandes() {
  const { ok, data } = await Demandes.mesDemandes();
  const tbody = document.getElementById('mes-demandes-body');

  if (!ok || !data.demandes?.length) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:2.5rem">
      <div style="font-size:1.5rem;margin-bottom:0.5rem">📭</div>
      Aucune demande pour le moment.<br>
      <span style="font-size:0.82rem">Consultez le catalogue de services ci-dessous pour commencer.</span>
    </td></tr>`;
    return;
  }

  tbody.innerHTML = data.demandes.map(d => {
    // Bouton selon statut et disponibilité du document
    let actionBtn = '—';
    if (d.statut === 'VALIDE') {
      if (d.document_final) {
        // Document numérique disponible
        // Utiliser data-* pour éviter les problèmes d'apostrophes dans les noms de fichiers
        const nomFichier = (d.document_final.nom_original || 'document.pdf').replace(/"/g, '&quot;');
        actionBtn = `<button class="btn btn-success btn-sm"
          data-id="${d.id}"
          data-nom="${nomFichier}"
          onclick="telechargerMonDocument(this.dataset.id, this.dataset.nom)">
          📥 Télécharger
        </button>`;
      } else {
        // Retrait physique en guichet
        actionBtn = `<span style="font-size:0.78rem;color:var(--success);font-weight:600">
          🏢 Retrait au guichet
        </span>`;
      }
    } else if (d.statut === 'REJETE') {
      actionBtn = `<button class="btn btn-outline btn-sm" onclick="ouvrirDetailService('${d.service_code || ''}')">
        🔄 Nouvelle demande
      </button>`;
    }

    return `<tr>
      <td><code style="font-size:0.78rem;color:var(--primary)">${d.numero_suivi}</code></td>
      <td style="font-size:0.88rem">${d.service}</td>
      <td>${badgeStatut(d.statut)}</td>
      <td style="font-size:0.8rem;color:var(--muted)">${formatDate(d.date_soumission)}</td>
      <td style="font-size:0.8rem;color:var(--muted)">${d.date_traitement ? formatDate(d.date_traitement) : '—'}</td>
      <td>${actionBtn}</td>
    </tr>`;
  }).join('');
}

async function telechargerMonDocument(demandeId, nomFichier) {
  const btn = event?.currentTarget;
  if (btn) { btn.disabled = true; btn.textContent = '⏳ …'; }

  try {
    const token = localStorage.getItem('token');
    const url   = Demandes.documentUrl(demandeId);
    const res   = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });

    if (!res.ok) {
      let msg = 'Erreur lors du téléchargement';
      try { const err = await res.json(); msg = err.message || msg; } catch {}
      showAlert('citoyen-alert', 'error', msg);
      return;
    }

    const blob = await res.blob();
    const a    = document.createElement('a');
    a.href     = URL.createObjectURL(blob);
    a.download = nomFichier || 'document.pdf';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(a.href);
    showAlert('citoyen-alert', 'success', '✅ Téléchargement démarré');
  } catch (err) {
    console.error('[téléchargement]', err);
    showAlert('citoyen-alert', 'error', 'Erreur réseau — vérifiez votre connexion');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '📥 Télécharger'; }
  }
}

// Cache du catalogue pour les services liés
let _catalogueCache = [];

async function loadCatalogue() {
  const { ok, data } = await Demandes.getCatalogue();
  if (!ok) return;
  _catalogueCache = data.services;
  const grid = document.getElementById('services-grid');
  grid.innerHTML = data.services.map(s => `
    <div class="service-card" onclick="ouvrirDetailService('${s.code}')">
      <div class="service-icon">${serviceIcon(s.code)}</div>
      <div class="service-name">${s.libelle}</div>
      <div class="service-ministry">${s.ministere}</div>
      <div class="service-delay">⏱ Délai : ${s.delai_traitement} j · ${s.cout || 'Gratuit'}</div>
      ${s.vues ? `<div style="font-size:0.75rem;color:var(--muted);margin-top:0.3rem">👁 ${s.vues} consultations</div>` : ''}
    </div>
  `).join('');
}

// ════════════════════════════════════════════════════════════════
// PAGE DÉTAIL SERVICE
// ════════════════════════════════════════════════════════════════
let _serviceActuel = null;

async function ouvrirDetailService(code) {
  const { ok, data } = await Demandes.getServiceDetail(code);
  if (!ok) { showAlert('citoyen-alert', 'error', 'Service introuvable'); return; }

  const s = data.service;
  _serviceActuel = s;

  // Header
  document.getElementById('detail-titre').textContent    = s.libelle;
  document.getElementById('detail-ministere').textContent = s.ministere;
  document.getElementById('detail-nb-docs').textContent  = (s.documents_requis?.length || 0);
  document.getElementById('detail-vues').textContent     = `👁 ${s.vues} personnes ont consulté ce service récemment`;

  // Sidebar
  document.getElementById('detail-delai').textContent    = `${s.delai_traitement} jour(s) ouvrable(s)`;
  document.getElementById('detail-cout').textContent     = s.cout || 'Gratuit';
  document.getElementById('detail-validite').textContent = s.validite || '—';
  document.getElementById('detail-taux').textContent     = `${s.taux_reussite}%`;
  document.getElementById('taux-fill').style.width       = `${s.taux_reussite}%`;

  // Description
  const descEl = document.getElementById('detail-desc');
  descEl.textContent = s.description_longue || s.description || '';
  descEl.classList.add('desc-truncated');
  document.querySelector('.voir-plus').textContent = 'Voir plus ↓';

  // Prérequis
  const prereq = s.prerequis || s.documents_requis || [];
  document.getElementById('detail-prereq').innerHTML = prereq.map(p =>
    `<li class="prereq-item"><span class="prereq-icon">📄</span><span>${p}</span></li>`
  ).join('');

  // Étapes
  const etapes = s.etapes || [];
  document.getElementById('detail-etapes').innerHTML = etapes.map(e => `
    <div class="step">
      <div class="step-left">
        <div class="step-num">${e.numero}</div>
        <div class="step-line"></div>
      </div>
      <div class="step-content">
        <div class="step-title">${e.titre}</div>
        <div class="step-desc">${e.description}</div>
      </div>
    </div>
  `).join('');

  // FAQ
  const faq = s.faq || [];
  document.getElementById('detail-faq').innerHTML = faq.map((f, i) => `
    <div class="faq-item" id="faq-${i}">
      <div class="faq-question" onclick="toggleFaq(${i})">
        <span>${f.question}</span>
        <span class="faq-arrow">▼</span>
      </div>
      <div class="faq-reponse">${f.reponse}</div>
    </div>
  `).join('');

  // Services liés
  const lies = s.services_lies || [];
  const liesFiltres = _catalogueCache.filter(c => lies.includes(c.code));
  document.getElementById('detail-lies').innerHTML = liesFiltres.length
    ? liesFiltres.map(l => `
        <div class="related-card" onclick="ouvrirDetailService('${l.code}')">
          <div class="related-icon">${serviceIcon(l.code)}</div>
          <div class="related-name">${l.libelle}</div>
          <div class="related-min">${l.ministere}</div>
        </div>
      `).join('')
    : '<p style="color:var(--muted);font-size:0.88rem">Aucun service lié</p>';

  // Bouton CTA selon connexion
  const { token } = getSession();
  const btn = document.getElementById('btn-faire-demande');
  btn.textContent = token ? 'Faire une demande →' : '🔐 Connectez-vous pour faire une demande';

  // Réinitialiser les onglets
  switchTab('apercu');
  setActivePage('page-detail');
}

function retourCatalogue() {
  setActivePage('page-citoyen');
  _serviceActuel = null;
}

function switchTab(nom) {
  document.querySelectorAll('.detail-tab').forEach((t, i) => {
    const tabs = ['apercu','prerequis','processus','faq','lies'];
    t.classList.toggle('active', tabs[i] === nom);
  });
  document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
  document.getElementById(`tab-${nom}`)?.classList.add('active');
}

function toggleDesc() {
  const el  = document.getElementById('detail-desc');
  const btn = document.querySelector('.voir-plus');
  const collapsed = el.classList.toggle('desc-truncated');
  btn.textContent = collapsed ? 'Voir plus ↓' : 'Voir moins ↑';
}

function toggleFaq(i) {
  document.getElementById(`faq-${i}`).classList.toggle('open');
}

function faireUneDemande() {
  if (!_serviceActuel) return;
  const { token } = getSession();
  if (!token) { setActivePage('page-auth'); return; }
  openDemandeForm(
    _serviceActuel.id,
    _serviceActuel.libelle,
    _serviceActuel.documents_requis || [],
    _serviceActuel.code,
    _serviceActuel.ministere || ''
  );
}

function openDemandeForm(serviceId, serviceLibelle, docsRequis, serviceCode = '', ministere = '') {
  // Données eKYC depuis le wallet (API) — source de vérité, pas le localStorage
  // _walletData.profil est chargé au démarrage via chargerWallet() → toujours à jour
  const profil  = _walletData?.profil;
  const kycData = profil ? {
    nom:       profil.nom       || '',
    prenom:    profil.prenom    || '',
    telephone: profil.telephone || '',
    email:     profil.email     || '',
  } : {};

  document.getElementById('demande-service-id').value        = serviceId;
  document.getElementById('demande-service-code').value      = serviceCode;
  document.getElementById('demande-ministere').value         = ministere;
  document.getElementById('demande-service-nom').textContent = serviceLibelle;

  // Documents requis (liste + upload)
  const docsList = document.getElementById('docs-requis');
  docsList.innerHTML = Array.isArray(docsRequis) && docsRequis.length
    ? docsRequis.map(d => `<li>${d}</li>`).join('')
    : '<li>Aucun document spécifique requis</li>';

  // Rend les docs accessibles au générateur de formulaire
  window._docsRequisActuels = Array.isArray(docsRequis) ? docsRequis : [];

  // Formulaire dynamique selon le service
  document.getElementById('formulaire-dynamique').innerHTML = genererFormulaire(serviceCode, kycData);

  // Reset alerte
  const alertEl = document.getElementById('form-alert');
  alertEl.className = 'alert';

  document.getElementById('modal-demande').style.display = 'flex';
  // Scroll en haut du modal
  setTimeout(() => document.getElementById('modal-demande').scrollTop = 0, 50);
}

function closeDemandeForm() {
  document.getElementById('modal-demande').style.display = 'none';
}

// ── ÉTAPE 1 : clic "Soumettre" → valider le formulaire + afficher le modal SSI ──
async function handleSoumettreDemande() {
  const serviceId   = document.getElementById('demande-service-id').value;
  const serviceCode = document.getElementById('demande-service-code').value;
  const ministere   = document.getElementById('demande-ministere').value;

  // Valider + collecter le FormData (lève une erreur si champ manquant)
  try {
    const docsRequis = window._docsRequisActuels || [];
    window._formDataPret = collecterFormulaire(serviceCode, serviceId, docsRequis);
  } catch (err) {
    const alertEl = document.getElementById('form-alert');
    alertEl.className = 'alert alert-error show';
    alertEl.textContent = err.message;
    alertEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    return;
  }

  // Afficher le modal de consentement SSI avant d'envoyer
  afficherModalConsentement(ministere);
}

// ── Modal de consentement SSI ─────────────────────────────────
function afficherModalConsentement(ministere) {
  const serviceCode      = MINISTERE_TO_CODE[ministere];
  const consent          = _walletData?.consentements?.find(c => c.service_code === serviceCode);
  const donneesAutorisees = consent?.donnees_autorisees || [];

  // Banner ministère
  const banner = document.getElementById('consent-ministere-banner');
  banner.innerHTML = ministere
    ? `🏛 Pour traiter cette demande, <strong>${ministere}</strong> va accéder à vos données suivantes :`
    : `🏛 Ce service va accéder à certaines de vos données personnelles :`;

  // Liste des champs partagés
  const sharedList = document.getElementById('consent-shared-list');
  sharedList.innerHTML = donneesAutorisees.length
    ? donneesAutorisees.map(champ => {
        const meta = CHAMPS_META[champ] || { label: champ, icone: '📄' };
        return `<div style="display:flex;align-items:center;gap:0.6rem;padding:0.4rem 0.7rem;background:#F0FFF4;border:1px solid #C8E6C9;border-radius:6px;font-size:0.85rem">
          <span style="font-size:1rem">${meta.icone}</span>
          <span style="font-weight:600;color:#2E7D32">${meta.label}</span>
          <span style="margin-left:auto;font-size:0.72rem;color:var(--success);font-weight:700">PARTAGÉ</span>
        </div>`;
      }).join('')
    : '<div style="font-size:0.82rem;color:var(--muted);padding:0.3rem 0">Aucune donnée identifiée pour ce service.</div>';

  // Liste des champs NON partagés
  const nonPartages = TOUS_LES_CHAMPS.filter(c => !donneesAutorisees.includes(c));
  const notSharedWrap = document.getElementById('consent-notshared-wrap');
  const notSharedList = document.getElementById('consent-notshared-list');

  if (nonPartages.length) {
    notSharedWrap.style.display = 'block';
    notSharedList.innerHTML = nonPartages.map(champ => {
      const meta = CHAMPS_META[champ] || { label: champ, icone: '📄' };
      return `<div style="display:flex;align-items:center;gap:0.6rem;padding:0.4rem 0.7rem;background:#FAFAFA;border:1px solid var(--border);border-radius:6px;font-size:0.85rem;opacity:0.7">
        <span style="font-size:1rem">${meta.icone}</span>
        <span style="color:var(--muted)">${meta.label}</span>
        <span style="margin-left:auto;font-size:0.72rem;color:var(--muted);font-weight:700">NON TRANSMIS</span>
      </div>`;
    }).join('');
  } else {
    notSharedWrap.style.display = 'none';
  }

  document.getElementById('modal-consentement').style.display = 'flex';
}

function fermerModalConsentement() {
  document.getElementById('modal-consentement').style.display = 'none';
  window._formDataPret = null;
}

// ── ÉTAPE 2 : clic "Confirmer" → envoi réel ──────────────────
async function confirmerEtSoumettre() {
  const formData = window._formDataPret;
  if (!formData) return;

  const btn = document.getElementById('btn-confirmer-consentement');
  btn.disabled = true; btn.textContent = '⏳ Envoi en cours…';

  try {
    const { ok, data } = await Demandes.soumettreFormData(formData);
    if (!ok) throw new Error(data.message);

    // Fermer les deux modals
    fermerModalConsentement();
    closeDemandeForm();
    setActivePage('page-citoyen');
    showAlert('citoyen-alert', 'success',
      `✅ Demande soumise avec succès ! N° de suivi : ${data.demande.numero_suivi}`);
    await loadMesDemandes();
  } catch (err) {
    fermerModalConsentement();
    const alertEl = document.getElementById('form-alert');
    alertEl.className = 'alert alert-error show';
    alertEl.textContent = err.message;
    alertEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } finally {
    btn.disabled = false; btn.innerHTML = '✅ Confirmer et soumettre';
    window._formDataPret = null;
  }
}

// ════════════════════════════════════════════════════════════════
// DASHBOARD AGENT / ADMIN
// ════════════════════════════════════════════════════════════════
async function loadAgentDashboard() {
  setActivePage('page-agent');
  const { user, role } = getSession();

  document.getElementById('agent-nom').textContent =
    user ? `${user.prenom || ''} ${user.nom || user.email || ''}`.trim() : 'Agent';
  document.getElementById('agent-role-badge').textContent = role;

  const ministereEl = document.getElementById('agent-ministere');
  if (ministereEl && user?.ministere) {
    ministereEl.textContent = `🏛 ${user.ministere}`;
    ministereEl.style.display = 'block';
  }

  // Boutons admin seulement
  const btnAgents   = document.getElementById('btn-gestion-agents');
  const btnPreInsc  = document.getElementById('btn-preinscriptions');
  if (btnAgents)  btnAgents.style.display  = role === 'ADMIN' ? 'inline-flex' : 'none';
  if (btnPreInsc) btnPreInsc.style.display = role === 'ADMIN' ? 'inline-flex' : 'none';

  // Badge pré-inscriptions en attente
  if (role === 'ADMIN') chargerBadgePreInscriptions();

  await Promise.all([loadStatsDetails(), loadDemandes()]);
}

async function loadStatsDetails() {
  const { ok, data } = await Demandes.statistiquesDetails();
  if (!ok) return;

  const g = data.global;

  // KPI
  document.getElementById('kpi-total').textContent   = g.total;
  document.getElementById('kpi-attente').textContent = g.en_attente;
  document.getElementById('kpi-cours').textContent   = g.en_cours;
  document.getElementById('kpi-valide').textContent  = g.valide;
  document.getElementById('kpi-rejete').textContent  = g.rejete;
  if (g.delai_moyen_heures) {
    document.getElementById('kpi-delai').textContent =
      `⏱ Délai moyen : ${g.delai_moyen_heures}h`;
  }

  // Barres par service
  const total = parseInt(g.total) || 1;
  const barsEl = document.getElementById('bars-service');
  if (data.parService?.length) {
    barsEl.innerHTML = data.parService.map(s => {
      const pct = Math.round((parseInt(s.total) / total) * 100);
      return `<div class="service-bar-row">
        <span class="service-bar-label" title="${s.service}">${s.service}</span>
        <div class="service-bar-track">
          <div class="service-bar-fill" style="width:${pct}%"></div>
        </div>
        <span class="service-bar-count">${s.total}</span>
      </div>`;
    }).join('');
  } else {
    barsEl.innerHTML = '<p style="color:var(--muted);font-size:0.85rem">Aucune donnée</p>';
  }

  // Graphique 7 jours
  const chartEl = document.getElementById('chart-7j');
  if (data.parJour?.length) {
    const maxVal = Math.max(...data.parJour.map(j => parseInt(j.total)), 1);
    chartEl.innerHTML = data.parJour.map(j => {
      const h   = Math.max(Math.round((parseInt(j.total) / maxVal) * 100), 4);
      const day = new Date(j.jour).toLocaleDateString('fr-GN', { weekday: 'short' });
      return `<div class="chart-bar-wrap">
        <span class="chart-val">${j.total}</span>
        <div class="chart-bar" style="height:${h}%" title="${j.jour} : ${j.total} demandes"></div>
        <span class="chart-label">${day}</span>
      </div>`;
    }).join('');
  } else {
    chartEl.innerHTML = '<p style="color:var(--muted);font-size:0.82rem;padding:1rem">Aucune activité cette semaine</p>';
  }
}

async function loadDemandes(statut = '') {
  const params = statut ? `statut=${statut}` : '';
  const { ok, data } = await Demandes.lister(params);
  const tbody = document.getElementById('demandes-body');

  if (!ok || !data.demandes?.length) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:2.5rem">
      <div style="font-size:1.5rem;margin-bottom:0.5rem">📭</div>
      Aucune demande${statut ? ' avec ce statut' : ''}
    </td></tr>`;
    return;
  }

  tbody.innerHTML = data.demandes.map(d => {
    const attente = d.statut === 'EN_ATTENTE';
    const cours   = d.statut === 'EN_COURS';
    const hasFichiers = d.metadata?.fichiers?.length > 0;
    return `
    <tr class="demande-row" onclick="ouvrirDetailDemande('${d.id}')">
      <td>
        <code style="font-size:0.78rem;color:var(--primary)">${d.numero_suivi}</code>
        ${hasFichiers ? '<span title="Contient des fichiers">📎</span>' : ''}
      </td>
      <td>
        <div style="font-weight:600;font-size:0.88rem">${d.nom} ${d.prenom}</div>
        <div style="font-size:0.75rem;color:var(--muted)">${d.telephone || ''}</div>
      </td>
      <td style="font-size:0.85rem">${d.service}</td>
      <td>${badgeStatut(d.statut)}</td>
      <td style="font-size:0.82rem;color:var(--muted)">${formatDate(d.date_soumission)}</td>
      <td onclick="event.stopPropagation()">
        ${attente || cours ? `
          <div style="display:flex;gap:0.4rem">
            <button class="btn btn-success btn-sm" onclick="traiter('${d.id}','VALIDER')">✅</button>
            <button class="btn btn-danger btn-sm"  onclick="openRejetModal('${d.id}')">❌</button>
            <button class="btn btn-outline btn-sm" onclick="ouvrirDetailDemande('${d.id}')">👁</button>
          </div>
        ` : `<button class="btn btn-outline btn-sm" onclick="ouvrirDetailDemande('${d.id}')">👁 Voir</button>`}
      </td>
    </tr>`;
  }).join('');
}

// ════════════════════════════════════════════════════════════════
// MODAL DÉTAIL DEMANDE
// ════════════════════════════════════════════════════════════════
async function ouvrirDetailDemande(id) {
  const modal = document.getElementById('modal-detail-demande');
  modal.classList.add('open');
  document.getElementById('md-body').innerHTML =
    '<p style="color:var(--muted);text-align:center;padding:2rem">⏳ Chargement…</p>';
  document.getElementById('md-actions').innerHTML = '';

  const { ok, data } = await Demandes.getDetail(id);
  if (!ok) {
    document.getElementById('md-body').innerHTML =
      `<p style="color:var(--danger);text-align:center;padding:2rem">❌ ${data.message}</p>`;
    return;
  }

  const d = data.demande;
  const h = data.historique || [];

  // Header du modal
  document.getElementById('md-titre').textContent =
    `${d.service_libelle} — ${d.numero_suivi}`;
  document.getElementById('md-sub').innerHTML =
    `${badgeStatut(d.statut)} &nbsp;·&nbsp; Soumis le ${formatDate(d.date_soumission)}`;

  // Construction du corps
  let html = '';

  // 1. Infos citoyen
  html += `<div class="detail-section">
    <div class="detail-section-title">👤 Citoyen</div>
    <div class="meta-grid">
      <div class="meta-item"><span class="meta-key">Nom complet</span><span class="meta-val">${d.prenom} ${d.nom}</span></div>
      <div class="meta-item"><span class="meta-key">UIN MOSIP</span><span class="meta-val">${d.uin}</span></div>
      <div class="meta-item"><span class="meta-key">Téléphone</span><span class="meta-val">${d.telephone || '—'}</span></div>
      <div class="meta-item"><span class="meta-key">Email</span><span class="meta-val">${d.email || '—'}</span></div>
    </div>
  </div>`;

  // 2. Données du formulaire (metadata sans fichiers ni service_code)
  const meta = { ...d.metadata };
  const fichiers = meta.fichiers || [];
  delete meta.fichiers;
  delete meta.service_code;

  const champsIgnores = new Set(['notes']);
  const champsMeta = Object.entries(meta).filter(([k]) => !champsIgnores.has(k));

  if (champsMeta.length) {
    html += `<div class="detail-section">
      <div class="detail-section-title">📋 Formulaire rempli par le citoyen</div>
      <div class="meta-grid">
        ${champsMeta.map(([k, v]) => v ? `
          <div class="meta-item">
            <span class="meta-key">${k.replace(/_/g,' ')}</span>
            <span class="meta-val">${v}</span>
          </div>` : '').join('')}
      </div>
    </div>`;
  }

  // 3. Fichiers joints
  if (fichiers.length) {
    html += `<div class="detail-section">
      <div class="detail-section-title">📎 Documents joints (${fichiers.length})</div>
      <div class="fichiers-list">
        ${fichiers.map(f => {
          const token  = localStorage.getItem('token');
          const url    = Demandes.fichierUrl(f.nom_stockage);
          const taille = (f.taille / 1024).toFixed(0);
          const icon   = f.nom_original.endsWith('.pdf') ? '📋' : '🖼';
          return `<div class="fichier-item">
            <div class="fichier-info">
              <span class="fichier-icon">${icon}</span>
              <div>
                <div class="fichier-nom">${f.nom_original}</div>
                <div class="fichier-taille">${taille} Ko</div>
              </div>
            </div>
            <a class="btn-dl" href="${url}" download="${f.nom_original}"
               onclick="telechargerFichier(event, '${url}', '${f.nom_original}')">
              ⬇ Télécharger
            </a>
          </div>`;
        }).join('')}
      </div>
    </div>`;
  }

  // 4. Historique
  const tlIcons = { SOUMISSION:'📨', VALIDE:'✅', REJETE:'❌', EN_COURS:'🔄', COMMENTAIRE:'💬' };
  html += `<div class="detail-section">
    <div class="detail-section-title">🕐 Historique des actions</div>
    <div class="timeline">
      ${h.map(ev => `
        <div class="tl-item">
          <div class="tl-dot ${ev.action.toLowerCase()}">${tlIcons[ev.action] || '•'}</div>
          <div class="tl-content">
            <div class="tl-action">${labelAction(ev.action)}</div>
            <div class="tl-agent">${ev.agent_nom ? `${ev.agent_prenom} ${ev.agent_nom}` : 'Système'}</div>
            ${ev.commentaire ? `<div class="tl-comment">${ev.commentaire}</div>` : ''}
          </div>
          <div class="tl-date">${formatDate(ev.created_at)}</div>
        </div>
      `).join('')}
    </div>
  </div>`;

  document.getElementById('md-body').innerHTML = html;

  // Actions
  const traitable = d.statut === 'EN_ATTENTE' || d.statut === 'EN_COURS';
  document.getElementById('md-actions').innerHTML = traitable ? `
    <button class="btn btn-outline" onclick="fermerDetailDemande()">Fermer</button>
    <button class="btn btn-danger"  onclick="fermerDetailDemande();openRejetModal('${d.id}')">❌ Rejeter</button>
    <button class="btn btn-success" onclick="fermerDetailDemande();ouvrirModalValidation('${d.id}')">✅ Valider</button>
  ` : `<button class="btn btn-primary" onclick="fermerDetailDemande()">Fermer</button>`;
}

function fermerDetailDemande() {
  document.getElementById('modal-detail-demande').classList.remove('open');
}

// ════════════════════════════════════════════════════════════════
// PRÉ-INSCRIPTIONS (ADMIN)
// ════════════════════════════════════════════════════════════════
async function chargerBadgePreInscriptions() {
  const { ok, data } = await PreInscriptions.lister('EN_ATTENTE');
  if (!ok) return;
  const count = data.preInscriptions?.length || 0;
  const badge = document.getElementById('badge-preinscriptions');
  if (badge) {
    badge.textContent    = count;
    badge.style.display  = count > 0 ? 'inline' : 'none';
  }
}

async function ouvrirPreInscriptions() {
  setActivePage('page-preinscriptions');
  await loadPreInscriptions();
}

async function loadPreInscriptions(statut = '') {
  const { ok, data } = await PreInscriptions.lister(statut);
  const tbody = document.getElementById('preinscriptions-body');

  if (!ok) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:var(--danger);padding:2rem">${data.message}</td></tr>`;
    return;
  }
  if (!data.preInscriptions?.length) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:var(--muted);padding:2.5rem">
      <div style="font-size:1.5rem;margin-bottom:0.5rem">✨</div>Aucune pré-inscription
    </td></tr>`;
    return;
  }

  const statutBadge = {
    EN_ATTENTE: '<span class="badge badge-attente">⏳ En attente</span>',
    VALIDE:     '<span class="badge badge-valide">✅ Validée</span>',
    REJETE:     '<span class="badge badge-rejete">❌ Rejetée</span>',
  };

  tbody.innerHTML = data.preInscriptions.map(p => `
    <tr>
      <td>
        <div style="font-weight:600">${p.prenom} ${p.nom}</div>
        <div style="font-size:0.75rem;color:var(--muted)">${p.sexe} · ${p.lieu_naissance}</div>
      </td>
      <td style="font-size:0.85rem">${new Date(p.date_naissance).toLocaleDateString('fr-GN')}</td>
      <td style="font-size:0.85rem">${p.telephone}</td>
      <td>${statutBadge[p.statut] || p.statut}</td>
      <td style="font-size:0.8rem;color:var(--muted)">${formatDate(p.created_at).split(' ')[0]}</td>
      <td style="font-family:monospace;font-size:0.82rem;color:var(--primary);font-weight:700">
        ${p.uin_assigne ? p.uin_assigne.match(/.{1,4}/g).join(' ') : '—'}
      </td>
      <td>
        ${p.statut === 'EN_ATTENTE' ? `
          <div style="display:flex;gap:0.4rem">
            <button class="btn btn-success btn-sm" onclick="ouvrirValidationPreInsc('${p.id}', '${p.prenom} ${p.nom}', '${p.telephone}')">✅ Valider</button>
            <button class="btn btn-danger btn-sm"  onclick="ouvrirRejetPreInsc('${p.id}')">❌ Rejeter</button>
          </div>` : '—'}
      </td>
    </tr>
  `).join('');
}

function ouvrirValidationPreInsc(id, nom, telephone) {
  document.getElementById('preinsc-id').value = id;
  document.getElementById('preinsc-detail').innerHTML = `
    <div style="font-weight:700;margin-bottom:0.3rem">👤 ${nom}</div>
    <div style="color:var(--muted)">📱 ${telephone}</div>`;
  document.getElementById('modal-preinsc-validation').style.display = 'flex';
}

function fermerModalPreInsc() {
  document.getElementById('modal-preinsc-validation').style.display = 'none';
}

async function validerPreInscription() {
  const id  = document.getElementById('preinsc-id').value;
  const btn = document.getElementById('btn-valider-preinsc');
  btn.disabled = true; btn.textContent = 'Validation…';

  try {
    const { ok, data } = await PreInscriptions.traiter(id, 'VALIDER');
    if (!ok) throw new Error(data.message);

    fermerModalPreInsc();

    // Afficher l'UIN assigné
    document.getElementById('uin-assigne-display').textContent = data.uin.match(/.{1,4}/g).join(' · ');
    document.getElementById('uin-citoyen-display').textContent = `${data.citoyen.prenom} ${data.citoyen.nom}`;
    document.getElementById('modal-uin-assigne').style.display = 'flex';

    showAlert('preinsc-alert', 'success', `✅ Dossier validé — UIN : ${data.uin}`);
    await Promise.all([loadPreInscriptions(), chargerBadgePreInscriptions()]);
  } catch (err) {
    showAlert('preinsc-alert', 'error', err.message);
  } finally {
    btn.disabled = false; btn.textContent = '✅ Valider et assigner l\'UIN';
  }
}

function ouvrirRejetPreInsc(id) {
  document.getElementById('preinsc-rejet-id').value = id;
  document.getElementById('preinsc-motif').value    = '';
  document.getElementById('modal-preinsc-rejet').style.display = 'flex';
}

async function rejeterPreInscription() {
  const id    = document.getElementById('preinsc-rejet-id').value;
  const motif = document.getElementById('preinsc-motif').value.trim();
  if (!motif) { alert('Veuillez saisir un motif de rejet'); return; }

  const { ok, data } = await PreInscriptions.traiter(id, 'REJETER', motif);
  document.getElementById('modal-preinsc-rejet').style.display = 'none';

  if (ok) {
    showAlert('preinsc-alert', 'error', 'Dossier rejeté');
    await Promise.all([loadPreInscriptions(), chargerBadgePreInscriptions()]);
  } else {
    showAlert('preinsc-alert', 'error', data.message);
  }
}

function copierUIN() {
  const uin = document.getElementById('uin-assigne-display').textContent.replace(/\s·\s/g, '');
  navigator.clipboard.writeText(uin).then(() => {
    document.getElementById('modal-uin-assigne').style.display = 'none';
    showAlert('preinsc-alert', 'success', '📋 UIN copié dans le presse-papier');
  });
}

// ════════════════════════════════════════════════════════════════
// GESTION DES AGENTS (ADMIN)
// ════════════════════════════════════════════════════════════════
async function ouvrirGestionAgents() {
  setActivePage('page-agents');
  await loadAgents();
}

async function loadAgents() {
  const ministere = document.getElementById('filtre-ministere-agent')?.value || '';
  const actif     = document.getElementById('filtre-actif-agent')?.value || '';
  const params    = new URLSearchParams();
  if (ministere) params.set('ministere', ministere);
  if (actif)     params.set('actif', actif);

  const { ok, data } = await Agents.lister(params.toString());
  const tbody = document.getElementById('agents-body');

  if (!ok) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--danger);padding:2rem">Erreur : ${data.message}</td></tr>`;
    return;
  }
  if (!data.agents?.length) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:2rem">
      <div style="font-size:1.5rem;margin-bottom:0.5rem">👥</div>Aucun agent trouvé
    </td></tr>`;
    return;
  }

  tbody.innerHTML = data.agents.map(a => `
    <tr>
      <td>
        <div style="font-weight:600">${a.prenom} ${a.nom}</div>
      </td>
      <td style="font-size:0.85rem">${a.email}</td>
      <td style="font-size:0.82rem;color:var(--muted)">${a.ministere || '—'}</td>
      <td>
        ${a.actif
          ? '<span class="badge badge-valide">✅ Actif</span>'
          : '<span class="badge badge-rejete">🚫 Inactif</span>'}
      </td>
      <td style="font-size:0.8rem;color:var(--muted)">${formatDate(a.created_at).split(' ')[0]}</td>
      <td>
        <div style="display:flex;gap:0.4rem;flex-wrap:wrap">
          <button class="btn btn-outline btn-sm"
            onclick="toggleStatutAgent('${a.id}', ${a.actif})"
            title="${a.actif ? 'Désactiver' : 'Activer'} le compte">
            ${a.actif ? '🚫 Désactiver' : '✅ Activer'}
          </button>
          <button class="btn btn-outline btn-sm"
            onclick="reinitialiserMotDePasse('${a.id}', '${a.prenom} ${a.nom}')"
            title="Réinitialiser le mot de passe">
            🔑 Réinit. MDP
          </button>
        </div>
      </td>
    </tr>
  `).join('');
}

function ouvrirFormulaireAgent() {
  ['agent-prenom','agent-nom','new-agent-email','new-agent-password'].forEach(id => {
    document.getElementById(id).value = '';
  });
  document.getElementById('agent-ministere').value = '';
  document.getElementById('agent-form-alert').className = 'alert';
  document.getElementById('modal-agent').style.display = 'flex';
}

function fermerFormulaireAgent() {
  document.getElementById('modal-agent').style.display = 'none';
}

function genererMotDePasse() {
  const chars  = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#';
  const mdp    = Array.from({ length: 10 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  document.getElementById('new-agent-password').value = mdp;
}

async function creerAgent() {
  const prenom    = document.getElementById('agent-prenom').value.trim();
  const nom       = document.getElementById('agent-nom').value.trim();
  const email     = document.getElementById('new-agent-email').value.trim();
  const ministere = document.getElementById('agent-ministere').value;
  const password  = document.getElementById('new-agent-password').value;
  const btn       = document.getElementById('btn-creer-agent');
  const alertEl   = document.getElementById('agent-form-alert');

  if (!prenom || !nom || !email || !ministere || !password) {
    alertEl.className = 'alert alert-error show';
    alertEl.textContent = 'Tous les champs sont obligatoires';
    return;
  }

  btn.disabled = true; btn.textContent = 'Création…';
  try {
    const { ok, data } = await Agents.creer({ prenom, nom, email, ministere, password });
    if (!ok) throw new Error(data.message);

    fermerFormulaireAgent();
    // Afficher le mot de passe temporaire
    document.getElementById('temp-password-display').textContent = password;
    document.getElementById('temp-password-email').textContent = `Compte : ${email}`;
    document.getElementById('modal-temp-password').style.display = 'flex';
    showAlert('agents-alert', 'success', `✅ Compte créé pour ${prenom} ${nom}`);
    await loadAgents();
  } catch (err) {
    alertEl.className = 'alert alert-error show';
    alertEl.textContent = err.message;
  } finally {
    btn.disabled = false; btn.textContent = 'Créer le compte';
  }
}

async function toggleStatutAgent(id, estActif) {
  const { ok, data } = await Agents.toggleStatut(id);
  if (ok) {
    showAlert('agents-alert', estActif ? 'error' : 'success', data.message);
    await loadAgents();
  } else {
    showAlert('agents-alert', 'error', data.message);
  }
}

async function reinitialiserMotDePasse(id, nom) {
  if (!confirm(`Réinitialiser le mot de passe de ${nom} ?`)) return;
  const { ok, data } = await Agents.resetPassword(id);
  if (ok) {
    document.getElementById('temp-password-display').textContent = data.tempPassword;
    document.getElementById('temp-password-email').textContent   = `Agent : ${nom}`;
    document.getElementById('modal-temp-password').style.display = 'flex';
  } else {
    showAlert('agents-alert', 'error', data.message);
  }
}

function copierMotDePasse() {
  const mdp = document.getElementById('temp-password-display').textContent;
  navigator.clipboard.writeText(mdp).then(() => {
    showAlert('agents-alert', 'success', '📋 Mot de passe copié dans le presse-papier');
    document.getElementById('modal-temp-password').style.display = 'none';
  });
}

function labelAction(action) {
  const labels = {
    SOUMISSION: 'Demande soumise',
    VALIDE:     'Demande validée',
    REJETE:     'Demande rejetée',
    EN_COURS:   'Prise en charge',
    COMMENTAIRE:'Commentaire ajouté',
  };
  return labels[action] || action;
}

async function telechargerFichier(e, url, nom) {
  e.preventDefault();
  try {
    const token = localStorage.getItem('token');
    const res   = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error('Fichier introuvable');
    const blob = await res.blob();
    const a    = document.createElement('a');
    a.href     = URL.createObjectURL(blob);
    a.download = nom;
    a.click();
    URL.revokeObjectURL(a.href);
  } catch (err) {
    showAlert('agent-alert', 'error', 'Impossible de télécharger le fichier');
  }
}

async function traiter(id, action, motif = '') {
  if (action === 'VALIDER') {
    // Ouvrir le modal de validation avec upload optionnel
    ouvrirModalValidation(id);
    return;
  }
  // Rejet direct
  const { ok, data } = await Demandes.traiter(id, action, motif);
  if (ok) {
    showAlert('agent-alert', 'success', 'Demande rejetée');
    await Promise.all([loadDemandes(), loadStatsDetails()]);
  } else {
    showAlert('agent-alert', 'error', data.message);
  }
}

function ouvrirModalValidation(demandeId) {
  document.getElementById('validation-demande-id').value = demandeId;
  document.getElementById('validation-doc-zone').innerHTML = `
    <div class="upload-zone" onclick="document.getElementById('validation-doc-input').click()" style="margin-top:0.5rem">
      <input type="file" id="validation-doc-input" accept=".pdf" style="display:none"
        onchange="afficherDocChoisi(this)">
      <div class="upload-placeholder" id="validation-doc-placeholder">
        <span style="font-size:1.5rem">📄</span>
        <span style="font-size:0.85rem;color:var(--muted)">Cliquez pour joindre le document officiel (PDF)</span>
        <span style="font-size:0.75rem;color:var(--muted)">Optionnel pour les documents physiques</span>
      </div>
    </div>`;
  document.getElementById('modal-validation').style.display = 'flex';
}

function afficherDocChoisi(input) {
  if (input.files?.[0]) {
    const f = input.files[0];
    document.getElementById('validation-doc-placeholder').innerHTML = `
      <span style="font-size:1.3rem">📋</span>
      <span style="font-weight:600;font-size:0.85rem;color:var(--success)">${f.name}</span>
      <span style="font-size:0.75rem;color:var(--muted)">${(f.size/1024).toFixed(0)} Ko — Cliquez pour changer</span>`;
    document.getElementById('validation-doc-zone').style.borderColor = 'var(--success)';
  }
}

function fermerModalValidation() {
  document.getElementById('modal-validation').style.display = 'none';
}

async function confirmerValidation() {
  const id  = document.getElementById('validation-demande-id').value;
  const btn = document.getElementById('btn-confirmer-validation');
  btn.disabled = true; btn.textContent = 'Validation…';

  try {
    const fileInput = document.getElementById('validation-doc-input');
    const formData  = new FormData();
    formData.append('action', 'VALIDER');
    if (fileInput?.files?.[0]) {
      formData.append('document_final', fileInput.files[0], fileInput.files[0].name);
    }

    const result = await Demandes.traiterAvecDoc(id, formData);
    if (result.ok) {
      fermerModalValidation();
      fermerDetailDemande();
      const docDispo = !!result.data.demande?.document_final;
      showAlert('agent-alert', 'success',
        docDispo
          ? '✅ Demande validée — document disponible pour le citoyen'
          : '✅ Demande validée — le citoyen sera invité à retirer son document au guichet'
      );
      await Promise.all([loadDemandes(), loadStatsDetails()]);
    } else {
      showAlert('agent-alert', 'error', result.data.message);
    }
  } finally {
    btn.disabled = false; btn.textContent = 'Confirmer la validation';
  }
}

function openRejetModal(id) {
  document.getElementById('rejet-demande-id').value = id;
  document.getElementById('modal-rejet').style.display = 'flex';
}
function closeRejetModal() { document.getElementById('modal-rejet').style.display = 'none'; }

async function handleRejet() {
  const id    = document.getElementById('rejet-demande-id').value;
  const motif = document.getElementById('rejet-motif').value.trim();
  if (!motif) { alert('Veuillez saisir un motif de rejet'); return; }
  closeRejetModal();
  await traiter(id, 'REJETER', motif);
}
