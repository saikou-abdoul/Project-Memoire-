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

La démarche a procédé en trois temps : construire à partir d'un service
d'identité simulé, puis **confronter** la plateforme aux logiciels réels de
l'écosystème MOSIP, enfin **valider** par des tests d'interfaces de programmation
éprouvant les échecs autant que les succès.

La plateforme réunit cinq services administratifs, quatre parcours
d'authentification, un consentement à trois niveaux de granularité et une
traçabilité consultable par le citoyen. Trois composants MOSIP officiels y sont
intégrés : e-Signet authentifie, Inji Verify vérifie, Inji Web détient.

Cette confrontation a révélé neuf incompatibilités entre systèmes pourtant
conformes aux mêmes normes, ainsi qu'une faille de sécurité invisible à deux
vérificateurs indépendants. Elle conduit à l'enseignement principal de ce
travail : **la conformité à un standard ne garantit pas l'interopérabilité**.

**Mots-clés :** identité numérique souveraine · MOSIP · guichet unique
administratif · Verifiable Credentials · OpenID Connect · interopérabilité ·
consentement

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

The work proceeded in three stages: building against a simulated identity
service, then **confronting** the platform with the actual software of the MOSIP
ecosystem, and finally **validating** it through programming-interface tests that
exercise failures as much as successes.

The platform brings together five administrative services, four authentication
paths, consent at three levels of granularity, and an access log available to the
citizen. Three official MOSIP components are integrated: e-Signet authenticates,
Inji Verify verifies, Inji Web holds.

This confrontation revealed nine incompatibilities between systems that all
comply with the same standards, together with a security flaw invisible to two
independent verifiers. It leads to the central finding of this work: **compliance
with a standard does not guarantee interoperability**.

**Keywords:** self-sovereign digital identity · MOSIP · one-stop government
portal · verifiable credentials · OpenID Connect · interoperability · consent

---

# Variante courte (si un format de 150 mots est imposé)

## Résumé

Le citoyen guinéen qui sollicite un acte d'état civil se heurte à des fichiers
administratifs cloisonnés et à l'absence de preuve d'identité vérifiable à
distance. Ce mémoire présente une plateforme de guichet unique fondée sur une
identité numérique hybride : ancrée dans un registre national via MOSIP, mais
dont les preuves — identifiants décentralisés et Verifiable Credentials —
demeurent entre les mains du citoyen. Après une première réalisation adossée à un
service d'identité simulé, la plateforme a été confrontée aux logiciels réels de
l'écosystème MOSIP, puis validée par des tests éprouvant les échecs autant que
les succès. Trois composants officiels y sont intégrés : e-Signet, Inji Verify et
Inji Web. Cette confrontation a mis au jour neuf incompatibilités entre systèmes
conformes aux mêmes normes et une faille de sécurité que deux vérificateurs
indépendants ne détectaient pas — établissant que la conformité à un standard ne
garantit pas l'interopérabilité.

## Abstract

Guinean citizens seeking civil-status documents face siloed administrative
records and the absence of identity proof verifiable at a distance. This
dissertation presents a one-stop government platform built on a hybrid digital
identity: anchored in a national registry through MOSIP, yet whose proofs —
decentralised identifiers and verifiable credentials — remain in the citizen's
hands. Following an initial implementation against a simulated identity service,
the platform was confronted with the actual software of the MOSIP ecosystem, then
validated through tests exercising failures as much as successes. Three official
components are integrated: e-Signet, Inji Verify and Inji Web. This confrontation
revealed nine incompatibilities between systems complying with the same
standards, and a security flaw that two independent verifiers failed to detect —
establishing that compliance with a standard does not guarantee interoperability.
