# Recherche — Solution d'identité open source réellement déployable pour le Guichet Unique

**Contexte.** Dans mon prototype, j'ai utilisé MOSIP en **mode simulé (mock)**.
Mon encadreur m'a demandé de rechercher une solution **open source similaire,
réellement fonctionnelle**, que je pourrais intégrer à ma plateforme de guichet
unique. Ce document présente cette recherche, un comparatif des options, et une
**recommandation argumentée** avec un schéma d'intégration.

---

## 1. Clarification importante : MOSIP est déjà open source

Avant tout, un point à clarifier : **MOSIP est lui-même un logiciel libre**
(Digital Public Good). Je n'ai donc pas utilisé un produit propriétaire — j'ai
simplement **simulé** ses réponses, car déployer l'infrastructure MOSIP complète
(plusieurs dizaines de microservices, HSM cryptographique, base biométrique) est
très lourd pour un prototype.

La vraie question est donc : **quelle solution open source puis-je réellement
déployer et faire fonctionner** pour remplacer mon mock ? J'ai identifié trois
familles de besoins dans ma plateforme, et pour chacune une solution éprouvée.

| Besoin de ma plateforme | Ce que faisait le mock | Solution open source réelle |
|-------------------------|------------------------|-----------------------------|
| **Authentification** (OTP, biométrie, sessions, rôles) | mock MOSIP | **Keycloak** (ou **e‑Signet** de MOSIP) |
| **Identité souveraine** (DID, credentials vérifiables) | signature HMAC simulée | **walt.id** ou **Credo TS** |
| **État civil** (guichet unique) | table PostgreSQL | **OpenCRVS** (optionnel) |

---

## 2. Panorama des solutions open source

### 2.1 Pour l'authentification (le cœur du besoin)

**a) Keycloak — recommandé.**
Keycloak est la plateforme de gestion des identités et des accès (IAM) open
source la plus déployée. Elle implémente **OpenID Connect, OAuth 2.0 et SAML**,
et fournit nativement : **authentification unique (SSO)**, **multi‑facteurs
(MFA)**, **OTP** (TOTP/HOTP), **WebAuthn / FIDO2 (passkeys)** — l'équivalent
moderne de la biométrie via le capteur du téléphone/ordinateur —, la fédération
LDAP/Active Directory, et une **gestion fine des rôles**. Elle est facile à
déployer (une image Docker) et s'intègre parfaitement à des services Node.js via
OIDC. **Fait notable : l'écosystème MOSIP/OpenCRVS utilise lui‑même Keycloak**
comme fournisseur OAuth2.

**b) e‑Signet (par MOSIP).**
e‑Signet est le **service d'authentification OIDC** de MOSIP, plus léger que la
plateforme complète. Il permet une authentification conforme OpenID Connect
adossée au registre d'identité. C'est l'option « rester dans la famille MOSIP »
sans déployer tout MOSIP.

**c) Autres IAM open source** (selon les besoins) : **Authentik** (moderne,
OIDC/SAML), **Ory** (Kratos/Hydra/Keto, cloud‑native), **Janssen Project**
(ex‑Gluu, FIDO2/UMA), **midPoint** (gouvernance des identités).

### 2.2 Pour l'identité souveraine (DID + Verifiable Credentials)

Ma plateforme génère des DID et des credentials vérifiables. Les solutions open
source réelles sont :

- **walt.id** — boîte à outils SSI open source de bout en bout (émission et
  vérification de credentials, DID, wallet), supportant les standards récents
  (OID4VC, SD‑JWT‑VC).
- **Credo TS** (anciennement **Hyperledger Aries**) — hébergé par
  l'**OpenWallet Foundation**. Point clé : **Credo TS est écrit en TypeScript**,
  donc **directement compatible avec ma stack Node.js**. Il supporte OpenID4VC,
  SD‑JWT‑VC et mDL. (Hyperledger Aries a été archivé en avril 2025, ses
  composants ayant mûri en projets indépendants — signe de maturité.)

### 2.3 Pour l'état civil (contexte guichet unique)

- **OpenCRVS** — système d'enregistrement des faits d'état civil open source,
  reconnu **Digital Public Good**. Il **s'intègre nativement avec MOSIP et
  e‑Signet** (bibliothèque d'intégration prête à l'emploi depuis la v1.8.0,
  middleware `mosip-api` déployable en Docker Compose). Pertinent si je veux
  étendre le guichet à l'enregistrement des naissances/décès.

---

## 3. Analyse : ce qui correspond le mieux à ma plateforme

Ma plateforme est en **Node.js/Express (microservices) + React**, avec une
couche SSI. Je recherche des solutions **réellement déployables** (image Docker,
documentation, communauté) et **interopérables** avec mon code.

| Critère | Keycloak | e‑Signet (MOSIP) | walt.id | Credo TS |
|---------|----------|------------------|---------|----------|
| Rôle | Authentification / IAM | Authentification OIDC | SSI (DID/VC) | SSI (DID/VC) |
| Déploiement | Très simple (Docker) | Moyen | Simple | Bibliothèque (npm) |
| OTP | ✅ natif | ✅ | — | — |
| Biométrie | ✅ WebAuthn/FIDO2 | ✅ (bio MOSIP) | — | — |
| OIDC / OAuth2 | ✅ | ✅ | partiel (OID4VC) | ✅ (OID4VC) |
| Intégration Node.js | ✅ (OIDC) | ✅ (OIDC) | ✅ (API/SDK) | ✅ (TypeScript) |
| Licence | Apache 2.0 | open source (DPG) | open source | open source (OWF) |
| Maturité / communauté | Très forte (CNCF) | MOSIP | Croissante | Forte (OWF/DIF) |

---

## 4. Ma recommandation

Pour rendre ma plateforme **réellement fonctionnelle** tout en restant fidèle à
mon architecture, je recommande la combinaison suivante :

1. **Keycloak** pour remplacer le mock d'authentification.
   - Il fournit **OTP**, **WebAuthn/FIDO2** (biométrie moderne), **OIDC**,
     **gestion des rôles** — exactement les fonctions que mon mock simulait.
   - Mon `auth-service` déléguerait l'authentification à Keycloak (flux OIDC) ;
     mes microservices continueraient de vérifier des **JWT** (émis par
     Keycloak), sans changer leur logique de contrôle de rôle.
   - Argument fort pour la soutenance : **l'écosystème MOSIP/OpenCRVS utilise
     Keycloak** — c'est donc un choix cohérent et « standard de l'industrie ».

2. **walt.id** ou **Credo TS** pour la couche **identité souveraine** (DID +
   credentials vérifiables) que je modélise déjà. **Credo TS** a l'avantage
   d'être en **TypeScript**, donc intégrable directement dans mon backend
   Node.js.

3. **(Optionnel) e‑Signet / MOSIP réel** si l'objectif est de rester
   strictement dans l'écosystème MOSIP : e‑Signet offre l'authentification OIDC
   de MOSIP, plus léger que la plateforme complète.

4. **(Extension) OpenCRVS** si le guichet doit couvrir l'**état civil**
   (naissances, décès), avec son intégration MOSIP native.

En résumé : **Keycloak (authentification) + walt.id/Credo TS (SSI)** constitue
une pile **100 % open source, réellement déployable**, qui remplace mon mock
sans réécrire l'architecture de ma plateforme.

---

## 5. Architecture d'intégration proposée

Voici comment je brancherais Keycloak (+ SSI) sur mon existant, en gardant mes
microservices :

```
   Citoyen / Agent (navigateur)
            │
     Frontend React ──── redirection OIDC ────►  KEYCLOAK
            │                                     (OTP, WebAuthn/FIDO2,
            │  ◄──── jeton (JWT signé par Keycloak) ──── rôles, sessions)
            ▼
      API Gateway ──►  auth-service ──►  (vérifie le JWT Keycloak,
            │                             gère le wallet SSI)
            │                                   │
            ▼                                   ▼
      demandes-service                walt.id / Credo TS
      (métier, inchangé)              (émission DID + Verifiable Credentials)
            │
            ▼
        PostgreSQL (RNPP)
```

**Changements minimes côté code :**
- Le frontend redirige vers Keycloak pour la connexion (flux OIDC), au lieu du
  formulaire OTP maison.
- L'`auth-service` **valide les JWT émis par Keycloak** (au lieu des JWT maison)
  — mon middleware `verifyToken` change juste la clé/URL de vérification.
- La logique **métier (demandes, consentements, PDF) reste inchangée**.
- La génération de **DID/credentials** est déléguée à walt.id/Credo TS.

C'est le même principe que mon mock : j'ai conçu l'authentification de façon
**modulaire**, donc remplacer le fournisseur ne casse pas le reste.

---

## 6. Conclusion

MOSIP étant lui‑même open source mais lourd à déployer, la solution **réellement
fonctionnelle** la plus adaptée à ma plateforme Node.js est **Keycloak** pour
l'authentification (OTP, biométrie via WebAuthn, OIDC, rôles), complétée par
**walt.id** ou **Credo TS** pour l'identité souveraine (DID et credentials
vérifiables). Cette pile est **entièrement open source, déployable via Docker**,
**standard de l'industrie** (Keycloak est même utilisé par l'écosystème
MOSIP/OpenCRVS), et **s'intègre à mon architecture existante** avec des
modifications minimes. Pour rester strictement dans l'écosystème MOSIP,
**e‑Signet** constitue l'alternative d'authentification OIDC, et **OpenCRVS**
peut étendre le guichet à l'état civil.

---

## Sources

- [Keycloak — Open Source IAM](https://www.keycloak.org/)
- [8 open source IAM solutions (Clever Cloud)](https://www.clever.cloud/blog/engineering/2025/11/19/best-open-source-iam/)
- [6 Best Open Source IAM Tools in 2026 (TechRepublic)](https://www.techrepublic.com/article/best-open-source-iam-tools/)
- [awesome-self-sovereign-identity (Animo)](https://github.com/animo/awesome-self-sovereign-identity)
- [Hyperledger Aries / Credo TS — Web of Trust](https://www.weboftrust.org/standard/hyperledger_aries-96)
- [walt.id — SSI toolkit](https://walt.id/)
- [OpenCRVS — Documentation & intégration MOSIP](https://documentation.opencrvs.org/technology/interoperability/national-id/mosip)
- [MOSIP & OpenCRVS interoperability (Biometric Update)](https://www.biometricupdate.com/202603/mosip-opencrvs-develop-age-verification-poc-to-help-prevent-child-marriage)
- [MOSIP e‑Signet / Security & Authentication (MOSIP Docs)](https://docs.mosip.io/)
