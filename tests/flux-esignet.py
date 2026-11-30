#!/usr/bin/env python3
"""
Parcours OpenID Connect complet auprès de MOSIP e-Signet, uniquement par appels
d'API — sans navigateur. Chaque étape affiche la requête et la réponse réelles.
"""
import base64, json, secrets, urllib.parse, subprocess, sys, time, urllib.error, urllib.request
import http.cookiejar, hashlib

# e-Signet protège ses points d'entrée par un jeton anti-CSRF : il faut le
# récupérer et le renvoyer, avec le cookie de session, sur chaque écriture.
_bocal   = http.cookiejar.CookieJar()
_ouvreur = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(_bocal))
_csrf    = None

ESIGNET   = "http://localhost:8088/v1/esignet"
CLIENT_ID = "guichet-unique-gn"
REDIRECT  = "http://localhost:4000/#/esignet/callback"
UIN       = "96944662741625"
OTP       = "111111"

def titre(n, t):
    print(f"\n{'═'*72}\nÉTAPE {n} — {t}\n{'═'*72}")

def appel(methode, url, corps=None, entetes=None, brut=False):
    donnees = None
    e = {"Content-Type": "application/json"}
    if entetes: e.update(entetes)
    if corps is not None:
        donnees = corps.encode() if isinstance(corps, str) else json.dumps(corps).encode()
    if _csrf and methode != "GET":
        e["X-XSRF-TOKEN"] = _csrf
    req = urllib.request.Request(url, data=donnees, headers=e, method=methode)
    try:
        with _ouvreur.open(req, timeout=45) as r:
            texte = r.read().decode()
            return r.status, (texte if brut else json.loads(texte))
    except urllib.error.HTTPError as ex:
        texte = ex.read().decode()
        try:    return ex.code, json.loads(texte)
        except: return ex.code, texte

def montrer(etiquette, valeur, limite=700):
    t = json.dumps(valeur, indent=2, ensure_ascii=False) if isinstance(valeur, (dict, list)) else str(valeur)
    print(f"{etiquette} :\n{t[:limite]}{' …' if len(t) > limite else ''}")

def erreurs(rep):
    return (rep or {}).get("errors") or []

 
# ── 1. Le service répond-il ? ────────────────────────────────
titre(1, "Contrôle de disponibilité")
for nom, url in [("e-Signet", f"{ESIGNET}/actuator/health"),
                 ("registre MOSIP", "http://localhost:8082/v1/mock-identity-system/actuator/health")]:
    code, rep = appel("GET", url)
    print(f"  {nom:16} HTTP {code} · statut « {rep.get('status')} »")
# Jeton anti-CSRF, valable pour toute la session
_code, _rep = appel("GET", f"{ESIGNET}/csrf/token")
_csrf = _rep.get("token")
print(f"  jeton anti-CSRF  obtenu ({len(_csrf)} caractères)")

# ── 2. Découverte OIDC ───────────────────────────────────────
titre(2, "Document de découverte OpenID Connect")
code, conf = appel("GET", f"{ESIGNET}/oidc/.well-known/openid-configuration")
print(f"  HTTP {code}")
for c in ("issuer", "authorization_endpoint", "token_endpoint", "userinfo_endpoint", "jwks_uri"):
    print(f"  {c:24} {conf.get(c)}")
print(f"  acr_values_supported     {conf.get('acr_values_supported')}")
print(f"  auth. du client          {conf.get('token_endpoint_auth_methods_supported')}")

# ── 3. Ouverture de la transaction ───────────────────────────
titre(3, "Ouverture de la transaction d'autorisation")
etat, nonce = secrets.token_hex(12), secrets.token_hex(12)
demande = {
    "requestTime": time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime()),
    "request": {
        "clientId": CLIENT_ID, "scope": "openid profile",
        "responseType": "code", "redirectUri": REDIRECT,
        "display": "page", "prompt": "consent", "acrValues": "mosip:idp:acr:generated-code",
        "nonce": nonce, "state": etat,
        "claimsLocales": "en",
        "claims": {"userinfo": {"name": {"essential": True},
                                "phone_number": {"essential": False},
                                "email": {"essential": False}}, "id_token": {}},
    },
}
code, rep = appel("POST", f"{ESIGNET}/authorization/v2/oauth-details", demande)
print(f"  HTTP {code}")
if erreurs(rep): montrer("  erreurs", erreurs(rep)); sys.exit(1)
r = rep["response"]
transaction = r["transactionId"]
print(f"  transactionId      {transaction}")
print(f"  client reconnu     {r.get('clientName')}")
print(f"  logo affiché       {r.get('logoUrl')}")
print(f"  claims essentiels  {r.get('essentialClaims')}")
print(f"  claims facultatifs {r.get('voluntaryClaims')}")

# e-Signet lie chaque appel suivant à cette transaction par une empreinte
# SHA-256 de la réponse ci-dessus, encodée en base64url sans remplissage.
# C'est une protection contre la substitution de transaction.
_serialise = json.dumps(r, separators=(',', ':'), ensure_ascii=False).encode()
empreinte  = base64.urlsafe_b64encode(hashlib.sha256(_serialise).digest()).decode().rstrip('=')
entetes_tx = {"oauth-details-hash": empreinte, "oauth-details-key": transaction}
print(f"  empreinte calculée {empreinte[:24]}…")

# ── 4. Envoi de l'OTP ────────────────────────────────────────
titre(4, "Demande d'un code à usage unique")
code, rep = appel("POST", f"{ESIGNET}/authorization/send-otp", {
    "requestTime": time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime()),
    "request": {"transactionId": transaction, "individualId": UIN,
                "otpChannels": ["email", "phone"]},
}, entetes_tx)
print(f"  HTTP {code}")
if erreurs(rep): montrer("  erreurs", erreurs(rep)); sys.exit(1)
montrer("  réponse", rep["response"])

# ── 5. Authentification ──────────────────────────────────────
titre(5, "Validation de l'OTP")
code, rep = appel("POST", f"{ESIGNET}/authorization/v2/authenticate", {
    "requestTime": time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime()),
    "request": {"transactionId": transaction, "individualId": UIN,
                "challengeList": [{"authFactorType": "OTP", "challenge": OTP, "format": "alpha-numeric"}]},
}, entetes_tx)
print(f"  HTTP {code}")
if erreurs(rep): montrer("  erreurs", erreurs(rep)); sys.exit(1)
montrer("  réponse", rep["response"])

# ── 6. Consentement et code d'autorisation ───────────────────
titre(6, "Consentement du citoyen et délivrance du code")
code, rep = appel("POST", f"{ESIGNET}/authorization/auth-code", {
    "requestTime": time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime()),
    "request": {"transactionId": transaction,
                "acceptedClaims": ["name", "phone_number", "email"],
                "permittedAuthorizeScopes": []},
}, entetes_tx)
print(f"  HTTP {code}")
if erreurs(rep): montrer("  erreurs", erreurs(rep)); sys.exit(1)
autorisation = rep["response"]
code_autor = autorisation["code"]
print(f"  code délivré       {code_autor[:24]}… ({len(code_autor)} caractères)")
print(f"  state renvoyé      {autorisation.get('state')}")
print(f"  identique à l'envoi : {autorisation.get('state') == etat}")

# ── 7. Échange du code contre un jeton ───────────────────────
titre(7, "Échange du code contre un jeton (private_key_jwt)")
# RFC 7523 §3 : l'audience de l'assertion est le point de jeton publié par le
# serveur. La lire dans la découverte plutôt que de la figer évite l'erreur
# invalid_client dès que le déploiement change d'adresse.
AUDIENCE = conf["token_endpoint"]
print(f"  audience lue dans la découverte : {AUDIENCE}")
assertion = subprocess.run(
    ["docker", "exec", "guichet_auth", "node", "-e",
     "const s=require('/app/src/services/esignet.service');"
     "console.log(require('/app/src/services/esignet.service').__proto__ ? '' : '');"
     "process.stdout.write(require('/app/node_modules/jsonwebtoken').sign("
     "{iss:'guichet-unique-gn',sub:'guichet-unique-gn',"
     f"aud:'{AUDIENCE}',"
     "iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+300,"
     "jti:require('crypto').randomUUID()},"
     "require('crypto').createPrivateKey({key:JSON.parse(require('fs')"
     ".readFileSync('/app/esignet/client-private.jwk.json','utf8')),format:'jwk'})"
     ".export({type:'pkcs8',format:'pem'}),{algorithm:'RS256',keyid:'guichet-unique-key-1'}))"],
    capture_output=True, text=True).stdout.strip()
entete = json.loads(base64.urlsafe_b64decode(assertion.split('.')[0] + '=='))
charge = json.loads(base64.urlsafe_b64decode(assertion.split('.')[1] + '=='))
print(f"  assertion signée par la clé privée du client")
print(f"    en-tête  {json.dumps(entete)}")
print(f"    charge   iss={charge['iss']} aud={charge['aud']}")
print(f"             durée de vie {charge['exp']-charge['iat']} s · jti unique")

corps = urllib.parse.urlencode({
    "grant_type": "authorization_code", "code": code_autor,
    "client_id": CLIENT_ID, "redirect_uri": REDIRECT,
    "client_assertion_type": "urn:ietf:params:oauth:client-assertion-type:jwt-bearer",
    "client_assertion": assertion,
})
code, jetons = appel("POST", f"{ESIGNET}/oauth/v2/token", corps,
                     {"Content-Type": "application/x-www-form-urlencoded"})
print(f"  HTTP {code}")
if code != 200: montrer("  réponse", jetons); sys.exit(1)
print(f"  access_token       {jetons['access_token'][:32]}…")
print(f"  token_type         {jetons.get('token_type')} · expire dans {jetons.get('expires_in')} s")
id_charge = json.loads(base64.urlsafe_b64decode(jetons['id_token'].split('.')[1] + '=='))
print(f"  id_token — sub     {id_charge.get('sub')}")
print(f"  id_token — nonce   {id_charge.get('nonce')} · identique à l'envoi : {id_charge.get('nonce')==nonce}")

# ── 8. Identité vérifiée ─────────────────────────────────────
titre(8, "Récupération de l'identité vérifiée (UserInfo)")
code, brut = appel("GET", f"{ESIGNET}/oidc/userinfo",
                   entetes={"Authorization": "Bearer " + jetons["access_token"]}, brut=True)
print(f"  HTTP {code} · réponse signée (JWT)")
identite = json.loads(base64.urlsafe_b64decode(brut.split('.')[1] + '=='))
montrer("  identité", identite)
print(f"\n  L'UIN {UIN} n'apparaît PAS : « sub » est un pseudonyme propre au partenaire.")
print(f"  sub = {identite.get('sub')}")
print(f"\n{'═'*72}\nPARCOURS COMPLET RÉUSSI — 8 étapes, aucun navigateur\n{'═'*72}")
