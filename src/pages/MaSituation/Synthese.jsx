/* Synthèse de fin de parcours, calquée sur la maquette du 14/12/2026.
 *
 * Quatre blocs numérotés : répartition du patrimoine, capacité d'épargne
 * mensuelle, fiscalité du foyer, horizon retraite. La maquette sert de
 * référence pour le découpage, les libellés et les repères affichés ; la mise
 * en forme suit la charte du site (fond sombre, tokens du design system)
 * plutôt que celle de la maquette, qui est en clair.
 *
 * Le camembert est en SVG écrit à la main et non avec Chart.js : la politique
 * de sécurité du site interdit les scripts externes (`script-src 'self'`), et
 * embarquer une bibliothèque de graphiques pour un seul anneau coûterait plus
 * cher en poids qu'en lignes de code.
 *
 * Tout ce qui est affiché ici est une ESTIMATION calculée à partir des
 * déclarations de l'utilisateur. Les hypothèses et leurs limites sont
 * documentées dans src/utils/fiscalite.js, et rappelées à l'écran : le site
 * n'est pas habilité à donner un avis fiscal.
 */

import { useState } from 'react';
import { ArrowLeft, Trash2, PieChart, Wallet, Landmark, Hourglass, Info, Printer } from 'lucide-react';
import Button from '../../components/ui/Button/Button';
import { formatCurrency } from '../../utils/formatters';
import { impotDuFoyer, horizonRetraite, totalDepensesCredits } from '../../utils/fiscalite';
import {
  estEnCouple, controlesCompletion,
  SITUATIONS_FAMILIALES, RYTHMES_EPARGNE,
} from '../../data/situation';
import styles from './MaSituation.module.css';

const n = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0);
const libelle = (liste, code, defaut = '') => liste.find((o) => o.code === code)?.label ?? defaut;

/* Couleurs du camembert, reprises des tokens du design system. Un data URI ou
   un SVG ne peut pas lire une variable CSS : les valeurs sont recopiées. */
const POSTES = [
  { cle: 'epargne_livret', label: 'Épargne sur livret',     couleur: '#4ade80' },
  { cle: 'placements',     label: 'Placements financiers',  couleur: '#a855f7' },
  { cle: 'compte_courant', label: 'Compte courant',         couleur: '#38bdf8' },
  { cle: 'immobilier',     label: 'Biens immobiliers',      couleur: '#fbbf24' },
];

export default function Synthese({ v, onModifier, onEffacer, enregistrement }) {
  const [confirmation, setConfirmation] = useState(false);

  const postes = POSTES.map((p) => ({ ...p, montant: n(v[p.cle]) }));
  const brut = postes.reduce((s, p) => s + p.montant, 0);
  const dettes = n(v.dettes);

  /* Le concubinage partage le train de vie mais pas la déclaration : les
     revenus du couple comptent ici, alors que le bloc fiscal ne retient que
     ceux du déclarant. */
  const revenus = n(v.revenu_mensuel) + (estEnCouple(v.situation_familiale) ? n(v.conjoint_revenu_mensuel) : 0);
  const charges = n(v.charges_mensuelles);
  const epargneActuelle = n(v.epargne_mensuelle);
  const capacite = Math.max(0, revenus - charges);
  const repere = capacite * 0.5;
  const ecart = repere - epargneActuelle;

  const impot = impotDuFoyer(v);
  const retraite = horizonRetraite(v.birthDate);
  const retraiteConjoint = estEnCouple(v.situation_familiale) ? horizonRetraite(v.conjoint_naissance) : null;
  const depensesCredits = totalDepensesCredits(v);
  const completion = controlesCompletion(v);

  const situation = libelle(SITUATIONS_FAMILIALES, v.situation_familiale, 'Foyer fiscal');
  const enfants = n(v.nombre_enfants);

  return (
    <section className={styles.carteEtape}>
      <div className={styles.syntheseHead}>
        <div>
          <span className={styles.etapeCompteur}>Fiche synthèse client</span>
          <h2 className={styles.etapeTitre}>Synthèse globale de ma situation</h2>
          <p className={styles.etapeResume}>
            Construite à partir de ce que tu as déclaré. Les montants fiscaux sont des
            estimations, pas un avis.
          </p>
        </div>
        <div className={styles.syntheseHeadActions}>
          <span className={styles.badgeCompletion}>Complétion : {completion.pct} %</span>
          <Button variant="ghost" size="sm" onClick={() => window.print()}>
            <Printer size={15} /> Imprimer
          </Button>
        </div>
      </div>

      <div className={styles.syntheseBlocs}>

        {/* 1 · Répartition du patrimoine */}
        <section className={styles.blocSynthese}>
          <div className={styles.blocSyntheseHead}>
            <div>
              <h3 className={styles.blocSyntheseTitre}><PieChart size={18} /> 1. Répartition du patrimoine</h3>
              <p className={styles.blocSyntheseSous}>Catégories déclarées à l&apos;étape patrimoine</p>
            </div>
            <div className={styles.blocSyntheseChiffre}>
              <span className={styles.chiffreLabel}>Total brut déclaré</span>
              <strong className={styles.chiffreValeur}>{formatCurrency(brut)}</strong>
            </div>
          </div>

          {brut === 0 ? (
            <p className={styles.vide}>Aucun actif déclaré (0 €).</p>
          ) : (
            <div className={styles.donutLigne}>
              <Donut postes={postes.filter((p) => p.montant > 0)} total={brut} />
              <ul className={styles.legende}>
                {postes.map((p) => (
                  <li key={p.cle} className={styles.legendeItem}>
                    <span className={styles.pastille} style={{ background: p.couleur }} />
                    <span className={styles.legendeLabel}>{p.label}</span>
                    <span className={styles.legendeValeur}>
                      {formatCurrency(p.montant)}
                      <span className={styles.legendePct}> · {Math.round((p.montant / brut) * 100)} %</span>
                    </span>
                  </li>
                ))}
                {dettes > 0 && (
                  <>
                    <li className={styles.legendeItem}>
                      <span className={styles.legendeLabel}>Dettes en cours</span>
                      <span className={styles.legendeValeur}>− {formatCurrency(dettes)}</span>
                    </li>
                    <li className={`${styles.legendeItem} ${styles.legendeTotal}`}>
                      <span className={styles.legendeLabel}>Patrimoine net</span>
                      <span className={styles.legendeValeur}>{formatCurrency(brut - dettes)}</span>
                    </li>
                  </>
                )}
              </ul>
            </div>
          )}
        </section>

        {/* 2 · Capacité d'épargne mensuelle */}
        <section className={styles.blocSynthese}>
          <div className={styles.blocSyntheseHead}>
            <div>
              <h3 className={styles.blocSyntheseTitre}><Wallet size={18} /> 2. Capacité d&apos;épargne mensuelle</h3>
              <p className={styles.blocSyntheseSous}>
                Revenus du foyer moins les charges, avec un repère à 50 % et autant gardé
                pour les imprévus
              </p>
            </div>
          </div>

          {revenus === 0 ? (
            <p className={styles.vide}>Renseigne tes revenus à l&apos;étape 2 pour voir ce bloc.</p>
          ) : (
            <>
              <div className={styles.cartesChiffres}>
                <Carte label="Capacité d'épargne" valeur={formatCurrency(capacite)}
                  detail="Revenus du foyer − charges" accent />
                <Carte label="Repère prudent (50 %)" valeur={formatCurrency(repere)}
                  detail="La moitié de la capacité" />
                <Carte label="Marge imprévus (50 %)" valeur={formatCurrency(capacite - repere)}
                  detail="L'autre moitié, conservée" />
              </div>

              <p className={styles.comparatifTitre}>
                Épargne déjà mise en place, comparée au repère mobilisable
              </p>
              <div className={styles.cartesChiffres}>
                <Carte label="Actuellement mis en place" valeur={formatCurrency(epargneActuelle)}
                  detail={`Rythme : ${libelle(RYTHMES_EPARGNE, v.rythme_epargne, 'non renseigné')}`} />
                <Carte label="Mobilisable" valeur={formatCurrency(repere)}
                  detail="Capacité, marge imprévus déduite" />
                <Carte
                  label="Écart constaté"
                  valeur={`${ecart > 0 ? '+' : ''}${formatCurrency(ecart)}`}
                  detail={ecart > 0
                    ? 'Marge non encore mobilisée'
                    : ecart < 0
                      ? 'Épargne au-dessus du repère'
                      : 'Aligné avec le repère'}
                />
              </div>

              {revenus - charges - epargneActuelle < 0 && (
                <p className={styles.alerte}>
                  Charges et épargne dépassent les revenus de
                  {' '}{formatCurrency(charges + epargneActuelle - revenus)} par mois.
                </p>
              )}
            </>
          )}
        </section>

        {/* 3 · Fiscalité du foyer */}
        <section className={styles.blocSynthese}>
          <div className={styles.blocSyntheseHead}>
            <div>
              <h3 className={styles.blocSyntheseTitre}><Landmark size={18} /> 3. Fiscalité du foyer (estimation)</h3>
              <p className={styles.blocSyntheseSous}>
                Barème progressif, abattement de 10 %, déduction PER et crédits d&apos;impôt
              </p>
            </div>
            <span className={styles.badgeTmi}>TMI : {impot.tmi} %</span>
          </div>

          {revenus === 0 ? (
            <p className={styles.vide}>Renseigne tes revenus à l&apos;étape 2 pour voir ce bloc.</p>
          ) : (
            <>
              {impot.concubinage && (
                <p className={styles.note}>
                  En concubinage, les déclarations sont séparées : l&apos;estimation ne porte
                  que sur la tienne (ta part plus celle des enfants à charge).
                </p>
              )}

              <div className={styles.cartesChiffres}>
                <Carte label="Nombre de parts" valeur={String(impot.parts).replace('.', ',')}
                  detail={enfants > 0 ? `${situation} · ${enfants} enfant${enfants > 1 ? 's' : ''}` : situation} />
                <Carte label="Revenus bruts annuels estimés" valeur={formatCurrency(impot.brutAnnuel)}
                  detail={`Net annuel : ${formatCurrency(impot.netAnnuel)}`} />
                <Carte label="Déduction PER" valeur={formatCurrency(impot.deductionPer)}
                  detail={impot.deductionPer > 0
                    ? (impot.per.impositionCommune
                      ? `Toi : ${formatCurrency(impot.per.deduit1)} · Conjoint : ${formatCurrency(impot.per.deduit2)}`
                      : `Déclarant : ${formatCurrency(impot.per.deduit1)}`)
                    : 'Aucun versement PER'} />
                <Carte label="Revenu net imposable" valeur={formatCurrency(impot.imposableAnnuel)}
                  detail={`Quotient familial : ${formatCurrency(impot.qf)}`} />
              </div>

              <div className={styles.cartesChiffres}>
                <Carte label="Impôt brut estimé" valeur={formatCurrency(impot.impotBrut)}
                  detail="Barème progressif × parts" />
                <Carte label="Économie d'impôt PER" valeur={formatCurrency(impot.economiePer)}
                  detail={impot.per.mutualise ? 'Plafond du conjoint mobilisé' : 'Gain lié aux versements'} />
                <Carte label="Crédits et réductions" valeur={formatCurrency(impot.credits)}
                  detail={depensesCredits > 0
                    ? `Pour ${formatCurrency(depensesCredits)} déclarés`
                    : 'Aucune dépense déclarée'} />
                {impot.impotNet < 0 ? (
                  <Carte label="Restitution estimée" valeur={`+ ${formatCurrency(Math.abs(impot.impotNet))}`}
                    detail="Crédits supérieurs à l'impôt dû" accent />
                ) : (
                  <Carte label="Impôt net estimé" valeur={formatCurrency(impot.impotNet)}
                    detail="Impôt brut − crédits" accent />
                )}
              </div>
            </>
          )}
        </section>

        {/* 4 · Horizon retraite */}
        <section className={styles.blocSynthese}>
          <div className={styles.blocSyntheseHead}>
            <div>
              <h3 className={styles.blocSyntheseTitre}><Hourglass size={18} /> 4. Horizon retraite (67 ans)</h3>
              <p className={styles.blocSyntheseSous}>
                Le temps qu&apos;il te reste pour préparer ta retraite
              </p>
            </div>
            {retraite && <span className={styles.badgeTmi}>Horizon {retraite.anneeCible}</span>}
          </div>

          {!retraite ? (
            <p className={styles.vide}>Renseigne ta date de naissance à l&apos;étape 1.</p>
          ) : (
            <>
              <p className={styles.chiffreGros}>
                {retraite.atteint
                  ? "Tu as atteint l'âge du taux plein automatique"
                  : `Il te reste ${retraite.annees} ans avant le taux plein`}
              </p>

              <div className={styles.cartesChiffres}>
                <Carte label="Ton âge aujourd'hui" valeur={`${retraite.ageActuel} ans`}
                  detail="Point de départ" />
                <Carte label="Année du taux plein" valeur={String(retraite.anneeCible)}
                  detail="Annulation de la décote" />
                <Carte
                  label="Temps restant"
                  valeur={retraite.atteint ? '0 an' : `${retraite.annees} ans`}
                  detail={retraite.atteint
                    ? 'Âge du taux plein atteint'
                    : `soit ${retraite.moisRestants.toLocaleString('fr-FR')} mois d'épargne possibles`}
                  accent
                />
              </div>

              <div className={styles.jauge} role="progressbar"
                aria-valuenow={Math.round(retraite.pct)} aria-valuemin={0} aria-valuemax={100}
                aria-label="Avancement vers l'horizon retraite">
                <div className={styles.jaugeRemplie} style={{ width: `${retraite.pct}%` }} />
              </div>
              <p className={styles.note}>
                Repère de temps calculé sur 18-67 ans. Il ne tient pas compte des trimestres
                cotisés : ce n&apos;est pas un calcul de droits.
              </p>

              {retraiteConjoint && (
                <div className={styles.encartConjoint}>
                  <span className={styles.chiffreLabel}>
                    {v.conjoint_prenom?.trim() || 'Conjoint ou partenaire'}
                  </span>
                  <span className={styles.encartConjointTexte}>
                    {retraiteConjoint.ageActuel} ans aujourd&apos;hui ·
                    {retraiteConjoint.atteint
                      ? " âge du taux plein atteint"
                      : ` ${retraiteConjoint.annees} ans avant le taux plein, en ${retraiteConjoint.anneeCible}`}
                  </span>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      <p className={styles.avertissement}>
        <Info size={16} />
        <span>
          Ces montants sont estimés à partir de tes déclarations et d&apos;hypothèses
          simplificatrices : revenu reconstitué en brut par un ratio moyen du salariat privé,
          abattement de 10 % appliqué sans plafond, aucun autre revenu pris en compte, barème
          de l&apos;imposition 2025. Ils donnent un ordre de grandeur pour préparer un
          échange, et ne remplacent ni ton avis d&apos;imposition ni l&apos;analyse d&apos;un
          professionnel habilité.
        </span>
      </p>

      <div className={styles.actions}>
        <Button variant="outline" size="md" onClick={onModifier} disabled={enregistrement}>
          <ArrowLeft size={16} /> Modifier mes réponses
        </Button>
        {confirmation ? (
          <div className={styles.confirmation}>
            <span className={styles.confirmationTexte}>
              Effacer toutes tes réponses ? Ton compte et ta progression sont conservés.
            </span>
            <Button variant="ghost" size="sm" onClick={() => setConfirmation(false)}>Annuler</Button>
            <Button variant="primary" size="sm" onClick={onEffacer} loading={enregistrement}>Confirmer</Button>
          </div>
        ) : (
          <button type="button" className={styles.effacer}
            onClick={() => setConfirmation(true)} disabled={enregistrement}>
            <Trash2 size={14} /> Effacer mes réponses
          </button>
        )}
      </div>
    </section>
  );
}

/* ─── Carte chiffrée ─────────────────────────────────────────────────────── */

function Carte({ label, valeur, detail, accent = false }) {
  return (
    <div className={`${styles.carteChiffre} ${accent ? styles.carteChiffreAccent : ''}`}>
      <span className={styles.chiffreLabel}>{label}</span>
      <strong className={styles.carteChiffreValeur}>{valeur}</strong>
      {detail && <span className={styles.carteChiffreDetail}>{detail}</span>}
    </div>
  );
}

/* ─── Anneau de répartition ──────────────────────────────────────────────── */

/* Un cercle par poste, découpé avec stroke-dasharray. L'anneau porte
   aria-hidden : les mêmes chiffres sont dans la légende à côté, qui est, elle,
   lisible par un lecteur d'écran. */
const RAYON_DONUT = 54;
const CIRCONFERENCE_DONUT = 2 * Math.PI * RAYON_DONUT;

/* Parts et décalages calculés d'un coup, hors du rendu : accumuler dans une
   variable au fil d'un map rendrait le résultat dépendant de l'ordre
   d'évaluation, ce qu'un rendu React ne garantit pas. */
function decouperAnneau(postes, total) {
  let cumul = 0;
  return postes.map((p) => {
    const part = total > 0 ? p.montant / total : 0;
    const decalage = cumul;
    cumul += part;
    return { ...p, part, decalage };
  });
}

function Donut({ postes, total }) {
  const segments = decouperAnneau(postes, total);

  return (
    <svg viewBox="0 0 140 140" className={styles.donut} aria-hidden="true">
      <circle cx="70" cy="70" r={RAYON_DONUT} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="16" />
      {segments.map((s) => (
        <circle
          key={s.cle}
          cx="70" cy="70" r={RAYON_DONUT} fill="none"
          stroke={s.couleur} strokeWidth="16"
          strokeDasharray={`${s.part * CIRCONFERENCE_DONUT} ${CIRCONFERENCE_DONUT}`}
          strokeDashoffset={-s.decalage * CIRCONFERENCE_DONUT}
          transform="rotate(-90 70 70)"
        />
      ))}
    </svg>
  );
}
