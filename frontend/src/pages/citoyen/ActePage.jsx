// ══════════════════════════════════════════════════════════════
// L'ACTE DE NAISSANCE, TEL QU'IL S'IMPRIME
//
// La mise en page suit l'acte guinéen : un cadre, un titre bilingue, et des
// sections encadrées pour l'enfant, le père, la mère et le déclarant. Ce
// n'est pas de la décoration — c'est la forme qu'un agent d'état civil, un
// notaire ou un employeur reconnaissent, et un document qu'on ne reconnaît
// pas est un document qu'on refuse.
//
// Une copie d'acte ne fait foi que si elle porte « en toutes lettres la date
// de délivrance » et qu'elle est « revêtue de la signature et du sceau de
// l'autorité qui l'a délivrée » (Code civil, art. 191). L'acte les porte
// donc tous trois. Le code ne les remplace pas : il les rend vérifiables. La
// signature imprimée nomme l'agent qui figure DANS l'attestation signée, et
// l'empreinte est celle de cette signature — un nom changé sur une copie
// contredirait le code.
//
// Le code porte l'attestation ELLE-MÊME, compressée, et non un lien vers
// elle. Un lien supposerait de joindre l'État pour vérifier — ce qui
// annulerait précisément la propriété qu'on démontre.
// ══════════════════════════════════════════════════════════════
import { useState, useEffect } from 'react';
import { useLocation, useParams, useNavigate } from 'react-router-dom';
import { Demandes, Wallet } from '../../api';
import Icon from '../../components/Icon';
import { SignatureDelivrance, Sceau, dateEnLettres } from '../../components/SignatureDelivrance';
import '../../styles/acte.css';

export default function ActePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  // Le retour ramène d'où l'on vient (tableau de bord ou « Mes demandes ») ;
  // sans indication — page rechargée, lien direct —, à « Mes demandes ».
  const retour = useLocation().state?.retour || '/citoyen?onglet=demandes';
  const [acte, setActe] = useState(null);
  const [erreur, setErreur] = useState(null);

  // L'offre à scanner par un portefeuille. Elle n'est demandée qu'au clic :
  // le code est à usage unique et de courte durée, en produire un à chaque
  // affichage de la page en gaspillerait.
  const [offre, setOffre] = useState(null);
  const [reste, setReste] = useState(0);
  const [prepare, setPrepare] = useState(false);

  useEffect(() => {
    if (!offre) return undefined;
    const t = setInterval(() => setReste((r) => (r > 0 ? r - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [offre]);

  const envoyerAuPortefeuille = async () => {
    setPrepare(true);
    const { ok, data } = await Wallet.offreMobile(acte?.credential_id);
    setPrepare(false);
    if (!ok || !data.qr) { setErreur(data?.message || 'Offre indisponible'); return; }
    setOffre(data);
    setReste(data.expire_dans || 300);
  };

  useEffect(() => {
    (async () => {
      const { ok, data } = await Demandes.acte(id);
      if (!ok) return setErreur(data?.message || 'Acte indisponible');
      setActe(data.acte);
    })();
  }, [id]);

  if (erreur) {
    return (
      <div className="acte-ecran">
        <div className="acte-erreur">
          <Icon name="alert" size={28} />
          <p>{erreur}</p>
          <button className="btn btn-outline" onClick={() => navigate(retour)}>
            Retour à mon espace
          </button>
        </div>
      </div>
    );
  }

  if (!acte) return <div className="acte-ecran"><div className="spinner" /></div>;

  const a = acte.attributs || {};
  const deces = acte.type === 'ActeDeces';
  const mariage = acte.type === 'ActeMariage';
  const residence = acte.type === 'AttestationResidence';
  const permis = acte.type === 'PermisConduire';

  // Le permis de conduire réel est une carte plastifiée (recto/verso), pas
  // un certificat A4 : sa mise en page n'a rien de commun avec celle des
  // actes d'état civil ci-dessous — elle est traitée à part plutôt que
  // glissée dans les mêmes conditions imbriquées.
  if (permis) {
    return (
      <div className="acte-ecran">
        <div className="acte-actions">
          <button className="btn btn-outline" onClick={() => navigate(retour)}>
            <Icon name="arrowLeft" size={15} /> Retour
          </button>
          <div style={{ display: 'flex', gap: '0.6rem' }}>
            <button className="btn btn-outline" disabled={prepare || acte.revoque}
                    onClick={envoyerAuPortefeuille}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <Icon name="smartphone" size={15} />
              {prepare ? 'Préparation…' : offre ? 'Nouveau code' : 'Envoyer au portefeuille'}
            </button>
            <button className="btn btn-primary" onClick={() => window.print()}>
              <Icon name="download" size={15} /> Imprimer
            </button>
          </div>
        </div>

        {offre?.qr && (
          <div className="acte-offre">
            <img src={offre.qr} alt="Code à scanner par un portefeuille" />
            <div>
              <strong>Scannez avec votre portefeuille</strong>
              <p className={reste === 0 ? 'expire' : ''}>
                {reste === 0 ? 'Code expiré - générez-en un nouveau.'
                  : `Valable encore ${Math.floor(reste / 60)} min ${String(reste % 60).padStart(2, '0')} s. À usage unique.`}
              </p>
            </div>
          </div>
        )}

        {acte.revoque && (
          <div className="acte-revoque-bandeau">
            Ce permis a été révoqué par l'autorité qui l'a délivré. Il ne fait plus foi.
          </div>
        )}

        <p className="carte-permis-note">
          Document numérique reproduit à l'échelle des deux faces de la carte biométrique
          délivrée par le centre SIGPC.
        </p>

        <div className="carte-permis-paire">
          <CartePermisRecto a={a} acte={acte} />
          <CartePermisVerso a={a} acte={acte} />
        </div>
      </div>
    );
  }

  return (
    <div className="acte-ecran">
      {/* Barre d'actions — elle disparaît à l'impression, l'acte ne doit
          porter aucun élément d'interface. */}
      <div className="acte-actions">
        <button className="btn btn-outline" onClick={() => navigate(retour)}>
          <Icon name="arrowLeft" size={15} /> Retour
        </button>
        <div style={{ display: 'flex', gap: '0.6rem' }}>
          {/* Deux gestes distincts, et il faut qu'ils le restent à l'écran :
              imprimer PRÉSENTE l'acte, l'envoyer au portefeuille le RANGE.
              Le QR imprimé et celui du portefeuille ne servent pas au même. */}
          <button className="btn btn-outline" disabled={prepare || acte.revoque}
                  onClick={envoyerAuPortefeuille}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <Icon name="smartphone" size={15} />
            {prepare ? 'Préparation…' : offre ? 'Nouveau code' : 'Envoyer au portefeuille'}
          </button>
          <button className="btn btn-primary" onClick={() => window.print()}>
            <Icon name="download" size={15} /> Imprimer
          </button>
        </div>
      </div>

      {offre?.qr && (
        <div className="acte-offre">
          <img src={offre.qr} alt="Code à scanner par un portefeuille" />
          <div>
            <strong>Scannez avec votre portefeuille</strong>
            <p>
              Ce code n'est pas celui de l'acte : il sert à <strong>enregistrer</strong>
              {' '}le document dans votre téléphone, quand celui de l'acte sert à le
              faire vérifier par un tiers.
            </p>
            <p className={reste === 0 ? 'expire' : ''}>
              {reste === 0
                ? 'Code expiré - générez-en un nouveau.'
                : `Valable encore ${Math.floor(reste / 60)} min ${String(reste % 60).padStart(2, '0')} s. À usage unique.`}
            </p>
          </div>
        </div>
      )}

      {acte.revoque && (
        <div className="acte-revoque-bandeau">
          Cet acte a été révoqué par l'autorité qui l'a délivré. Il ne fait plus foi.
        </div>
      )}

      <article className={`acte${acte.revoque ? ' est-revoque' : ''}`}>
        <div className="acte-cadre">
          <img className="acte-filigrane" src="/images/icon.png" alt="" aria-hidden="true" />

          {residence ? (
            // Le certificat de résidence a son propre en-tête : l'autorité
            // locale à gauche, la République à droite — comme sur le
            // certificat papier, pas le bandeau centré des actes d'état civil.
            <>
              <header className="acte-entete-certificat">
                <div className="acte-entete-certificat-bloc">
                  <strong>Mairie de Conakry</strong>
                  <span>Service de l'état civil</span>
                </div>
                <div className="acte-armoiries" aria-hidden="true"><span className="acte-drapeau" /></div>
                <div className="acte-entete-certificat-bloc acte-entete-certificat-droite">
                  <strong>République de Guinée</strong>
                  <span className="acte-devise">
                    <em style={{ color: '#CE1126' }}>Travail</em>-<em style={{ color: '#b8960c' }}>Justice</em>-<em style={{ color: '#009460' }}>Solidarité</em>
                  </span>
                </div>
              </header>
              <h1 className="acte-titre-certificat">Certificat de Résidence</h1>
              <p className="acte-reference-certificat">Référence {a.numero_document || acte.numero_suivi}</p>
            </>
          ) : (
            <header className="acte-entete">
              <div className="acte-refs">
                <div><span>Numéro de l'acte</span> {a.numero_acte || acte.numero_suivi}</div>
                {mariage ? (
                  <div className="acte-volet">Volet n° 1 - à remettre aux conjoints</div>
                ) : deces ? (
                  <div className="acte-volet">Volet n° 1 - à remettre au déclarant</div>
                ) : (
                  <div><span>Numéro d'identification national</span> {a.uin || '-'}</div>
                )}
              </div>

              <div className="acte-armoiries" aria-hidden="true">
                <span className="acte-drapeau" />
              </div>

              <h1>
                {deces ? 'Acte de Décès' : mariage ? 'Acte de Mariage' : 'Acte de Naissance'}
              </h1>

              <div className="acte-republique">République de Guinée</div>
            </header>
          )}

          {!deces && !mariage && !residence && (
            <div className="acte-lieu">
              <div><span>Région / Préfecture</span> {a.region_naissance || '-'} / {a.prefecture_naissance || '-'}</div>
              <div><span>Sous-préfecture</span> {a.sous_prefecture_naissance || '-'}</div>
            </div>
          )}

          {mariage && (
            <div className="acte-lieu">
              <div><span>Région</span> {a.region_mariage || '-'}</div>
              <div><span>Préfecture / commune</span> {a.prefecture_mariage || '-'}</div>
              <div><span>Centre d'état civil</span> {a.sous_prefecture_mariage || a.lieu_mariage || '-'}</div>
            </div>
          )}

          {deces ? (
            <>
              <p className="acte-formule-ouverture">
                Le {dateEnLettres(a.date_deces) || '-'}{a.heure_deces ? ` à ${a.heure_deces}` : ''}, est décédé(e)
                à {a.lieu_deces || '-'}, {[a.prenom, a.nom].filter(Boolean).join(' ') || '-'}, ainsi qu'il résulte
                de la déclaration qui a été faite devant Nous,{' '}
                {[a.delivre_par?.prenom, a.delivre_par?.nom].filter(Boolean).join(' ') || "l'officier de l'état civil"},
                {' '}Officier de l'État Civil.
              </p>
              <SectionFormulaire titre="Défunt(e)">
                <LigneFormulaire l="Prénoms" v={a.prenom} />
                <LigneFormulaire l="Nom" v={a.nom} />
                <LigneFormulaire l="Sexe" v={a.sexe === 'M' ? 'Masculin' : a.sexe === 'F' ? 'Féminin' : null} />
                <LigneFormulaire l="Né(e) le / à" v={[formatDate(a.date_naissance), a.lieu_naissance].filter(Boolean).join(' à ')} />
                <LigneFormulaire l="UIN" v={a.uin} />
              </SectionFormulaire>
              <SectionFormulaire titre="Décès">
                <LigneFormulaire l="Date et heure"
                       v={[formatDate(a.date_deces), a.heure_deces].filter(Boolean).join(' à ')} />
                <LigneFormulaire l="Lieu du décès" v={a.lieu_deces} />
              </SectionFormulaire>
              {a.declarant?.nom && (
                <SectionFormulaire titre="Déclarant">
                  <LigneFormulaire l="Nom et prénoms" v={[a.declarant?.prenom, a.declarant?.nom].filter(Boolean).join(' ')} />
                </SectionFormulaire>
              )}
              <p className="acte-formule">
                Dressé sur la déclaration qui précède, qui, après lecture, a signé avec nous.
                {a.acte_dresse_le && <> Fait le {formatDate(a.acte_dresse_le)}.</>}
              </p>
              {a.declarant?.nom && (
                <div className="acte-signature-declarant">
                  <span className="acte-trait-signature" /><span>Signature du déclarant</span>
                </div>
              )}
            </>
          ) : mariage ? (
            <>
              <p className="acte-formule acte-formule-ouverture">
                Le {dateEnLettres(a.date_mariage) || '-'}, devant Nous,{' '}
                {[a.delivre_par?.prenom, a.delivre_par?.nom].filter(Boolean).join(' ') || "l'officier de l'état civil"},
                {' '}Officier de l'État Civil
                {a.etabli_par?.nom && <>, assisté de {[a.etabli_par.prenom, a.etabli_par.nom].filter(Boolean).join(' ')}</>},
                {' '}ont comparu publiquement et volontairement pour contracter mariage :
              </p>
              <ConjointFormulaire titre="Époux" p={a.epoux} />
              <ConjointFormulaire titre="Épouse" p={a.epouse} />
              <SectionFormulaire titre="Stipulations particulières">
                <LigneFormulaire l="Régime matrimonial"
                       v={`${LIBELLE_REGIME[a.regime_matrimonial] || a.regime_matrimonial}`
                         + (a.regime_matrimonial === 'POLYGAME' ? ' (limitation légale : 4 épouses)' : '')} />
                {a.regime_matrimonial === 'POLYGAME' && (
                  <LigneFormulaire l="Option acceptée par l'épouse" v={a.consentement_polygame ? 'Oui' : 'Non'} />
                )}
                {a.dot_especes && <LigneFormulaire l="Dot - espèces" v={a.dot_especes} />}
                {a.dot_nature && <LigneFormulaire l="Dot - nature" v={a.dot_nature} />}
                <LigneFormulaire l="Contrat de mariage"
                       v={a.contrat_mariage === 'AVEC_CONTRAT' ? `Avec contrat${a.notaire ? ` (reçu par ${a.notaire})` : ''}` : 'Sans contrat'} />
              </SectionFormulaire>
              {(a.temoin_epoux?.nom || a.temoin_epouse?.nom) && (
                <SectionFormulaire titre="Témoins">
                  {a.temoin_epoux?.nom && <LigneFormulaire l="Témoin de l'époux" v={mentionTemoin(a.temoin_epoux)} />}
                  {a.temoin_epouse?.nom && <LigneFormulaire l="Témoin de l'épouse" v={mentionTemoin(a.temoin_epouse)} />}
                </SectionFormulaire>
              )}
              <p className="acte-formule">
                Les futurs époux ont déclaré l'un après l'autre vouloir se prendre pour mari et femme. Nous
                avons prononcé, au nom de la Loi, qu'ils sont unis par le mariage.
                {(a.lieu_mariage || a.acte_dresse_le) && (
                  <> Fait à {a.lieu_mariage || '-'}, le {formatDate(a.acte_dresse_le) || '-'}.</>
                )}
              </p>
              {/* Les deux conjoints n'ont pas de clé qui signe : le système ne
                  capture pas leur signature manuscrite, mais l'acte papier en
                  réserve la place, et un acte sans elle surprendrait qui le reçoit. */}
              <div className="acte-signatures-conjoints">
                <div><span className="acte-trait-signature" /><span>Signature de l'époux</span></div>
                <div><span className="acte-trait-signature" /><span>Signature de l'épouse</span></div>
              </div>
            </>
          ) : residence ? (
            <div className="acte-certificat-corps">
              <p>
                Je soussigné(e) {[a.delivre_par?.prenom, a.delivre_par?.nom].filter(Boolean).join(' ')
                  || "l'officier de l'état civil"}, {a.delivre_par?.qualite || "officier de l'état civil"}, certifie que :
              </p>
              <p>
                M./Mme {[a.prenom, a.nom].filter(Boolean).join(' ') || '-'}, profession : {a.profession || '-'},
                {a.date_naissance && <> né(e) le {formatDate(a.date_naissance)}</>}
                {a.lieu_naissance && <> à {a.lieu_naissance}</>},
                {a.uin && <> UIN {a.uin},</>}
                {(a.pere?.nom || a.mere?.nom) && (
                  <> fils (fille) de {a.pere?.nom ? [a.pere.prenom, a.pere.nom].filter(Boolean).join(' ') : '-'}
                  {' '}et de {a.mere?.nom ? [a.mere.prenom, a.mere.nom].filter(Boolean).join(' ') : '-'},</>
                )}
              </p>
              <p>
                Est résident(e) de la commune de Conakry où il (elle) réside au secteur de : {a.secteur || '-'},
                {' '}dans la concession de : {a.concession || '-'}.
              </p>
              <p>Motif : {a.motif || '-'}.</p>
              <p>En foi de quoi, je lui délivre le présent certificat pour lui servir et valoir ce que de droit.</p>
              {a.acte_dresse_le && <p className="acte-certificat-date">Conakry, le {formatDate(a.acte_dresse_le)}.</p>}
            </div>
          ) : (
            <>
              <Section titre="Enfant">
                <Ligne l="Prénoms" v={a.prenom} />
                <Ligne l="Nom" v={a.nom} />
                <Ligne l="Date et heure de naissance"
                       v={[formatDate(a.date_naissance), a.heure_naissance].filter(Boolean).join(' à ')} />
                <Ligne l="Lieu de naissance" v={a.lieu_naissance} />
                <Ligne l="Sexe" v={a.sexe === 'M' ? 'Masculin' : a.sexe === 'F' ? 'Féminin' : null} />
                <Ligne l="Nationalité" v={a.nationalite} />
              </Section>

              <Parent titre="Père" p={a.pere} />
              <Parent titre="Mère" p={a.mere} />
              <Parent titre="Déclarant" p={a.declarant} declarant />
            </>
          )}

          <footer className="acte-pied">
            <SignatureDelivrance doc={acte} attributs={a} acteEtatCivil />
            <Sceau autorite={acte.autorite} />

            <div className="acte-preuve">
              {acte.qr
                ? <img src={acte.qr} alt="Code de vérification de l'acte" />
                : <div className="acte-qr-absent">Code indisponible</div>}
              <p>
                Scannez pour vérifier.<br />
                Ce code <strong>contient l'acte signé</strong> - sa vérification
                ne nécessite aucun accès à l'administration.
              </p>
            </div>
          </footer>

        </div>
      </article>
    </div>
  );
}

// ── Une section encadrée de l'acte ────────────────────────────
function Section({ titre, children }) {
  return (
    <section className="acte-section">
      <div className="acte-section-titre">{titre}</div>
      <div className="acte-section-corps">{children}</div>
    </section>
  );
}

// Un parent se décrit toujours des mêmes mentions : les afficher dans le
// même ordre pour le père et la mère permet de les comparer d'un coup d'œil.
function Parent({ titre, p, declarant }) {
  return (
    <Section titre={titre}>
      <Ligne l="Nom" v={[p?.prenom, p?.nom].filter(Boolean).join(' ')} />
      {!declarant && <Ligne l="Date de naissance" v={formatDate(p?.date_naissance)} />}
      {!declarant && <Ligne l="Nationalité" v={p?.nationalite} />}
      {!declarant && <Ligne l="Profession" v={p?.profession} />}
      {declarant && <Ligne l="Lien de parenté" v={p?.lien_parente} />}
    </Section>
  );
}

const LIBELLE_REGIME = { MONOGAME: 'Monogamie', POLYGAME: 'Polygamie' };

// Un conjoint, à la forme de l'extrait ONECI : son identité et sa
// filiation — « Père » / « Mère » — relues au registre, jamais ressaisies ;
// profession, nationalité et domicile restent déclaratifs, le registre ne
// les tient pas.
function ConjointFormulaire({ titre, p }) {
  return (
    <SectionFormulaire titre={titre}>
      <LigneFormulaire l="Nom et prénoms" v={[p?.prenom, p?.nom].filter(Boolean).join(' ')} />
      <LigneFormulaire l="Né(e) le / à" v={[formatDate(p?.date_naissance), p?.lieu_naissance].filter(Boolean).join(' à ')} />
      {p?.profession && <LigneFormulaire l="Profession" v={p.profession} />}
      {p?.nationalite && <LigneFormulaire l="Nationalité" v={p.nationalite} />}
      {p?.adresse && <LigneFormulaire l="Domicilié(e) à" v={p.adresse} />}
      <LigneFormulaire l="UIN" v={p?.uin} />
      {p?.pere?.nom && <LigneFormulaire l="Père" v={[p.pere.prenom, p.pere.nom].filter(Boolean).join(' ')} />}
      {p?.mere?.nom && <LigneFormulaire l="Mère" v={[p.mere.prenom, p.mere.nom].filter(Boolean).join(' ')} />}
    </SectionFormulaire>
  );
}

// Une section « en formulaire » : un libellé, une valeur, une ligne — la
// forme de l'extrait de mariage manuscrit, pas celle, encadrée et à fond
// coloré, des autres actes (naissance, décès).
function SectionFormulaire({ titre, children }) {
  return (
    <section className="acte-section-formulaire">
      <div className="acte-section-formulaire-titre">{titre}</div>
      {children}
    </section>
  );
}

function LigneFormulaire({ l, v }) {
  if (v == null || v === '') return null;
  return (
    <div className="acte-ligne-formulaire">
      <span>{l}</span>
      <strong>{v}</strong>
    </div>
  );
}

// ── Le permis de conduire : une carte, pas un certificat ──────
// v1 : catégorie B uniquement — les autres s'affichent non acquises, pour
// que le titulaire voie la même liste que sur la carte réelle.
const CATEGORIES_PERMIS = [
  ['A', 'Moto, scooter'], ['A1', 'Cyclomoteur'], ['B', 'Véhicule léger (≤ 3,5 t)'],
  ['C', 'Poids lourd'], ['C1', 'Camion moyen'], ['D', 'Transport en commun'],
  ['E', 'Remorque lourde'], ['F', 'Véhicule agricole'],
];

function CartePermisRecto({ a, acte }) {
  return (
    <div className="carte-permis carte-permis-recto">
      <header className="carte-permis-entete">
        <img className="carte-permis-logo" src="/images/icon.png" alt="" aria-hidden="true" />
        <div>
          <strong>RÉPUBLIQUE DE GUINÉE</strong>
          <span className="acte-devise">
            <em style={{ color: '#CE1126' }}>Travail</em>-<em style={{ color: '#b8960c' }}>Justice</em>-<em style={{ color: '#009460' }}>Solidarité</em>
          </span>
        </div>
        <span className="carte-permis-drapeau acte-drapeau" aria-hidden="true" />
      </header>
      <h2 className="carte-permis-titre">Permis de conduire</h2>

      <div className="carte-permis-corps">
        <div className="carte-permis-photo">
          {a.face ? <img src={a.face} alt="Portrait du titulaire" /> : <span>Photo</span>}
        </div>
        <div className="carte-permis-champs">
          <div><span>Nom</span><strong>{(a.nom || '-').toUpperCase()}</strong></div>
          <div><span>Prénoms</span><strong>{a.prenom || '-'}</strong></div>
          <div><span>Date de naissance</span><strong>{formatDate(a.date_naissance) || '-'}</strong></div>
          <div><span>Lieu de naissance</span><strong>{a.lieu_naissance || '-'}</strong></div>
          <div><span>N° de permis</span><strong className="carte-permis-rouge">{a.numero_document || '-'}</strong></div>
        </div>
      </div>

      <div className="carte-permis-pied">
        <div className="carte-permis-signature">
          <span>Signature du titulaire</span>
          <span className="carte-permis-trait" />
        </div>
        <p className="carte-permis-delivrance">Délivré le {formatDate(a.acte_dresse_le) || '-'} à Conakry</p>
      </div>
    </div>
  );
}

// Un petit sceau circulaire, comme au pied des autres documents (<Sceau>,
// SignatureDelivrance.jsx) — repris en vert, pas le violet générique, pour
// rester dans la palette de la carte.
function SceauCarte({ texte }) {
  const couronne = `${texte.toUpperCase()} • `;
  return (
    <svg className="carte-permis-sceau" viewBox="0 0 120 120" role="img" aria-label={`Sceau : ${texte}`}>
      <defs>
        <path id="carte-permis-sceau-cercle" d="M60,60 m-45,0 a45,45 0 1,1 90,0 a45,45 0 1,1 -90,0" />
      </defs>
      <circle cx="60" cy="60" r="57" fill="none" stroke="#087F58" strokeWidth="2.4" />
      <circle cx="60" cy="60" r="53.5" fill="none" stroke="#087F58" strokeWidth="0.8" />
      <text fontSize="8" fontWeight="700" fill="#087F58" letterSpacing="0.4">
        <textPath href="#carte-permis-sceau-cercle" textLength="280" lengthAdjust="spacingAndGlyphs">
          {couronne}
        </textPath>
      </text>
      <text x="60" y="64" textAnchor="middle" fontSize="13" fontWeight="700" fill="#087F58">DNTT</text>
      <text x="60" y="80" textAnchor="middle" fontSize="8" fill="#087F58">★</text>
    </svg>
  );
}

function CartePermisVerso({ a, acte }) {
  const categorie = a.categorie_permis || 'B';
  return (
    <div className="carte-permis carte-permis-verso">
      <img className="carte-permis-filigrane" src="/images/icon.png" alt="" aria-hidden="true" />
      <h3 className="carte-permis-soustitre">Catégories</h3>
      <table className="carte-permis-categories">
        <tbody>
          {CATEGORIES_PERMIS.map(([code, libelle]) => {
            const acquise = code === categorie;
            return (
              <tr key={code} className={acquise ? 'est-acquise' : ''}>
                <td className="carte-permis-code">{code}</td>
                <td>{libelle}</td>
                <td className="carte-permis-case">{acquise ? '✓' : ''}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="carte-permis-dates">
        <div><span>Date d'acquisition (cat. {categorie})</span><strong>{formatDate(a.date_examen) || '-'}</strong></div>
        <div><span>Date de délivrance</span><strong>{formatDate(a.acte_dresse_le) || '-'}</strong></div>
        <div><span>Date de fin de validité</span><strong>{acte.expire_le ? formatDate(acte.expire_le) : '-'}</strong></div>
        <div><span>Restrictions</span><strong>Néant</strong></div>
      </div>

      <div className="carte-permis-autorite">
        <SceauCarte texte="Direction Nationale des Transports Terrestres" />
        {a.delivre_par?.nom && (
          <div className="carte-permis-signataire">
            <strong>{[a.delivre_par.prenom, a.delivre_par.nom].filter(Boolean).join(' ')}</strong>
            <span>{a.delivre_par.qualite}</span>
          </div>
        )}
        {acte.qr && <img className="carte-permis-qr" src={acte.qr} alt="Code de vérification" />}
      </div>
      <p className="carte-permis-numero">N° {a.numero_document || '-'}</p>
    </div>
  );
}

// Un témoin se décrit par son nom et, s'il l'a fournie, sa pièce d'identité.
function mentionTemoin(t) {
  const nom = [t?.prenom, t?.nom].filter(Boolean).join(' ');
  if (!nom) return null;
  return t?.piece_identite ? `${nom} (${t.piece_identite})` : nom;
}

// Une mention absente s'écrit « — » et non rien : sur un acte, un champ
// vide laisse croire à un oubli d'impression.
function Ligne({ l, v }) {
  return (
    <div className="acte-ligne">
      <span>{l}</span>
      <strong>{v || '-'}</strong>
    </div>
  );
}

function formatDate(d) {
  if (!d) return null;
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return String(d);
  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
