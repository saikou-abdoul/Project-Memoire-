"""Envoi du code à usage unique par courriel.

Le registre envoie lui-même, plutôt que de passer par le service de
notification du guichet. Router le message par la plateforme lui livrerait
l'adresse du citoyen **et** son code — deux choses qu'une autorité
d'authentification n'a aucune raison de partager avec un service tiers,
fût-il celui de l'État.

Sans configuration SMTP, le code est écrit dans le journal du conteneur :
c'est ce qui permet de faire la démonstration sans compte de messagerie.
Dès qu'un serveur est configuré, il cesse de l'être — un secret à usage
unique n'a rien à faire dans un journal qu'on relit.
"""
import os
import smtplib
import ssl
from email.message import EmailMessage

HOTE = os.getenv("SMTP_HOST", "")
PORT = int(os.getenv("SMTP_PORT", "587"))
UTILISATEUR = os.getenv("SMTP_USER", "")
MOT_DE_PASSE = os.getenv("SMTP_PASS", "")
EXPEDITEUR = os.getenv("SMTP_FROM") or UTILISATEUR
DELAI = int(os.getenv("SMTP_TIMEOUT", "12"))


def configure() -> bool:
    return bool(HOTE and UTILISATEUR and MOT_DE_PASSE)


def _corps(code: str, nom: str | None, minutes: int) -> tuple[str, str]:
    salutation = f"Bonjour {nom}," if nom else "Bonjour,"
    texte = f"""{salutation}

Votre code de vérification est : {code}

Il est valable {minutes} minutes et ne peut servir qu'une fois.

Si vous n'avez pas demandé à vous connecter, ignorez ce message : personne
ne peut s'authentifier sans ce code.

Ne le communiquez à personne. Aucun agent ne vous le demandera.

Registre national — République de Guinée
"""
    html = f"""<div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;
     margin:auto;color:#10251d;line-height:1.6">
  <p style="font-size:.72rem;letter-spacing:1.2px;text-transform:uppercase;
     color:#087f58;font-weight:700;margin:0 0 4px">Registre national</p>
  <h2 style="margin:0 0 16px;font-size:1.2rem">Code de vérification</h2>
  <p style="margin:0 0 18px">{salutation}</p>
  <div style="background:linear-gradient(135deg,#0B3D2C,#087F58);border-radius:14px;
       padding:22px;text-align:center;margin-bottom:18px">
    <div style="color:rgba(255,255,255,.7);font-size:.68rem;letter-spacing:1px;
         text-transform:uppercase">Votre code</div>
    <div style="color:#3DDC97;font-family:ui-monospace,Menlo,monospace;font-size:2rem;
         font-weight:800;letter-spacing:.35rem;margin-top:6px">{code}</div>
  </div>
  <p style="margin:0 0 10px">Il est valable <strong>{minutes} minutes</strong>
     et ne peut servir qu'une fois.</p>
  <p style="margin:0 0 10px;color:#71827c;font-size:.88rem">
     Si vous n'avez pas demandé à vous connecter, ignorez ce message :
     personne ne peut s'authentifier sans ce code.</p>
  <p style="margin:0;color:#71827c;font-size:.88rem">
     Ne le communiquez à personne. Aucun agent ne vous le demandera.</p>
  <hr style="border:none;border-top:1px solid #e4ebe7;margin:20px 0">
  <p style="margin:0;color:#71827c;font-size:.78rem">
     Registre national — République de Guinée</p>
</div>"""
    return texte, html


def envoyer_code(destinataire: str, code: str, nom: str | None = None,
                 minutes: int = 5) -> tuple[bool, str | None]:
    """Envoie le code. Rend (envoyé, motif d'échec)."""
    if not configure():
        return False, "SMTP non configuré"
    if not destinataire:
        return False, "Aucune adresse pour ce citoyen"

    texte, html = _corps(code, nom, minutes)
    message = EmailMessage()
    message["Subject"] = f"Code de vérification : {code}"
    message["From"] = f"Registre national <{EXPEDITEUR}>"
    message["To"] = destinataire
    message.set_content(texte)
    message.add_alternative(html, subtype="html")

    try:
        contexte = ssl.create_default_context()
        if PORT == 465:
            with smtplib.SMTP_SSL(HOTE, PORT, timeout=DELAI, context=contexte) as s:
                s.login(UTILISATEUR, MOT_DE_PASSE)
                s.send_message(message)
        else:
            with smtplib.SMTP(HOTE, PORT, timeout=DELAI) as s:
                s.starttls(context=contexte)
                s.login(UTILISATEUR, MOT_DE_PASSE)
                s.send_message(message)
        return True, None
    except Exception as err:                                  # noqa: BLE001
        # Le motif est remonté sans le contenu du message : un échec
        # d'envoi ne doit pas faire fuiter le code dans une trace d'erreur.
        return False, f"{type(err).__name__}: {str(err)[:120]}"
