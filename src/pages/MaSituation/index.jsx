/* Page « Ma situation » — recueil en trois étapes.
 *
 * Demandée en réunion le 29/11/2026 pour qualifier un rendez-vous avant qu'il
 * soit pris, et éviter les entretiens sans objet. Trois décisions prises ce
 * jour-là se lisent directement dans ce fichier :
 *
 *   - aucun montant exact n'est demandé, uniquement des tranches, et chaque
 *     question financière offre « Je préfère ne pas dire » ;
 *   - l'identité n'est pas ressaisie : nom, prénom et date de naissance sont
 *     remontés du compte, modifiables, et repartent dans `profiles`. Rien
 *     n'est dupliqué dans `user_situation` ;
 *   - la page dit à quoi sert la collecte, avant de collecter.
 *
 * La maquette fournie (EVOL/) couvre l'étape 1. Les étapes 2 et 3 n'y
 * figurent que par leur titre : leurs champs sont dérivés des notes de
 * réunion et restent à valider.
 */

import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ClipboardList, Check, Lock, ArrowRight, ArrowLeft,
  Trash2, ShieldCheck, UserCheck, CalendarDays,
} from 'lucide-react';
import Button from '../../components/ui/Button/Button';
import EspaceNav from '../../components/layout/EspaceNav/EspaceNav';
import { useAuth } from '../../contexts/AuthContext';
import { getSituation, saveSituation, deleteSituation, updateProfile } from '../../services/supabase';
import { ETAPES, TOTAL_CHAMPS, libelle } from '../../data/situation';
import { ageDepuisNaissance } from '../../utils/formatters';
import styles from './MaSituation.module.css';

/* Les trois champs d'identité vivent dans `profiles`, pas dans
   `user_situation` : ils sont enregistrés par updateProfile(). */
const CHAMPS_PROFIL = ['lastName', 'firstName', 'birthDate'];
const COLONNE_PROFIL = { lastName: 'last_name', firstName: 'first_name', birthDate: 'birth_date' };

export default function MaSituation() {
  const { user, profile, refreshProfile } = useAuth();

  const [situation, setSituation] = useState(null);
  const [chargement, setChargement] = useState(true);
  /* Saisies en cours, non encore enregistrées. Elles priment sur la valeur
     stockée : pas de synchronisation d'état à maintenir, donc pas de risque
     qu'un rafraîchissement du profil écrase ce que l'utilisateur est en train
     de taper. */
  const [saisies, setSaisies] = useState({});
  const [etapeIdx, setEtapeIdx] = useState(0);
  const [vueSynthese, setVueSynthese] = useState(false);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState('');

  useEffect(() => {
    if (!user?.id) return undefined;
    let annule = false;
    getSituation(user.id)
      .then((data) => { if (!annule) setSituation(data); })
      .catch((err) => { if (!annule) setErreur(err.message || 'Impossible de charger ta situation.'); })
      .finally(() => { if (!annule) setChargement(false); });
    return () => { annule = true; };
  }, [user?.id]);

  /* Valeur affichée d'un champ : la saisie en cours, sinon ce qui est stocké
     (profil pour l'identité, user_situation pour le reste). */
  const valeur = (cle) => {
    if (saisies[cle] !== undefined) return saisies[cle];
    if (CHAMPS_PROFIL.includes(cle)) return profile?.[COLONNE_PROFIL[cle]] ?? '';
    return situation?.[cle] ?? '';
  };

  const modifier = (cle) => (valeurSaisie) => {
    setSaisies((prev) => ({ ...prev, [cle]: valeurSaisie }));
    setErreur('');
  };

  /* « Je préfère ne pas dire » compte comme une réponse : c'est un choix
     explicite de l'utilisateur, pas un champ oublié. */
  const estRempli = (cle) => String(valeur(cle) ?? '').trim() !== '';

  const etapeComplete = (idx) => ETAPES[idx].champs.every((c) => estRempli(c.cle));
  /* Une étape s'ouvre quand toutes celles qui la précèdent sont complètes. */
  const etapeAccessible = (idx) => ETAPES.slice(0, idx).every((_, i) => etapeComplete(i));
  const premiereIncomplete = ETAPES.findIndex((_, i) => !etapeComplete(i));

  const champsRemplis = useMemo(
    () => ETAPES.flatMap((e) => e.champs).filter((c) => estRempli(c.cle)).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [saisies, situation, profile]
  );
  const pourcentage = Math.round((champsRemplis / TOTAL_CHAMPS) * 100);
  const parcoursComplet = champsRemplis === TOTAL_CHAMPS;

  /* Enregistre l'étape courante. Les champs d'identité partent vers
     `profiles`, les autres vers `user_situation` : deux destinations, une
     seule action pour l'utilisateur. */
  const enregistrerEtape = async () => {
    if (!user?.id) return false;
    const champs = ETAPES[etapeIdx].champs;
    const aEnregistrer = champs.filter((c) => saisies[c.cle] !== undefined);
    if (aEnregistrer.length === 0) return true;

    /* Même garde-fou que l'inscription et le profil : 15 ans minimum
       (RGPD art. 8 en France), 120 ans maximum pour attraper une faute de
       frappe sur l'année. */
    if (saisies.birthDate !== undefined && saisies.birthDate !== '') {
      const age = ageDepuisNaissance(saisies.birthDate);
      if (age === null) {
        setErreur('Date de naissance invalide.');
        return false;
      }
      if (age < 15 || age > 120) {
        setErreur('Tu dois avoir au moins 15 ans pour utiliser Booster.');
        return false;
      }
    }

    setEnregistrement(true);
    setErreur('');
    try {
      const versProfil = aEnregistrer.filter((c) => c.source === 'profil');
      if (versProfil.length > 0) {
        /* Les trois champs d'identité repartent ensemble, même si un seul a
           changé : updateProfile() recompose `full_name` à partir du prénom
           et du nom, donc un prénom absent de l'appel effacerait la moitié du
           nom complet. */
        await updateProfile(user.id, {
          firstName: String(valeur('firstName')).trim(),
          lastName:  String(valeur('lastName')).trim(),
          birthDate: valeur('birthDate') || null,
        });
        await refreshProfile?.();
      }

      const versSituation = aEnregistrer.filter((c) => c.source !== 'profil');
      if (versSituation.length > 0) {
        const data = await saveSituation(user.id, Object.fromEntries(
          versSituation.map((c) => [c.cle, saisies[c.cle]?.trim?.() ?? saisies[c.cle]])
        ));
        setSituation(data);
      }

      /* Les saisies enregistrées sortent du tampon : la valeur affichée vient
         désormais de la base, qui fait foi. */
      setSaisies((prev) => {
        const reste = { ...prev };
        aEnregistrer.forEach((c) => delete reste[c.cle]);
        return reste;
      });
      return true;
    } catch (err) {
      setErreur(err.message || "Impossible d'enregistrer. Réessaie.");
      return false;
    } finally {
      setEnregistrement(false);
    }
  };

  const suivant = async () => {
    if (!(await enregistrerEtape())) return;
    if (etapeIdx < ETAPES.length - 1) setEtapeIdx(etapeIdx + 1);
    else setVueSynthese(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const allerAEtape = async (idx) => {
    if (!etapeAccessible(idx)) return;
    await enregistrerEtape();
    setVueSynthese(false);
    setEtapeIdx(idx);
  };

  const effacer = async () => {
    if (!user?.id) return;
    setEnregistrement(true);
    try {
      await deleteSituation(user.id);
      setSituation(null);
      setSaisies({});
      setVueSynthese(false);
      setEtapeIdx(0);
    } catch (err) {
      setErreur(err.message || "Impossible d'effacer tes réponses.");
    } finally {
      setEnregistrement(false);
    }
  };

  if (chargement) {
    return (
      <div className={styles.page}>
        <div className="container">
          <EspaceNav />
          <p className={styles.chargement} aria-busy="true">Chargement de ta situation…</p>
        </div>
      </div>
    );
  }

  const etape = ETAPES[etapeIdx];

  return (
    <div className={styles.page}>
      <div className="container">
        <EspaceNav />

        {/* ─── En-tête : ce que la page fait, et où en est le parcours ─── */}
        <header className={styles.entete}>
          <div className={styles.enteteTexte}>
            <span className={styles.eyebrow}>
              Parcours guidé · Collecte factuelle, sans conseil
            </span>
            <h1 className={styles.titre}>Ma situation</h1>
            <p className={styles.intro}>
              Complète tes informations étape par étape. Elles servent à préparer ton
              rendez-vous avec un conseiller, et à rien d&apos;autre : aucun conseil
              n&apos;est formulé ici, aucune donnée n&apos;est transmise à un tiers.
            </p>
          </div>

          <div className={styles.carteCompletion}>
            <div className={styles.completionHead}>
              <span className={styles.completionLabel}>Complétion globale</span>
              <span className={styles.completionValeur}>{pourcentage} %</span>
            </div>
            <div
              className={styles.jauge}
              role="progressbar"
              aria-valuenow={champsRemplis}
              aria-valuemin={0}
              aria-valuemax={TOTAL_CHAMPS}
              aria-label="Progression du recueil"
            >
              <div className={styles.jaugeRemplie} style={{ width: `${pourcentage}%` }} />
            </div>
            <p className={styles.completionDetail}>
              {champsRemplis} / {TOTAL_CHAMPS} informations renseignées
            </p>
          </div>
        </header>

        {/* ─── Les trois étapes ─── */}
        <nav className={styles.stepper} aria-label="Étapes du recueil">
          {ETAPES.map((e, i) => {
            const complete = etapeComplete(i);
            const accessible = etapeAccessible(i);
            const courante = !vueSynthese && i === etapeIdx;
            return (
              <button
                key={e.id}
                type="button"
                onClick={() => allerAEtape(i)}
                disabled={!accessible}
                aria-current={courante ? 'step' : undefined}
                className={[
                  styles.step,
                  courante ? styles.stepCourant : '',
                  complete ? styles.stepComplet : '',
                  !accessible ? styles.stepBloque : '',
                ].join(' ')}
              >
                <span className={styles.stepPuce}>
                  {complete ? <Check size={14} /> : !accessible ? <Lock size={12} /> : i + 1}
                </span>
                <span className={styles.stepTexte}>
                  <span className={styles.stepTitre}>{e.titre}</span>
                  <span className={styles.stepEtat}>
                    {complete ? 'Complète'
                      : courante ? 'En cours'
                      : accessible ? 'À compléter'
                      : `Après l'étape ${premiereIncomplete + 1}`}
                  </span>
                </span>
              </button>
            );
          })}
        </nav>

        {erreur && <p className={styles.erreur} role="alert">{erreur}</p>}

        {vueSynthese ? (
          <Synthese
            valeur={valeur}
            onModifier={() => { setVueSynthese(false); setEtapeIdx(0); }}
            onEffacer={effacer}
            enregistrement={enregistrement}
            complet={parcoursComplet}
          />
        ) : (
          <section className={styles.carteEtape}>
            <div className={styles.carteEtapeHead}>
              <div>
                <span className={styles.etapeCompteur}>
                  Étape {etapeIdx + 1} sur {ETAPES.length}
                </span>
                <h2 className={styles.etapeTitre}>{etape.titre}</h2>
                <p className={styles.etapeResume}>{etape.resume}</p>
              </div>
              {etapeIdx === 0 && (
                <span className={styles.badgeCompte}>
                  <UserCheck size={14} /> Compte remonté automatiquement
                </span>
              )}
            </div>

            <ChampsEtape etape={etape} valeur={valeur} modifier={modifier} />

            <div className={styles.actions}>
              {etapeIdx > 0 && (
                <Button
                  variant="ghost"
                  size="md"
                  onClick={() => allerAEtape(etapeIdx - 1)}
                  disabled={enregistrement}
                >
                  <ArrowLeft size={16} /> Précédent
                </Button>
              )}
              <Button
                variant="primary"
                size="lg"
                onClick={suivant}
                loading={enregistrement}
                className={styles.actionPrincipale}
              >
                {etapeIdx === ETAPES.length - 1 ? 'Voir ma synthèse' : 'Suivant'}
                <ArrowRight size={16} />
              </Button>
            </div>
          </section>
        )}

        {/* ─── Information RGPD. Placée en bas et non en surimpression : elle
                doit être lisible sans bloquer la saisie. ─── */}
        <aside className={styles.encartRgpd}>
          <ShieldCheck size={18} className={styles.encartIcone} />
          <div>
            <p className={styles.encartTitre}>Ce que deviennent ces informations</p>
            <p className={styles.encartTexte}>
              Elles sont visibles de toi seul et des conseillers Booster qui préparent
              ton rendez-vous. Tu peux les corriger à tout moment, les effacer sans
              fermer ton compte, ou télécharger l&apos;ensemble de tes données depuis{' '}
              <Link to="/profil" className={styles.lien}>ton profil</Link>. Le détail
              des traitements figure dans la{' '}
              <Link to="/confidentialite" className={styles.lien}>
                politique de confidentialité
              </Link>.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

/* ─── Champs d'une étape ──────────────────────────────────────────────────── */
function ChampsEtape({ etape, valeur, modifier }) {
  const champsProfil = etape.champs.filter((c) => c.source === 'profil');
  const champsPropres = etape.champs.filter((c) => c.source !== 'profil');
  const age = ageDepuisNaissance(valeur('birthDate'));

  return (
    <div className={styles.champs}>
      {champsProfil.length > 0 && (
        <fieldset className={styles.blocCompte}>
          <legend className={styles.blocCompteLegende}>
            Données remontées depuis ton compte
            <span className={styles.blocCompteHint}>Modifiables, elles mettent à jour ton profil</span>
          </legend>

          <div className={styles.grille2}>
            <Champ id="sit-lastName" label="Nom">
              <input
                id="sit-lastName" type="text" className={styles.input}
                value={valeur('lastName')}
                onChange={(e) => modifier('lastName')(e.target.value)}
                autoComplete="family-name"
              />
            </Champ>
            <Champ id="sit-firstName" label="Prénom">
              <input
                id="sit-firstName" type="text" className={styles.input}
                value={valeur('firstName')}
                onChange={(e) => modifier('firstName')(e.target.value)}
                autoComplete="given-name"
              />
            </Champ>
          </div>

          <Champ
            id="sit-birthDate"
            label={<><CalendarDays size={14} /> Date de naissance</>}
            apres={age !== null && <span className={styles.badgeAge}>Âge réel : {age} ans</span>}
          >
            <input
              id="sit-birthDate" type="date" className={styles.input}
              value={valeur('birthDate')}
              onChange={(e) => modifier('birthDate')(e.target.value)}
              autoComplete="bday"
            />
          </Champ>
        </fieldset>
      )}

      {champsPropres.map((champ) => {
        /* Le statut passe en pilules : cinq choix courts, qu'on veut voir tous
           à la fois pour se situer d'un coup d'œil. */
        if (champ.cle === 'statut') {
          return (
            <fieldset key={champ.cle} className={styles.champ}>
              <legend className={styles.label}>{champ.label}</legend>
              <div className={styles.pilules}>
                {champ.options.map((option) => (
                  <label
                    key={option.code}
                    className={[
                      styles.pilule,
                      valeur(champ.cle) === option.code ? styles.piluleActive : '',
                    ].join(' ')}
                  >
                    <input
                      type="radio"
                      name={champ.cle}
                      value={option.code}
                      checked={valeur(champ.cle) === option.code}
                      onChange={(e) => modifier(champ.cle)(e.target.value)}
                    />
                    {option.label}
                  </label>
                ))}
              </div>
            </fieldset>
          );
        }

        if (champ.texte) {
          return (
            <Champ key={champ.cle} id={`sit-${champ.cle}`} label={champ.label}>
              <input
                id={`sit-${champ.cle}`} type="text" className={styles.input}
                placeholder="Ex. : Montpellier"
                value={valeur(champ.cle)}
                onChange={(e) => modifier(champ.cle)(e.target.value)}
                autoComplete="address-level2"
              />
            </Champ>
          );
        }

        return (
          <Champ key={champ.cle} id={`sit-${champ.cle}`} label={champ.label}>
            <select
              id={`sit-${champ.cle}`} className={styles.select}
              value={valeur(champ.cle)}
              onChange={(e) => modifier(champ.cle)(e.target.value)}
            >
              <option value="">— Sélectionner —</option>
              {champ.options.map((option) => (
                <option key={option.code} value={option.code}>{option.label}</option>
              ))}
            </select>
          </Champ>
        );
      })}
    </div>
  );
}

function Champ({ id, label, apres, children }) {
  return (
    <div className={styles.champ}>
      <div className={styles.labelRangee}>
        <label htmlFor={id} className={styles.label}>{label}</label>
        {apres}
      </div>
      {children}
    </div>
  );
}

/* ─── Synthèse de fin de parcours ─────────────────────────────────────────── */
/* Récapitulatif à l'écran de tout ce qui a été renseigné. Pas de fichier
   généré ici : l'export destiné aux associés est encore à arbitrer, et
   l'export RGPD complet existe déjà dans le profil. */
function Synthese({ valeur, onModifier, onEffacer, enregistrement, complet }) {
  const [confirmation, setConfirmation] = useState(false);

  return (
    <section className={styles.carteEtape}>
      <div className={styles.carteEtapeHead}>
        <div>
          <span className={styles.etapeCompteur}>Fiche synthèse</span>
          <h2 className={styles.etapeTitre}>Ce que tu as renseigné</h2>
          <p className={styles.etapeResume}>
            {complet
              ? 'Tout est complété. Ton conseiller part de ces éléments pour préparer le rendez-vous.'
              : 'Il reste des champs vides. Ce qui manque sera simplement demandé pendant le rendez-vous.'}
          </p>
        </div>
        <span className={styles.badgeCompte}>
          <ClipboardList size={14} /> Lecture seule
        </span>
      </div>

      <div className={styles.synthese}>
        {ETAPES.map((etape) => (
          <div key={etape.id} className={styles.syntheseBloc}>
            <h3 className={styles.syntheseTitre}>{etape.titre}</h3>
            <dl className={styles.syntheseListe}>
              {etape.champs.map((champ) => {
                const brut = valeur(champ.cle);
                const affiche = champ.options ? libelle(champ.options, brut) : brut;
                return (
                  <div key={champ.cle} className={styles.syntheseLigne}>
                    <dt className={styles.syntheseCle}>{champ.label}</dt>
                    <dd className={affiche ? styles.syntheseVal : styles.syntheseVide}>
                      {affiche || 'Non renseigné'}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>
        ))}
      </div>

      <div className={styles.actions}>
        <Button variant="outline" size="md" onClick={onModifier} disabled={enregistrement}>
          <ArrowLeft size={16} /> Modifier mes réponses
        </Button>
        {confirmation ? (
          <div className={styles.confirmation}>
            <span className={styles.confirmationTexte}>
              Effacer toutes tes réponses ? Ton compte et ta progression sont conservés.
            </span>
            <Button variant="ghost" size="sm" onClick={() => setConfirmation(false)}>
              Annuler
            </Button>
            <Button variant="primary" size="sm" onClick={onEffacer} loading={enregistrement}>
              Confirmer
            </Button>
          </div>
        ) : (
          <button
            type="button"
            className={styles.effacer}
            onClick={() => setConfirmation(true)}
            disabled={enregistrement}
          >
            <Trash2 size={14} /> Effacer mes réponses
          </button>
        )}
      </div>
    </section>
  );
}
