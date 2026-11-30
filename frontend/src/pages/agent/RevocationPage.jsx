// ══════════════════════════════════════════════════════════════
// LA RÉVOCATION — L'ÉCRAN DE L'ADMINISTRATEUR
//
// Tout le modèle d'identité auto-souveraine repose sur une propriété : une
// attestation part chez le citoyen et l'État ne peut plus la reprendre. Elle
// est dans son portefeuille, éventuellement recopiée, éventuellement
// imprimée. Aucun bouton ne la fera disparaître.
//
// La révocation est la seule réponse à cette réalité : on n'efface pas
// l'attestation, on publie qu'elle ne vaut plus. Un bit passe à 1 dans une
// liste signée que tout vérificateur consulte. C'est pourquoi le geste est
// réversible — rien n'a été détruit — et c'est pourquoi il exige un motif :
// une révocation sans raison inscrite ne se distingue pas d'une fausse
// manœuvre, et personne ne saura, dans six mois, laquelle des deux c'était.
//
// L'écran impose deux choses que l'API seule n'imposait pas. D'abord lister
// avant d'agir : révoquer à l'aveugle, c'est retirer des documents qu'on n'a
// pas regardés. Ensuite viser : le geste porte par défaut sur UNE
// attestation, jamais sur toutes — c'est cette confusion qui avait emporté
// l'attestation d'identité d'un citoyen lors d'une simple correction de date
// de naissance.
// ══════════════════════════════════════════════════════════════
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Revocation } from '../../api';
import Icon from '../../components/Icon';
import { useToast } from '../../context/ToastContext';
import '../../styles/revocation.css';

const UIN_ATTENDU = /^[0-9]{14}$/;

// Les intitulés techniques ne sont pas ceux qu'un administrateur reconnaît.
const TITRES = {
  IDENTITE_NATIONALE:     "Attestation d'identité (enrôlement)",
  IdentiteNationale:      "Attestation d'identité (enrôlement)",
  ActeNaissance:          'Acte de naissance',
  CarteIdentiteNationale: "Carte nationale d'identité",
  PasseportBiometrique:   'Passeport biométrique',
  AttestationResidence:   'Attestation de résidence',
  PermisConduire:         'Permis de conduire',
};

export default function RevocationPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [uin, setUin] = useState('');
  const [dossier, setDossier] = useState(null);
  const [chargement, setChargement] = useState(false);

  // La confirmation porte l'attestation visée et le motif saisi. Un seul
  // état : deux révocations ne peuvent pas être en cours à la fois.
  const [confirmation, setConfirmation] = useState(null);
  const [motif, setMotif] = useState('');
  const [enCours, setEnCours] = useState(false);

  const chercher = async (e) => {
    e?.preventDefault();
    const propre = uin.replace(/[\s.·-]/g, '');
    if (!UIN_ATTENDU.test(propre)) {
      showToast('error', `Identifiant invalide : ${propre.replace(/\D/g, '').length} chiffres au lieu de 14`);
      return;
    }
    setChargement(true);
    const { ok, data } = await Revocation.lister(propre);
    setChargement(false);
    if (!ok) { setDossier(null); showToast('error', data?.message || 'Consultation impossible'); return; }
    setDossier(data);
  };

  const rafraichir = async () => {
    const { ok, data } = await Revocation.lister(dossier.uin);
    if (ok) setDossier(data);
  };

  const executer = async () => {
    const { cible, sens } = confirmation;
    if (sens === 'revoquer' && motif.trim().length < 3) {
      showToast('error', 'Un motif d\'au moins trois caractères est requis');
      return;
    }
    setEnCours(true);
    const corps = cible ? { credential_id: cible.id } : {};
    const { ok, data } = sens === 'revoquer'
      ? await Revocation.revoquer(dossier.uin, { ...corps, motif: motif.trim() })
      : await Revocation.retablir(dossier.uin, corps);
    setEnCours(false);

    if (!ok) { showToast('error', data?.message || 'Opération impossible'); return; }
    showToast('success', sens === 'revoquer'
      ? `Révoquée - position ${data.positions?.join(', ') || data.position}`
      : `Rétablie - position ${data.positions?.join(', ') || data.position}`);
    setConfirmation(null); setMotif('');
    await rafraichir();
  };

  const actives   = dossier?.attestations.filter((a) => !a.revoque) || [];
  // Les actes de la mairie se révoquent chez elle : le guichet ne signe pas sa
  // liste de révocation, il ne peut donc rien y inscrire.
  const revocables = actives.filter((a) => !a.autorite_externe);
  const revoquees = dossier?.attestations.filter((a) => a.revoque) || [];

  return (
    <div id="page-revocations" className="page active">
      <div className="container">
      <div className="revoc-entete">
        <div>
          <h1><Icon name="shield" size={22} /> Révocation des attestations</h1>
          <p>
            Retirer la valeur d'une attestation sans la détruire : son bit passe à 1
            dans la liste d'état publiée, que tout vérificateur consulte. Le geste
            est réversible, et il est journalisé.
          </p>
        </div>
        <button className="btn btn-outline btn-sm" onClick={() => navigate('/admin')}>
          <Icon name="arrowLeft" size={15} /> Tableau de bord
        </button>
      </div>

      <form className="card revoc-recherche" onSubmit={chercher}>
        <label htmlFor="uin">Identifiant national du titulaire</label>
        <div>
          <input id="uin" value={uin} onChange={(e) => setUin(e.target.value)}
                 placeholder="14 chiffres" inputMode="numeric" autoComplete="off" />
          <button className="btn btn-primary" type="submit" disabled={chargement}>
            <Icon name="search" size={15} /> {chargement ? 'Recherche…' : 'Consulter'}
          </button>
        </div>
      </form>

      {dossier && (
        <>
          <div className="card revoc-titulaire">
            <div>
              <span>Titulaire</span>
              <strong>{dossier.titulaire}</strong>
            </div>
            <div>
              <span>Identifiant</span>
              <code>{dossier.uin}</code>
            </div>
            <div>
              <span>Attestations</span>
              <strong>{actives.length} active{actives.length > 1 ? 's' : ''}, {revoquees.length} révoquée{revoquees.length > 1 ? 's' : ''}</strong>
            </div>
          </div>

          <Bloc titre={`Attestations actives (${actives.length})`} vide="Ce citoyen ne détient aucune attestation valide.">
            {actives.map((a) => (
              <Carte key={a.id} a={a}
                     action={a.autorite_externe ? <AutoriteExterne a={a} /> : (
                             <button className="btn btn-danger btn-sm"
                                     onClick={() => { setConfirmation({ cible: a, sens: 'revoquer' }); setMotif(''); }}>
                               <Icon name="x" size={14} /> Révoquer
                             </button>)} />
            ))}
          </Bloc>

          {revocables.length > 1 && (
            <div className="revoc-global">
              {/* Le geste global existe — une identité usurpée doit pouvoir
                  être neutralisée d'un coup — mais il est séparé et nommé,
                  jamais le comportement par défaut d'un bouton. */}
              <button className="btn btn-outline btn-sm"
                      onClick={() => { setConfirmation({ cible: null, sens: 'revoquer' }); setMotif(''); }}>
                <Icon name="alert" size={14} /> Révoquer les {revocables.length} attestations délivrées par le guichet
              </button>
            </div>
          )}

          <Bloc titre={`Attestations révoquées (${revoquees.length})`} vide="Aucune révocation à ce jour.">
            {revoquees.map((a) => (
              <Carte key={a.id} a={a}
                     action={a.autorite_externe ? <AutoriteExterne a={a} /> : (
                             <button className="btn btn-outline btn-sm"
                                     onClick={() => setConfirmation({ cible: a, sens: 'retablir' })}>
                               <Icon name="refresh" size={14} /> Rétablir
                             </button>)} />
            ))}
          </Bloc>
        </>
      )}

      {confirmation && (
        <div className="revoc-voile" onClick={() => !enCours && setConfirmation(null)}>
          <div className="revoc-dialogue" onClick={(e) => e.stopPropagation()}>
            {confirmation.sens === 'revoquer' ? (
              <>
                <h2><Icon name="alert" size={18} /> Confirmer la révocation</h2>
                <p>
                  {confirmation.cible
                    ? <>Vous vous apprêtez à retirer la valeur de <strong>{titre(confirmation.cible.type)}</strong>,
                        position <code>{confirmation.cible.position}</code>, détenue par {dossier.titulaire}.</>
                    : <>Vous vous apprêtez à retirer la valeur des <strong>{actives.length} attestations</strong> de
                        {' '}{dossier.titulaire}, y compris son attestation d'identité.</>}
                </p>
                <p className="revoc-rappel">
                  Le document reste dans son portefeuille et sur le papier qu'il a peut-être
                  imprimé. Ce qui change, c'est que tout vérificateur le refusera.
                </p>
                <label htmlFor="motif">Motif - il sera inscrit et conservé</label>
                <textarea id="motif" value={motif} rows={3}
                          onChange={(e) => setMotif(e.target.value)}
                          placeholder="Ex. : document délivré sur la foi d'un état civil erroné" />
              </>
            ) : (
              <>
                <h2><Icon name="refresh" size={18} /> Confirmer le rétablissement</h2>
                <p>
                  <strong>{titre(confirmation.cible.type)}</strong>, position
                  {' '}<code>{confirmation.cible.position}</code>, redeviendra acceptable
                  par les vérificateurs.
                </p>
                {confirmation.cible.motif && (
                  <p className="revoc-rappel">Motif inscrit lors de la révocation : « {confirmation.cible.motif} »</p>
                )}
              </>
            )}

            <div className="revoc-boutons">
              <button className="btn btn-outline" disabled={enCours}
                      onClick={() => setConfirmation(null)}>Annuler</button>
              <button className={confirmation.sens === 'revoquer' ? 'btn btn-danger' : 'btn btn-primary'}
                      disabled={enCours} onClick={executer}>
                {enCours ? 'En cours…' : confirmation.sens === 'revoquer' ? 'Révoquer' : 'Rétablir'}
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}

function Bloc({ titre: t, vide, children }) {
  const n = Array.isArray(children) ? children.length : (children ? 1 : 0);
  return (
    <section className="card revoc-bloc">
      <div className="card-title">{t}</div>
      {n === 0 ? <p className="revoc-vide">{vide}</p> : <div className="revoc-liste">{children}</div>}
    </section>
  );
}

/** À la place du bouton : pourquoi il n'y en a pas, et où agir. */
function AutoriteExterne({ a }) {
  return (
    <p className="revoc-externe">
      <Icon name="landmark" size={14} />
      <span>Délivré par <strong>{a.emetteur}</strong> : il se révoque et se rétablit
        depuis l'espace de la mairie, par un officier de l'état civil.</span>
    </p>
  );
}

function Carte({ a, action }) {
  return (
    <div className={`revoc-carte${a.revoque ? ' est-revoquee' : ''}`}>
      <div className="revoc-carte-tete">
        <strong>{titre(a.type)}</strong>
        <span className="revoc-position">position {a.position ?? '-'}</span>
      </div>
      <div className="revoc-carte-corps">
        <div><span>Délivrée le</span> {date(a.delivre_le)}</div>
        <div><span>Expire le</span> {a.expire_le ? date(a.expire_le) : 'sans expiration'}</div>
        {a.revoque && <div><span>Révoquée le</span> {date(a.revoque_le)}</div>}
        {a.revoque && a.revoque_par && <div><span>Par</span> {a.revoque_par}</div>}
      </div>
      {a.revoque && a.motif && <p className="revoc-motif">« {a.motif} »</p>}
      <div className="revoc-carte-action">{action}</div>
    </div>
  );
}

function titre(type) {
  return TITRES[type] || type;
}

function date(d) {
  if (!d) return '-';
  const x = new Date(d);
  if (Number.isNaN(x.getTime())) return String(d);
  return x.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
