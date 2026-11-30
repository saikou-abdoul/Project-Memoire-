#!/usr/bin/env python3
# ═══════════════════════════════════════════════════════════════════
# TESTS D'ACCEPTATION — plateforme de la Mairie de Conakry
#
# Les dix tests de l'étude (docs/Etude-Plateforme-Mairie.md, § 14), plus
# un onzième : le poste de la mairie au registre est en consultation seule.
#
# À lancer sur un environnement de DÉMONSTRATION, depuis la racine du dépôt :
#
#   set -a; . ./.env; set +a
#   python3 services/mairie-service/tests/acceptation.py
#
# Ce qu'il lit : les clés de partenariat dans l'environnement
# (CLE_GUICHET_VERS_MAIRIE, CLE_MAIRIE_VERS_GUICHET) — jamais affichées ; les
# comptes de démonstration dans le README de la mairie ; et, par `docker
# exec`, ce qu'il faut pour forger une session de citoyen au guichet.
#
# Ce qu'il fait au passage, et remet en l'état : il arrête le service de
# notifications (aucun courriel réel pendant les tests), relie un instant un
# père à son enfant au registre (test 3), arrête le guichet quelques
# secondes (test 8). Les dossiers créés à la mairie restent : son journal
# est en insertion seule, et c'est voulu.
# ═══════════════════════════════════════════════════════════════════
import base64, copy, hashlib, hmac, json, os, re, subprocess, sys, threading, time, uuid, zlib
import urllib.error, urllib.request
from pathlib import Path

RACINE = Path(__file__).resolve().parents[3]
MAIRIE = 'http://localhost:3006/api/mairie'
GUICHET = 'http://localhost:3002'
PASSERELLE = 'http://localhost:3000'
INJI = 'http://localhost:8080/v1/verify/v2/vc-verification'
PARENT, ENFANT = '93255563559896', '18613724359682'     # jeu de démonstration du registre

CLES = {k: os.environ.get(k, '') for k in ('CLE_GUICHET_VERS_MAIRIE', 'CLE_MAIRIE_VERS_GUICHET')}
if not all(len(v) >= 32 for v in CLES.values()):
    sys.exit('Clés de partenariat absentes de l\'environnement : set -a; . ./.env; set +a')
MDP = dict(re.findall(r'`([\w.]+@conakry\.gov\.gn)` \| `([^`]+)`',
                      (RACINE / 'services/mairie-service/README.md').read_text()))

# ─── Outils ──────────────────────────────────────────────────────────
def sh(*a, entree=None):
    return subprocess.run(list(a), input=entree, capture_output=True, text=True)
def psql(conteneur, user, base, q):
    return sh('docker', 'exec', conteneur, 'psql', '-U', user, '-d', base, '-tAc', q).stdout.strip()
sqlm = lambda q: psql('mairie_postgres', 'mairie', 'etat_civil_conakry', q)
sqlg = lambda q: psql('guichet_postgres', 'guichet', 'guichet_unique', q)
sqlr = lambda q: psql('registre_postgres', 'registre', 'registre_national', q)

def http(url, methode='GET', corps=None, entetes=None, brut=None):
    h = {'Content-Type': 'application/json', **(entetes or {})}
    donnees = brut if brut is not None else (json.dumps(corps).encode() if corps is not None else None)
    r = urllib.request.Request(url, method=methode, headers=h, data=donnees)
    try:
        with urllib.request.urlopen(r, timeout=60) as rep:
            t = rep.read()
            return rep.status, (json.loads(t) if t[:1] in (b'{', b'[') else t)
    except urllib.error.HTTPError as e:
        t = e.read()
        try: return e.code, json.loads(t or b'{}')
        except ValueError: return e.code, {}

def signe(partenaire, cle, methode, chemin, corps=''):
    hz = str(int(time.time()))
    s = 'sha256=' + hmac.new(cle.encode(), f'{hz}\n{methode}\n{chemin}\n{corps}'.encode(), hashlib.sha256).hexdigest()
    return {'X-Partenaire': partenaire, 'X-Horodatage': hz, 'X-Signature': s}

def mairie(chemin, methode='GET', corps=None, jeton=None):
    return http(MAIRIE + chemin, methode, corps, {'Authorization': f'Bearer {jeton}'} if jeton else None)

def session(email):
    c, d = mairie('/auth/login', 'POST', {'email': email, 'password': MDP[email]})
    assert c == 200, (email, c)
    return d['token']

def jeton_guichet(charge):
    return sh('docker', 'exec', 'guichet_auth', 'node', '-e',
              f"console.log(require('jsonwebtoken').sign({json.dumps(charge)},process.env.JWT_SECRET,{{expiresIn:'30m'}}))").stdout.strip()

def attendre(f, delai=60):
    fin = time.time() + delai
    while time.time() < fin:
        v = f()
        if v: return v
        time.sleep(1)
    return f()

VERIF = ("const s=require('/app/src/services/ssi');let t='';process.stdin.on('data',d=>t+=d)"
         ".on('end',async()=>{try{console.log(await s.verifier(JSON.parse(t)))}catch(e){console.log('erreur')}})")
def verifie_mairie(vc):
    return sh('docker', 'exec', '-i', 'mairie_service', 'node', '-e', VERIF, entree=json.dumps(vc)).stdout.strip() == 'true'

def inji(vc):
    c, d = http(INJI, 'POST', {'verifiableCredential': json.dumps(vc)})
    return d if c == 200 else {'http': c}

def bit(liste, p):
    b = liste['credentialSubject']['encodedList']; b = b[1:] if b.startswith('u') else b
    o = zlib.decompress(base64.urlsafe_b64decode(b + '=' * (-len(b) % 4)), 16 + zlib.MAX_WBITS)
    return (o[p // 8] >> (7 - p % 8)) & 1

# ─── Le citoyen, au guichet ──────────────────────────────────────────
CIT = jeton_guichet({'id': sqlg(f"SELECT id FROM citoyens WHERE uin='{PARENT}'"), 'uin': PARENT, 'role': 'CITOYEN'})
SVC = sqlg("SELECT id FROM types_services WHERE code='ACTE_NAISSANCE'")

def deposer_citoyen(meta):
    b = uuid.uuid4().hex
    meta = {'motif': 'TEST ACCEPTATION', 'nb_copies': '1', **meta}
    corps = (f'--{b}\r\nContent-Disposition: form-data; name="type_service_id"\r\n\r\n{SVC}\r\n'
             f'--{b}\r\nContent-Disposition: form-data; name="metadata"\r\n\r\n{json.dumps(meta)}\r\n'
             f'--{b}\r\nContent-Disposition: form-data; name="fichiers"; filename="livret-de-famille.pdf"\r\n'
             f'Content-Type: application/pdf\r\n\r\n').encode() + b'%PDF-1.4\n% piece de test\n%%EOF\n' + f'\r\n--{b}--\r\n'.encode()
    c, d = http(f'{PASSERELLE}/api/demandes/', 'POST', entetes={
        'Authorization': f'Bearer {CIT}', 'Content-Type': f'multipart/form-data; boundary={b}'}, brut=corps)
    assert c == 201, (c, d)
    ref = d['demande']['numero_suivi']
    assert attendre(lambda: sqlm(f"SELECT id FROM dossier WHERE reference_guichet='{ref}'")), 'non transmise'
    return ref, sqlm(f"SELECT id FROM dossier WHERE reference_guichet='{ref}'")

statut_g = lambda ref: sqlg(f"SELECT statut FROM demandes WHERE numero_suivi='{ref}'")
statut_m = lambda did: sqlm(f"SELECT statut FROM dossier WHERE id='{did}'")

def evenement_forge(ref, attestation):
    i = str(uuid.uuid4())
    corps = json.dumps({'id_evenement': i, 'reference_guichet': ref, 'evenement': 'DELIVRE',
                        'emis_le': '2026-01-01T00:00:00Z', 'attestation': attestation})
    chemin = '/api/demandes/partenaires/mairie/evenements'
    return http(GUICHET + chemin, 'POST', entetes={**signe('mairie', CLES['CLE_MAIRIE_VERS_GUICHET'], 'POST', chemin, corps),
                                                   'X-Evenement-Id': i}, brut=corps.encode())

# ─── Le déroulé ──────────────────────────────────────────────────────
RESULTATS = []
def test(numero, intitule):
    def deco(f):
        print(f'\n[{numero}] {intitule}')
        controles = []
        def verif(nom, cond, detail=''):
            controles.append((nom, bool(cond)))
            print(f"   {'OK   ' if cond else 'ÉCHEC'} {nom}" + (f'  — {detail}' if detail != '' else ''))
        try:
            f(verif)
        except Exception as e:   # noqa: BLE001 — un test qui plante est un test échoué, pas un script arrêté
            controles.append((f'exception : {e}', False))
            print(f'   ÉCHEC exception : {e}')
        RESULTATS.append({'numero': numero, 'intitule': intitule,
                          'reussi': all(ok for _, ok in controles) and bool(controles),
                          'controles': [{'nom': n, 'ok': ok} for n, ok in controles]})
        return f
    return deco

sh('docker', 'stop', 'guichet_notifications')
try:
    AG, OF, OF2 = (session(e) for e in ('etatcivil@conakry.gov.gn', 'maire@conakry.gov.gn', 'maire.adjointe@conakry.gov.gn'))
    ETAT = {}

    @test(1, 'Un dossier transmis deux fois ne crée qu\'un dossier')
    def _(verif):
        ref = f'ACCEPT-T1-{uuid.uuid4().hex[:8].upper()}'
        corps = json.dumps({'reference_guichet': ref, 'type_document': 'ActeNaissance', 'uin_demandeur': PARENT,
                            'uin_concerne': PARENT, 'qualite_demandeur': 'INTERESSE', 'nb_copies': 1})
        envoi = lambda: http(MAIRIE + '/dossiers', 'POST', entetes=signe('guichet', CLES['CLE_GUICHET_VERS_MAIRIE'], 'POST', '/api/mairie/dossiers', corps), brut=corps.encode())
        c1, _ = envoi(); c2, d2 = envoi()
        verif('premier dépôt : 201', c1 == 201, c1)
        verif('second dépôt : 200, dossier existant', c2 == 200 and d2.get('deja_recu'), c2)
        res = []
        fils = [threading.Thread(target=lambda: res.append(envoi()[0])) for _ in range(5)]
        [t.start() for t in fils]; [t.join() for t in fils]
        verif('cinq dépôts simultanés : aucun doublon', sqlm(f"SELECT count(*) FROM dossier WHERE reference_guichet='{ref}'") == '1', sorted(res))

    @test(2, 'Un dépôt sans clé de service est refusé')
    def _(verif):
        corps = json.dumps({'reference_guichet': 'ACCEPT-T2-XXXX', 'type_document': 'ActeNaissance'})
        c, _ = http(MAIRIE + '/dossiers', 'POST', brut=corps.encode())
        verif('sans signature : 401', c == 401, c)
        faux = signe('guichet', 'x' * 64, 'POST', '/api/mairie/dossiers', corps)
        c, _ = http(MAIRIE + '/dossiers', 'POST', entetes=faux, brut=corps.encode())
        verif('signé d\'une autre clé : 401', c == 401, c)
        vieux = signe('guichet', CLES['CLE_GUICHET_VERS_MAIRIE'], 'POST', '/api/mairie/dossiers', corps)
        vieux['X-Horodatage'] = str(int(time.time()) - 600)
        c, _ = http(MAIRIE + '/dossiers', 'POST', entetes=vieux, brut=corps.encode())
        verif('signature rejouée dix minutes plus tard : 401', c == 401, c)

    @test(3, 'Un parent dont l\'UIN figure dans la filiation de l\'enfant obtient « confirmé »')
    def _(verif):
        ref, did = deposer_citoyen({'pour_qui': 'Mon enfant', 'uin_concerne': ENFANT})
        ETAT['D1'] = (ref, did)
        id_enfant = sqlr(f"SELECT id FROM etat_civil.individu WHERE uin='{ENFANT}'")
        avant = sqlr(f"SELECT coalesce(numero_identification,'') FROM etat_civil.filiation WHERE individu_id='{id_enfant}' AND role='PERE'")
        sqlr(f"UPDATE etat_civil.filiation SET numero_identification='{PARENT}' WHERE individu_id='{id_enfant}' AND role='PERE'")
        try:
            c, d = mairie(f'/dossiers/{did}/instruire', 'POST', {}, AG)
            k = d['dossier']['controle_209']
            verif('contrôle : CONFIRME, lien « père », 1er degré', k['resultat'] == 'CONFIRME' and k['lien'] == ['PERE'], k['raison'])
            verif('aucun nom dans le contrôle conservé', d['registre']['concerne']['nom'] not in json.dumps(k))
        finally:
            sqlr(f"UPDATE etat_civil.filiation SET numero_identification=NULLIF('{avant}','') WHERE individu_id='{id_enfant}' AND role='PERE'")
        c, _ = mairie(f'/dossiers/{did}/transmettre', 'POST', {}, AG)
        verif('transmis sans justification (lien établi au registre)', c == 200, c)

    @test(4, 'Sans lien au registre : « à vérifier », et pas de signature sans décision de l\'agent')
    def _(verif):
        ref, did = deposer_citoyen({'pour_qui': 'Mon enfant', 'uin_concerne': ENFANT})
        ETAT['D3'] = (ref, did)
        c, d = mairie(f'/dossiers/{did}/instruire', 'POST', {}, AG)
        k = d['dossier']['controle_209']
        verif('contrôle : A_VERIFIER, pièce exigée', k['resultat'] == 'A_VERIFIER' and k.get('piece_exigee'), k['raison'])
        c, _ = mairie(f'/dossiers/{did}/signer', 'POST', {}, OF)
        verif('un officier ne peut pas signer un dossier en instruction : 409', c == 409, c)
        c, _ = mairie(f'/dossiers/{did}/transmettre', 'POST', {}, AG)
        verif('transmettre sans dire ce qui a été vérifié : 422', c == 422, c)

    @test(5, 'Un officier qui a instruit un dossier se voit refuser sa signature')
    def _(verif):
        ref, did = deposer_citoyen({'pour_qui': 'Moi-même'})
        mairie(f'/dossiers/{did}/instruire', 'POST', {}, OF2)
        mairie(f'/dossiers/{did}/transmettre', 'POST', {}, OF2)
        c, d = mairie(f'/dossiers/{did}/signer', 'POST', {}, OF2)
        verif('l\'officier instructeur : 403', c == 403, d.get('message'))
        c, _ = mairie(f'/dossiers/{did}/signer', 'POST', {}, OF)
        verif('un autre officier : 201', c == 201, c)
        verif('la base refuserait de toute façon (établi_par ≠ signé_par)',
              'separation_des_taches' in sh('docker', 'exec', 'mairie_postgres', 'psql', '-U', 'mairie', '-d', 'etat_civil_conakry', '-c',
                  "UPDATE acte_delivre SET signe_par = etabli_par WHERE dossier_id = '" + did + "'").stderr)

    @test(8, 'Guichet arrêté pendant la signature : l\'acte est remis à son retour, une seule fois')
    def _(verif):
        ref, did = ETAT['D1']
        sh('docker', 'stop', 'guichet_demandes')
        try:
            c, d = mairie(f'/dossiers/{did}/signer', 'POST', {}, OF)
            verif('signature pendant l\'arrêt du guichet : 201', c == 201, c)
            ETAT['acte'] = d['acte']
            time.sleep(8)
            # L'acte attend ; il peut attendre DERRIÈRE un événement plus ancien du
            # même dossier, que la file ne laisse pas dépasser — c'est voulu.
            verif('acte non remis tant que le guichet est arrêté, essais en cours', sqlm(
                f"""SELECT ((SELECT envoye_le IS NULL FROM evenement_sortant WHERE dossier_id='{did}' AND type='DELIVRE')
                          AND EXISTS (SELECT 1 FROM evenement_sortant WHERE dossier_id='{did}' AND envoye_le IS NULL AND tentatives > 0))::text""") == 'true')
        finally:
            sh('docker', 'start', 'guichet_demandes')
        verif('guichet revenu : demande VALIDE', attendre(lambda: statut_g(ref) == 'VALIDE', 120), statut_g(ref))
        verif('mairie : DELIVRE', attendre(lambda: statut_m(did) == 'DELIVRE', 30))
        verif('reçu une seule fois', sqlg(f"SELECT count(*) FROM evenement_partenaire_recu WHERE reference='{ref}' AND type='DELIVRE'") == '1')

    @test(6, 'L\'acte porte l\'agent et l\'officier ; les modifier fait échouer la vérification')
    def _(verif):
        vc = ETAT['acte']['vc_jsonld']; s = vc['credentialSubject']
        verif('établi par l\'agent instructeur', s['etabli_par']['nom'] == 'Kouyaté', s['etabli_par'])
        verif('délivré par l\'officier, avec sa fonction', s['delivre_par']['nom'] == 'Soumah' and 'Maire' in s['delivre_par']['qualite'], s['delivre_par'])
        verif('signature valide (vérificateur de la mairie)', verifie_mairie(vc))
        r = inji(vc)
        verif('signature valide (Inji Verify, vérificateur extérieur)', r.get('allChecksSuccessful') is True, r.get('schemaAndSignatureCheck'))
        for champ, valeur in (('etabli_par', {**s['etabli_par'], 'nom': 'Faussaire'}),
                              ('delivre_par', {**s['delivre_par'], 'nom': 'Faussaire'})):
            f = copy.deepcopy(vc); f['credentialSubject'][champ] = valeur
            verif(f'« {champ} » modifié : refusé par la mairie', not verifie_mairie(f))
            verif(f'« {champ} » modifié : refusé par Inji Verify', inji(f).get('allChecksSuccessful') is not True)

    @test(7, 'Le guichet refuse un acte invalide, même porté par un message authentifié')
    def _(verif):
        ref, did = ETAT['D3']
        vrai = ETAT['acte']
        vrai = {'vc_jsonld': vrai['vc_jsonld'], 'index_statut': vrai['index_statut'],
                'vc_jwt': sqlm(f"SELECT vc_jwt FROM acte_delivre WHERE id='{vrai['id']}'")}
        etat = json.loads(sh('docker', 'exec', '-i', 'guichet_auth', 'node', '-e', f"""
const s=require('/app/src/services/ssi.service');const st={json.dumps(vrai['vc_jsonld']['credentialStatus'])};
(async()=>{{const a={{nom:'FAUX',uin:'{ENFANT}'}};
 const ld=await s.emettreDocumentJsonLd({{sujetDid:'did:key:z6Mkfaux',type:'ActeNaissance',attributs:a,statut:st}});
 const j=await s.emettreCredential({{sujetDid:'did:key:z6Mkfaux',type:'ActeNaissance',attributs:a,emetteurWeb:true,statut:st}});
 console.log(JSON.stringify({{vc_jsonld:ld,vc_jwt:j.proof.jwt,index_statut:{vrai['index_statut']}}}));}})()""").stdout.strip().splitlines()[-1])
        c, d = evenement_forge(ref, etat)
        verif('acte signé par une autre clé valide (l\'État) : 422', c == 422 and any('émetteur' in r for r in d.get('raisons', [])), d.get('raisons'))
        faux = copy.deepcopy(vrai); faux['vc_jsonld']['credentialSubject']['nom'] = 'AUTRE'
        c, d = evenement_forge(ref, faux)
        verif('vrai acte, mention modifiée : 422', c == 422 and 'signature JSON-LD invalide' in d.get('raisons', []), d.get('raisons'))
        verif('la demande n\'a pas bougé', statut_g(ref) in ('TRANSMISE', 'EN_COURS'), statut_g(ref))

    @test(9, 'Un acte révoqué par la mairie est refusé par Inji Verify ; la liste de l\'État est inchangée')
    def _(verif):
        a = ETAT['acte']; vc = a['vc_jsonld']
        etat_avant = http(PASSERELLE + '/statut/1')[1]['credentialSubject']['encodedList']
        c, _ = mairie(f"/actes/{a['id']}/revoquer", 'POST', {'motif': 'Test d\'acceptation n° 9'}, OF)
        verif('révoqué par l\'officier', c == 200, c)
        verif('bit levé dans la liste de la mairie', bit(http(PASSERELLE + '/mairie/statut/1')[1], int(a['index_statut'])) == 1)
        r = inji(vc)
        verif('Inji Verify : révocation constatée', r.get('allChecksSuccessful') is False
              and any(s.get('valid') is False for s in r.get('statusCheck', [])), r.get('statusCheck'))
        verif('liste de l\'État inchangée', http(PASSERELLE + '/statut/1')[1]['credentialSubject']['encodedList'] == etat_avant)
        mairie(f"/actes/{a['id']}/revoquer", 'DELETE', {'motif': 'Fin du test d\'acceptation n° 9'}, OF)
        verif('rétabli : Inji Verify l\'accepte de nouveau', inji(vc).get('allChecksSuccessful') is True)

    @test(10, 'Le service d\'authentification du guichet ne peut plus signer au nom de la mairie')
    def _(verif):
        verif('clé absente de son environnement', sh('docker', 'exec', 'guichet_auth', 'sh', '-c', 'test -z "$SSI_MAIRIE_CLE" && echo vide').stdout.strip() == 'vide')
        r = sh('docker', 'exec', '-i', 'guichet_auth', 'node', '-e', """
const s=require('/app/src/services/ssi.service');(async()=>{let n=0;
for (const f of [()=>s.cleAutorite('MAIRIE'),
  ()=>s.emettreDocumentJsonLd({sujetDid:'did:key:x',type:'ActeNaissance',attributs:{nom:'X'},autorite:'MAIRIE'}),
  ()=>s.emettreCredential({sujetDid:'did:key:x',type:'ActeNaissance',attributs:{nom:'X'},autorite:'MAIRIE',emetteurWeb:true}),
  ()=>s.emettreListeStatut({base:'http://x',sujet:{},autorite:'MAIRIE'})]) { try { await f(); } catch { n++; } }
console.log(n);})()""").stdout.strip()
        verif('les quatre chemins de signature refusent', r.splitlines()[-1] == '4' if r else False, r)
        r = sh('docker', 'exec', 'guichet_auth', 'sh', '-c',
               'wget -qO- --header="Content-Type: application/json" --header="x-service-secret: $SERVICE_SECRET" '
               f'--post-data=\'{{"uin":"{PARENT}","code_service":"ACTE_NAISSANCE","numero_suivi":"TEST"}}\' '
               'http://localhost:3001/api/auth/interne/documents 2>&1; echo').stdout
        verif('émission d\'un acte par le guichet : 409', '409' in r)

    @test(11, 'Le poste de la mairie au registre est en consultation seule')
    def _(verif):
        verif('droits du poste : CONSULTATION', sqlr("SELECT droits FROM registre.poste WHERE identifiant='service-mairie-conakry'") == 'CONSULTATION')
        journal = sqlr("SELECT count(*) FROM biometrie.journal WHERE acteur='service-mairie-conakry' AND operation <> 'CONSULTATION_IDENTITE' AND operation <> 'SESSION_OUVERTE'")
        verif('aucune autre opération que des consultations au journal du registre', journal == '0', journal)
finally:
    sh('docker', 'start', 'guichet_notifications')
    sh('docker', 'start', 'guichet_demandes')

reussis = sum(r['reussi'] for r in RESULTATS)
print(f'\n{reussis}/{len(RESULTATS)} tests d\'acceptation réussis')
sortie = os.environ.get('ACCEPTATION_RESULTATS')
if sortie:
    Path(sortie).write_text(json.dumps({'date': time.strftime('%Y-%m-%d %H:%M:%S'), 'resultats': sorted(RESULTATS, key=lambda r: r['numero'])},
                                       ensure_ascii=False, indent=2))
sys.exit(0 if reussis == len(RESULTATS) else 1)
