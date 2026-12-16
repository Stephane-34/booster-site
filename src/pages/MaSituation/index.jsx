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
  estEnCouple, controlesCompletion, champsPersonnelsManquants,
} from '../../data/situation';
import { ageDepuisNaissance } from '../../utils/formatters';
import Synthese from './Synthese';
import styles from './MaSituation.module.css';

const CHAMPS_PROFIL = { lastName: 'last_name', firstName: 'first_name', birthDate: 'birth_date' };

/* Ce que chaque étape enregistre. Le découpage sert à n'écrire que l'étape
   qu'on quitte : valider l'étape 2 ne doit pas réécrire l'étape 1. */
const CHAMPS_ETAPE = [
  ['statut', 'situation_familiale', 'nombre_enfants', 'conjoint_nom', 'conjoint_prenom',
   'conjoint_naissance', 'conjoint_statut', 'ville', 'logement'],
  ['revenu_mensuel', 'conjoint_revenu_mensuel', 'charges_mensuelles', 'epargne_mensuelle',
   'rythme_epargne', 'per_actif', 'per_montant_annuel', 'conjoint_per_actif',
   'conjoint_per_montant', 'credits_impot_actifs', 'credits_impot'],
  ['epargne_livret', 'placements', 'compte_courant', 'immobilier', 'dettes',
   'dettes_renseignees', 'origine_capitaux'],
];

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
      if (cle === 'credits_impot') return [];
      if (cle.endsWith('_actif') || cle === 'credits_impot_actifs' || cle === 'dettes_renseignees') return false;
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
          if (c === 'credits_impot') return [c, brut ?? []];
          if (typeof brut === 'boolean') return [c, brut];
          if (brut === '' || brut === null || brut === undefined) return [c, null];
          /* Les montants et le nombre d'enfants partent en nombre : la colonne
             est numérique, une chaîne vide y deviendrait une erreur de type. */
          const numerique = ['revenu_mensuel', 'conjoint_revenu_mensuel', 'charges_mensuelles',
            'epargne_mensuelle', 'per_montant_annuel', 'conjoint_per_montant', 'epargne_livret',
            'placements', 'compte_courant', 'immobilier', 'dettes', 'nombre_enfants'];
          return [c, numerique.includes(c) ? Number(brut) : brut];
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

function Euros({ id, valeur, onChange, placeholder = '0', suffixe = '€ / mois' }) {
  return (
    <div className={styles.montantWrap}>
      <input
        id={id} type="number" min="0" step="1" inputMode="numeric"
        className={styles.input} placeholder={placeholder}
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

/* ─── Étape 2 · revenus, charges & épargne ───────────────────────────────── */

function EtapeRevenus({ v, valeur, modifier, enCouple }) {
  const lignes = Array.isArray(v.credits_impot) ? v.credits_impot : [];

  const majLigne = (idx, champ, val) => {
    const copie = lignes.map((l, i) => (i === idx ? { ...l, [champ]: val } : l));
    modifier('credits_impot')(copie);
  };
  const ajouterLigne = () =>
    modifier('credits_impot')([...lignes, { type: CREDITS_IMPOT[0].code, montant: '', taux: 50 }]);
  const retirerLigne = (idx) =>
    modifier('credits_impot')(lignes.filter((_, i) => i !== idx));

  return (
    <div className={styles.champs}>
      <div className={styles.grille2}>
        <Champ id="sit-revenu" label="Revenus nets mensuels"
          hint="Ce que tu perçois réellement sur ton compte, avant impôt sur le revenu.">
          <Euros id="sit-revenu" valeur={valeur('revenu_mensuel')} onChange={modifier('revenu_mensuel')} />
        </Champ>
        {enCouple && (
          <Champ id="sit-revenu-conj" label="Revenus nets mensuels du conjoint / partenaire">
            <Euros id="sit-revenu-conj" valeur={valeur('conjoint_revenu_mensuel')}
              onChange={modifier('conjoint_revenu_mensuel')} />
          </Champ>
        )}
      </div>

      <div className={styles.grille2}>
        <Champ id="sit-charges" label="Charges mensuelles"
          hint="Loyer ou crédit, énergie, abonnements, transports, crédits en cours.">
          <Euros id="sit-charges" valeur={valeur('charges_mensuelles')} onChange={modifier('charges_mensuelles')} />
        </Champ>
        <Champ id="sit-epargne" label="Épargne mensuelle actuelle">
          <Euros id="sit-epargne" valeur={valeur('epargne_mensuelle')} onChange={modifier('epargne_mensuelle')} />
        </Champ>
      </div>

      <Champ id="sit-rythme" label="Rythme d'épargne constaté">
        <Select id="sit-rythme" options={RYTHMES_EPARGNE} valeur={v.rythme_epargne} onChange={modifier('rythme_epargne')} />
      </Champ>

      {/* PER : le montant n'apparaît que si le plan existe, et le volet conjoint
          seulement en couple. */}
      <fieldset className={styles.blocOption}>
        <legend className={styles.blocCompteLegende}>Plan d&apos;épargne retraite (PER)</legend>

        <div className={styles.rangeeOption}>
          <span className={styles.optionTexte}>Tu verses sur un PER ?</span>
          <Bascule actif={!!v.per_actif} onChange={modifier('per_actif')} />
        </div>
        {v.per_actif && (
          <Champ id="sit-per" label="Montant annuel versé sur le PER">
            <Euros id="sit-per" suffixe="€ / an" valeur={valeur('per_montant_annuel')}
              onChange={modifier('per_montant_annuel')} />
          </Champ>
        )}

        {enCouple && (
          <>
            <div className={styles.rangeeOption}>
              <span className={styles.optionTexte}>Ton conjoint verse sur un PER ?</span>
              <Bascule actif={!!v.conjoint_per_actif} onChange={modifier('conjoint_per_actif')} />
            </div>
            {v.conjoint_per_actif && (
              <Champ id="sit-per-conj" label="Montant annuel versé sur le PER">
                <Euros id="sit-per-conj" suffixe="€ / an" valeur={valeur('conjoint_per_montant')}
                  onChange={modifier('conjoint_per_montant')} />
              </Champ>
            )}
          </>
        )}
      </fieldset>

      {/* Crédits et réductions d'impôt : liste à lignes ajoutables. */}
      <fieldset className={styles.blocOption}>
        <legend className={styles.blocCompteLegende}>Crédits et réductions d&apos;impôt</legend>

        <div className={styles.rangeeOption}>
          <span className={styles.optionTexte}>Tu as des dépenses ouvrant droit à un avantage fiscal ?</span>
          <Bascule actif={!!v.credits_impot_actifs} onChange={modifier('credits_impot_actifs')} />
        </div>

        {v.credits_impot_actifs && (
          <div className={styles.lignesCredits}>
            {lignes.map((ligne, idx) => {
              const config = CREDITS_IMPOT.find((c) => c.code === ligne.type) ?? CREDITS_IMPOT[0];
              return (
                <div key={idx} className={styles.ligneCredit}>
                  <Select id={`credit-type-${idx}`} options={CREDITS_IMPOT} placeholder="— Type —"
                    valeur={ligne.type} onChange={(x) => majLigne(idx, 'type', x)} />
                  <Euros id={`credit-montant-${idx}`} suffixe="€ / an"
                    valeur={ligne.montant} onChange={(x) => majLigne(idx, 'montant', x)} />
                  {config.tauxLibre ? (
                    <div className={styles.montantWrap}>
                      <input type="number" min="0" max="100" className={styles.input} placeholder="50"
                        value={ligne.taux ?? ''} onChange={(e) => majLigne(idx, 'taux', Number(e.target.value))} />
                      <span className={styles.montantSuffixe}>%</span>
                    </div>
                  ) : (
                    <span className={styles.tauxFixe}>{config.tauxLabel}</span>
                  )}
                  <button type="button" className={styles.retirerLigne}
                    onClick={() => retirerLigne(idx)} aria-label="Retirer cette ligne">
                    <X size={16} />
                  </button>
                </div>
              );
            })}

            <Button variant="outline" size="sm" onClick={ajouterLigne}>
              <Plus size={14} /> Ajouter une dépense
            </Button>
          </div>
        )}
      </fieldset>
    </div>
  );
}

/* ─── Étape 3 · patrimoine ───────────────────────────────────────────────── */

function EtapePatrimoine({ v, valeur, modifier, verrouille, manquants }) {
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
            <Champ id="sit-livret" label="Épargne sur livret"
              hint="Livret A, LDDS, LEP, livrets bancaires.">
              <Euros id="sit-livret" suffixe="€" valeur={valeur('epargne_livret')} onChange={modifier('epargne_livret')} />
            </Champ>
            <Champ id="sit-placements" label="Placements financiers (Assurance vie, PEA, CTO, PER, PEE)">
              <Euros id="sit-placements" suffixe="€" valeur={valeur('placements')} onChange={modifier('placements')} />
            </Champ>
          </div>

          <div className={styles.grille2}>
            <Champ id="sit-courant" label="Compte courant">
              <Euros id="sit-courant" suffixe="€" valeur={valeur('compte_courant')} onChange={modifier('compte_courant')} />
            </Champ>
            <Champ id="sit-immo" label="Biens immobiliers détenus (valeur estimée)">
              <Euros id="sit-immo" suffixe="€" valeur={valeur('immobilier')} onChange={modifier('immobilier')} />
            </Champ>
          </div>

          <Champ id="sit-dettes" label="Dettes / crédits en cours (optionnel)"
            hint="Capital restant dû, tous crédits confondus. Laisse à zéro si tu n'en as pas.">
            <Euros id="sit-dettes" suffixe="€"
              valeur={valeur('dettes')}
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
