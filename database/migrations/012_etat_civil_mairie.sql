-- ═══════════════════════════════════════════════════════════════════
-- L'acte de naissance relève de la MAIRIE, non du ministère de la Justice
--
-- Le catalogue l'avait rangé sous la Justice. Deux raisons de le corriger :
--
--   Le droit. L'état civil est tenu par l'officier de l'état civil de la
--   commune, et c'est lui qui délivre les copies (Code civil de 2019,
--   art. 191 et 200). Le tribunal n'intervient qu'en cas de déclaration
--   tardive, par jugement supplétif (art. 201) — ce qui n'est pas la
--   délivrance d'une copie.
--
--   La cohérence de la plateforme. Depuis que la mairie signe les actes sous
--   sa propre clé, un acte validé par un agent de la Justice aurait porté la
--   signature de la mairie et le nom d'un agent d'un autre ministère. Un
--   agent de la mairie, lui, se voyait refuser la demande : « cette demande
--   ne relève pas de votre ministère ».
--
-- Effet sur les citoyens : le consentement exigé au dépôt devient celui de
-- la MAIRIE. C'est juste — c'est elle qui reçoit désormais les données.
-- ═══════════════════════════════════════════════════════════════════

UPDATE types_services
   SET ministere = 'Mairie'
 WHERE code = 'ACTE_NAISSANCE';
