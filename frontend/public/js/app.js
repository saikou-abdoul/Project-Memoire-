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

async function loadCatalogue() {
  const { ok, data } = await Demandes.getCatalogue();
  if (!ok) return;
  const grid = document.getElementById('services-grid');
  grid.innerHTML = data.services.map(s => `
    <div class="service-card" onclick="openDemandeForm('${s.id}', '${s.libelle}', ${JSON.stringify(s.documents_requis).replace(/"/g, '&quot;')})">
      <div class="service-icon">${serviceIcon(s.code)}</div>
      <div class="service-name">${s.libelle}</div>
      <div class="service-ministry">${s.ministere}</div>
      <div class="service-delay">⏱ Délai estimé : ${s.delai_traitement} jour(s)</div>
    </div>
  `).join('');
}

function openDemandeForm(serviceId, serviceLibelle, docsRequis) {
  document.getElementById('demande-service-id').value     = serviceId;
  document.getElementById('demande-service-nom').textContent = serviceLibelle;
  const docsList = document.getElementById('docs-requis');
  docsList.innerHTML = Array.isArray(docsRequis)
    ? docsRequis.map(d => `<li>📎 ${d}</li>`).join('')
    : '<li>Aucun document spécifique requis</li>';
  document.getElementById('modal-demande').style.display = 'flex';
}

function closeDemandeForm() {
  document.getElementById('modal-demande').style.display = 'none';
}

async function handleSoumettreDemande() {
  const serviceId = document.getElementById('demande-service-id').value;
  const notes     = document.getElementById('demande-notes').value;
  const btn       = document.getElementById('btn-soumettre');
  btn.disabled = true; btn.textContent = 'Envoi…';

  try {
    const { ok, data } = await Demandes.soumettre(serviceId, { notes });
    if (!ok) throw new Error(data.message);

    closeDemandeForm();
    showAlert('citoyen-alert', 'success', `✅ Demande soumise ! N° de suivi : ${data.demande.numero_suivi}`);
    await loadMesDemandes();
  } catch (err) {
    showAlert('citoyen-alert', 'error', err.message);
  } finally {
    btn.disabled = false; btn.textContent = 'Soumettre ma demande';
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
