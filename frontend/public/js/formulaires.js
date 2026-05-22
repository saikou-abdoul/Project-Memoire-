// ══════════════════════════════════════════════════════════════
// DÉFINITION DES FORMULAIRES PAR SERVICE
// Chaque service a ses propres champs spécifiques
// ══════════════════════════════════════════════════════════════

const FORMULAIRES = {

  // ── ACTE DE NAISSANCE ──────────────────────────────────────
  ACTE_NAISSANCE: {
    titre: 'Demande de Certificat de Naissance',
    sections: [
      {
        titre: 'Informations sur l\'enfant',
        champs: [
          { id: 'enfant_nom',          label: 'Nom de famille',          type: 'text',   required: true,  placeholder: 'Ex : DIALLO' },
          { id: 'enfant_prenom',       label: 'Prénom(s)',               type: 'text',   required: true,  placeholder: 'Ex : Mamadou Aliou' },
          { id: 'enfant_date_naissance', label: 'Date de naissance',     type: 'date',   required: true },
          { id: 'enfant_lieu_naissance', label: 'Lieu de naissance',     type: 'text',   required: true,  placeholder: 'Ex : Conakry, Kindia...' },
          { id: 'enfant_sexe',         label: 'Sexe',                    type: 'select', required: true,
            options: ['Masculin', 'Féminin'] },
        ]
      },
      {
        titre: 'Informations sur les parents',
        champs: [
          { id: 'pere_nom_prenom',     label: 'Nom & prénom du père',    type: 'text',   required: true,  placeholder: 'Ex : DIALLO Ibrahim' },
          { id: 'mere_nom_prenom',     label: 'Nom & prénom de la mère', type: 'text',   required: true,  placeholder: 'Ex : BAH Fatoumata' },
          { id: 'parents_adresse',     label: 'Adresse des parents',     type: 'text',   required: false, placeholder: 'Quartier, commune...' },
        ]
      },
      {
        titre: 'Détails de la demande',
        champs: [
          { id: 'motif',               label: 'Motif de la demande',     type: 'select', required: true,
            options: ['Inscription scolaire', 'Démarche administrative', 'Voyage / passeport', 'Mariage', 'Autre'] },
          { id: 'nb_copies',           label: 'Nombre de copies souhaitées', type: 'select', required: true,
            options: ['1', '2', '3'] },
          { id: 'remarques',           label: 'Remarques éventuelles',   type: 'textarea', required: false, placeholder: 'Informations complémentaires...' },
        ]
      }
    ]
  },

  // ── CNI ────────────────────────────────────────────────────
  CNI: {
    titre: 'Demande de Carte Nationale d\'Identité',
    sections: [
      {
        titre: 'État civil (pré-rempli depuis MOSIP)',
        champs: [
          { id: 'nom',                 label: 'Nom de famille',          type: 'text',    required: true,  fromKyc: 'nom',    placeholder: 'Nom de famille' },
          { id: 'prenom',              label: 'Prénom(s)',               type: 'text',    required: true,  fromKyc: 'prenom', placeholder: 'Prénom(s)' },
          { id: 'date_naissance',      label: 'Date de naissance',       type: 'date',    required: true },
          { id: 'lieu_naissance',      label: 'Lieu de naissance',       type: 'text',    required: true,  placeholder: 'Commune, préfecture...' },
          { id: 'sexe',               label: 'Sexe',                    type: 'select',  required: true,
            options: ['Masculin', 'Féminin'] },
          { id: 'situation_mat',       label: 'Situation matrimoniale',  type: 'select',  required: true,
            options: ['Célibataire', 'Marié(e)', 'Divorcé(e)', 'Veuf/Veuve'] },
        ]
      },
      {
        titre: 'Coordonnées',
        champs: [
          { id: 'adresse',             label: 'Adresse de résidence',    type: 'text',    required: true,  placeholder: 'Quartier, rue, numéro...' },
          { id: 'commune',             label: 'Commune',                 type: 'text',    required: true,  placeholder: 'Ex : Ratoma, Kaloum...' },
          { id: 'telephone',           label: 'Numéro de téléphone',     type: 'tel',     required: true,  fromKyc: 'telephone', placeholder: '+224 6XX XXX XXX' },
          { id: 'email',               label: 'Adresse email',           type: 'email',   required: false, fromKyc: 'email', placeholder: 'exemple@email.com' },
        ]
      },
      {
        titre: 'Informations complémentaires',
        champs: [
          { id: 'profession',          label: 'Profession',              type: 'text',    required: true,  placeholder: 'Ex : Enseignant, Commerçant...' },
          { id: 'type_demande',        label: 'Type de demande',         type: 'select',  required: true,
            options: ['Première demande', 'Renouvellement', 'Duplicata (perte/vol)'] },
          { id: 'nom_pere',            label: 'Nom & prénom du père',    type: 'text',    required: true,  placeholder: 'Ex : DIALLO Ibrahim' },
          { id: 'nom_mere',            label: 'Nom & prénom de la mère', type: 'text',    required: true,  placeholder: 'Ex : BAH Fatoumata' },
        ]
      }
    ]
  },

  // ── PASSEPORT ──────────────────────────────────────────────
  PASSEPORT: {
    titre: 'Demande de Passeport Biométrique',
    sections: [
      {
        titre: 'Informations personnelles',
        champs: [
          { id: 'nom',                 label: 'Nom de famille',          type: 'text',    required: true,  fromKyc: 'nom' },
          { id: 'prenom',              label: 'Prénom(s)',               type: 'text',    required: true,  fromKyc: 'prenom' },
          { id: 'date_naissance',      label: 'Date de naissance',       type: 'date',    required: true },
          { id: 'lieu_naissance',      label: 'Lieu de naissance',       type: 'text',    required: true,  placeholder: 'Commune, préfecture...' },
          { id: 'sexe',               label: 'Sexe',                    type: 'select',  required: true,
            options: ['Masculin', 'Féminin'] },
          { id: 'telephone',           label: 'Téléphone',               type: 'tel',     required: true,  fromKyc: 'telephone' },
          { id: 'email',               label: 'Email',                   type: 'email',   required: false, fromKyc: 'email' },
        ]
      },
      {
        titre: 'Détails de la demande',
        champs: [
          { id: 'type_demande',        label: 'Type de demande',         type: 'select',  required: true,
            options: ['Première demande', 'Renouvellement', 'Duplicata (perte/vol)', 'Urgence'] },
          { id: 'motif_voyage',        label: 'Motif principal du voyage', type: 'select', required: true,
            options: ['Tourisme', 'Affaires', 'Études', 'Traitement médical', 'Famille', 'Autre'] },
          { id: 'pays_destination',    label: 'Pays de destination principal', type: 'text', required: false, placeholder: 'Ex : France, Maroc, Sénégal...' },
          { id: 'num_ancien_passeport', label: 'N° ancien passeport (si renouvellement)', type: 'text', required: false, placeholder: 'Ex : PB123456' },
        ]
      }
    ]
  },

  // ── ATTESTATION DE RÉSIDENCE ───────────────────────────────
  ATTESTATION_RES: {
    titre: 'Demande d\'Attestation de Résidence',
    sections: [
      {
        titre: 'Informations personnelles',
        champs: [
          { id: 'nom',                 label: 'Nom de famille',          type: 'text',    required: true,  fromKyc: 'nom' },
          { id: 'prenom',              label: 'Prénom(s)',               type: 'text',    required: true,  fromKyc: 'prenom' },
          { id: 'date_naissance',      label: 'Date de naissance',       type: 'date',    required: true },
          { id: 'telephone',           label: 'Téléphone',               type: 'tel',     required: true,  fromKyc: 'telephone' },
        ]
      },
      {
        titre: 'Adresse de résidence',
        champs: [
          { id: 'adresse_rue',         label: 'Rue / quartier',          type: 'text',    required: true,  placeholder: 'Ex : Quartier Madina, rue KA-047' },
          { id: 'commune',             label: 'Commune',                 type: 'text',    required: true,  placeholder: 'Ex : Matoto, Ratoma, Dixinn...' },
          { id: 'prefecture',          label: 'Préfecture / Ville',      type: 'text',    required: true,  placeholder: 'Ex : Conakry, Kindia...' },
          { id: 'duree_residence',     label: 'Durée de résidence à cette adresse', type: 'select', required: true,
            options: ['Moins de 6 mois', '6 mois à 1 an', '1 à 3 ans', 'Plus de 3 ans'] },
        ]
      },
      {
        titre: 'Usage de l\'attestation',
        champs: [
          { id: 'motif',               label: 'Motif de la demande',     type: 'select',  required: true,
            options: ['Ouverture de compte bancaire', 'Inscription scolaire', 'Démarche administrative', 'Recherche d\'emploi', 'Autre'] },
          { id: 'nb_copies',           label: 'Nombre de copies',        type: 'select',  required: true,
            options: ['1', '2', '3'] },
        ]
      }
    ]
  },

  // ── PERMIS DE CONDUIRE ─────────────────────────────────────
  PERMIS_CONDUIRE: {
    titre: 'Demande de Permis de Conduire',
    sections: [
      {
        titre: 'Informations personnelles',
        champs: [
          { id: 'nom',                 label: 'Nom de famille',          type: 'text',    required: true,  fromKyc: 'nom' },
          { id: 'prenom',              label: 'Prénom(s)',               type: 'text',    required: true,  fromKyc: 'prenom' },
          { id: 'date_naissance',      label: 'Date de naissance',       type: 'date',    required: true },
          { id: 'lieu_naissance',      label: 'Lieu de naissance',       type: 'text',    required: true },
          { id: 'telephone',           label: 'Téléphone',               type: 'tel',     required: true,  fromKyc: 'telephone' },
          { id: 'adresse',             label: 'Adresse',                 type: 'text',    required: true },
        ]
      },
      {
        titre: 'Détails du permis',
        champs: [
          { id: 'categorie',           label: 'Catégorie demandée',      type: 'select',  required: true,
            options: ['A - Motocyclette', 'B - Voiture légère', 'C - Poids lourd', 'D - Transport en commun', 'B+C', 'B+D'] },
          { id: 'type_demande',        label: 'Type de demande',         type: 'select',  required: true,
            options: ['Première demande', 'Renouvellement', 'Duplicata (perte/vol)', 'Conversion permis étranger'] },
          { id: 'auto_ecole',          label: 'Auto-école fréquentée',   type: 'text',    required: false, placeholder: 'Nom de l\'auto-école' },
          { id: 'num_attestation',     label: 'N° attestation de réussite aux examens', type: 'text', required: true, placeholder: 'Délivré par le centre d\'examen' },
          { id: 'date_examen',         label: 'Date de réussite aux examens', type: 'date', required: true },
        ]
      }
    ]
  }
};

// ══════════════════════════════════════════════════════════════
// GÉNÉRATEUR DE FORMULAIRE DYNAMIQUE
// ══════════════════════════════════════════════════════════════
function genererFormulaire(code, kycData = {}) {
  const schema = FORMULAIRES[code];
  if (!schema) {
    return `<div class="form-group">
      <label>Informations complémentaires</label>
      <textarea id="champ_notes" rows="4" placeholder="Décrivez votre demande..."></textarea>
    </div>`;
  }

  let html = `<h3 style="color:var(--primary);font-size:1rem;margin-bottom:1.2rem;padding-bottom:0.5rem;border-bottom:2px solid var(--accent)">${schema.titre}</h3>`;

  schema.sections.forEach(section => {
    html += `<div style="margin-bottom:1.5rem">
      <p style="font-weight:700;font-size:0.85rem;color:var(--muted);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:0.8rem">${section.titre}</p>`;

    section.champs.forEach(champ => {
      const valeur = champ.fromKyc && kycData[champ.fromKyc] ? kycData[champ.fromKyc] : '';
      const disabled = champ.fromKyc && valeur ? 'disabled title="Données récupérées depuis MOSIP"' : '';
      const badgeMosip = champ.fromKyc && valeur
        ? '<span style="font-size:0.7rem;background:#E3F2FD;color:#1565C0;padding:0.1rem 0.4rem;border-radius:4px;margin-left:0.4rem">✓ MOSIP</span>'
        : '';

      html += `<div class="form-group">
        <label for="champ_${champ.id}">${champ.label} ${champ.required ? '<span style="color:var(--danger)">*</span>' : '(optionnel)'} ${badgeMosip}</label>`;

      if (champ.type === 'select') {
        html += `<select id="champ_${champ.id}" ${champ.required ? 'required' : ''} ${disabled}>
          <option value="">-- Sélectionner --</option>
          ${champ.options.map(o => `<option value="${o}" ${valeur === o ? 'selected' : ''}>${o}</option>`).join('')}
        </select>`;
      } else if (champ.type === 'textarea') {
        html += `<textarea id="champ_${champ.id}" rows="3" placeholder="${champ.placeholder || ''}" ${champ.required ? 'required' : ''}>${valeur}</textarea>`;
      } else {
        html += `<input type="${champ.type}" id="champ_${champ.id}" value="${valeur}"
          placeholder="${champ.placeholder || ''}"
          ${champ.required ? 'required' : ''} ${disabled}>`;
      }

      html += `</div>`;
    });

    html += `</div>`;
  });

  // Section upload à la fin
  html += genererSectionUpload(window._docsRequisActuels || []);

  return html;
}

// ══════════════════════════════════════════════════════════════
// SECTION UPLOAD DE FICHIERS
// ══════════════════════════════════════════════════════════════
function genererSectionUpload(documents) {
  if (!documents || !documents.length) return '';

  let html = `
    <div style="margin-bottom:1.5rem">
      <p style="font-weight:700;font-size:0.85rem;color:var(--muted);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:0.8rem">
        📎 Pièces jointes (PDF, JPG, PNG — max 5 Mo chacune)
      </p>`;

  documents.forEach((doc, i) => {
    html += `
      <div class="form-group">
        <label for="fichier_${i}">
          ${doc} <span style="color:var(--danger)">*</span>
        </label>
        <div class="upload-zone" id="zone_${i}" onclick="document.getElementById('fichier_${i}').click()">
          <input type="file" id="fichier_${i}" name="fichiers"
            accept=".pdf,.jpg,.jpeg,.png"
            style="display:none"
            onchange="afficherFichierChoisi(this, 'zone_${i}', '${doc.replace(/'/g, "\\'")}')">
          <div class="upload-placeholder" id="placeholder_${i}">
            <span style="font-size:1.5rem">📄</span>
            <span style="font-size:0.85rem;color:var(--muted)">Cliquez pour choisir un fichier</span>
            <span style="font-size:0.75rem;color:var(--muted)">${doc}</span>
          </div>
        </div>
      </div>`;
  });

  html += `</div>`;
  return html;
}

function afficherFichierChoisi(input, zoneId, nomDoc) {
  const zone = document.getElementById(zoneId);
  if (input.files && input.files[0]) {
    const f    = input.files[0];
    const size = (f.size / 1024 / 1024).toFixed(2);
    zone.style.borderColor = 'var(--success)';
    zone.style.background  = '#F0FFF4';
    zone.innerHTML = `
      <input type="file" id="${input.id}" name="fichiers" accept=".pdf,.jpg,.jpeg,.png"
        style="display:none" onchange="afficherFichierChoisi(this, '${zoneId}', '${nomDoc.replace(/'/g, "\\'")}')">
      <div style="display:flex;align-items:center;gap:0.7rem;padding:0.3rem">
        <span style="font-size:1.3rem">${f.name.endsWith('.pdf') ? '📋' : '🖼'}</span>
        <div>
          <div style="font-weight:600;font-size:0.85rem;color:var(--success)">${f.name}</div>
          <div style="font-size:0.75rem;color:var(--muted)">${size} Mo · Cliquez pour changer</div>
        </div>
      </div>`;
    // Rattache l'événement au nouvel input
    const newInput = zone.querySelector('input');
    newInput.files = input.files;
  }
}

// ══════════════════════════════════════════════════════════════
// COLLECTE DES DONNÉES DU FORMULAIRE → FormData
// ══════════════════════════════════════════════════════════════
function collecterFormulaire(code, typeServiceId, docsRequis) {
  const schema = FORMULAIRES[code];
  const formData = new FormData();
  formData.append('type_service_id', typeServiceId);

  const metadata = { service_code: code };
  let erreurs = [];

  if (!schema) {
    const notes = document.getElementById('champ_notes')?.value || '';
    metadata.notes = notes;
  } else {
    schema.sections.forEach(section => {
      section.champs.forEach(champ => {
        const el = document.getElementById(`champ_${champ.id}`);
        if (!el) return;
        const valeur = el.value.trim();
        if (champ.required && !valeur) erreurs.push(champ.label);
        metadata[champ.id] = valeur;
      });
    });
  }

  // Vérification des fichiers obligatoires
  const inputs = document.querySelectorAll('input[name="fichiers"]');
  inputs.forEach((input, i) => {
    const docNom = docsRequis[i] || `Document ${i + 1}`;
    if (!input.files || !input.files[0]) {
      erreurs.push(`Fichier requis : "${docNom}"`);
    } else {
      formData.append('fichiers', input.files[0], input.files[0].name);
    }
  });

  if (erreurs.length) {
    throw new Error(erreurs.join('\n'));
  }

  formData.append('metadata', JSON.stringify(metadata));
  return formData;
}
