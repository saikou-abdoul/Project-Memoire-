const axios = require('axios');
const crypto = require('crypto');

const registreService = require('./registre.service');

class MosipService {
  constructor() {
    this.baseUrl   = process.env.MOSIP_BASE_URL;
    this.partnerId = process.env.MOSIP_PARTNER_ID;
    this.apiKey    = process.env.MOSIP_API_KEY;
    this.isMock    = process.env.NODE_ENV === 'development' || process.env.MOSIP_ENV === 'mock';
  }

  // ── Demande d'OTP ──────────────────────────────────────────
  async requestOtp(uin) {
    if (this.isMock) return this._mockRequestOtp(uin);

    const transactionId = crypto.randomUUID();
    const payload = {
      id:            'mosip.identity.otp',
      version:       '1.0',
      requestTime:   new Date().toISOString(),
      transactionID: transactionId,
      request: {
        userId:     uin,
        otpChannel: ['SMS', 'EMAIL'],
      },
    };

    const { data } = await axios.post(
      `${this.baseUrl}/idauthentication/v1/otp/${this.partnerId}/${this.apiKey}`,
      payload,
      { headers: { 'Content-Type': 'application/json' }, timeout: 10000 }
    );

    if (!data.response?.maskedMobile) {
      throw new Error('MOSIP OTP : réponse invalide');
    }

    return {
      transactionId,
      maskedMobile: data.response.maskedMobile,
      maskedEmail:  data.response.maskedEmail,
    };
  }

  // ── Validation OTP + eKYC ──────────────────────────────────
  async validateOtpAndGetKyc(uin, otp, transactionId) {
    if (this.isMock) return this._mockValidateOtp(uin, otp);

    const payload = {
      id:              'mosip.identity.kyc',
      version:         '1.0',
      requestTime:     new Date().toISOString(),
      transactionID:   transactionId,
      consentObtained: true,
      request:         { otp },
      requestedAuth:   { otp: true, demo: false, bio: false },
    };

    const { data } = await axios.post(
      `${this.baseUrl}/idauthentication/v1/kyc/${this.partnerId}/${this.apiKey}/${uin}`,
      payload,
      { headers: { 'Content-Type': 'application/json' }, timeout: 10000 }
    );

    if (!data.response?.kycStatus) {
      throw new Error('MOSIP KYC : vérification échouée');
    }

    return data.response.identity;
  }

  // ── Validation BIOMÉTRIQUE + eKYC ──────────────────────────
  // Authentification par empreinte digitale (modalité MOSIP « bio »)
  async validateBiometricAndGetKyc(uin, biometricData, transactionId) {
    if (this.isMock) return this._mockValidateBiometric(uin, biometricData);

    const payload = {
      id:              'mosip.identity.kyc',
      version:         '1.0',
      requestTime:     new Date().toISOString(),
      transactionID:   transactionId,
      consentObtained: true,
      request:         { biometrics: biometricData },
      // Ici on active la modalité biométrique au lieu de l'OTP
      requestedAuth:   { otp: false, demo: false, bio: true },
    };

    const { data } = await axios.post(
      `${this.baseUrl}/idauthentication/v1/kyc/${this.partnerId}/${this.apiKey}/${uin}`,
      payload,
      { headers: { 'Content-Type': 'application/json' }, timeout: 10000 }
    );

    if (!data.response?.kycStatus) {
      throw new Error('MOSIP KYC : correspondance biométrique échouée');
    }
    return data.response.identity;
  }

  // ── Vérification simple (agents) ───────────────────────────
  async verifyIdentity(uin, otp, transactionId) {
    if (this.isMock) return otp === '123456';

    const payload = {
      id:            'mosip.identity.auth',
      version:       '1.0',
      requestTime:   new Date().toISOString(),
      transactionID: transactionId,
      request:       { otp },
      requestedAuth: { otp: true },
    };

    const { data } = await axios.post(
      `${this.baseUrl}/idauthentication/v1/auth/${this.partnerId}/${this.apiKey}/${uin}`,
      payload,
      { headers: { 'Content-Type': 'application/json' }, timeout: 10000 }
    );

    return data.response?.authStatus === true;
  }

  // ── MOCK (développement sans MOSIP réel) ───────────────────
  _mockRequestOtp(uin) {
    console.log(`[MOCK MOSIP] OTP demandé pour UIN: ${uin} → code: 123456`);
    return {
      transactionId: crypto.randomUUID(),
      maskedMobile:  '+224 XX XX XX 89',
      maskedEmail:   'te**@example.com',
    };
  }

  async _mockValidateOtp(uin, otp) {
    if (otp !== '123456') throw new Error('OTP incorrect (mock: utilisez 123456)');

    // L'identité est demandée au REGISTRE, seule autorité à la détenir.
    //
    // Elle était auparavant cherchée dans la base du guichet, laquelle ne
    // la contient plus depuis que le registre délivre les identifiants :
    // la recherche échouait et une identité de remplissage était renvoyée,
    // d'où les comptes nommés « CITOYEN / UIN1234 ».
    const identite = await registreService.identiteParUin(uin);
    if (identite) {
      console.log(`[MOSIP simulé] identité obtenue du registre pour ${uin} : `
                + `${identite.prenom} ${identite.nom}`);
      return {
        name:        identite.nom,
        firstName:   identite.prenom,
        phone:       identite.telephone || null,
        email:       identite.email || null,
        dob:         identite.date_naissance || null,
        gender:      identite.sexe || null,
        nationality: 'Guinéenne',
        // Le portrait vient du registre, jamais du citoyen : c'est ce qui
        // en fait une pièce d'identité et non un avatar.
        photo:       identite.portrait || null,
      };
    }

    // Aucune identité : le citoyen n'est pas enrôlé. On refuse plutôt que
    // d'inventer — un compte de remplissage est pire qu'un refus, parce
    // qu'il a l'air de fonctionner.
    console.warn(`[MOSIP simulé] aucun citoyen enrôlé sous ${uin}`);
    throw new Error('invalid_individual_id');
  }

  // Mock biométrique : simule la correspondance d'empreinte contre le
  // registre national. Contrairement à l'OTP, une empreinte ne peut PAS
  // matcher si le citoyen n'est pas déjà enrôlé → on exige une identité connue.
  async _mockValidateBiometric(uin /*, biometricData */) {
    const db = require('../config/database');
    const { rows } = await db.query(
      `SELECT nom, prenom, telephone, email FROM citoyens WHERE uin = $1
       UNION ALL
       SELECT nom, prenom, telephone, email FROM pre_inscriptions WHERE uin_assigne = $1
       LIMIT 1`,
      [uin]
    );

    if (!rows.length || !rows[0].nom) {
      console.log(`[MOCK MOSIP] Aucune empreinte enrôlée pour UIN ${uin} → échec biométrique`);
      throw new Error('Aucune empreinte enrôlée pour cet UIN (mock biométrique)');
    }

    console.log(`[MOCK MOSIP] ✅ Correspondance biométrique pour UIN ${uin} : ${rows[0].prenom} ${rows[0].nom}`);
    return {
      name:        rows[0].nom,
      firstName:   rows[0].prenom,
      phone:       rows[0].telephone || '+224620000000',
      email:       rows[0].email     || `${uin}@guichet.gn`,
      dob:         '1990-01-01',
      gender:      'M',
      nationality: 'Guinéenne',   // attribut certifié par le registre MOSIP
    };
  }
}

module.exports = new MosipService();
