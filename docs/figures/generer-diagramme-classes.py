#!/usr/bin/env python3
"""Diagramme de classes du Guichet Unique — généré depuis le schéma réel.

Source : information_schema et pg_constraint des deux bases en service
(guichet_unique et registre_national), relevés le 22/09/2026.

Règles suivies :
  - aucune clé étrangère parmi les attributs : ce sont les associations ;
  - composition (losange plein) seulement là où la base supprime en cascade ;
  - un lien SANS clé étrangère (entre deux bases, ou porté par un JSON) est
    dessiné en pointillé, et dit pourquoi.
"""
import itertools
from xml.sax.saxutils import escape

SORTIE = "/Users/bahsaikouabdoulgoudoussy/Desktop/guichet-unique/docs/Diagramme-Classes-Guichet-Unique.drawio"

LIGNE = 14          # hauteur d'une ligne de texte (police 11)
PAD = 8

COUL = {
    "guichet":  ("#DCE4F7", "#1F3A8A", "#0F1B3D"),
    "doc":      ("#E8EDF9", "#1F3A8A", "#0F1B3D"),
    "ssi":      ("#EDE4F7", "#5B2A8A", "#2E1450"),
    "registre": ("#E4F4EC", "#0F7A55", "#0B4F38"),
    "bio":      ("#EAF6EF", "#0F7A55", "#0B4F38"),
    "esignet":  ("#FBECEC", "#C62C3A", "#7A1720"),
    "redis":    ("#FBF1E0", "#8A550C", "#5B3A05"),
    "enum":     ("#F3F4F7", "#5B6478", "#333B4D"),
}

_ids = itertools.count(1)


def nid(p="c"):
    return f"{p}{next(_ids)}"


def esc(s):
    return escape(s, {'"': "&quot;"})


class Page:
    def __init__(self, nom, largeur, hauteur):
        self.nom, self.l, self.h = nom, largeur, hauteur
        self.cells = []
        self.boites = {}

    # ── cadres ──────────────────────────────────────────────
    def cadre(self, x, y, w, h, titre, couleur):
        self.cells.append(
            f'<mxCell id="{nid("z")}" value="{esc(titre)}" style="shape=folder;tabWidth=260;tabHeight=26;tabPosition=left;'
            f'html=1;whiteSpace=wrap;fillColor=none;strokeColor={couleur};fontColor={couleur};fontSize=13;fontStyle=1;'
            f'verticalAlign=top;align=left;spacingLeft=10;spacingTop=2;dashed=1;dashPattern=6 4;" vertex="1" parent="1">'
            f'<mxGeometry x="{x}" y="{y}" width="{w}" height="{h}" as="geometry" /></mxCell>')

    def texte(self, x, y, w, h, html, taille=11, couleur="#3A4256", gras=False):
        self.cells.append(
            f'<mxCell id="{nid("t")}" value="{esc(html)}" style="text;html=1;whiteSpace=wrap;align=left;verticalAlign=top;'
            f'fontSize={taille};fontColor={couleur};{"fontStyle=1;" if gras else ""}" vertex="1" parent="1">'
            f'<mxGeometry x="{x}" y="{y}" width="{w}" height="{h}" as="geometry" /></mxCell>')

    def note(self, x, y, w, h, html):
        self.cells.append(
            f'<mxCell id="{nid("n")}" value="{esc(html)}" style="shape=note;size=14;html=1;whiteSpace=wrap;align=left;'
            f'verticalAlign=top;spacingLeft=8;spacingTop=4;fontSize=11;fillColor=#FFF8E1;strokeColor=#8A550C;fontColor=#5B3A05;" '
            f'vertex="1" parent="1"><mxGeometry x="{x}" y="{y}" width="{w}" height="{h}" as="geometry" /></mxCell>')

    # ── classes ─────────────────────────────────────────────
    def classe(self, cle, x, y, nom, attrs, ops=(), famille="guichet", stereo=None, w=340, enum=False):
        fill, stroke, font = COUL[famille]
        entete = 26 if not stereo else 40
        titre = (f"<i style='font-weight:normal;font-size:10px'>«{stereo}»</i><br>" if stereo else "") + nom
        pid = nid("k")
        # Un attribut qui se replie sur deux lignes occupe deux lignes :
        # l'ignorer rognait la dernière ligne du compartiment.
        lignes = lambda l: sum(1 + t.count('<br>') for t in l)
        h_attr = LIGNE * max(lignes(attrs), 1) + PAD
        h_ops = (LIGNE * lignes(ops) + PAD) if ops else 10
        sep = 8
        total = entete + h_attr + (0 if enum else sep + h_ops)
        self.cells.append(
            f'<mxCell id="{pid}" value="{esc(titre)}" style="swimlane;fontStyle=1;align=center;verticalAlign=top;'
            f'childLayout=stackLayout;horizontal=1;startSize={entete};horizontalStack=0;resizeParent=1;resizeParentMax=0;'
            f'resizeLast=0;collapsible=0;marginBottom=0;html=1;whiteSpace=wrap;fontSize=12;fillColor={fill};'
            f'strokeColor={stroke};fontColor={font};swimlaneFillColor=#FFFFFF;" vertex="1" parent="1">'
            f'<mxGeometry x="{x}" y="{y}" width="{w}" height="{total}" as="geometry" /></mxCell>')
        style_txt = ('text;strokeColor=none;fillColor=none;align=left;verticalAlign=top;spacingLeft=6;spacingRight=4;'
                     'overflow=hidden;rotatable=0;points=[[0,0.5],[1,0.5]];portConstraint=eastwest;whiteSpace=wrap;'
                     'html=1;fontSize=11;fontFamily=Helvetica;fontColor=#1A1F36;')
        yy = entete
        self.cells.append(
            f'<mxCell id="{nid("a")}" value="{esc("<br>".join(attrs) or "&nbsp;")}" style="{style_txt}" vertex="1" parent="{pid}">'
            f'<mxGeometry y="{yy}" width="{w}" height="{h_attr}" as="geometry" /></mxCell>')
        yy += h_attr
        if not enum:
            self.cells.append(
                f'<mxCell id="{nid("s")}" value="" style="line;strokeWidth=1;fillColor=none;align=left;verticalAlign=middle;'
                f'spacingTop=-1;spacingLeft=3;spacingRight=3;rotatable=0;labelPosition=right;points=[];portConstraint=eastwest;'
                f'strokeColor={stroke};" vertex="1" parent="{pid}"><mxGeometry y="{yy}" width="{w}" height="{sep}" as="geometry" /></mxCell>')
            yy += sep
            self.cells.append(
                f'<mxCell id="{nid("o")}" value="{esc("<br>".join(ops))}" style="{style_txt}" vertex="1" parent="{pid}">'
                f'<mxGeometry y="{yy}" width="{w}" height="{h_ops}" as="geometry" /></mxCell>')
        self.boites[cle] = (pid, x, y, w, total)
        return total

    def enum(self, cle, x, y, nom, litteraux, w=200):
        return self.classe(cle, x, y, nom, litteraux, famille="enum", stereo="enumeration", w=w, enum=True)

    # ── liens ───────────────────────────────────────────────
    def lien(self, a, b, m_a="", m_b="", nom="", genre="assoc", points=(), couleur="#3A4256",
             pos_nom=0.0, dy_nom=-12):
        """genre : assoc | nav (flèche vers b) | compo (losange sur a) | dep (pointillé, flèche vers b)
                 | logique (pointillé, sans flèche)"""
        sa, sb = self.boites[a][0], self.boites[b][0]
        st = f"html=1;rounded=0;fontSize=11;strokeColor={couleur};fontColor={couleur};endSize=10;"
        if genre == "compo":
            st += "startArrow=diamondThin;startFill=1;startSize=18;endArrow=none;"
        elif genre == "nav":
            st += "endArrow=open;endFill=0;startArrow=none;"
        elif genre == "dep":
            st += "dashed=1;endArrow=open;endFill=0;startArrow=none;"
        elif genre == "logique":
            st += "dashed=1;dashPattern=8 5;endArrow=none;startArrow=none;strokeWidth=1.5;"
        else:
            st += "endArrow=none;startArrow=none;"
        eid = nid("e")
        pts = "".join(f'<mxPoint x="{px}" y="{py}" />' for px, py in points)
        tableau = '<Array as="points">' + pts + '</Array>' if pts else ''
        geo = '<mxGeometry relative="1" as="geometry">' + tableau + '</mxGeometry>'
        self.cells.append(f'<mxCell id="{eid}" style="{st}" edge="1" parent="1" source="{sa}" target="{sb}">{geo}</mxCell>')
        lab = ("edgeLabel;html=1;align=center;verticalAlign=middle;resizable=0;points=[];fontSize=11;"
               f"labelBackgroundColor=#FFFFFF;fontColor={couleur};")
        for val, x, dy in ((m_a, -0.82, -11), (m_b, 0.82, -11), (nom, pos_nom, dy_nom)):
            if not val:
                continue
            self.cells.append(
                f'<mxCell id="{nid("l")}" value="{esc(val)}" style="{lab}{"fontStyle=2;" if val is nom else "fontStyle=1;"}" '
                f'vertex="1" connectable="0" parent="{eid}"><mxGeometry x="{x}" relative="1" as="geometry">'
                f'<mxPoint x="0" y="{dy}" as="offset" /></mxGeometry></mxCell>')

    def xml(self, did):
        corps = "\n        ".join(self.cells)
        return (f'  <diagram id="{did}" name="{esc(self.nom)}">\n'
                f'    <mxGraphModel dx="1600" dy="1100" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" '
                f'arrows="1" fold="1" page="1" pageScale="1" pageWidth="{self.l}" pageHeight="{self.h}" math="0" shadow="0">\n'
                f'      <root>\n        <mxCell id="0" />\n        <mxCell id="1" parent="0" />\n        {corps}\n'
                f'      </root>\n    </mxGraphModel>\n  </diagram>\n')


def opt(s):
    return s + " [0..1]"


# ════════════════════════════════════════════════ Page 1 — le guichet
p1 = Page("1 · Guichet (guichet_unique)", 2260, 1480)
p1.texte(40, 14, 1500, 26, "Diagramme de classes — plateforme Guichet Unique (base guichet_unique)", 18, "#0F1B3D", True)
p1.texte(40, 42, 1700, 20, "Aucun attribut ne porte de clé étrangère : les liens sont les associations. "
         "Losange plein = composition, là où la base supprime en cascade.", 11)
X = [40, 500, 960, 1420, 1880]

p1.classe("util", X[0], 90, "Utilisateur", [
    "- id : UUID {PK}", "- email : String {unique}", "- motDePasse : String {haché, bcrypt}",
    "- nom : String", "- prenom : String", "- role : RoleUtilisateur", "- ministere : String [0..1]",
    "- actif : Boolean"],
    ["+ seConnecter(email, motDePasse) : Jeton", "+ traiter(d : Demande, action, motif)",
     "+ revoquer(a : Attestation, motif)  {ADMIN}"])
p1.classe("hist", X[1], 90, "HistoriqueDemande", [
    "- id : UUID {PK}", "- action : String", "- commentaire : String [0..1]", "- creeLe : DateTime"])
p1.classe("dem", X[2], 90, "Demande", [
    "- id : UUID {PK}", "- numeroSuivi : String {unique}", "- statut : StatutDemande",
    "- motifRejet : String [0..1]", "- metadata : JSON", "- modeRetrait : String",
    "- dateSoumission : DateTime", "- dateTraitement : DateTime [0..1]"],
    ["+ soumettre(pieces : Fichier[*])", "+ traiter(action, motif)", "+ suivre() : StatutDemande"])
p1.classe("svc", X[3], 90, "TypeService", [
    "- id : UUID {PK}", "- code : String {unique}", "- libelle : String", "- ministere : String",
    "- delaiTraitement : Integer", "- cout : String", "- validite : String", "- modeRetrait : String",
    "- documentsRequis : JSON", "- prerequis : JSON", "- etapes : JSON", "- actif : Boolean"],
    ["+ consulter() : Fiche"])

p1.classe("pre", X[0], 470, "PreInscription", [
    "- id : UUID {PK}", "- nom : String", "- prenom : String", "- dateNaissance : Date",
    "- lieuNaissance : String", "- sexe : String", "- telephone : String", "- email : String [0..1]",
    "- adresse : String [0..1]", "- statut : String", "- uinAssigne : String {unique} [0..1]",
    "- motifRejet : String [0..1]", "- traiteLe : DateTime [0..1]"],
    ["+ traiter(action, motif)"])
p1.classe("notif", X[1], 470, "Notification", [
    "- id : UUID {PK}", "- canal : String", "- message : String", "- statut : StatutNotification",
    "- tentatives : Integer", "- envoyeLe : DateTime [0..1]"],
    ["+ envoyer()"])
p1.classe("cit", X[2], 470, "Citoyen", [
    "- id : UUID {PK}", "- uin : String {unique}", "- nom : String", "- prenom : String",
    "- telephone : String [0..1]", "- email : String [0..1]", "- nationalite : String [0..1]",
    "- adresse : String [0..1]", "- numPasseport : String [0..1]", "- numElecteur : String [0..1]",
    "- did : String {unique} [0..1]", "- esignetSub : String {unique} [0..1]", "- photoUrl : String [0..1]",
    "- walletActif : Boolean", "- verified : Boolean", "- creeLe : DateTime"],
    ["+ seConnecter(uin, code) : Jeton", "+ consulterPortefeuille() : Attestation[*]",
     "+ exporterAttestation() : QR"])
p1.classe("docf", X[3], 470, "DocumentFinal", [
    "- nomOriginal : String", "- typeMime : String", "- genere : Boolean", "- typeVc : TypeDocument",
    "- numero : String", "- delivreLe : DateTime"],
    ["+ imprimer() : PDF"], famille="doc", stereo="valeur · JSON dans Demande")

p1.classe("hacc", X[0], 900, "HistoriqueAcces", [
    "- id : UUID {PK}", "- serviceCode : String", "- serviceNom : String", "- donneesAccedees : JSON",
    "- contexte : String", "- ipSource : String", "- creeLe : DateTime"])
p1.classe("cons", X[1], 900, "Consentement", [
    "- id : UUID {PK}", "- serviceCode : String", "- serviceNom : String",
    "- donneesAutorisees : JSON", "- actif : Boolean", "- majLe : DateTime"],
    ["+ basculer()", "+ modifierChamps(champs : String[*])"])
p1.classe("offre", X[2], 900, "OffrePreAutorisee", [
    "- code : String {clé Redis oid4vci_pre:}"],
    ["+ consommer() : Jeton  {usage unique}"], famille="redis", stereo="Redis · TTL 300 s")
p1.classe("vc", X[3], 740, "AttestationVerifiable", [
    "- id : UUID {PK}", "- typeVc : TypeDocument",
    "- emetteur : String  (l'autorité, non le ministère)", "- emetteurDid : String",
    "- attributs : JSON", "- vcJwt : String", "- vcJsonld : JSON [0..1]", "- signature : String",
    "- statut : String", "- dateEmission : DateTime", "- dateExpiration : DateTime",
    "- indexStatut : Integer {unique} [0..1]", "- revoqueLe : DateTime [0..1]",
    "- motifRevocation : String [0..1]", "- revoquePar : String [0..1]"],
    ["+ emettre() : VC signée (Ed25519)", "+ verifier() : Verdict", "+ revoquer(motif)", "+ retablir()"],
    famille="ssi", stereo="table verifiable_credentials")
p1.classe("liste", X[4], 740, "ListeEtat", [
    "- autorite : Autorite", "- chemin : String  (statut/1 · mairie/statut/1)",
    "- taille : Integer = 131 072", "- listeEncodee : String {gzip, base64url}",
    "- signataire : DID de l'autorité"],
    ["+ encoder(positionsRevoquees : Integer[*])", "+ lireBit(position : Integer) : Boolean"],
    famille="ssi", stereo="dérivée · une par autorité, signée chez elle")
p1.classe("vp", X[4], 1010, "SessionVerification", [
    "- id : String {clé Redis vp:}", "- etat : ATTENTE | VERIFIE | REFUSE", "- nonce : String",
    "- demandeur : String", "- type : TypeDocument", "- usage : String", "- resultat : JSON [0..1]",
    "- ouvertLe : DateTime", "- reponduLe : DateTime [0..1]"],
    ["+ ouvrir(demandeur, type) : QR", "+ recevoirPresentation(vpToken) : Verdict"],
    famille="redis", stereo="Redis · TTL 300 s")

p1.enum("e_statut", X[0], 1230, "StatutDemande", ["EN_ATTENTE", "TRANSMISE", "EN_COURS", "VALIDE", "REJETE", "ARCHIVE"])
p1.enum("e_type", 260, 1230, "TypeDocument", ["IDENTITE_NATIONALE", "ActeNaissance", "CarteIdentiteNationale",
                                              "PasseportBiometrique", "AttestationResidence", "PermisConduire"], w=220)
p1.enum("e_role", 500, 1230, "RoleUtilisateur", ["AGENT", "ADMIN"], w=170)
p1.enum("e_notif", 690, 1230, "StatutNotification", ["EN_ATTENTE", "ENVOYE", "ECHEC"], w=180)
p1.enum("e_aut", 890, 1230, "Autorite", ["ETAT", "MAIRIE"], w=170)

B = "#1F3A8A"; V = "#5B2A8A"; R = "#8A550C"
p1.lien("cit", "dem", "1", "0..*", "dépose", couleur=B)
p1.lien("svc", "dem", "1", "0..*", "relève de", couleur=B)
p1.lien("util", "dem", "0..1", "0..*", "traite", couleur=B, points=[(210, 76), (1130, 76)], pos_nom=0.0, dy_nom=-10)
p1.lien("dem", "hist", "1", "0..*", "", genre="compo", couleur=B)
p1.lien("util", "hist", "0..1", "0..*", "auteur", couleur=B)
p1.lien("util", "pre", "0..1", "0..*", "traite", couleur=B)
p1.lien("cit", "notif", "0..1", "0..*", "reçoit", couleur=B)
p1.lien("dem", "notif", "0..1", "0..*", "concerne", couleur=B)
p1.lien("dem", "docf", "1", "0..1", "délivre", genre="compo", couleur=B)
p1.lien("docf", "vc", "0..1", "1", "est prouvé par", genre="nav", couleur=V)
p1.lien("cit", "vc", "1", "0..*", "détient", genre="compo", couleur=V)
p1.lien("cit", "cons", "1", "0..*", "accorde  {un par service}", genre="compo", couleur=B)
p1.lien("cit", "hacc", "1", "0..*", "journal", genre="compo", couleur=B)
p1.lien("vc", "liste", "0..*", "1", "position indexStatut<br>dans la liste de SON autorité",
        genre="nav", couleur=V)
p1.lien("offre", "cit", "0..*", "1", "pour", genre="nav", couleur=R)
p1.lien("offre", "vc", "0..*", "0..1", "document offert", genre="nav", couleur=R)
p1.lien("vp", "vc", "", "", "«vérifie»", genre="dep", couleur=R)

p1.note(1300, 1250, 900, 110,
        "<b>À lire</b><br>"
        "• Le citoyen n'a pas de mot de passe : il s'authentifie par e-Signet et un code à usage unique.<br>"
        "• Le document délivré n'est pas un fichier stocké : c'est l'attestation signée, que le PDF met en page.<br>"
        "• Révoquer ne supprime rien : <i>revoqueLe</i> est renseigné, et le bit de <i>indexStatut</i> passe à 1 dans la liste.<br>"
        "• Supprimer un citoyen supprime ses consentements, son journal et ses attestations — pas ses demandes (restriction).")

# ════════════════════════════════════════════════ Page 2 — le registre
p2 = Page("2 · Registre national (registre_national)", 1700, 1340)
p2.texte(40, 14, 1500, 26, "Diagramme de classes — Registre national (base registre_national, quatre schémas)", 18, "#0F1B3D", True)
p2.texte(40, 42, 1600, 20, "Base distincte de celle du guichet : le registre relève d'une autre autorité. "
         "Les schémas PostgreSQL sont les paquetages.", 11)

p2.cadre(20, 70, 800, 540, "etat_civil", "#0F7A55")
p2.cadre(860, 70, 800, 540, "esignet — façade d'identité", "#C62C3A")
p2.cadre(20, 640, 1640, 330, "biometrie", "#0F7A55")
p2.cadre(20, 1000, 800, 250, "registre — postes d'enrôlement", "#0F7A55")

p2.classe("ind", 440, 110, "Individu", [
    "- id : UUID {PK}", "- uin : String(14) {unique} [0..1]", "- nom : String", "- prenom : String",
    "- dateNaissance : Date", "- heureNaissance : Time [0..1]", "- lieuNaissance : String [0..1]",
    "- regionNaissance : String [0..1]", "- prefectureNaissance : String [0..1]",
    "- sousPrefectureNaissance : String [0..1]", "- sexe : M | F", "- telephone : String [0..1]",
    "- email : String [0..1]", "- statut : StatutIndividu", "- numeroActe : String [0..1]",
    "- acteDresseLe : Date [0..1]", "- officierEtatCivil : String [0..1]", "- portrait : Bytes [0..1]",
    "- enroleLe : DateTime [0..1]"],
    ["+ enroler()", "+ dedupliquer() : Deduplication", "+ poserFiliation(f : Filiation)"],
    famille="registre", w=360)
p2.classe("fil", 40, 110, "Filiation", [
    "- id : UUID {PK}", "- role : RoleFiliation", "- nom : String", "- prenom : String [0..1]",
    "- dateNaissance : Date [0..1]", "- nationalite : String [0..1]", "- profession : String [0..1]",
    "- numeroIdentification : String [0..1]", "- region : String [0..1]", "- prefecture : String [0..1]",
    "- sousPrefecture : String [0..1]", "- quartier : String [0..1]", "- secteur : String [0..1]",
    "- lienParente : String [0..1]"], famille="registre", w=340)

p2.classe("otp", 880, 110, "CodeUsageUnique", [
    "- id : UUID {PK}", "- transactionId : String", "- individualId : String  (= UIN)", "- code : String",
    "- canaux : JSON", "- tentatives : Integer  {max 3}", "- consomme : Boolean", "- expireLe : DateTime  {+5 min}"],
    ["+ envoyer()", "+ verifier(code) : Boolean"], famille="esignet", w=350)
p2.classe("kyc", 880, 380, "JetonKyc", [
    "- id : UUID {PK}", "- kycToken : String", "- psut : String  (pseudonyme sectoriel)",
    "- transactionId : String", "- individualId : String  (= UIN)", "- relyingParty : String",
    "- clientId : String [0..1]", "- consomme : Boolean", "- expireLe : DateTime"],
    ["+ echanger() : attributs signés (JWS)"], famille="esignet", w=380)
p2.classe("cle", 1280, 110, "CleSignature", [
    "- id : UUID {PK}", "- reference : String", "- clePriveePem : String", "- certificatPem : String",
    "- algorithme : String", "- actif : Boolean"], famille="esignet", w=360)

p2.classe("cap", 40, 680, "Capture", [
    "- id : UUID {PK}", "- modalite : Modalite", "- scoreQualite : Decimal", "- vivant : Boolean",
    "- scoreVivacite : Decimal", "- verdict : String", "- mesures : JSON", "- largeur, hauteur : Integer",
    "- imageTransitoire : Bytes [0..1]", "- imageEffaceeLe : DateTime [0..1]", "- agent : String"],
    ["+ capturer(image)", "+ purgerImage(motif)"], famille="bio", w=360)
p2.classe("gab", 440, 680, "Gabarit", [
    "- id : UUID {PK}", "- modalite : Modalite", "- modele : String", "- dimension : Integer",
    "- vecteur : Bytes", "- scoreQualite : Decimal", "- actif : Boolean"],
    ["+ comparer(g : Gabarit) : Decimal"], famille="bio", w=360)
p2.classe("dedup", 840, 680, "Deduplication", [
    "- id : UUID {PK}", "- score : Decimal", "- seuilBas : Decimal", "- seuilHaut : Decimal",
    "- decision : DecisionDedup", "- decisionAgent : DecisionDedup [0..1]", "- agent : String [0..1]",
    "- trancheLe : DateTime [0..1]"],
    ["+ trancher(verdict : DecisionDedup)"], famille="bio", w=380)
p2.classe("jrn", 1260, 680, "JournalBiometrique", [
    "- id : Integer {PK}", "- operation : String", "- detail : JSON", "- acteur : String",
    "- ipSource : String", "- creeLe : DateTime"], famille="bio", w=380)

p2.classe("poste", 40, 1040, "Poste", [
    "- id : UUID {PK}", "- identifiant : String", "- libelle : String", "- cleEmpreinte : String {hachée, salée}",
    "- actif : Boolean", "- derniereSession : DateTime [0..1]"],
    ["+ ouvrirSession(cle) : Session"], famille="registre", w=360)
p2.classe("sess", 440, 1040, "Session", [
    "- id : UUID {PK}", "- jti : String", "- revoquee : Boolean", "- expireLe : DateTime",
    "- ipSource : String"], famille="registre", w=360)

p2.enum("e_si", 880, 1040, "StatutIndividu", ["EN_COURS", "LITIGE", "ENROLE", "REJETE"], w=180)
p2.enum("e_rf", 1080, 1040, "RoleFiliation", ["PERE", "MERE", "DECLARANT"], w=170)
p2.enum("e_dd", 1270, 1040, "DecisionDedup", ["NOUVEAU", "DOUBLON", "LITIGE"], w=170)
p2.enum("e_mo", 1460, 1040, "Modalite", ["VISAGE", "EMPREINTE", "IRIS"], w=170)
p2.texte(1460, 1130, 200, 40, "Seul VISAGE est employé : le registre est facial.", 10)

G = "#0F7A55"; C = "#C62C3A"
p2.lien("ind", "fil", "1", "0..*", "est né de", genre="compo", couleur=G, dy_nom=16)
p2.lien("ind", "cap", "1", "0..*", "", genre="compo", couleur=G)
p2.lien("ind", "gab", "1", "0..*", "", genre="compo", couleur=G)
p2.lien("cap", "gab", "0..1", "0..*", "extrait de", couleur=G)
p2.lien("ind", "dedup", "1", "0..*", "examiné", genre="compo", couleur=G)
p2.lien("dedup", "ind", "0..*", "0..1", "rapproché de", couleur=G, points=[(1030, 625), (760, 625)], pos_nom=0.3)
p2.lien("jrn", "ind", "0..*", "0..1", "trace  (sans clé étrangère)", genre="logique", couleur=G, points=[(1450, 598), (780, 598)], pos_nom=0.0)
p2.lien("otp", "ind", "0..*", "1", "UIN", genre="logique", couleur=C)
p2.lien("kyc", "otp", "0..1", "1", "même transaction", genre="logique", couleur=C)
p2.lien("poste", "sess", "1", "0..*", "", genre="compo", couleur=G)

p2.note(880, 1190, 780, 120,
        "<b>À lire</b><br>"
        "• La filiation est une table à part, mais le parent y est <b>décrit</b>, pas <b>relié</b> : aucun lien vers un "
        "autre Individu. <i>numeroIdentification</i> est un texte facultatif.<br>"
        "• L'image de capture est transitoire : effacée après extraction du gabarit (<i>imageEffaceeLe</i>).<br>"
        "• La façade e-Signet ne parle que par UIN : ses tables ne portent aucune clé vers l'état civil.")

# ════════════════════════════════════════════════ Page 3 — une personne, deux bases
p3 = Page("3 · Une personne, deux bases", 1700, 900)
p3.texte(40, 14, 1600, 26, "Une seule personne, deux autorités — les liens entre les bases", 18, "#0F1B3D", True)
p3.texte(40, 42, 1600, 20, "Aucune clé étrangère ne traverse la frontière : chaque base appartient à une autorité "
         "distincte. Les liens passent par des identifiants, en pointillé.", 11)
p3.cadre(20, 80, 760, 560, "guichet_unique — la plateforme", "#1F3A8A")
p3.cadre(900, 80, 780, 560, "registre_national — l'autorité d'identité", "#0F7A55")

p3.classe("cit", 60, 140, "Citoyen", [
    "- uin : String {unique}", "- esignetSub : String {unique} [0..1]", "- did : String {unique} [0..1]",
    "- nom, prenom : String"], ["+ seConnecter(uin, code) : Jeton"], w=320)
p3.classe("vc", 60, 400, "AttestationVerifiable", [
    "- typeVc : TypeDocument",
    "- emetteurDid : did:web:gudustech.com<br>&nbsp;&nbsp;&nbsp;ou …:mairie-conakry", "- indexStatut : Integer {unique}",
    "- revoqueLe : DateTime [0..1]"], ["+ verifier() : Verdict"], famille="ssi", w=320)
p3.classe("liste", 440, 400, "ListeEtat", [
    "- autorite : ÉTAT | MAIRIE", "- taille : Integer = 131 072",
    "- listeEncodee : String"], ["+ lireBit(position) : Boolean"],
    famille="ssi", stereo="dérivée · une par autorité, signée chez elle", w=300)
p3.classe("ind", 940, 140, "Individu", [
    "- uin : String(14) {unique}", "- statut : StatutIndividu", "- portrait : Bytes [0..1]",
    "- nom, prenom, dateNaissance"], ["+ enroler()"], famille="registre", w=320)
p3.classe("kyc", 1320, 400, "JetonKyc", [
    "- psut : String", "- individualId : String (= UIN)", "- relyingParty : String"],
    ["+ echanger() : attributs signés"], famille="esignet", w=320)

p3.lien("cit", "ind", "0..1", "1", "même personne — par l'UIN, sans clé étrangère", genre="logique",
        couleur="#0F7A55", dy_nom=-14)
p3.lien("kyc", "ind", "0..*", "1", "individualId = uin", genre="logique", couleur="#C62C3A")
p3.lien("cit", "kyc", "0..1", "0..*", "esignetSub = psut", genre="logique", couleur="#C62C3A",
        points=[(40, 200), (40, 620), (1480, 620)], pos_nom=0.1, dy_nom=-12)
p3.lien("cit", "vc", "1", "0..*", "détient", genre="compo", couleur="#5B2A8A")
p3.lien("vc", "liste", "0..*", "1", "position", genre="nav", couleur="#5B2A8A")

p3.note(40, 680, 1640, 170,
        "<b>Les trois identifiants d'un même citoyen</b><br>"
        "• <b>UIN</b> — attribué par le registre à l'enrôlement ; c'est la seule donnée que les deux bases partagent.<br>"
        "• <b>Pseudonyme sectoriel (PSUT)</b> — calculé par la façade e-Signet, propre à chaque service : "
        "la plateforme le reçoit sous le nom <i>esignetSub</i>, un autre service en recevrait un différent.<br>"
        "• <b>DID</b> — l'identifiant du portefeuille, tiré de la preuve de possession ; l'attestation est émise à son nom.<br><br>"
        "Le citoyen n'est enregistré qu'une fois par autorité : l'état civil au registre, les démarches au guichet. "
        "Aucune des deux bases ne recopie l'autre.")

pages = [p1, p2, p3]
xml = ('<mxfile host="app.diagrams.net" type="device" version="24.7.17" agent="Guichet Unique - classes">\n'
       + "".join(p.xml(f"classes-{i}") for i, p in enumerate(pages, 1)) + "</mxfile>\n")
open(SORTIE, "w").write(xml)
print("écrit :", SORTIE)
for p in pages:
    print(f"  {p.nom}: {len(p.boites)} classes")
