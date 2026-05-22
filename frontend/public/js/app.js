// ── Initialisation ────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  const { token, role } = getSession();
  if (token) {
    showApp(role); // passe le rôle réel stocké (CITOYEN, AGENT, ADMIN)
  } else {
    showAuth();
  }
});

// ── Gestion des pages ─────────────────────────────────────────
function showAuth()     { setActivePage('page-auth'); document.querySelector('.navbar').style.display = 'none'; }
function showApp(role)  {
  document.querySelector('.navbar').style.display = 'flex';
  updateNavbar(role);
  role.toUpperCase() === 'CITOYEN' ? loadCitoyenDashboard() : loadAgentDashboard();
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
  document.querySelector(`[data-tab="${tab}"]`).classList.add('active');
  document.getElementById('form-citoyen').style.display = tab === 'citoyen' ? 'block' : 'none';
  document.getElementById('form-agent').style.display   = tab === 'agent'   ? 'block' : 'none';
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
  document.getElementById('citoyen-nom').textContent =
    user ? `${user.prenom || ''} ${user.nom || ''}`.trim() : 'Citoyen';

  await Promise.all([loadMesDemandes(), loadCatalogue()]);
}

async function loadMesDemandes() {
  const { ok, data } = await Demandes.mesDemandes();
  const tbody = document.getElementById('mes-demandes-body');
  if (!ok || !data.demandes?.length) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--muted);padding:2rem">Aucune demande pour le moment</td></tr>';
    return;
  }
  tbody.innerHTML = data.demandes.map(d => `
    <tr>
      <td><code style="font-size:0.8rem">${d.numero_suivi}</code></td>
      <td>${d.service}</td>
      <td>${badgeStatut(d.statut)}</td>
      <td>${formatDate(d.date_soumission)}</td>
      <td>${d.date_traitement ? formatDate(d.date_traitement) : '—'}</td>
    </tr>
  `).join('');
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
    _serviceActuel.code
  );
}

function openDemandeForm(serviceId, serviceLibelle, docsRequis, serviceCode = '') {
  // Données eKYC depuis la session
  const { user } = getSession();
  const kycData = user ? {
    nom:       user.nom     || '',
    prenom:    user.prenom  || '',
    telephone: user.telephone || '',
    email:     user.email   || '',
  } : {};

  document.getElementById('demande-service-id').value      = serviceId;
  document.getElementById('demande-service-code').value    = serviceCode;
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

async function handleSoumettreDemande() {
  const serviceId   = document.getElementById('demande-service-id').value;
  const serviceCode = document.getElementById('demande-service-code').value;
  const btn         = document.getElementById('btn-soumettre');

  btn.disabled = true; btn.textContent = 'Envoi en cours…';

  try {
    // Collecte sous forme de FormData (avec fichiers)
    const docsRequis = window._docsRequisActuels || [];
    const formData   = collecterFormulaire(serviceCode, serviceId, docsRequis);

    const { ok, data } = await Demandes.soumettreFormData(formData);
    if (!ok) throw new Error(data.message);

    closeDemandeForm();
    setActivePage('page-citoyen');
    showAlert('citoyen-alert', 'success',
      `✅ Demande soumise avec succès ! N° de suivi : ${data.demande.numero_suivi}`);
    await loadMesDemandes();
  } catch (err) {
    const alertEl = document.getElementById('form-alert');
    alertEl.className = 'alert alert-error show';
    alertEl.textContent = err.message;
    alertEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } finally {
    btn.disabled = false; btn.textContent = 'Soumettre ma demande →';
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

  // Afficher le ministère de l'agent
  const ministereEl = document.getElementById('agent-ministere');
  if (ministereEl && user?.ministere) {
    ministereEl.textContent = `🏛 ${user.ministere}`;
    ministereEl.style.display = 'block';
  }

  if (role === 'ADMIN') {
    await loadStats();
    document.getElementById('admin-stats-section').style.display = 'block';
  }

  await loadDemandes();
}

async function loadStats() {
  const { ok, data } = await Demandes.statistiques();
  if (!ok) return;
  const s = data.stats;
  document.getElementById('stat-total').textContent    = s.total;
  document.getElementById('stat-attente').textContent  = s.en_attente;
  document.getElementById('stat-cours').textContent    = s.en_cours;
  document.getElementById('stat-valide').textContent   = s.valide;
  document.getElementById('stat-rejete').textContent   = s.rejete;
}

async function loadDemandes(statut = '') {
  const params = statut ? `statut=${statut}` : '';
  const { ok, data } = await Demandes.lister(params);
  const tbody = document.getElementById('demandes-body');

  if (!ok || !data.demandes?.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:2rem">Aucune demande</td></tr>';
    return;
  }

  tbody.innerHTML = data.demandes.map(d => `
    <tr>
      <td><code style="font-size:0.78rem">${d.numero_suivi}</code></td>
      <td>${d.nom} ${d.prenom}<br><small style="color:var(--muted)">${d.telephone || ''}</small></td>
      <td>${d.service}</td>
      <td>${badgeStatut(d.statut)}</td>
      <td>${formatDate(d.date_soumission)}</td>
      <td>
        ${d.statut === 'EN_ATTENTE' || d.statut === 'EN_COURS' ? `
          <button class="btn btn-success btn-sm" onclick="traiter('${d.id}', 'VALIDER')">✅ Valider</button>
          <button class="btn btn-danger btn-sm"  onclick="openRejetModal('${d.id}')">❌ Rejeter</button>
        ` : '—'}
      </td>
    </tr>
  `).join('');
}

async function traiter(id, action, motif = '') {
  const { ok, data } = await Demandes.traiter(id, action, motif);
  if (ok) {
    showAlert('agent-alert', 'success', `Demande ${action === 'VALIDER' ? 'validée' : 'rejetée'} avec succès`);
    await loadDemandes();
    if (getSession().role === 'ADMIN') await loadStats();
  } else {
    showAlert('agent-alert', 'error', data.message);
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
