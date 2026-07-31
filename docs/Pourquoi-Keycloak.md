# Pourquoi Keycloak ? — Argumentaire de soutenance

Justification du choix de **Keycloak** comme solution d'authentification open
source pour le Guichet Unique, en remplacement du mock MOSIP.

## Réponse en une phrase
J'ai choisi Keycloak parce que c'est la solution d'authentification open source
la plus mature et la plus répandue, qu'elle couvre nativement tous mes besoins
(OTP, biométrie, OIDC, rôles), et qu'elle est déjà utilisée par l'écosystème
MOSIP/OpenCRVS — c'est donc le choix cohérent, interopérable et sans coût de
licence.

## Les six arguments

1. **Elle couvre exactement ce que mon mock simulait — en natif :** OTP (TOTP),
   biométrie moderne (WebAuthn/FIDO2), OIDC / OAuth 2.0 / SAML, MFA, SSO, gestion
   fine des rôles, fédération LDAP/AD. Rien à réinventer.
2. **Cohérence avec MOSIP (l'argument le plus fort) :** l'écosystème MOSIP et
   OpenCRVS utilise lui-même Keycloak comme fournisseur OAuth2. C'est donc rester
   dans la même famille technologique, interopérable avec un futur vrai MOSIP.
3. **Open source, souverain, sans coût :** licence Apache 2.0, code auditable,
   aucune redevance — cohérent avec l'esprit « identité souveraine » (l'État
   garde la maîtrise).
4. **Maturité et pérennité :** projet CNCF, soutenu par Red Hat, communauté
   immense, documentation riche, correctifs de sécurité réguliers.
5. **Bonne pratique d'architecture — séparation des responsabilités :** je
   délègue l'authentification à un composant spécialisé et éprouvé plutôt que de
   gérer moi-même la sécurité ; mes microservices restent focalisés sur le métier.
6. **Intégration simple et réversible :** une image Docker, standard OIDC → mes
   services vérifient un JWT RS256 via JWKS ; changement minimal, et un drapeau
   `AUTH_PROVIDER` permet de basculer sans casser l'existant.

## Comparaison avec les alternatives

| « Pourquoi pas… » | Réponse |
|-------------------|---------|
| …le faire moi-même ? | La sécurité de l'authentification ne se réinvente pas ; je m'appuie sur des experts. |
| …Ory / Authentik ? | Keycloak est plus clé en main (console d'admin complète) et a une communauté bien plus large. |
| …le vrai MOSIP directement ? | Trop lourd pour le périmètre ; Keycloak est justement le composant d'auth que MOSIP utilise — un pas cohérent vers lui. |
| …un service cloud (Auth0…) ? | Propriétaire et payant → contraire à la souveraineté des données nationales. |

## Phrase de conclusion
Keycloak me permet de passer d'une authentification simulée à une
authentification réelle, standard et souveraine, sans réécrire mon architecture —
et c'est la brique que l'écosystème MOSIP lui-même a retenue.
