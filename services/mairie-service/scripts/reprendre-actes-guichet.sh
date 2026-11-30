#!/bin/sh
# ═══════════════════════════════════════════════════════════════════
# Reprise des actes signés par le guichet sous le DID de la mairie
#
# Avant le lot 4, le guichet détenait la clé de la mairie et signait les
# actes de naissance en son nom. Une fois la clé déplacée, c'est la mairie
# qui publie la liste de révocation de ces actes : elle doit donc connaître
# leurs positions, et celles déjà révoquées — sinon elles repasseraient à
# « valide » le jour du changement.
#
# Ne passe d'une base à l'autre que : position, identifiant, type, date
# d'émission, état de révocation. Aucun nom, aucun UIN.
#
# Depuis le lot 5, la base du guichet contient AUSSI les actes que la mairie a
# elle-même signés et transmis — même émetteur, mais position ≥ 65 536, la
# plage de la mairie. Ceux-là ne sont pas repris : elle les connaît déjà, sous
# son propre id, dans sa table des actes délivrés. Seule la plage du guichet
# (< 65 536) relève de ce script.
#
# Rejouable : un acte déjà repris est laissé tel quel.
#
#   sh services/mairie-service/scripts/reprendre-actes-guichet.sh gudustech.com
# ═══════════════════════════════════════════════════════════════════
set -eu
DOMAINE="${1:?usage : reprendre-actes-guichet.sh <domaine du DID>}"
DID="did:web:${DOMAINE}:mairie-conakry"

docker exec guichet_postgres psql -U guichet -d guichet_unique -v ON_ERROR_STOP=1 -c "\
  COPY (SELECT index_statut, id::text, type_vc, date_emission,
               CASE WHEN revoque_le IS NULL THEN 'VALIDE' ELSE 'REVOQUE' END,
               revoque_le,
               CASE WHEN revoque_le IS NULL THEN NULL
                    ELSE COALESCE(motif_revocation, 'révoqué au guichet avant la reprise') END
          FROM verifiable_credentials
         WHERE emetteur_did = '${DID}' AND index_statut IS NOT NULL AND index_statut < 65536
         ORDER BY index_statut) TO STDOUT WITH (FORMAT csv)" \
| docker exec -i mairie_postgres psql -U mairie -d etat_civil_conakry -v ON_ERROR_STOP=1 -c "\
  CREATE TEMP TABLE entree (index_statut int, credential_id text, type_vc text, delivre_le timestamptz,
                            statut text, revoque_le timestamptz, motif_revocation text);
  COPY entree FROM STDIN WITH (FORMAT csv);
  INSERT INTO acte_repris (index_statut, credential_id, type_vc, delivre_le, statut, revoque_le, motif_revocation)
  SELECT * FROM entree ON CONFLICT (index_statut) DO NOTHING;
  SELECT count(*) AS repris, count(*) FILTER (WHERE statut = 'REVOQUE') AS dont_revoques FROM acte_repris;"
