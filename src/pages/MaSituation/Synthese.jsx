/* Synthèse de fin de parcours.
 *
 * Quatre blocs, comme la maquette : répartition du patrimoine, capacité
 * d'épargne, fiscalité du foyer, horizon retraite.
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
import { ArrowLeft, Trash2, PieChart, Wallet, Landmark, Hourglass, Info } from 'lucide-react';
import Button from '../../components/ui/Button/Button';
import { formatCurrency } from '../../utils/formatters';
import { impotDuFoyer, horizonRetraite, totalDepensesCredits } from '../../utils/fiscalite';
import { estEnCouple } from '../../data/situation';
import styles from './MaSituation.module.css';

const n = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0);

/* Couleurs du camembert, reprises des tokens du design system. Un data URI ou
   un SVG ne peut pas lire une variable CSS : les valeurs sont recopiées. */
const POSTES = [
  { cle: 'epargne_livret', label: 'Épargne de précaution', couleur: '#4ade80' },
  { cle: 'placements',     label: 'Placements financiers', couleur: '#a855f7' },
  { cle: 'compte_courant', label: 'Compte courant',        couleur: '#38bdf8' },
  { cle: 'immobilier',     label: 'Immobilier',            couleur: '#fbbf24' },
];

export default function Synthese({ v, onModifier, onEffacer, enregistrement }) {
  const [confirmation, setConfirmation] = useState(false);

  const postes = POSTES.map((p) => ({ ...p, montant: n(v[p.cle]) })).filter((p) => p.montant > 0);
  const brut = postes.reduce((s, p) => s + p.montant, 0);
  const dettes = n(v.dettes);
  const net = brut - dettes;

  const revenus = n(v.revenu_mensuel) + (estEnCouple(v.situation_familiale) ? n(v.conjoint_revenu_mensuel) : 0);
  const charges = n(v.charges_mensuelles);
  const epargne = n(v.epargne_mensuelle);
  const reste = revenus - charges - epargne;
  const tauxEpargne = revenus > 0 ? Math.round((epargne / revenus) * 100) : 0;

  const impot = impotDuFoyer(v);
  const retraite = horizonRetraite(v.birthDate);
  const depensesCredits = totalDepensesCredits(v);

  return (
    <section className={styles.carteEtape}>
      <div className={styles.carteEtapeHead}>
        <div>
          <span className={styles.etapeCompteur}>Fiche synthèse</span>
          <h2 className={styles.etapeTitre}>Synthèse globale de ma situation</h2>
          <p className={styles.etapeResume}>
            Construite à partir de ce que tu as déclaré. Les montants fiscaux sont des
            estimations, pas un avis.
          </p>
        </div>
      </div>

      <div className={styles.syntheseBlocs}>

        {/* 1 · Répartition du patrimoine */}
        <section className={styles.blocSynthese}>
          <h3 className={styles.blocSyntheseTitre}><PieChart size={18} /> 1. Répartition du patrimoine</h3>
          {brut === 0 ? (
            <p className={styles.vide}>Aucun montant renseigné à l&apos;étape patrimoine.</p>
          ) : (
            <div className={styles.donutLigne}>
              <Donut postes={postes} total={brut} />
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
                <li className={`${styles.legendeItem} ${styles.legendeTotal}`}>
                  <span className={styles.legendeLabel}>Patrimoine brut</span>
                  <span className={styles.legendeValeur}>{formatCurrency(brut)}</span>
                </li>
                {dettes > 0 && (
                  <>
                    <li className={styles.legendeItem}>
                      <span className={styles.legendeLabel}>Dettes en cours</span>
                      <span className={styles.legendeValeur}>− {formatCurrency(dettes)}</span>
                    </li>
                    <li className={`${styles.legendeItem} ${styles.legendeTotal}`}>
                      <span className={styles.legendeLabel}>Patrimoine net</span>
                      <span className={styles.legendeValeur}>{formatCurrency(net)}</span>
                    </li>
                  </>
                )}
              </ul>
            </div>
          )}
        </section>

        {/* 2 · Capacité d'épargne mensuelle */}
        <section className={styles.blocSynthese}>
          <h3 className={styles.blocSyntheseTitre}><Wallet size={18} /> 2. Capacité d&apos;épargne mensuelle</h3>
          {revenus === 0 ? (
            <p className={styles.vide}>Renseigne tes revenus à l&apos;étape 2 pour voir ce bloc.</p>
          ) : (
            <>
              <div className={styles.barres}>
                <Barre label="Revenus du foyer" montant={revenus} max={revenus} couleur="#4ade80" />
                <Barre label="Charges" montant={charges} max={revenus} couleur="#f87171" />
                <Barre label="Épargne" montant={epargne} max={revenus} couleur="#a855f7" />
                <Barre label="Reste à vivre" montant={Math.max(0, reste)} max={revenus} couleur="#38bdf8" />
              </div>
              <p className={styles.chiffreCle}>
                Taux d&apos;épargne : <strong>{tauxEpargne} %</strong> des revenus du foyer
                {reste < 0 && (
                  <span className={styles.alerte}>
                    {' '}· charges et épargne dépassent les revenus de {formatCurrency(-reste)}
                  </span>
                )}
              </p>
            </>
          )}
        </section>

        {/* 3 · Fiscalité du foyer */}
        <section className={styles.blocSynthese}>
          <h3 className={styles.blocSyntheseTitre}><Landmark size={18} /> 3. Fiscalité du foyer (estimation)</h3>
          {revenus === 0 ? (
            <p className={styles.vide}>Renseigne tes revenus à l&apos;étape 2 pour voir ce bloc.</p>
          ) : (
            <>
              <dl className={styles.chiffres}>
                <Chiffre label="Parts fiscales" valeur={String(impot.parts).replace('.', ',')} />
                <Chiffre label="Revenu net annuel" valeur={formatCurrency(impot.netAnnuel)} />
                <Chiffre label="Base imposable" valeur={formatCurrency(impot.imposableAnnuel)} />
                <Chiffre label="Quotient familial" valeur={formatCurrency(impot.qf)} />
                <Chiffre label="Tranche marginale" valeur={`${impot.tmi} %`} accent />
                <Chiffre label="Impôt brut estimé" valeur={formatCurrency(impot.impotBrut)} />
                {impot.credits > 0 && (
                  <Chiffre label="Crédits et réductions" valeur={`− ${formatCurrency(impot.credits)}`} />
                )}
                <Chiffre label="Impôt net estimé" valeur={formatCurrency(Math.max(0, impot.impotNet))} accent />
              </dl>

              {impot.deductionPer > 0 && (
                <p className={styles.chiffreCle}>
                  Versements PER déduits : <strong>{formatCurrency(impot.deductionPer)}</strong>, soit
                  une économie d&apos;impôt estimée de <strong>{formatCurrency(impot.economiePer)}</strong>.
                  {impot.per.mutualise && ' Le plafond de ton conjoint a été mobilisé.'}
                </p>
              )}
              {depensesCredits > 0 && (
                <p className={styles.chiffreCle}>
                  {formatCurrency(depensesCredits)} de dépenses déclarées ouvrent droit à
                  {' '}{formatCurrency(impot.credits)} d&apos;avantage fiscal.
                </p>
              )}
              {impot.concubinage && (
                <p className={styles.note}>
                  En concubinage, chacun déclare séparément : le calcul ne porte que sur tes
                  propres revenus.
                </p>
              )}
            </>
          )}
        </section>

        {/* 4 · Horizon retraite */}
        <section className={styles.blocSynthese}>
          <h3 className={styles.blocSyntheseTitre}><Hourglass size={18} /> 4. Horizon retraite (67 ans)</h3>
          {!retraite ? (
            <p className={styles.vide}>Renseigne ta date de naissance à l&apos;étape 1.</p>
          ) : retraite.atteint ? (
            <p className={styles.chiffreCle}>L&apos;âge du taux plein automatique est atteint.</p>
          ) : (
            <>
              <p className={styles.chiffreGros}>
                {retraite.annees} ans {retraite.mois > 0 && `et ${retraite.mois} mois`}
              </p>
              <p className={styles.chiffreCle}>
                avant {retraite.anneeCible}, âge du taux plein automatique.
              </p>
              <div className={styles.jauge} role="progressbar"
                aria-valuenow={Math.round(retraite.pct)} aria-valuemin={0} aria-valuemax={100}
                aria-label="Avancement vers l'horizon retraite">
                <div className={styles.jaugeRemplie} style={{ width: `${retraite.pct}%` }} />
              </div>
              <p className={styles.note}>
                Repère de temps calculé sur 18-67 ans. Il ne tient pas compte des trimestres
                cotisés : ce n&apos;est pas un calcul de droits.
              </p>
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

function Barre({ label, montant, max, couleur }) {
  const pct = max > 0 ? Math.min(100, (montant / max) * 100) : 0;
  return (
    <div className={styles.barreLigne}>
      <span className={styles.barreLabel}>{label}</span>
      <div className={styles.barrePiste}>
        <div className={styles.barreRemplie} style={{ width: `${pct}%`, background: couleur }} />
      </div>
      <span className={styles.barreValeur}>{formatCurrency(montant)}</span>
    </div>
  );
}

function Chiffre({ label, valeur, accent }) {
  return (
    <div className={styles.chiffreLigne}>
      <dt className={styles.chiffreLabel}>{label}</dt>
      <dd className={accent ? styles.chiffreAccent : styles.chiffreValeur}>{valeur}</dd>
    </div>
  );
}
