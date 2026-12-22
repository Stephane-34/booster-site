/* Page « Ma situation » — recueil en trois étapes puis synthèse.
 *
 * Reprend la maquette du 14/12/2026 : mêmes étapes, mêmes champs, mêmes règles
 * d'apparition. Trois comportements s'y jouent, et expliquent la forme du
 * composant :
 *
 *   - le bloc conjoint apparaît sur « Marié(e) », « Pacsé(e) » ou
 *     « Concubinage », et ses quatre champs entrent alors dans le compteur de
 *     complétion, qui passe de 15 à 19 ;
 *   - l'étape patrimoine reste verrouillée tant que l'identité est incomplète,
 *     en disant lesquels des champs manquent ;
 *   - le PER et les crédits d'impôt n'apparaissent que si l'utilisateur
 *     déclare en avoir.
 *
 * L'identité (nom, prénom, naissance) vit dans `profiles` et n'est pas
 * dupliquée ici : modifiée depuis l'étape 1, elle repart dans le profil.
 */

import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Lock, ArrowRight, ArrowLeft, ShieldCheck,
  UserCheck, CalendarDays, Plus, X, Users,
} from 'lucide-react';
import Button from '../../components/ui/Button/Button';
import EspaceNav from '../../components/layout/EspaceNav/EspaceNav';
import { useAuth } from '../../contexts/AuthContext';
import { getSituation, saveSituation, deleteSituation, updateProfile } from '../../services/supabase';
import {
  ETAPES, STATUTS, SITUATIONS_FAMILIALES, LOGEMENTS, NOMBRES_ENFANTS,
  RYTHMES_EPARGNE, CREDITS_IMPOT, ORIGINES_CAPITAUX,
  CATEGORIES_SALARIALES, REGIMES_INDEPENDANT, REGIMES_MATRIMONIAUX,
  TYPES_AUTRES_REVENUS, FREQUENCES_REVENU, TYPES_PRETS,
  POSTES_CHARGES, ENVELOPPES_PLACEMENT,
  estEnCouple, controlesCompletion, champsPersonnelsManquants,
} from '../../data/situation';
import { ageDepuisNaissance, formatCurrency } from '../../utils/formatters';
import {
  revenusPersonne, montantsPer, autresRevenus, totauxPrets, projetsDeVie, avantageLigne,
} from '../../utils/fiscalite';
import Synthese from './Synthese';
import styles from './MaSituation.module.css';

const CHAMPS_PROFIL = { lastName: 'last_name', firstName: 'first_name', birthDate: 'birth_date' };

/* Ce que chaque étape enregistre. Le découpage sert à n'écrire que l'étape
   qu'on quitte : valider l'étape 2 ne doit pas réécrire l'étape 1. */
const CHAMPS_ETAPE = [
  ['statut', 'categorie_salariale', 'regime_independant', 'situation_familiale',
   'regime_matrimonial', 'parent_isole', 'nombre_enfants', 'conjoint_nom', 'conjoint_prenom',
   'conjoint_naissance', 'conjoint_statut', 'conjoint_categorie_salariale',
   'conjoint_regime_independant', 'ville', 'logement'],
  ['mode_saisie_revenu', 'revenu_mensuel', 'conjoint_revenu_mensuel',
   'frais_reels_actif', 'frais_reels_montant', 'taux_pas',
   'autres_revenus_actifs', 'autres_revenus',
   'per_montant_annuel', 'conjoint_per_montant', 'per_plafond_perso', 'conjoint_per_plafond_perso',
   'credits_impot_actifs', 'credits_impot',
   'credits_en_cours_actifs', 'credits_en_cours', 'taux_simulation_pret',
   'projets_actifs', 'projets',
   'charges_mensuelles', 'charges_detaillees', 'charge_loyer', 'charge_energie',
   'charge_alimentation', 'charge_transport', 'charge_assurances', 'charge_autres',
   'epargne_mensuelle', 'conjoint_epargne_mensuelle', 'rythme_epargne', 'per_dans_taux_epargne'],
  ['epargne_livret', 'conjoint_epargne_livret', 'placements', 'conjoint_placements',
   'enveloppes_detaillees', 'env_assurance_vie', 'env_pea', 'env_cto', 'env_pee', 'env_per',
   'compte_courant', 'immobilier', 'dettes', 'dettes_renseignees', 'origine_capitaux'],
];

/* Les trois listes à longueur variable, stockées en jsonb. */
const CHAMPS_LISTE = ['credits_impot', 'autres_revenus', 'credits_en_cours', 'projets'];

/* Les champs qui partent en nombre vers des colonnes numériques : une chaîne
   vide y deviendrait une erreur de type. */
const CHAMPS_NUMERIQUES = [
  'revenu_mensuel', 'conjoint_revenu_mensuel', 'charges_mensuelles', 'epargne_mensuelle',
  'conjoint_epargne_mensuelle', 'per_montant_annuel', 'conjoint_per_montant',
  'per_plafond_perso', 'conjoint_per_plafond_perso', 'frais_reels_montant', 'taux_pas',
  'taux_simulation_pret', 'charge_loyer', 'charge_energie', 'charge_alimentation',
  'charge_transport', 'charge_assurances', 'charge_autres',
  'epargne_livret', 'conjoint_epargne_livret', 'placements', 'conjoint_placements',
  'env_assurance_vie', 'env_pea', 'env_cto', 'env_pee', 'env_per',
  'compte_courant', 'immobilier', 'dettes', 'nombre_enfants',
];

/* Valeurs par défaut des champs dont l'absence ne veut pas dire « vide ». */
const DEFAUTS = {
  mode_saisie_revenu: 'net',
  per_dans_taux_epargne: true,
  taux_simulation_pret: 3.5,
};

export default function MaSituation() {
  const { user, profile, refreshProfile } = useAuth();

  const [situation, setSituation] = useState(null);
  const [chargement, setChargement] = useState(true);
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

  /* Valeur affichée : la saisie en cours prime, sinon ce qui est stocké. Pas de
     synchronisation d'état à maintenir, donc aucun risque qu'un rafraîchissement
     du profil écrase ce que l'utilisateur est en train de taper. */
  const valeur = (cle) => {
    if (saisies[cle] !== undefined) return saisies[cle];
    if (CHAMPS_PROFIL[cle]) return profile?.[CHAMPS_PROFIL[cle]] ?? '';
    const stocke = situation?.[cle];
    if (stocke === null || stocke === undefined) {
      if (CHAMPS_LISTE.includes(cle)) return [];
      if (cle in DEFAUTS) return DEFAUTS[cle];
      if (cle.endsWith('_actif') || cle.endsWith('_actifs') || cle === 'dettes_renseignees'
        || cle === 'charges_detaillees' || cle === 'enveloppes_detaillees' || cle === 'parent_isole') return false;
      return '';
    }
    return stocke;
  };

  const modifier = (cle) => (v) => {
    setSaisies((prev) => ({ ...prev, [cle]: v }));
    setErreur('');
  };

  /* Toutes les valeurs à plat, telles que les attendent les calculs et le
     compteur de complétion. */
  const toutes = () => {
    const cles = [...Object.keys(CHAMPS_PROFIL), ...CHAMPS_ETAPE.flat()];
    return Object.fromEntries(cles.map((c) => [c, valeur(c)]));
  };

  const v = toutes();
  const completion = controlesCompletion(v);
  const manquants = champsPersonnelsManquants(v);
  const patrimoineVerrouille = manquants.length > 0;
  const enCouple = estEnCouple(v.situation_familiale);

  const etapeAccessible = (idx) => (idx === 2 ? !patrimoineVerrouille : true);

  const enregistrerEtape = async (idx = etapeIdx) => {
    if (!user?.id) return false;
    const modifiees = CHAMPS_ETAPE[idx].filter((c) => saisies[c] !== undefined);
    const profilModifie = Object.keys(CHAMPS_PROFIL).some((c) => saisies[c] !== undefined);
    if (modifiees.length === 0 && !profilModifie) return true;

    /* Même garde-fou que l'inscription : 15 ans minimum (RGPD art. 8), 120 ans
       maximum pour attraper une faute de frappe sur l'année. */
    if (saisies.birthDate) {
      const age = ageDepuisNaissance(saisies.birthDate);
      if (age === null) { setErreur('Date de naissance invalide.'); return false; }
      if (age < 15 || age > 120) { setErreur('Tu dois avoir au moins 15 ans pour utiliser Booster.'); return false; }
    }

    setEnregistrement(true);
    setErreur('');
    try {
      if (profilModifie) {
        /* Les trois champs d'identité repartent ensemble : updateProfile()
           recompose full_name depuis le prénom et le nom, un prénom absent de
           l'appel effacerait la moitié du nom complet. */
        await updateProfile(user.id, {
          firstName: String(valeur('firstName')).trim(),
          lastName:  String(valeur('lastName')).trim(),
          birthDate: valeur('birthDate') || null,
        });
        await refreshProfile?.();
      }

      if (modifiees.length > 0) {
        const patch = Object.fromEntries(modifiees.map((c) => {
          const brut = saisies[c];
          if (CHAMPS_LISTE.includes(c)) return [c, brut ?? []];
          if (typeof brut === 'boolean') return [c, brut];
          if (brut === '' || brut === null || brut === undefined) {
            /* Les colonnes à valeur par défaut non nulle refusent le vide. */
            return [c, c in DEFAUTS ? DEFAUTS[c] : null];
          }
          return [c, CHAMPS_NUMERIQUES.includes(c) ? Number(brut) : brut];
        }));
        setSituation(await saveSituation(user.id, patch));
      }

      setSaisies((prev) => {
        const reste = { ...prev };
        [...modifiees, ...Object.keys(CHAMPS_PROFIL)].forEach((c) => delete reste[c]);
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

  const allerA = async (idx) => {
    if (!(await enregistrerEtape())) return;
    setVueSynthese(false);
    setEtapeIdx(idx);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const suivant = async () => {
    if (!(await enregistrerEtape())) return;
    if (etapeIdx < 2) setEtapeIdx(etapeIdx + 1);
    else setVueSynthese(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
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

  return (
    <div className={styles.page}>
      <div className="container">
        <EspaceNav />

        <header className={styles.entete}>
          <div className={styles.enteteTexte}>
            <span className={styles.eyebrow}>Parcours guidé · Collecte factuelle, sans conseil</span>
            <h1 className={styles.titre}>Ma situation</h1>
            <p className={styles.intro}>
              Complète tes informations étape par étape. Elles servent à préparer ton
              rendez-vous et à construire ta synthèse en fin de parcours. Rien n&apos;est
              transmis à un tiers sans que tu le demandes.
            </p>
          </div>

          <div className={styles.carteCompletion}>
            <div className={styles.completionHead}>
              <span className={styles.completionLabel}>Complétion globale</span>
              <span className={styles.completionValeur}>{completion.pct} %</span>
            </div>
            <div
              className={styles.jauge}
              role="progressbar"
              aria-valuenow={completion.remplis}
              aria-valuemin={0}
              aria-valuemax={completion.total}
              aria-label="Progression du recueil"
            >
              <div className={styles.jaugeRemplie} style={{ width: `${completion.pct}%` }} />
            </div>
            <p className={styles.completionDetail}>
              {completion.remplis} / {completion.total} informations renseignées
            </p>
          </div>
        </header>

        <nav className={styles.stepper} aria-label="Étapes du recueil">
          {ETAPES.map((e, i) => {
            const courante = !vueSynthese && i === etapeIdx;
            const accessible = etapeAccessible(i);
            return (
              <button
                key={e.id}
                type="button"
                onClick={() => allerA(i)}
                disabled={!accessible}
                aria-current={courante ? 'step' : undefined}
                className={[
                  styles.step,
                  courante ? styles.stepCourant : '',
                  !accessible ? styles.stepBloque : '',
                ].join(' ')}
              >
                <span className={styles.stepPuce}>
                  {!accessible ? <Lock size={12} /> : i + 1}
                </span>
                <span className={styles.stepTexte}>
                  <span className={styles.stepTitre}>{e.titre}</span>
                  <span className={styles.stepEtat}>
                    {!accessible ? 'Bloqué (infos perso incomplètes)'
                      : courante ? 'En cours'
                      : i === 0 ? 'Compte remonté' : 'Accessible'}
                  </span>
                </span>
              </button>
            );
          })}
        </nav>

        {erreur && <p className={styles.erreur} role="alert">{erreur}</p>}

        {vueSynthese ? (
          <Synthese
            v={v}
            onModifier={() => { setVueSynthese(false); setEtapeIdx(0); }}
            onEffacer={effacer}
            enregistrement={enregistrement}
          />
        ) : (
          <section className={styles.carteEtape}>
            <div className={styles.carteEtapeHead}>
              <div>
                <span className={styles.etapeCompteur}>Étape {etapeIdx + 1} sur 3</span>
                <h2 className={styles.etapeTitre}>{ETAPES[etapeIdx].titre}</h2>
                <p className={styles.etapeResume}>{ETAPES[etapeIdx].resume}</p>
              </div>
              {etapeIdx === 0 && (
                <span className={styles.badgeCompte}>
                  <UserCheck size={14} /> Compte remonté automatiquement
                </span>
              )}
            </div>

            {etapeIdx === 0 && <EtapePerso v={v} valeur={valeur} modifier={modifier} enCouple={enCouple} />}
            {etapeIdx === 1 && <EtapeRevenus v={v} valeur={valeur} modifier={modifier} enCouple={enCouple} />}
            {etapeIdx === 2 && (
              <EtapePatrimoine
                v={v} valeur={valeur} modifier={modifier}
                verrouille={patrimoineVerrouille} manquants={manquants}
                enCouple={enCouple}
                prenom={String(valeur('firstName') || '').trim() || 'Toi'}
                prenomConjoint={String(valeur('conjoint_prenom') || '').trim() || 'Conjoint'}
              />
            )}

            <div className={styles.actions}>
              {etapeIdx > 0 && (
                <Button variant="ghost" size="md" onClick={() => allerA(etapeIdx - 1)} disabled={enregistrement}>
                  <ArrowLeft size={16} /> Précédent
                </Button>
              )}
              <Button
                variant="primary" size="lg" onClick={suivant}
                loading={enregistrement} className={styles.actionPrincipale}
                disabled={etapeIdx === 2 && patrimoineVerrouille}
              >
                {etapeIdx === 2 ? 'Voir ma synthèse' : 'Suivant'}
                <ArrowRight size={16} />
              </Button>
            </div>
          </section>
        )}

        <aside className={styles.encartRgpd}>
          <ShieldCheck size={18} className={styles.encartIcone} />
          <div>
            <p className={styles.encartTitre}>Ce que deviennent ces informations</p>
            <p className={styles.encartTexte}>
              Elles sont visibles de toi seul et des conseillers Booster qui préparent ton
              rendez-vous. Si tu renseignes les informations de ton conjoint, préviens-le :
              ce sont ses données, et il peut en demander l&apos;effacement comme toi.
              Tu peux tout corriger à tout moment, effacer ce recueil sans fermer ton compte,
              ou télécharger l&apos;ensemble de tes données depuis{' '}
              <Link to="/profil" className={styles.lien}>ton profil</Link>. Le détail des
              traitements figure dans la{' '}
              <Link to="/confidentialite" className={styles.lien}>politique de confidentialité</Link>.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

/* ─── Briques de formulaire ──────────────────────────────────────────────── */

function Champ({ id, label, hint, apres, children }) {
  return (
    <div className={styles.champ}>
      <div className={styles.labelRangee}>
        <label htmlFor={id} className={styles.label}>{label}</label>
        {apres}
      </div>
      {children}
      {hint && <p className={styles.hint}>{hint}</p>}
    </div>
  );
}

function Select({ id, options, valeur, onChange, placeholder = '— Sélectionner —' }) {
  return (
    <select id={id} className={styles.select} value={valeur ?? ''} onChange={(e) => onChange(e.target.value)}>
      {/* `placeholder={null}` pour un champ dont la première option est déjà une
          réponse valable : sans cela l'option vide ferait doublon avec elle. */}
      {placeholder !== null && <option value="">{placeholder}</option>}
      {options.map((o) => <option key={o.code} value={o.code}>{o.label}</option>)}
    </select>
  );
}

function Euros({ id, valeur, onChange, placeholder = '0', suffixe = '€ / mois', readOnly = false }) {
  return (
    <div className={styles.montantWrap}>
      <input
        id={id} type="number" min="0" step="1" inputMode="numeric"
        className={styles.input} placeholder={placeholder} readOnly={readOnly}
        value={valeur === '' || valeur === null || valeur === undefined ? '' : valeur}
        onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
      />
      <span className={styles.montantSuffixe}>{suffixe}</span>
    </div>
  );
}

function Pilules({ nom, options, valeur, onChange }) {
  return (
    <div className={styles.pilules}>
      {options.map((o) => (
        <label key={o.code} className={[styles.pilule, valeur === o.code ? styles.piluleActive : ''].join(' ')}>
          <input type="radio" name={nom} value={o.code} checked={valeur === o.code}
            onChange={(e) => onChange(e.target.value)} />
          {o.label}
        </label>
      ))}
    </div>
  );
}

function Bascule({ actif, onChange, labelOui = 'Oui', labelNon = 'Non' }) {
  return (
    <div className={styles.bascule}>
      <button type="button" onClick={() => onChange(false)}
        className={[styles.basculeBtn, !actif ? styles.basculeActif : ''].join(' ')}>{labelNon}</button>
      <button type="button" onClick={() => onChange(true)}
        className={[styles.basculeBtn, actif ? styles.basculeActif : ''].join(' ')}>{labelOui}</button>
    </div>
  );
}

/* ─── Étape 1 · informations personnelles ────────────────────────────────── */

function EtapePerso({ v, valeur, modifier, enCouple }) {
  const age = ageDepuisNaissance(valeur('birthDate'));

  return (
    <div className={styles.champs}>
      <fieldset className={styles.blocCompte}>
        <legend className={styles.blocCompteLegende}>
          Données remontées depuis ton compte
          <span className={styles.blocCompteHint}>Modifiables, elles mettent à jour ton profil</span>
        </legend>

        <div className={styles.grille2}>
          <Champ id="sit-lastName" label="Nom (issu du compte)">
            <input id="sit-lastName" type="text" className={styles.input}
              value={valeur('lastName')} onChange={(e) => modifier('lastName')(e.target.value)}
              autoComplete="family-name" />
          </Champ>
          <Champ id="sit-firstName" label="Prénom (issu du compte)">
            <input id="sit-firstName" type="text" className={styles.input}
              value={valeur('firstName')} onChange={(e) => modifier('firstName')(e.target.value)}
              autoComplete="given-name" />
          </Champ>
        </div>

        <Champ
          id="sit-birthDate"
          label={<><CalendarDays size={14} /> Date de naissance</>}
          apres={age !== null && <span className={styles.badgeAge}>Âge réel : {age} ans</span>}
        >
          <input id="sit-birthDate" type="date" className={styles.input}
            value={valeur('birthDate')} onChange={(e) => modifier('birthDate')(e.target.value)}
            autoComplete="bday" />
        </Champ>
      </fieldset>

      <fieldset className={styles.champ}>
        <legend className={styles.label}>Statut actuel</legend>
        <Pilules nom="statut" options={STATUTS} valeur={v.statut} onChange={modifier('statut')} />
      </fieldset>

      {/* Deux précisions qui ne concernent qu'un statut, et qui changent le
          calcul : la catégorie fixe le taux de cotisations qui fait passer du
          brut au net, le régime fixe l'abattement de l'indépendant. */}
      {v.statut === 'salarie' && (
        <Champ id="sit-categorie" label="Catégorie salariale"
          hint="Sert à convertir entre brut et net, et à estimer l'assiette imposable.">
          <Select id="sit-categorie" options={CATEGORIES_SALARIALES} placeholder={null}
            valeur={v.categorie_salariale || 'non_cadre'} onChange={modifier('categorie_salariale')} />
        </Champ>
      )}
      {v.statut === 'independant' && (
        <Champ id="sit-regime-indep" label="Régime fiscal"
          hint="Le montant que tu déclares est retenu tel quel, l'abattement dépend du régime.">
          <Select id="sit-regime-indep" options={REGIMES_INDEPENDANT} placeholder={null}
            valeur={v.regime_independant || 'reel'} onChange={modifier('regime_independant')} />
        </Champ>
      )}

      <div className={styles.grille2}>
        <Champ id="sit-famille" label="Situation familiale">
          <Select id="sit-famille" options={SITUATIONS_FAMILIALES}
            valeur={v.situation_familiale} onChange={modifier('situation_familiale')} />
        </Champ>
        <Champ id="sit-enfants" label="Nombre d'enfants à charge"
          hint="Il pèse sur le quotient familial, donc sur l'impôt estimé en fin de parcours.">
          <Select id="sit-enfants" options={NOMBRES_ENFANTS} placeholder={null}
            valeur={String(v.nombre_enfants ?? 0)} onChange={(x) => modifier('nombre_enfants')(Number(x))} />
        </Champ>
      </div>

      {/* Le régime matrimonial ne change aucun calcul : il sert au conseiller
          pour la transmission et la séparation des patrimoines. */}
      {['marie', 'pacse'].includes(v.situation_familiale) && (
        <Champ id="sit-regime-mat" label="Régime matrimonial ou de PACS (facultatif)">
          <Select id="sit-regime-mat" options={REGIMES_MATRIMONIAUX} placeholder="— Non précisé —"
            valeur={v.regime_matrimonial} onChange={modifier('regime_matrimonial')} />
        </Champ>
      )}

      {/* Case T : une demi-part de plus pour qui élève seul ses enfants. Elle
          ne s'ouvre donc qu'à une personne seule ayant au moins un enfant. */}
      {!enCouple && ['celibataire', 'divorce', 'veuf'].includes(v.situation_familiale)
        && Number(v.nombre_enfants) > 0 && (
        <div className={styles.blocOption}>
          <div className={styles.rangeeOption}>
            <div className={styles.optionTexte}>
              <span className={styles.labelRangee}>Parent isolé (case T)</span>
              <span className={styles.hint}>
                Tu élèves seul tes enfants : une demi-part fiscale s&apos;ajoute au foyer.
              </span>
            </div>
            <Bascule actif={!!v.parent_isole} onChange={modifier('parent_isole')} />
          </div>
        </div>
      )}

      {/* Bloc conjoint : n'apparaît qu'en couple, et ses quatre champs entrent
          alors dans le compteur de complétion. */}
      {enCouple && (
        <fieldset className={styles.blocConjoint}>
          <legend className={styles.blocCompteLegende}>
            <Users size={14} /> Conjoint / Partenaire
            <span className={styles.blocCompteHint}>
              Ce sont les données d&apos;une autre personne : préviens-la.
            </span>
          </legend>

          <div className={styles.grille2}>
            <Champ id="sit-conj-nom" label="Nom du conjoint / partenaire">
              <input id="sit-conj-nom" type="text" className={styles.input}
                value={valeur('conjoint_nom')} onChange={(e) => modifier('conjoint_nom')(e.target.value)} />
            </Champ>
            <Champ id="sit-conj-prenom" label="Prénom du conjoint / partenaire">
              <input id="sit-conj-prenom" type="text" className={styles.input}
                value={valeur('conjoint_prenom')} onChange={(e) => modifier('conjoint_prenom')(e.target.value)} />
            </Champ>
          </div>

          <div className={styles.grille2}>
            <Champ id="sit-conj-naissance" label="Date de naissance">
              <input id="sit-conj-naissance" type="date" className={styles.input}
                value={valeur('conjoint_naissance')} onChange={(e) => modifier('conjoint_naissance')(e.target.value)} />
            </Champ>
            <Champ id="sit-conj-statut" label="Statut actuel">
              <Select id="sit-conj-statut" options={STATUTS}
                valeur={v.conjoint_statut} onChange={modifier('conjoint_statut')} />
            </Champ>
          </div>

          {v.conjoint_statut === 'salarie' && (
            <Champ id="sit-conj-categorie" label="Catégorie salariale">
              <Select id="sit-conj-categorie" options={CATEGORIES_SALARIALES} placeholder={null}
                valeur={v.conjoint_categorie_salariale || 'non_cadre'}
                onChange={modifier('conjoint_categorie_salariale')} />
            </Champ>
          )}
          {v.conjoint_statut === 'independant' && (
            <Champ id="sit-conj-regime" label="Régime fiscal">
              <Select id="sit-conj-regime" options={REGIMES_INDEPENDANT} placeholder={null}
                valeur={v.conjoint_regime_independant || 'reel'}
                onChange={modifier('conjoint_regime_independant')} />
            </Champ>
          )}
        </fieldset>
      )}

      <div className={styles.grille2}>
        <Champ id="sit-ville" label="Ville de résidence">
          <input id="sit-ville" type="text" className={styles.input} placeholder="Ex. : Aix-en-Provence"
            value={valeur('ville')} onChange={(e) => modifier('ville')(e.target.value)}
            autoComplete="address-level2" />
        </Champ>
        <Champ id="sit-logement" label="Type de logement">
          <Select id="sit-logement" options={LOGEMENTS} valeur={v.logement} onChange={modifier('logement')} />
        </Champ>
      </div>
    </div>
  );
}

/* ─── Étape 2 · revenus, charges, épargne & crédits ──────────────────────── */

/* Six sous-sections, comme la maquette : revenus professionnels, autres
   revenus, PER, crédits d'impôt, prêts en cours, projets de vie. Les quatre
   dernières sont facultatives et repliées derrière une bascule : un étudiant
   sans crédit ni projet ne doit pas traverser quatre blocs vides. */
function EtapeRevenus({ v, valeur, modifier, enCouple }) {
  const prenom = String(valeur('firstName') || '').trim() || 'Toi';
  const prenomConjoint = String(valeur('conjoint_prenom') || '').trim() || 'Conjoint';

  const r1 = revenusPersonne(v, 'declarant');
  const r2 = revenusPersonne(v, 'conjoint');
  const per = montantsPer(v);
  const autres = autresRevenus(v);
  const prets = totauxPrets(v);
  const projets = projetsDeVie(v);
  const detailCharges = POSTES_CHARGES.reduce((s2, poste) => s2 + Math.max(0, Number(v[poste.cle]) || 0), 0);

  const listes = {
    autres_revenus:   { modele: { type: TYPES_AUTRES_REVENUS[0].code, montant: '', frequence: 'mensuel', beneficiaire: 'commun' } },
    credits_impot:    { modele: { type: CREDITS_IMPOT[0].code, montant: '' } },
    credits_en_cours: { modele: { type: TYPES_PRETS[0].code, mensualite: '', capital_restant: '', annee_fin: '' } },
    projets:          { modele: { libelle: '', montant_cible: '', deja_epargne: '', horizon_ans: 5 } },
  };
  const lignesDe = (cle) => (Array.isArray(v[cle]) ? v[cle] : []);
  const majLigne = (cle, idx, champ, val) =>
    modifier(cle)(lignesDe(cle).map((l, i) => (i === idx ? { ...l, [champ]: val } : l)));
  const ajouterLigne = (cle) => modifier(cle)([...lignesDe(cle), { ...listes[cle].modele }]);
  const retirerLigne = (cle, idx) => modifier(cle)(lignesDe(cle).filter((_, i) => i !== idx));

  const conversion = (r) => {
    if (r.independant) return 'Revenu d\'activité indépendante, retenu tel quel.';
    if (!r.net && !r.brut) return null;
    return v.mode_saisie_revenu === 'brut'
      ? `Net estimé : ${formatCurrency(r.net)} par mois (environ ${Math.round(r.taux * 100)} % de cotisations)`
      : `Brut estimé : ${formatCurrency(r.brut)} par mois (environ ${Math.round(r.taux * 100)} % de cotisations)`;
  };

  return (
    <div className={styles.champs}>

      {/* 2A · revenus professionnels */}
      <fieldset className={styles.blocOption}>
        <legend className={styles.blocCompteLegende}>
          Revenus professionnels
          <span className={styles.blocCompteHint}>Le montant saisi peut être un net ou un brut</span>
        </legend>

        <Pilules nom="mode-revenu" valeur={v.mode_saisie_revenu || 'net'}
          onChange={modifier('mode_saisie_revenu')}
          options={[{ code: 'net', label: 'Je saisis mon net' }, { code: 'brut', label: 'Je saisis mon brut' }]} />

        <div className={styles.grille2}>
          <Champ id="sit-revenu"
            label={enCouple ? `Revenus mensuels (${prenom})` : 'Revenus mensuels'}
            hint={conversion(r1)}>
            <Euros id="sit-revenu" valeur={valeur('revenu_mensuel')} onChange={modifier('revenu_mensuel')} />
          </Champ>
          {enCouple && (
            <Champ id="sit-revenu-conj" label={`Revenus mensuels (${prenomConjoint})`} hint={conversion(r2)}>
              <Euros id="sit-revenu-conj" valeur={valeur('conjoint_revenu_mensuel')}
                onChange={modifier('conjoint_revenu_mensuel')} />
            </Champ>
          )}
        </div>

        {enCouple && (
          <p className={styles.totalLigne}>
            Total net du foyer : <strong>{formatCurrency(r1.net + r2.net)} par mois</strong>
          </p>
        )}

        <div className={styles.rangeeOption}>
          <div className={styles.optionTexte}>
            <span className={styles.labelRangee}>Déclarer aux frais réels</span>
            <span className={styles.hint}>
              Remplace l&apos;abattement forfaitaire de 10 % par tes frais justifiés.
            </span>
          </div>
          <Bascule actif={!!v.frais_reels_actif} onChange={modifier('frais_reels_actif')} />
        </div>
        {v.frais_reels_actif && (
          <Champ id="sit-frais-reels" label="Montant annuel des frais réels">
            <Euros id="sit-frais-reels" suffixe="€ / an" valeur={valeur('frais_reels_montant')}
              onChange={modifier('frais_reels_montant')} />
          </Champ>
        )}

        <Champ id="sit-pas" label="Taux de prélèvement à la source (facultatif)"
          hint="Celui qui figure sur ta fiche de paie : la synthèse le comparera au taux estimé.">
          <div className={styles.montantWrap}>
            <input id="sit-pas" type="number" min="0" max="45" step="0.1" className={styles.input}
              placeholder="0" value={valeur('taux_pas')}
              onChange={(e) => modifier('taux_pas')(e.target.value)} />
            <span className={styles.montantSuffixe}>%</span>
          </div>
        </Champ>
      </fieldset>

      {/* 2A-bis · autres revenus */}
      <fieldset className={styles.blocOption}>
        <legend className={styles.blocCompteLegende}>
          Autres revenus du foyer
          <span className={styles.blocCompteHint}>Loyers, dividendes, pensions, allocations</span>
        </legend>

        <div className={styles.rangeeOption}>
          <span className={styles.optionTexte}>Le foyer perçoit d&apos;autres revenus ?</span>
          <Bascule actif={!!v.autres_revenus_actifs} onChange={modifier('autres_revenus_actifs')} />
        </div>

        {v.autres_revenus_actifs && (
          <div className={styles.lignesCredits}>
            {lignesDe('autres_revenus').map((ligne, idx) => {
              const type = TYPES_AUTRES_REVENUS.find((t) => t.code === ligne.type) ?? TYPES_AUTRES_REVENUS[0];
              return (
                <div key={idx} className={styles.ligneListe}>
                  <div className={styles.ligneListeChamps}>
                    <Select id={`ar-type-${idx}`} options={TYPES_AUTRES_REVENUS} placeholder={null}
                      valeur={ligne.type} onChange={(x) => majLigne('autres_revenus', idx, 'type', x)} />
                    <Euros id={`ar-montant-${idx}`} suffixe="€"
                      valeur={ligne.montant} onChange={(x) => majLigne('autres_revenus', idx, 'montant', x)} />
                    <Select id={`ar-freq-${idx}`} options={FREQUENCES_REVENU} placeholder={null}
                      valeur={ligne.frequence || 'mensuel'}
                      onChange={(x) => majLigne('autres_revenus', idx, 'frequence', x)} />
                    {enCouple && (
                      <Select id={`ar-benef-${idx}`} placeholder={null}
                        options={[
                          { code: 'commun', label: 'Commun' },
                          { code: 'declarant', label: prenom },
                          { code: 'conjoint', label: prenomConjoint },
                        ]}
                        valeur={ligne.beneficiaire || 'commun'}
                        onChange={(x) => majLigne('autres_revenus', idx, 'beneficiaire', x)} />
                    )}
                    <button type="button" className={styles.retirerLigne}
                      onClick={() => retirerLigne('autres_revenus', idx)} aria-label="Retirer ce revenu">
                      <X size={16} />
                    </button>
                  </div>
                  <p className={styles.ligneListeNote}>{type.detail}</p>
                </div>
              );
            })}

            <Button variant="outline" size="sm" onClick={() => ajouterLigne('autres_revenus')}>
              <Plus size={14} /> Ajouter un revenu
            </Button>

            {autres.totalMensuel > 0 && (
              <p className={styles.totalLigne}>
                Total : <strong>{formatCurrency(autres.totalMensuel)} par mois</strong>, dont
                {' '}{formatCurrency(autres.retenuBanqueMensuel)} retenus par une banque pour l&apos;endettement.
              </p>
            )}
          </div>
        )}
      </fieldset>

      {/* 2B · versements PER */}
      <fieldset className={styles.blocOption}>
        <legend className={styles.blocCompteLegende}>
          Versements sur un plan d&apos;épargne retraite
          <span className={styles.blocCompteHint}>Déductibles du revenu imposable, dans la limite d&apos;un plafond</span>
        </legend>

        <div className={styles.grille2}>
          <Champ id="sit-per" label={enCouple ? `Versement annuel (${prenom})` : 'Versement annuel'}
            hint={`Plafond retenu : ${formatCurrency(per.plafond1)}${per.plafondSaisi1 ? ' (repris de ton avis)' : ''}`}>
            <Euros id="sit-per" suffixe="€ / an" valeur={valeur('per_montant_annuel')}
              onChange={modifier('per_montant_annuel')} />
          </Champ>
          <Champ id="sit-per-plafond" label="Plafond de ton avis d'imposition (facultatif)"
            hint="Il inclut les reports des trois années précédentes, que ce recueil ne demande pas.">
            <Euros id="sit-per-plafond" suffixe="€ / an" valeur={valeur('per_plafond_perso')}
              onChange={modifier('per_plafond_perso')} />
          </Champ>
        </div>

        {enCouple && (
          <div className={styles.grille2}>
            <Champ id="sit-per-conj" label={`Versement annuel (${prenomConjoint})`}
              hint={`Plafond retenu : ${formatCurrency(per.plafond2)}${per.plafondSaisi2 ? ' (repris de son avis)' : ''}`}>
              <Euros id="sit-per-conj" suffixe="€ / an" valeur={valeur('conjoint_per_montant')}
                onChange={modifier('conjoint_per_montant')} />
            </Champ>
            <Champ id="sit-per-plafond-conj" label="Plafond de son avis d'imposition (facultatif)">
              <Euros id="sit-per-plafond-conj" suffixe="€ / an" valeur={valeur('conjoint_per_plafond_perso')}
                onChange={modifier('conjoint_per_plafond_perso')} />
            </Champ>
          </div>
        )}

        {per.totalVerse > 0 && (
          <p className={styles.totalLigne}>
            Déduction retenue : <strong>{formatCurrency(per.totalDeductible)} par an</strong>
            {per.mutualise && ' (plafonds mutualisés entre conjoints)'}
            {per.totalVerse > per.totalDeductible
              && `, le reste dépasse le plafond et n'est pas déductible.`}
          </p>
        )}
      </fieldset>

      {/* 2C · crédits et réductions d'impôt */}
      <fieldset className={styles.blocOption}>
        <legend className={styles.blocCompteLegende}>
          Crédits et réductions d&apos;impôt
          <span className={styles.blocCompteHint}>
            Un crédit est remboursé même sans impôt à payer, une réduction s&apos;arrête à zéro
          </span>
        </legend>

        <div className={styles.rangeeOption}>
          <span className={styles.optionTexte}>Tu as des dépenses ouvrant droit à un avantage fiscal ?</span>
          <Bascule actif={!!v.credits_impot_actifs} onChange={modifier('credits_impot_actifs')} />
        </div>

        {v.credits_impot_actifs && (
          <div className={styles.lignesCredits}>
            {lignesDe('credits_impot').map((ligne, idx) => {
              const calcul = avantageLigne(ligne, v);
              return (
                <div key={idx} className={styles.ligneListe}>
                  <div className={styles.ligneListeChamps}>
                    <Select id={`credit-type-${idx}`} options={CREDITS_IMPOT} placeholder={null}
                      valeur={ligne.type} onChange={(x) => majLigne('credits_impot', idx, 'type', x)} />
                    <Euros id={`credit-montant-${idx}`} suffixe="€ / an"
                      valeur={ligne.montant} onChange={(x) => majLigne('credits_impot', idx, 'montant', x)} />
                    <span className={styles.tauxFixe}>{calcul.item.tauxLabel}</span>
                    <button type="button" className={styles.retirerLigne}
                      onClick={() => retirerLigne('credits_impot', idx)} aria-label="Retirer cette ligne">
                      <X size={16} />
                    </button>
                  </div>
                  {calcul.avantage > 0 && (
                    <p className={styles.ligneListeNote}>
                      {calcul.item.nature === 'credit' ? 'Crédit' : 'Réduction'} estimé :
                      {' '}{formatCurrency(calcul.avantage)}
                      {calcul.retenue < calcul.depense
                        && ` — dépense retenue dans la limite de ${formatCurrency(calcul.retenue)}`}
                    </p>
                  )}
                </div>
              );
            })}

            <Button variant="outline" size="sm" onClick={() => ajouterLigne('credits_impot')}>
              <Plus size={14} /> Ajouter une dépense
            </Button>
          </div>
        )}
      </fieldset>

      {/* 2D · prêts en cours */}
      <fieldset className={styles.blocOption}>
        <legend className={styles.blocCompteLegende}>
          Crédits et prêts en cours
          <span className={styles.blocCompteHint}>Ils déterminent le taux d&apos;endettement</span>
        </legend>

        <div className={styles.rangeeOption}>
          <span className={styles.optionTexte}>Tu rembourses un ou plusieurs prêts ?</span>
          <Bascule actif={!!v.credits_en_cours_actifs} onChange={modifier('credits_en_cours_actifs')} />
        </div>

        {v.credits_en_cours_actifs && (
          <div className={styles.lignesCredits}>
            {lignesDe('credits_en_cours').map((ligne, idx) => (
              <div key={idx} className={styles.ligneListe}>
                <div className={styles.ligneListeChamps}>
                  <Select id={`pret-type-${idx}`} options={TYPES_PRETS} placeholder={null}
                    valeur={ligne.type} onChange={(x) => majLigne('credits_en_cours', idx, 'type', x)} />
                  <Euros id={`pret-mensualite-${idx}`} suffixe="€ / mois"
                    valeur={ligne.mensualite} onChange={(x) => majLigne('credits_en_cours', idx, 'mensualite', x)} />
                  <Euros id={`pret-capital-${idx}`} suffixe="€ restants"
                    valeur={ligne.capital_restant} onChange={(x) => majLigne('credits_en_cours', idx, 'capital_restant', x)} />
                  <div className={styles.montantWrap}>
                    <input id={`pret-fin-${idx}`} type="number" min="2026" max="2080" className={styles.input}
                      placeholder="Fin" value={ligne.annee_fin ?? ''}
                      onChange={(e) => majLigne('credits_en_cours', idx, 'annee_fin', e.target.value)} />
                  </div>
                  <button type="button" className={styles.retirerLigne}
                    onClick={() => retirerLigne('credits_en_cours', idx)} aria-label="Retirer ce prêt">
                    <X size={16} />
                  </button>
                </div>
              </div>
            ))}

            <Button variant="outline" size="sm" onClick={() => ajouterLigne('credits_en_cours')}>
              <Plus size={14} /> Ajouter un prêt
            </Button>

            {prets.mensualites > 0 && (
              <p className={styles.totalLigne}>
                Mensualités : <strong>{formatCurrency(prets.mensualites)} par mois</strong> ·
                capital restant dû : {formatCurrency(prets.capitalRestant)}
              </p>
            )}
          </div>
        )}

        <Champ id="sit-taux-sim" label="Taux retenu pour simuler une capacité d'emprunt"
          hint="Taux nominal moyen, hors assurance emprunteur.">
          <div className={styles.montantWrap}>
            <input id="sit-taux-sim" type="number" min="0" max="10" step="0.1" className={styles.input}
              value={valeur('taux_simulation_pret')}
              onChange={(e) => modifier('taux_simulation_pret')(e.target.value)} />
            <span className={styles.montantSuffixe}>%</span>
          </div>
        </Champ>
      </fieldset>

      {/* 2E · projets de vie */}
      <fieldset className={styles.blocOption}>
        <legend className={styles.blocCompteLegende}>
          Projets de vie
          <span className={styles.blocCompteHint}>Un montant, un apport, une échéance</span>
        </legend>

        <div className={styles.rangeeOption}>
          <span className={styles.optionTexte}>Tu as un projet à financer ?</span>
          <Bascule actif={!!v.projets_actifs} onChange={modifier('projets_actifs')} />
        </div>

        {v.projets_actifs && (
          <div className={styles.lignesCredits}>
            {lignesDe('projets').map((ligne, idx) => (
              <div key={idx} className={styles.ligneListe}>
                <div className={styles.ligneListeChamps}>
                  <input id={`projet-label-${idx}`} type="text" className={styles.input}
                    placeholder="Apport résidence, voyage…" value={ligne.libelle ?? ''}
                    onChange={(e) => majLigne('projets', idx, 'libelle', e.target.value)} />
                  <Euros id={`projet-cible-${idx}`} suffixe="€ visés"
                    valeur={ligne.montant_cible} onChange={(x) => majLigne('projets', idx, 'montant_cible', x)} />
                  <Euros id={`projet-deja-${idx}`} suffixe="€ déjà mis"
                    valeur={ligne.deja_epargne} onChange={(x) => majLigne('projets', idx, 'deja_epargne', x)} />
                  <div className={styles.montantWrap}>
                    <input id={`projet-horizon-${idx}`} type="number" min="1" max="40" className={styles.input}
                      value={ligne.horizon_ans ?? 5}
                      onChange={(e) => majLigne('projets', idx, 'horizon_ans', Number(e.target.value))} />
                    <span className={styles.montantSuffixe}>ans</span>
                  </div>
                  <button type="button" className={styles.retirerLigne}
                    onClick={() => retirerLigne('projets', idx)} aria-label="Retirer ce projet">
                    <X size={16} />
                  </button>
                </div>
              </div>
            ))}

            <Button variant="outline" size="sm" onClick={() => ajouterLigne('projets')}>
              <Plus size={14} /> Ajouter un projet
            </Button>

            {projets.effortMensuel > 0 && (
              <p className={styles.totalLigne}>
                Effort mensuel requis : <strong>{formatCurrency(projets.effortMensuel)} par mois</strong>
                {' '}pour réunir {formatCurrency(projets.reste)}.
              </p>
            )}
          </div>
        )}
      </fieldset>

      {/* Charges courantes */}
      <fieldset className={styles.blocOption}>
        <legend className={styles.blocCompteLegende}>
          Charges courantes
          <span className={styles.blocCompteHint}>Hors mensualités de prêts, saisies plus haut</span>
        </legend>

        <Champ id="sit-charges" label="Total mensuel"
          hint="Loyer, énergie, courses, transport, assurances. C'est ce total qui sert aux calculs.">
          <Euros id="sit-charges" valeur={valeur('charges_mensuelles')} onChange={modifier('charges_mensuelles')} />
        </Champ>

        <div className={styles.rangeeOption}>
          <span className={styles.optionTexte}>Détailler poste par poste</span>
          <Bascule actif={!!v.charges_detaillees} onChange={modifier('charges_detaillees')} />
        </div>

        {v.charges_detaillees && (
          <>
            <div className={styles.grille2}>
              {POSTES_CHARGES.map((poste) => (
                <Champ key={poste.cle} id={`sit-${poste.cle}`} label={poste.label}>
                  <Euros id={`sit-${poste.cle}`} valeur={valeur(poste.cle)} onChange={modifier(poste.cle)} />
                </Champ>
              ))}
            </div>
            {/* Le report est explicite : un détail saisi à moitié écraserait
                sinon un total juste. */}
            {detailCharges > 0 && (
              <div className={styles.rangeeOption}>
                <span className={styles.optionTexte}>
                  Le détail fait {formatCurrency(detailCharges)} par mois.
                </span>
                <Button variant="outline" size="sm"
                  onClick={() => modifier('charges_mensuelles')(detailCharges)}
                  disabled={detailCharges === Number(v.charges_mensuelles)}>
                  Reporter dans le total
                </Button>
              </div>
            )}
          </>
        )}
      </fieldset>

      {/* Épargne mensuelle */}
      <fieldset className={styles.blocOption}>
        <legend className={styles.blocCompteLegende}>Épargne mensuelle</legend>

        <div className={styles.grille2}>
          <Champ id="sit-epargne" label={enCouple ? `Épargne mensuelle (${prenom})` : 'Épargne mensuelle actuelle'}>
            <Euros id="sit-epargne" valeur={valeur('epargne_mensuelle')} onChange={modifier('epargne_mensuelle')} />
          </Champ>
          {enCouple && (
            <Champ id="sit-epargne-conj" label={`Épargne mensuelle (${prenomConjoint})`}>
              <Euros id="sit-epargne-conj" valeur={valeur('conjoint_epargne_mensuelle')}
                onChange={modifier('conjoint_epargne_mensuelle')} />
            </Champ>
          )}
        </div>

        <Champ id="sit-rythme" label="Rythme d'épargne constaté">
          <Select id="sit-rythme" options={RYTHMES_EPARGNE} valeur={v.rythme_epargne}
            onChange={modifier('rythme_epargne')} />
        </Champ>

        <div className={styles.rangeeOption}>
          <div className={styles.optionTexte}>
            <span className={styles.labelRangee}>Compter le PER dans le taux d&apos;épargne</span>
            <span className={styles.hint}>
              Les versements retraite sont de l&apos;épargne, même s&apos;ils sont bloqués.
            </span>
          </div>
          <Bascule actif={v.per_dans_taux_epargne !== false} onChange={modifier('per_dans_taux_epargne')} />
        </div>
      </fieldset>
    </div>
  );
}

/* ─── Étape 3 · patrimoine ───────────────────────────────────────────────── */

function EtapePatrimoine({ v, valeur, modifier, verrouille, manquants, enCouple, prenom, prenomConjoint }) {
  const detailEnveloppes = ENVELOPPES_PLACEMENT.reduce((s, e) => s + Math.max(0, Number(v[e.cle]) || 0), 0);
  const prets = totauxPrets(v);
  const pretsDeclares = prets.lignes.length > 0;
  const nombrePrets = prets.lignes.length;
  const capitalPrets = prets.capitalRestant;

  /* Report du détail par enveloppe. En couple, la part déjà attribuée au
     conjoint est déduite du total avant d'alimenter la ligne du déclarant,
     faute de quoi les mêmes sommes seraient comptées deux fois. */
  const reporterEnveloppes = () => {
    const partConjoint = enCouple ? Math.max(0, Number(v.conjoint_placements) || 0) : 0;
    if (detailEnveloppes >= partConjoint) {
      modifier('placements')(detailEnveloppes - partConjoint);
    } else {
      modifier('placements')(detailEnveloppes);
      modifier('conjoint_placements')(0);
    }
  };

  return (
    <div className={styles.champs}>
      {verrouille && (
        <p className={styles.bandeauVerrou} role="status">
          <Lock size={16} />
          Complète d&apos;abord tes informations personnelles : {manquants.join(', ')}.
        </p>
      )}

      {/* La classe de base ne sert qu'à effacer le cadre natif du fieldset :
          sans elle, l'étape déverrouillée s'affichait entourée d'un liseré
          clair dessiné par le navigateur. */}
      <fieldset
        className={[styles.groupeChamps, verrouille ? styles.champsVerrouilles : ''].join(' ')}
        disabled={verrouille}
      >
        <div className={styles.champs}>
          <div className={styles.grille2}>
            <Champ id="sit-livret" label={enCouple ? `Épargne sur livret (${prenom})` : 'Épargne sur livret'}
              hint="Livret A, LDDS, LEP, livrets bancaires.">
              <Euros id="sit-livret" suffixe="€" valeur={valeur('epargne_livret')} onChange={modifier('epargne_livret')} />
            </Champ>
            <Champ id="sit-placements"
              label={enCouple ? `Placements financiers (${prenom})` : 'Placements financiers'}
              hint="Assurance vie, PEA, compte-titres, PER, épargne salariale.">
              <Euros id="sit-placements" suffixe="€" valeur={valeur('placements')} onChange={modifier('placements')} />
            </Champ>
          </div>

          {/* Le patrimoine du conjoint reste distinct : la synthèse additionne
              les deux, mais un conseiller doit savoir qui détient quoi. */}
          {enCouple && (
            <div className={styles.grille2}>
              <Champ id="sit-livret-conj" label={`Épargne sur livret (${prenomConjoint})`}>
                <Euros id="sit-livret-conj" suffixe="€" valeur={valeur('conjoint_epargne_livret')}
                  onChange={modifier('conjoint_epargne_livret')} />
              </Champ>
              <Champ id="sit-placements-conj" label={`Placements financiers (${prenomConjoint})`}>
                <Euros id="sit-placements-conj" suffixe="€" valeur={valeur('conjoint_placements')}
                  onChange={modifier('conjoint_placements')} />
              </Champ>
            </div>
          )}

          {/* Détail par enveloppe : il sert surtout à isoler le PER, bloqué
              jusqu'à la retraite, du reste des placements disponibles. */}
          <div className={styles.rangeeOption}>
            <div className={styles.optionTexte}>
              <span className={styles.labelRangee}>Détailler les placements par enveloppe</span>
              <span className={styles.hint}>
                La synthèse distingue alors ce qui est disponible de ce qui est bloqué.
              </span>
            </div>
            <Bascule actif={!!v.enveloppes_detaillees} onChange={modifier('enveloppes_detaillees')} />
          </div>

          {v.enveloppes_detaillees && (
            <>
              <div className={styles.grille2}>
                {ENVELOPPES_PLACEMENT.map((env) => (
                  <Champ key={env.cle} id={`sit-${env.cle}`} label={env.label}>
                    <Euros id={`sit-${env.cle}`} suffixe="€" valeur={valeur(env.cle)} onChange={modifier(env.cle)} />
                  </Champ>
                ))}
              </div>
              {detailEnveloppes > 0 && (
                <div className={styles.rangeeOption}>
                  <span className={styles.optionTexte}>
                    Total des enveloppes : {formatCurrency(detailEnveloppes)}
                    {enCouple && ` — la part du conjoint (${formatCurrency(Math.max(0, Number(v.conjoint_placements) || 0))}) sera déduite.`}
                  </span>
                  <Button variant="outline" size="sm" onClick={reporterEnveloppes}>
                    Reporter dans les placements
                  </Button>
                </div>
              )}
            </>
          )}

          <div className={styles.grille2}>
            <Champ id="sit-courant" label="Compte courant">
              <Euros id="sit-courant" suffixe="€" valeur={valeur('compte_courant')} onChange={modifier('compte_courant')} />
            </Champ>
            <Champ id="sit-immo" label="Biens immobiliers détenus (valeur estimée)">
              <Euros id="sit-immo" suffixe="€" valeur={valeur('immobilier')} onChange={modifier('immobilier')} />
            </Champ>
          </div>

          {/* Quand des prêts sont détaillés à l'étape 2, ce sont eux qui font
              foi : ressaisir un total ici reviendrait à compter deux fois les
              mêmes dettes. Le champ affiche alors leur somme, en lecture
              seule. */}
          <Champ id="sit-dettes" label="Dettes et crédits en cours"
            hint={pretsDeclares
              ? `Repris des ${nombrePrets} prêt${nombrePrets > 1 ? 's' : ''} déclarés à l'étape 2. Modifie-les là-bas pour changer ce montant.`
              : "Capital restant dû, tous crédits confondus. Laisse à zéro si tu n'en as pas."}>
            <Euros id="sit-dettes" suffixe="€" readOnly={pretsDeclares}
              valeur={pretsDeclares ? Math.round(capitalPrets) : valeur('dettes')}
              onChange={(x) => { modifier('dettes')(x); modifier('dettes_renseignees')(true); }} />
          </Champ>

          <Champ id="sit-origine" label="Origine principale des capitaux">
            <Select id="sit-origine" options={ORIGINES_CAPITAUX}
              valeur={v.origine_capitaux} onChange={modifier('origine_capitaux')} />
          </Champ>
        </div>
      </fieldset>
    </div>
  );
}
