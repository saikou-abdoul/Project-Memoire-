"""Façade e-Signet — se substituer au simulateur d'identité de MOSIP.

Étape 6 de l'étude. Le contrat a été établi par croisement de trois
sources : les variables du conteneur e-Signet, les chemins extraits du
greffon `esignet-mock-plugin.jar`, et le code source public du dépôt
`mosip/esignet-mock-services`.

Trois points appellent une attention particulière.

**Le pseudonyme sectoriel** doit être calculé exactement comme le fait le
simulateur, sans quoi les correspondances déjà enregistrées côté guichet
seraient rompues. La formule vient du code source :

    psut = base64( SHA3-256( individualId ‖ relyingPartyId ) )

C'est un hachage pur — aucune clé, aucun sel, aucun état serveur. C'est ce
qui explique qu'un pseudonyme survive à une reconstruction complète du
registre, propriété mesurée puis confirmée par lecture du code.

**Les attributs sont renvoyés dans un jeton signé**, un JWS ordinaire et
non une enveloppe propriétaire. Le chiffrement en JWE n'intervient que si
l'appelant réclame ce type de réponse.

**La clé de signature vit en base**, non dans le conteneur : le certificat
publié doit rester stable d'un redémarrage à l'autre.
"""
import base64
import datetime as dt
import hashlib
import json
import random
import secrets
import uuid

import jwt
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import NameOID

import courriel
import db

REFERENCE_CLE = "registre-national"
DUREE_OTP = dt.timedelta(minutes=5)
DUREE_JETON = dt.timedelta(minutes=5)
TENTATIVES_MAX = 3


# ─── Enveloppe de réponse ──────────────────────────────────────────

def envelopper(reponse=None, erreurs=None) -> dict:
    """Le format que MOSIP attend : responseTime, response, errors."""
    return {
        "responseTime": dt.datetime.now(dt.timezone.utc)
                          .strftime("%Y-%m-%dT%H:%M:%S.") +
                        f"{dt.datetime.now(dt.timezone.utc).microsecond // 1000:03d}Z",
        "response": reponse,
        "errors": erreurs or [],
    }


def erreur(code: str, message: str) -> dict:
    return envelopper(None, [{"errorCode": code, "errorMessage": message}])


# ─── Pseudonyme sectoriel ──────────────────────────────────────────

def pseudonyme(individual_id: str, relying_party: str) -> str:
    """base64( SHA3-256( individualId ‖ relyingPartyId ) ).

    La concaténation est directe, sans séparateur : le format du code
    source est « %s%s ». Un séparateur produirait un pseudonyme différent
    et romprait toutes les correspondances existantes.
    """
    empreinte = hashlib.sha3_256(f"{individual_id}{relying_party}".encode()).digest()
    return base64.urlsafe_b64encode(empreinte).decode().rstrip("=")


def _jeton_aleatoire() -> str:
    empreinte = hashlib.sha3_256(str(uuid.uuid4()).encode()).digest()
    return base64.urlsafe_b64encode(empreinte).decode().rstrip("=")


# ─── Clé de signature ──────────────────────────────────────────────

def _creer_cle() -> dict:
    cle = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    sujet = x509.Name([
        x509.NameAttribute(NameOID.COUNTRY_NAME, "GN"),
        x509.NameAttribute(NameOID.ORGANIZATION_NAME, "Registre National"),
        x509.NameAttribute(NameOID.COMMON_NAME, "registre-national"),
    ])
    maintenant = dt.datetime.now(dt.timezone.utc)
    cert = (x509.CertificateBuilder()
            .subject_name(sujet).issuer_name(sujet)
            .public_key(cle.public_key())
            .serial_number(x509.random_serial_number())
            .not_valid_before(maintenant - dt.timedelta(minutes=5))
            .not_valid_after(maintenant + dt.timedelta(days=365))
            .sign(cle, hashes.SHA256()))

    prive = cle.private_bytes(
        serialization.Encoding.PEM,
        serialization.PrivateFormat.PKCS8,
        serialization.NoEncryption()).decode()
    public = cert.public_bytes(serialization.Encoding.PEM).decode()

    db.interroger(
        """INSERT INTO esignet.cle_signature (reference, cle_privee_pem, certificat_pem, expire_le)
           VALUES (%s, %s, %s, %s) ON CONFLICT (reference) DO NOTHING""",
        (REFERENCE_CLE, prive, public, maintenant + dt.timedelta(days=365)))
    return {"cle_privee_pem": prive, "certificat_pem": public, "algorithme": "RS256"}


def cle_active() -> dict:
    ligne = db.une_ligne(
        "SELECT * FROM esignet.cle_signature WHERE reference = %s AND actif",
        (REFERENCE_CLE,))
    return ligne if ligne else _creer_cle()


def certificats() -> dict:
    """Le contenu de /keys.json — même forme que celle du simulateur."""
    cle = cle_active()
    return {"allCertificates": [{
        "keyId": REFERENCE_CLE,
        "certificateData": cle["certificat_pem"],
        "expiryAt": None,
        "issuedAt": None,
    }]}


def signer(charge: dict) -> str:
    """Signe les attributs en JWS. C'est ce que kyc-exchange renvoie."""
    cle = cle_active()
    return jwt.encode(charge, cle["cle_privee_pem"], algorithm="RS256")


# ─── Code à usage unique ───────────────────────────────────────────

def _masquer_courriel(valeur: str | None) -> str | None:
    if not valeur or "@" not in valeur:
        return None
    tete, domaine = valeur.split("@", 1)
    return f"{tete[:2]}{'*' * max(1, len(tete) - 2)}@{domaine}"


def _masquer_telephone(valeur: str | None) -> str | None:
    if not valeur:
        return None
    return f"{'*' * max(0, len(valeur) - 4)}{valeur[-4:]}"


def envoyer_code(transaction_id: str, individual_id: str, canaux: list) -> dict | None:
    """Émet un code, l'envoie, et rend les coordonnées masquées.

    L'appelant apprend qu'un message est parti et vers quoi, sans jamais
    voir l'adresse complète ni le code.
    """
    individu = db.une_ligne(
        """SELECT uin, nom, prenom, email, telephone FROM etat_civil.individu
           WHERE uin = %s AND statut = 'ENROLE'""", (individual_id,))
    if not individu:
        return None

    code = f"{random.randint(0, 999999):06d}"
    db.interroger(
        """INSERT INTO esignet.code_usage_unique
             (transaction_id, individual_id, code, canaux, expire_le)
           VALUES (%s, %s, %s, %s, NOW() + %s)""",
        (transaction_id, individual_id, code, json.dumps(canaux), DUREE_OTP))

    minutes = int(DUREE_OTP.total_seconds() // 60)
    envoye, motif = courriel.envoyer_code(
        individu["email"], code,
        f"{individu['prenom']} {individu['nom']}".strip(), minutes)

    if envoye:
        print(f"[registre] code envoyé à {_masquer_courriel(individu['email'])}",
              flush=True)
    else:
        # Repli de démonstration : sans serveur de messagerie, le code est
        # écrit dans le journal, faute de quoi le parcours serait
        # infaisable. Dès qu'un envoi réussit, il cesse de l'être — un
        # secret à usage unique n'a rien à faire dans un journal.
        print(f"[registre] envoi impossible ({motif}) — code pour "
              f"{individual_id} : {code}", flush=True)

    db.journaliser("OTP_EMIS", None,
                   {"individual_id": individual_id, "canaux": canaux,
                    "envoye": envoye, "motif": motif})

    return {"transactionId": transaction_id,
            "maskedEmail": _masquer_courriel(individu["email"]),
            "maskedMobile": _masquer_telephone(individu["telephone"])}


def verifier_code(transaction_id: str, individual_id: str, code: str) -> bool:
    ligne = db.une_ligne(
        """SELECT id, code, tentatives FROM esignet.code_usage_unique
           WHERE transaction_id = %s AND individual_id = %s
             AND NOT consomme AND expire_le > NOW()
           ORDER BY created_at DESC LIMIT 1""", (transaction_id, individual_id))
    if not ligne:
        return False
    if ligne["tentatives"] >= TENTATIVES_MAX:
        return False
    if not secrets.compare_digest(str(ligne["code"]), str(code or "")):
        db.interroger(
            "UPDATE esignet.code_usage_unique SET tentatives = tentatives + 1 WHERE id = %s",
            (ligne["id"],))
        return False
    db.interroger(
        "UPDATE esignet.code_usage_unique SET consomme = TRUE WHERE id = %s",
        (ligne["id"],))
    return True


# ─── Authentification et échange ───────────────────────────────────

def authentifier(relying_party: str, client_id: str, demande: dict) -> dict | None:
    """Vérifie le facteur présenté, puis délivre un jeton d'échange."""
    individual_id = demande.get("individualId")
    transaction_id = demande.get("transactionId")
    if not individual_id or not transaction_id:
        return None

    individu = db.une_ligne(
        "SELECT uin FROM etat_civil.individu WHERE uin = %s AND statut = 'ENROLE'",
        (individual_id,))
    if not individu:
        return None
    if not verifier_code(transaction_id, individual_id, demande.get("otp")):
        return None

    psut = pseudonyme(individual_id, relying_party)
    jeton = _jeton_aleatoire()
    db.interroger(
        """INSERT INTO esignet.jeton_kyc
             (kyc_token, psut, transaction_id, individual_id, relying_party,
              client_id, expire_le)
           VALUES (%s, %s, %s, %s, %s, %s, NOW() + %s)""",
        (jeton, psut, transaction_id, individual_id, relying_party,
         client_id, DUREE_JETON))
    db.journaliser("KYC_AUTH", None,
                   {"individual_id": individual_id, "relying_party": relying_party})

    return {"authStatus": True, "kycToken": jeton,
            "partnerSpecificUserToken": psut, "claimMetadata": {}}


def _attributs(individu: dict, acceptes: list | None) -> dict:
    """Construit les attributs, en ne livrant que ceux qui sont demandés.

    C'est la minimisation appliquée au registre : il ne renvoie pas tout
    ce qu'il sait, seulement ce que le service a réclamé.
    """
    complet = {
        "name": f"{individu['prenom']} {individu['nom']}".strip(),
        "given_name": individu["prenom"],
        "family_name": individu["nom"],
        "birthdate": individu["date_naissance"].isoformat()
                     if individu.get("date_naissance") else None,
        "gender": {"M": "Male", "F": "Female"}.get(individu.get("sexe")),
        "email": individu.get("email"),
        "phone_number": individu.get("telephone"),
        "address": individu.get("lieu_naissance"),
    }
    complet = {k: v for k, v in complet.items() if v is not None}
    if not acceptes:
        return complet
    return {k: v for k, v in complet.items() if k in acceptes}


def echanger(relying_party: str, client_id: str, demande: dict) -> dict | None:
    """Échange le jeton contre les attributs, signés."""
    jeton = db.une_ligne(
        """SELECT * FROM esignet.jeton_kyc
           WHERE kyc_token = %s AND NOT consomme AND expire_le > NOW()""",
        (demande.get("kycToken"),))
    if not jeton:
        return None
    # Le jeton est lié à sa transaction : le présenter dans un autre
    # contexte ne doit pas fonctionner.
    if demande.get("transactionId") and demande["transactionId"] != jeton["transaction_id"]:
        return None
    if demande.get("individualId") and demande["individualId"] != jeton["individual_id"]:
        return None

    individu = db.une_ligne(
        """SELECT nom, prenom, date_naissance, sexe, email, telephone, lieu_naissance
           FROM etat_civil.individu WHERE uin = %s""", (jeton["individual_id"],))
    if not individu:
        return None

    db.interroger("UPDATE esignet.jeton_kyc SET consomme = TRUE WHERE id = %s",
                  (jeton["id"],))

    acceptes = demande.get("acceptedClaims") or list(
        (demande.get("acceptedClaimDetail") or {}).keys())
    charge = _attributs(individu, acceptes)
    charge["sub"] = jeton["psut"]

    db.journaliser("KYC_EXCHANGE", None,
                   {"individual_id": jeton["individual_id"],
                    "attributs": sorted(charge.keys()),
                    "relying_party": relying_party})

    return {"kyc": signer(charge)}
