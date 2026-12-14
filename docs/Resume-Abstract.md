# Résumé et Abstract

**Mémoire de fin d'études** — Bahsaikou Abdoul Goudoussy

---

# RÉSUMÉ

Obtenir un acte de naissance, une carte d'identité ou un passeport impose
aujourd'hui au citoyen guinéen des déplacements répétés dans des administrations
qui ne communiquent pas entre elles, et la production de justificatifs que l'État
détient déjà. Deux causes structurelles expliquent cette situation : la
**fragmentation** des fichiers, chaque ministère détenant un morceau de
l'identité sans référentiel partagé, et l'**absence de preuve numérique
vérifiable**, l'identité ne se prouvant que par des documents papier invérifiables
à distance.

Ce mémoire présente la conception et la réalisation d'une plateforme de guichet
unique administratif fondée sur une identité numérique **hybride** : centralisée
dans son ancrage, l'État demeurant seul habilité à attester qui est citoyen, mais
décentralisée dans son usage, le citoyen détenant des preuves cryptographiques
qu'il présente à qui il veut sans repasser par l'administration.

La démarche a procédé en cinq temps : construire à partir d'un service
d'identité simulé, **remplacer** ce simulateur par un registre national à
enrôlement biométrique réel — contrôle de qualité à la capture, déduplication
avec arbitrage humain, filiation —, **confronter** la plateforme aux logiciels
réels de l'écosystème MOSIP, **ouvrir** le guichet à une seconde autorité, la
mairie, enfin **valider** par des tests éprouvant les échecs autant que les
succès.

La plateforme réunit cinq services administratifs dont chacun délivre un
**document cryptographique** : le document que reçoit le citoyen porte
l'attestation signée qui le prouve, et chacun dispose de sa propre position de
révocation, de sorte qu'un permis retiré n'emporte pas un acte de naissance. La
révocation s'appuie sur une liste d'état publiée et signée au format W3C ; elle
est réversible, puisqu'elle ne détruit rien mais publie qu'un document ne vaut
plus. Trois composants MOSIP officiels sont intégrés — e-Signet authentifie, Inji
Web détient, Inji Verify vérifie — auxquels s'ajoute un portefeuille mobile tiers.
La vérification par un tiers contrôle cinq conditions indépendantes : signature,
émetteur reconnu, non-révocation, absence de rejeu, et appartenance de
l'attestation à qui la présente.

L'état civil relevant de la commune et non de l'État, l'acte de naissance est
délivré par une **plateforme distincte, celle de la Mairie de Conakry**, avec sa
base, ses comptes, sa clé de signature et sa propre liste de révocation. Sa base
ne contient aucune personne : l'identité et la filiation sont lues au registre
national, puis n'existent plus que dans l'acte signé. Un agent de l'état civil
instruit, un officier signe, et celui qui a instruit ne peut pas signer. Le
Code civil y est appliqué jusqu'au contrôle de qui peut obtenir l'acte d'autrui
(art. 209), confronté à la filiation inscrite au registre. Le guichet transmet
la demande et vérifie l'acte qu'il reçoit ; il ne signe plus au nom de la
mairie. Les échanges entre les deux autorités sont signés, une clé par sens, et
onze tests d'acceptation, dont la vérification et la révocation par Inji Verify,
valident l'ensemble.

Cette confrontation a révélé douze incompatibilités entre systèmes pourtant
conformes aux mêmes normes, ainsi que **quatre défauts de sécurité réels, dont
trois corrigés** : une signature qui ne couvrait pas les champs qu'elle paraissait
couvrir, invisible à deux vérificateurs indépendants ; une clé privée de l'État
qui se recalculait depuis une graine publiée, ce qui fut établi en la
reconstruisant, puis corrigé par une rotation complète et la réémission des
attestations concernées ; une liste de révocation vérifiée sur sa signature mais
non sur son signataire, défaut apparu en déployant une seconde autorité
émettrice. Le quatrième, laissé ouvert, tient à une connexion biométrique simulée
qui délivre une session sur le seul identifiant national. La seconde autorité en
a révélé d'autres, corrigés à mesure : une copie de portefeuille qui échappait à
la révocation communale, un registre qui ne distinguait pas les droits de ses
postes. Cette confrontation conduit à l'enseignement principal de ce travail : **la conformité à un standard
ne garantit pas l'interopérabilité**.

**Mots-clés :** identité numérique souveraine · MOSIP · guichet unique
administratif · Verifiable Credentials · enrôlement biométrique · état civil ·
OpenID Connect · révocation · interopérabilité · consentement

---

# ABSTRACT

Obtaining a birth certificate, an identity card or a passport currently requires
Guinean citizens to travel repeatedly between administrations that do not
communicate with one another, and to supply documents the State already holds.
Two structural causes underlie this: the **fragmentation** of records, each
ministry holding a fragment of a citizen's identity with no shared reference, and
the **absence of verifiable digital proof**, identity being established only
through paper documents that cannot be checked remotely.

This dissertation presents the design and implementation of a one-stop government
service platform built on a **hybrid** digital identity: centralised in its
anchoring, since only the State may attest who is a citizen, yet decentralised in
its use, as citizens hold cryptographic proofs they may present to any party
without returning to the administration.

The work proceeded in five stages: building against a simulated identity service;
**replacing** that simulator with a national registry performing real biometric
enrolment — quality control at capture, deduplication with human arbitration,
parentage; **confronting** the platform with the actual software of the MOSIP
ecosystem; **opening** the one-stop portal to a second authority, the town hall;
and finally **validating** it through tests that exercise failures as much as
successes.

The platform brings together five administrative services, each of which issues a
**cryptographic document**: what the citizen receives carries the signed
credential that proves it, and each holds its own revocation position, so that a
withdrawn driving licence does not invalidate a birth certificate. Revocation
relies on a published, signed status list in the W3C format; it is reversible,
since it destroys nothing but publishes that a document no longer holds. Three
official MOSIP components are integrated — e-Signet authenticates, Inji Web
holds, Inji Verify verifies — alongside a third-party mobile wallet. Verification
by a relying party checks five independent conditions: signature, recognised
issuer, non-revocation, absence of replay, and that the credential belongs to
whoever presents it.

Since civil registration falls to the municipality rather than the State, birth
certificates are issued by a **separate platform, that of the Conakry town
hall**, with its own database, accounts, signing key and revocation list. Its
database holds no persons: identity and parentage are read from the national
registry and thereafter exist only in the signed certificate. A civil-registry
clerk examines the file, a registrar signs it, and whoever examined a file may
not sign it. The Civil Code is applied down to the rule on who may obtain another
person's certificate (art. 209), checked against the parentage recorded in the
registry. The one-stop portal forwards the request and verifies the certificate
it receives; it no longer signs on the town hall's behalf. Exchanges between the
two authorities are signed, with one key per direction, and eleven acceptance
tests, including verification and revocation by Inji Verify, validate the whole.

This confrontation revealed twelve incompatibilities between systems that all
comply with the same standards, together with **four genuine security defects,
three of them corrected**: a signature that did not cover the fields it appeared
to cover, invisible to two independent verifiers; the State's private key, which
could be recomputed from a published seed — established by reconstructing it,
then corrected through a full key rotation and the reissuance of the affected
credentials; and a revocation list checked for its signature but not for its
signer, a defect that surfaced only once a second issuing authority was deployed.
The fourth, left open, is a simulated biometric login that grants a session on
the strength of the national identifier alone. The second authority exposed
further defects, corrected along the way: a wallet copy that escaped municipal
revocation, and a registry that did not distinguish the rights of its client
stations. This confrontation leads to the
central finding of this work: **compliance with a standard does not guarantee
interoperability**.

**Keywords:** self-sovereign digital identity · MOSIP · one-stop government
portal · verifiable credentials · biometric enrolment · civil registration ·
OpenID Connect · revocation · interoperability · consent

---

# Variante courte (si un format de 150 mots est imposé)

## Résumé

Le citoyen guinéen qui sollicite un acte d'état civil se heurte à des fichiers cloisonnés et à l'absence de preuve d'identité vérifiable à
distance. Ce mémoire présente une plateforme de guichet unique fondée sur une
identité numérique hybride : ancrée dans un registre national à enrôlement
biométrique, mais dont les preuves demeurent entre les mains du citoyen. Chacun des cinq services
délivre un document cryptographique révocable. L'acte de naissance relève d'une seconde autorité, la mairie, qui l'instruit, le fait signer par un officier et vérifie au registre le droit du demandeur. La plateforme a été confrontée aux logiciels de l'écosystème MOSIP — e-Signet, Inji Web, Inji Verify — puis validée par des tests d'échec autant que de réussite. Cette confrontation a mis au jour
douze incompatibilités entre systèmes conformes aux mêmes normes et quatre
défauts de sécurité réels, dont trois corrigés, établissant que la conformité à
un standard ne garantit pas l'interopérabilité.

## Abstract

Guinean citizens seeking civil-status documents face siloed administrative
records and the absence of identity proof verifiable at a distance. This
dissertation presents a one-stop government platform built on a hybrid digital
identity: anchored in a national registry performing biometric enrolment, yet whose proofs remain in the citizen's hands. Each of the five services issues a revocable cryptographic document. Birth
certificates come from a second authority, the town hall, which examines the
request, has a registrar sign it, and checks in the registry who may obtain
another person's certificate. The platform was
confronted with the actual software of the MOSIP ecosystem — e-Signet, Inji Web,
Inji Verify — then validated through tests exercising failures as much as
successes. This confrontation revealed twelve incompatibilities between systems
complying with the same standards, and four genuine security defects, three of
them corrected, establishing that compliance with a standard does not guarantee
interoperability.
