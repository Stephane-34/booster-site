/* Synthèse de fin de parcours, calquée sur la maquette du 21/12/2026.
 *
 * Six blocs numérotés : patrimoine, capacité d'épargne, endettement, fiscalité,
 * retraite, projets. La maquette sert de référence pour le découpage, les
 * repères et les libellés ; la mise en forme suit la charte du site (fond
 * sombre, tokens du design system) plutôt que celle de la maquette, qui est
 * en clair.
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
import {
  ArrowLeft, Trash2, PieChart, Wallet, Landmark, Hourglass, Info, Printer,
  Scale, Target, TriangleAlert,
} from 'lucide-react';
import Button from '../../components/ui/Button/Button';
import { formatCurrency } from '../../utils/formatters';
import {
  impotDuFoyer, horizonRetraite, capaciteEpargne, endettement, patrimoine, projetsDeVie,
  matelasSecurite, liberationsPrets, TAUX_ENDETTEMENT_MAX, SEUIL_IFI,
  MATELAS_REPERE_MOIS, MATELAS_ECHELLE_MOIS,
} from '../../utils/fiscalite';
import {
  estEnCouple, controlesCompletion, TYPES_PRETS,
  SITUATIONS_FAMILIALES, RYTHMES_EPARGNE,
} from '../../data/situation';
import styles from './MaSituation.module.css';

const libelle = (liste, code, defaut = '') => liste.find((o) => o.code === code)?.label ?? defaut;
const pourcent = (x) => `${x.toFixed(1).replace('.', ',')} %`;

/* Couleurs des graphiques, reprises des tokens du design system. Un SVG ne
   peut pas lire une variable CSS : les valeurs sont recopiées. */
const COULEURS = {
  livret: '#4ade80',
  placements: '#a855f7',
  courant: '#38bdf8',
  immobilier: '#fbbf24',
  bloque: '#8079a0',
};

export default function Synthese({ v, onModifier, onEffacer, enregistrement }) {
  const [confirmation, setConfirmation] = useState(false);

  const couple = estEnCouple(v.situation_familiale);
  const prenom = String(v.firstName || '').trim() || 'Toi';
  const prenomConjoint = String(v.conjoint_prenom || '').trim() || 'Conjoint';

  const pat = patrimoine(v);
  const epargne = capaciteEpargne(v);
  const matelas = matelasSecurite(v);
  const dette = endettement(v);
  const liberations = liberationsPrets(v);
  const impot = impotDuFoyer(v);
  const retraite = horizonRetraite(v.birthDate);
  const retraiteConjoint = couple ? horizonRetraite(v.conjoint_naissance) : null;
  const projets = projetsDeVie(v);
  const completion = controlesCompletion(v);

  const situation = libelle(SITUATIONS_FAMILIALES, v.situation_familiale, 'Foyer fiscal');
  const enfants = Math.max(0, Number(v.nombre_enfants) || 0);

  const postesPatrimoine = [
    { cle: 'livret', label: 'Épargne sur livret', montant: pat.livret, couleur: COULEURS.livret,
      detail: couple ? `${prenom} : ${formatCurrency(Number(v.epargne_livret) || 0)} · ${prenomConjoint} : ${formatCurrency(Number(v.conjoint_epargne_livret) || 0)}` : null },
    { cle: 'placements', label: 'Placements financiers', montant: pat.placements, couleur: COULEURS.placements,
      detail: couple ? `${prenom} : ${formatCurrency(Number(v.placements) || 0)} · ${prenomConjoint} : ${formatCurrency(Number(v.conjoint_placements) || 0)}` : null },
    { cle: 'courant', label: 'Compte courant', montant: pat.courant, couleur: COULEURS.courant, detail: null },
    { cle: 'immobilier', label: 'Biens immobiliers', montant: pat.immobilier, couleur: COULEURS.immobilier, detail: null },
  ];

  /* Répartition par liquidité : ce qui est mobilisable tout de suite, ce qui
     l'est à quelques jours, ce qui est bloqué jusqu'à la retraite, et la
     pierre. */
  const liquidite = pat.brut > 0 ? [
    { label: 'Disponible', montant: pat.liquide, couleur: COULEURS.livret },
    { label: 'Financier', montant: pat.financierDisponible, couleur: COULEURS.placements },
    { label: 'Bloqué (PER)', montant: pat.perBloque, couleur: COULEURS.bloque },
    { label: 'Immobilier', montant: pat.immobilier, couleur: COULEURS.immobilier },
  ].filter((p) => p.montant > 0) : [];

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

        {/* 1 · Patrimoine */}
        <section className={styles.blocSynthese}>
          <div className={styles.blocSyntheseHead}>
            <div>
              <h3 className={styles.blocSyntheseTitre}><PieChart size={18} /> 1. Patrimoine</h3>
              <p className={styles.blocSyntheseSous}>Ce que tu détiens, ce que tu dois, ce qui reste</p>
            </div>
            <div className={styles.blocSyntheseChiffre}>
              <span className={styles.chiffreLabel}>Patrimoine net</span>
              <strong className={styles.chiffreValeur}>{formatCurrency(pat.net)}</strong>
            </div>
          </div>

          {pat.brut === 0 ? (
            <p className={styles.vide}>Aucun actif déclaré à l&apos;étape patrimoine.</p>
          ) : (
            <>
              <div className={styles.cartesChiffres}>
                <Carte label="Patrimoine brut" valeur={formatCurrency(pat.brut)} detail="Somme des actifs déclarés" />
                <Carte label="Dettes" valeur={pat.dettes > 0 ? `− ${formatCurrency(pat.dettes)}` : formatCurrency(0)}
                  detail="Capital restant dû" />
                <Carte label="Patrimoine net" valeur={formatCurrency(pat.net)} detail="Actifs − dettes" accent />
              </div>

              <div className={styles.donutLigne}>
                <Donut postes={postesPatrimoine.filter((p) => p.montant > 0)} total={pat.brut} />
                <ul className={styles.legende}>
                  {postesPatrimoine.map((p) => (
                    <li key={p.cle} className={styles.legendeItem}>
                      <span className={styles.pastille} style={{ background: p.couleur }} />
                      <span className={styles.legendeLabel}>
                        {p.label}
                        {p.detail && <span className={styles.legendeDetail}>{p.detail}</span>}
                      </span>
                      <span className={styles.legendeValeur}>
                        {formatCurrency(p.montant)}
                        <span className={styles.legendePct}> · {Math.round((p.montant / pat.brut) * 100)} %</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {liquidite.length > 1 && (
                <>
                  <p className={styles.comparatifTitre}>Répartition par disponibilité</p>
                  <BarreEmpilee segments={liquidite} total={pat.brut} />
                </>
              )}

              {pat.seuilIfiAtteint && (
                <p className={styles.note}>
                  <TriangleAlert size={14} /> Ton immobilier net de crédits atteint
                  {' '}{formatCurrency(pat.immobilierNet)}, au-delà du seuil de
                  {' '}{formatCurrency(SEUIL_IFI)} de l&apos;impôt sur la fortune immobilière.
                  L&apos;abattement de 30 % sur la résidence principale n&apos;est pas pris en compte ici.
                </p>
              )}
            </>
          )}
        </section>

        {/* 2 · Capacité d'épargne */}
        <section className={styles.blocSynthese}>
          <div className={styles.blocSyntheseHead}>
            <div>
              <h3 className={styles.blocSyntheseTitre}><Wallet size={18} /> 2. Capacité d&apos;épargne mensuelle</h3>
              <p className={styles.blocSyntheseSous}>
                Revenus du foyer moins les charges et les mensualités de prêts
              </p>
            </div>
            <span className={styles.badgeTmi}>Taux d&apos;épargne : {epargne.tauxEpargne} %</span>
          </div>

          {epargne.revenus === 0 ? (
            <p className={styles.vide}>Renseigne tes revenus à l&apos;étape 2 pour voir ce bloc.</p>
          ) : (
            <>
              <div className={styles.cartesChiffres}>
                <Carte label="Capacité d'épargne"
                  valeur={epargne.capacite < 0 ? `− ${formatCurrency(Math.abs(epargne.capacite))}` : formatCurrency(epargne.capacite)}
                  detail={`${formatCurrency(epargne.revenus)} − ${formatCurrency(epargne.charges)} de charges − ${formatCurrency(epargne.mensualitesPrets)} de prêts`}
                  accent={!epargne.deficit} alerte={epargne.deficit} />
                <Carte label="Repère prudent (50 %)" valeur={formatCurrency(epargne.repere)}
                  detail="La moitié de la capacité" />
                <Carte label="Marge imprévus (50 %)" valeur={formatCurrency(epargne.margeImprevus)}
                  detail="L'autre moitié, conservée" />
              </div>

              <p className={styles.comparatifTitre}>Épargne déjà en place, comparée au repère</p>
              <div className={styles.cartesChiffres}>
                <Carte label="Actuellement mis de côté" valeur={formatCurrency(epargne.epargne)}
                  detail={couple
                    ? `${prenom} : ${formatCurrency(epargne.epargne1)} · ${prenomConjoint} : ${formatCurrency(epargne.epargne2)}`
                    : `Rythme : ${libelle(RYTHMES_EPARGNE, v.rythme_epargne, 'non renseigné')}`} />
                <Carte label="Taux d'épargne" valeur={`${epargne.tauxEpargne} %`}
                  detail={epargne.compteDansTaux && epargne.perMensualise > 0
                    ? `Dont ${formatCurrency(epargne.perMensualise)} de PER par mois`
                    : 'Part des revenus nets mise de côté'} />
                <Carte label="Écart au repère"
                  valeur={`${epargne.ecart > 0 ? '+' : ''}${formatCurrency(epargne.ecart)}`}
                  detail={epargne.ecart > 0
                    ? 'Marge non encore mobilisée'
                    : epargne.ecart < 0 ? 'Épargne au-dessus du repère' : 'Aligné avec le repère'} />
              </div>

              {matelas.sorties > 0 && (
                <>
                  <p className={styles.comparatifTitre}>
                    Matelas de sécurité · {matelas.mois.toFixed(1).replace('.', ',')} mois de charges couverts
                  </p>
                  <Jauge valeur={Math.min(matelas.mois, MATELAS_ECHELLE_MOIS)} max={MATELAS_ECHELLE_MOIS}
                    seuil={MATELAS_REPERE_MOIS} inverse
                    label={`Matelas de sécurité : ${matelas.mois.toFixed(1)} mois`} />
                  <p className={styles.note}>
                    Ton épargne disponible sur livret ({formatCurrency(matelas.livret)}) couvre
                    {' '}{matelas.mois.toFixed(1).replace('.', ',')} mois de charges et de mensualités
                    ({formatCurrency(matelas.sorties)} par mois). Le repère usuel est de
                    {' '}{MATELAS_REPERE_MOIS} mois.
                  </p>
                </>
              )}

              {epargne.deficit && (
                <p className={styles.alerte}>
                  <TriangleAlert size={14} /> Charges et mensualités dépassent les revenus de
                  {' '}{formatCurrency(Math.abs(epargne.capacite))} par mois. L&apos;épargne déclarée
                  vient alors de réserves existantes, à moins qu&apos;un revenu manque.
                </p>
              )}
              {epargne.incoherence && (
                <p className={styles.note}>
                  <TriangleAlert size={14} /> L&apos;épargne déclarée ({formatCurrency(epargne.epargne)})
                  dépasse la capacité calculée ({formatCurrency(epargne.capacite)}). Vérifie qu&apos;aucun
                  revenu ne manque et qu&apos;une charge n&apos;est pas comptée deux fois.
                </p>
              )}
            </>
          )}
        </section>

        {/* 3 · Endettement */}
        <section className={styles.blocSynthese}>
          <div className={styles.blocSyntheseHead}>
            <div>
              <h3 className={styles.blocSyntheseTitre}><Scale size={18} /> 3. Endettement et capacité d&apos;emprunt</h3>
              <p className={styles.blocSyntheseSous}>
                Repère des banques : {Math.round(TAUX_ENDETTEMENT_MAX * 100)} % des revenus retenus au maximum
              </p>
            </div>
            <span className={dette.conforme ? styles.badgeConforme : styles.badgeAlerte}>
              {pourcent(dette.taux)} · {dette.conforme ? 'dans le repère' : 'au-dessus du repère'}
            </span>
          </div>

          {dette.revenusRetenus === 0 ? (
            <p className={styles.vide}>Renseigne tes revenus à l&apos;étape 2 pour voir ce bloc.</p>
          ) : (
            <>
              <div className={styles.cartesChiffres}>
                <Carte label="Revenus retenus" valeur={formatCurrency(dette.revenusRetenus)}
                  detail="Nets du travail, plus la part retenue des autres revenus" />
                <Carte label="Mensualités en cours" valeur={formatCurrency(dette.mensualites)}
                  detail={dette.capitalRestant > 0 ? `${formatCurrency(dette.capitalRestant)} restant dû` : 'Aucun prêt déclaré'} />
                <Carte label="Taux d'endettement" valeur={pourcent(dette.taux)}
                  detail={`Plafond usuel : ${Math.round(TAUX_ENDETTEMENT_MAX * 100)} %`}
                  accent={dette.conforme} alerte={!dette.conforme} />
                <Carte label="Reste à vivre" valeur={formatCurrency(dette.resteAVivre)}
                  detail="Revenus retenus moins les mensualités" />
              </div>

              <Jauge valeur={dette.taux} max={50} seuil={TAUX_ENDETTEMENT_MAX * 100}
                label={`Taux d'endettement : ${pourcent(dette.taux)}`} />

              <p className={styles.comparatifTitre}>
                Capacité d&apos;emprunt résiduelle, à {pourcent(dette.tauxSimulation)} hors assurance
              </p>
              <div className={styles.cartesChiffres}>
                <Carte label="Mensualité encore possible" valeur={formatCurrency(dette.mensualiteResiduelle)}
                  detail={`Jusqu'à ${formatCurrency(dette.mensualiteMax)} au total`} accent />
                {dette.capacites.map((c) => (
                  <Carte key={c.annees} label={`Sur ${c.annees} ans`} valeur={formatCurrency(c.capital)}
                    detail="Capital empruntable estimé" />
                ))}
              </div>

              {liberations.length > 0 && (
                <>
                  <p className={styles.comparatifTitre}>Mensualités qui se libèrent</p>
                  <ul className={styles.liberations}>
                    {liberations.map((l) => (
                      <li key={l.annee}>
                        <strong>+ {formatCurrency(l.montant)} par mois</strong> dès {l.annee}
                        <span className={styles.legendeDetail}>
                          fin {l.types.map((t) => libelle(TYPES_PRETS, t, t).toLowerCase()).join(', ')}
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}

              {pat.dettes > 0 && dette.mensualites === 0 && (
                <p className={styles.note}>
                  <TriangleAlert size={14} /> Des dettes ({formatCurrency(pat.dettes)}) sont déclarées
                  à l&apos;étape patrimoine, sans mensualité détaillée à l&apos;étape 2 : le taux
                  d&apos;endettement affiché ne les compte pas.
                </p>
              )}
            </>
          )}
        </section>

        {/* 4 · Fiscalité */}
        <section className={styles.blocSynthese}>
          <div className={styles.blocSyntheseHead}>
            <div>
              <h3 className={styles.blocSyntheseTitre}><Landmark size={18} /> 4. Fiscalité du foyer (estimation)</h3>
              <p className={styles.blocSyntheseSous}>
                Barème progressif, abattement ou frais réels, déduction PER, décote et avantages fiscaux
              </p>
            </div>
            <span className={styles.badgeTmi}>TMI : {impot.tmi} %</span>
          </div>

          {impot.netAnnuel === 0 ? (
            <p className={styles.vide}>Renseigne tes revenus à l&apos;étape 2 pour voir ce bloc.</p>
          ) : (
            <>
              {impot.concubinage && (
                <p className={styles.note}>
                  En concubinage, les déclarations sont séparées : l&apos;estimation ne porte que sur
                  la tienne, avec les enfants que tu as à charge.
                </p>
              )}

              <div className={styles.cartesChiffres}>
                <Carte label="Nombre de parts" valeur={String(impot.parts).replace('.', ',')}
                  detail={[situation, enfants > 0 ? `${enfants} enfant${enfants > 1 ? 's' : ''}` : null,
                    impot.parentIsole ? 'parent isolé' : null].filter(Boolean).join(' · ')} />
                <Carte label="Revenus bruts estimés" valeur={formatCurrency(impot.brutAnnuel)}
                  detail={`Net perçu : ${formatCurrency(impot.netAnnuel)}`} />
                <Carte label="Déduction PER" valeur={formatCurrency(impot.deductionPer)}
                  detail={impot.deductionPer > 0
                    ? (impot.per.commune
                      ? `${prenom} : ${formatCurrency(impot.per.verse1)} · ${prenomConjoint} : ${formatCurrency(impot.per.verse2)}`
                      : 'Versements de l’année')
                    : 'Aucun versement déclaré'} />
                <Carte label="Revenu imposable" valeur={formatCurrency(impot.imposableAnnuel)}
                  detail={`Quotient familial : ${formatCurrency(impot.qf)}`} />
              </div>

              <div className={styles.cartesChiffres}>
                <Carte label="Impôt brut" valeur={formatCurrency(impot.impotBrut)}
                  detail={impot.plafonnementQf ? 'Avantage enfants plafonné' : 'Barème appliqué aux parts'} />
                <Carte label="Décote" valeur={impot.decote > 0 ? `− ${formatCurrency(impot.decote)}` : formatCurrency(0)}
                  detail="Allègement des impôts les plus faibles" />
                <Carte label="Réductions" valeur={impot.reductions > 0 ? `− ${formatCurrency(impot.reductions)}` : formatCurrency(0)}
                  detail="Limitées à l'impôt dû" />
                <Carte label="Crédits d'impôt" valeur={impot.credits > 0 ? `− ${formatCurrency(impot.credits)}` : formatCurrency(0)}
                  detail="Remboursés même sans impôt" />
              </div>

              <div className={styles.cartesChiffres}>
                {impot.impotNet < 0 ? (
                  <Carte label="Restitution estimée" valeur={`+ ${formatCurrency(Math.abs(impot.impotNet))}`}
                    detail="Crédits supérieurs à l'impôt dû" accent />
                ) : (
                  <Carte label="Impôt sur le revenu" valeur={formatCurrency(impot.impotNet)}
                    detail="Après décote, réductions et crédits" accent />
                )}
                {impot.prelevementsSociaux > 0 && (
                  <Carte label="Prélèvements sociaux" valeur={formatCurrency(impot.prelevementsSociaux)}
                    detail="17,2 % sur les revenus fonciers" />
                )}
                {impot.pfu > 0 && (
                  <Carte label="Prélèvement forfaitaire" valeur={formatCurrency(impot.pfu)}
                    detail="30 % sur les revenus financiers" />
                )}
                <Carte label="Total à payer" valeur={formatCurrency(Math.max(0, impot.totalAPayer))}
                  detail={impot.totalAPayer > 0
                    ? `Soit ${formatCurrency(impot.totalAPayer / 12)} par mois`
                    : 'Rien à payer cette année'} />
              </div>

              {/* Les deux taux se confondent dans la tête de presque tout le
                  monde : le taux moyen est ce que l'on paie, la TMI ce que
                  coûte ou rapporte le prochain euro. */}
              <p className={styles.chiffreCle}>
                Ton taux moyen d&apos;imposition est de <strong>{pourcent(impot.tauxMoyen)}</strong> de
                tes revenus nets. Ta tranche marginale de <strong>{impot.tmi} %</strong> ne s&apos;applique
                qu&apos;à la dernière part de tes revenus : chaque millier d&apos;euros gagné en plus,
                ou versé sur un PER, se joue à ce taux-là.
              </p>

              <BaremeIR tranches={impot.tranches} />

              {impot.tauxPas > 0 && (
                <p className={styles.note}>
                  Ton taux de prélèvement à la source déclaré est de {pourcent(impot.tauxPas)}, soit
                  {' '}{formatCurrency((impot.basePas * impot.tauxPas) / 100)} prélevés sur l&apos;année,
                  pour un impôt estimé à {formatCurrency(Math.max(0, impot.impotNet))}.
                </p>
              )}
              {impot.economieTotale > 0 && (
                <p className={styles.chiffreCle}>
                  Dispositifs mobilisés : <strong>{formatCurrency(impot.economieTotale)}</strong> d&apos;impôt
                  évité ou restitué cette année.
                </p>
              )}
              {impot.excesNiches > 0 && (
                <p className={styles.note}>
                  <TriangleAlert size={14} /> Le plafond global des niches fiscales est dépassé de
                  {' '}{formatCurrency(impot.excesNiches)} : cette part n&apos;est pas retenue.
                </p>
              )}
              {impot.excesDons > 0 && (
                <p className={styles.note}>
                  <TriangleAlert size={14} /> Tes dons dépassent de {formatCurrency(impot.excesDons)} la
                  limite de 20 % du revenu imposable ({formatCurrency(impot.plafondDons)}). L&apos;excédent
                  est reportable sur les cinq années suivantes.
                </p>
              )}
            </>
          )}
        </section>

        {/* 5 · Retraite */}
        <section className={styles.blocSynthese}>
          <div className={styles.blocSyntheseHead}>
            <div>
              <h3 className={styles.blocSyntheseTitre}><Hourglass size={18} /> 5. Horizon retraite (67 ans)</h3>
              <p className={styles.blocSyntheseSous}>Le temps qu&apos;il te reste pour préparer ta retraite</p>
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
                <Carte label="Ton âge aujourd'hui" valeur={`${retraite.ageActuel} ans`} detail="Point de départ" />
                <Carte label="Année du taux plein" valeur={String(retraite.anneeCible)}
                  detail="Annulation de la décote" />
                <Carte label="Temps restant" valeur={retraite.atteint ? '0 an' : `${retraite.annees} ans`}
                  detail={retraite.atteint
                    ? 'Âge du taux plein atteint'
                    : `soit ${retraite.moisRestants.toLocaleString('fr-FR')} mois d'épargne possibles`}
                  accent />
              </div>

              <Jauge valeur={retraite.pct} max={100} label="Avancement vers l'horizon retraite" />
              <p className={styles.note}>
                Repère de temps calculé sur 18-67 ans. Il ne tient pas compte des trimestres
                cotisés : ce n&apos;est pas un calcul de droits.
              </p>

              {retraiteConjoint && (
                <div className={styles.encartConjoint}>
                  <span className={styles.chiffreLabel}>{prenomConjoint}</span>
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

        {/* 6 · Projets */}
        <section className={styles.blocSynthese}>
          <div className={styles.blocSyntheseHead}>
            <div>
              <h3 className={styles.blocSyntheseTitre}><Target size={18} /> 6. Projets de vie</h3>
              <p className={styles.blocSyntheseSous}>Ce qu&apos;ils demandent, mois après mois</p>
            </div>
          </div>

          {projets.lignes.length === 0 ? (
            <p className={styles.vide}>
              Aucun projet déclaré. Tu peux en ajouter à l&apos;étape 2 pour chiffrer l&apos;effort
              mensuel qu&apos;ils demandent.
            </p>
          ) : (
            <>
              <div className={styles.cartesChiffres}>
                <Carte label="Effort mensuel requis" valeur={formatCurrency(projets.effortMensuel)}
                  detail={`Pour réunir ${formatCurrency(projets.reste)}`} accent />
                <Carte label="Montant visé" valeur={formatCurrency(projets.cible)}
                  detail={`Déjà réuni : ${formatCurrency(projets.dejaEpargne)}`} />
                <Carte label="Capacité d'épargne" valeur={formatCurrency(Math.max(0, epargne.capacite))}
                  detail={projets.effortMensuel > Math.max(0, epargne.capacite)
                    ? "L'effort dépasse la capacité actuelle"
                    : 'La capacité couvre cet effort'}
                  alerte={projets.effortMensuel > Math.max(0, epargne.capacite)} />
              </div>

              {(() => {
                const capacite = Math.max(0, epargne.capacite);
                const ratio = capacite > 0 ? Math.round((projets.effortMensuel / capacite) * 100) : 100;
                const confortable = capacite > 0 && projets.effortMensuel <= epargne.repere;
                const tenable = capacite > 0 && projets.effortMensuel <= capacite;
                return (
                  <>
                    <p className={styles.comparatifTitre}>
                      {formatCurrency(projets.effortMensuel)} requis pour {formatCurrency(capacite)} de
                      capacité {capacite > 0 ? `(${Math.min(ratio, 999)} %)` : '(capacité nulle)'}
                    </p>
                    <Jauge valeur={Math.min(ratio, 100)} max={100} seuil={50} inverse
                      label="Part de la capacité d'épargne absorbée par les projets" />
                    <p className={styles.note}>
                      {confortable
                        ? 'Les projets tiennent dans la moitié prudente de ta capacité d’épargne.'
                        : tenable
                          ? 'Les projets tiennent dans ta capacité, mais entament la marge gardée pour les imprévus.'
                          : 'L’effort demandé dépasse ta capacité actuelle : il faudra allonger les horizons ou revoir les montants.'}
                    </p>
                  </>
                );
              })()}

              <ul className={styles.legende}>
                {projets.lignes.map((p, i) => (
                  <li key={p.id ?? i} className={styles.legendeItem}>
                    <span className={styles.legendeLabel}>
                      {p.libelle?.trim() || `Projet ${i + 1}`}
                      <span className={styles.legendeDetail}>
                        {formatCurrency(p.cible)} visés en {p.horizon} an{p.horizon > 1 ? 's' : ''}, soit {p.anneeCible}
                      </span>
                    </span>
                    <span className={styles.legendeValeur}>{formatCurrency(p.effortMensuel)} / mois</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>

      <p className={styles.avertissement}>
        <Info size={16} />
        <span>
          Ces montants sont estimés à partir de tes déclarations et d&apos;hypothèses
          simplificatrices : conversion brut-net par taux moyen selon la catégorie, abattement
          de 10 % appliqué sans plafond, aucun revenu non déclaré ici, barème de l&apos;imposition
          2025. Ils donnent un ordre de grandeur pour préparer un échange, et ne remplacent ni
          ton avis d&apos;imposition ni l&apos;analyse d&apos;un professionnel habilité.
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

/* ─── Briques d'affichage ────────────────────────────────────────────────── */

function Carte({ label, valeur, detail, accent = false, alerte = false }) {
  return (
    <div className={[
      styles.carteChiffre,
      accent ? styles.carteChiffreAccent : '',
      alerte ? styles.carteChiffreAlerte : '',
    ].join(' ')}>
      <span className={styles.chiffreLabel}>{label}</span>
      <strong className={styles.carteChiffreValeur}>{valeur}</strong>
      {detail && <span className={styles.carteChiffreDetail}>{detail}</span>}
    </div>
  );
}

/* Jauge simple avec un repère facultatif : sert au taux d'endettement, où le
   seuil de 35 % compte autant que la valeur, et à l'avancement retraite. */
/* `inverse` dit comment lire le seuil : par défaut il ne doit pas être
   dépassé (endettement), avec `inverse` il doit au contraire être atteint
   (matelas de sécurité, part de capacité encore libre). */
function Jauge({ valeur, max, seuil, label, inverse = false }) {
  const pct = Math.max(0, Math.min(100, (valeur / max) * 100));
  const depasse = seuil !== undefined && (inverse ? valeur < seuil : valeur > seuil);
  return (
    <div className={styles.jaugeWrap}>
      <div className={styles.jauge} role="progressbar" aria-label={label}
        aria-valuenow={Math.round(valeur)} aria-valuemin={0} aria-valuemax={Math.round(max)}>
        <div className={depasse ? styles.jaugeRemplieAlerte : styles.jaugeRemplie} style={{ width: `${pct}%` }} />
        {seuil !== undefined && (
          <span className={styles.jaugeSeuil} style={{ left: `${(seuil / max) * 100}%` }} aria-hidden="true" />
        )}
      </div>
      {seuil !== undefined && (
        <span className={styles.jaugeLegende}>Repère à {Math.round(seuil)} %</span>
      )}
    </div>
  );
}

/* Barre empilée : une bande par poste, largeur proportionnelle. */
function BarreEmpilee({ segments, total }) {
  return (
    <div>
      <div className={styles.barreEmpilee} aria-hidden="true">
        {segments.map((s) => (
          <span key={s.label} style={{ width: `${(s.montant / total) * 100}%`, background: s.couleur }} />
        ))}
      </div>
      <ul className={styles.barreLegende}>
        {segments.map((s) => (
          <li key={s.label}>
            <span className={styles.pastille} style={{ background: s.couleur }} />
            {s.label} · {Math.round((s.montant / total) * 100)} %
          </li>
        ))}
      </ul>
    </div>
  );
}

/* Barème : montre où le revenu s'arrête dans chaque tranche. Les tranches non
   atteintes restent affichées, pour situer la marge avant la suivante. */
function BaremeIR({ tranches }) {
  const atteintes = tranches.filter((t) => t.part > 0 || t.taux === 0);
  if (atteintes.length <= 1) return null;

  return (
    <div className={styles.bareme}>
      <p className={styles.comparatifTitre}>Décomposition par tranche</p>
      {tranches.map((t) => (
        <div key={t.plancher} className={styles.baremeLigne}>
          <span className={styles.baremeTaux}>{Math.round(t.taux * 100)} %</span>
          <div className={styles.baremePiste}>
            <div className={styles.baremeRemplie} style={{ width: `${t.remplissage}%` }} />
          </div>
          <span className={styles.baremeMontant}>
            {t.impot > 0 ? formatCurrency(t.impot) : '—'}
          </span>
        </div>
      ))}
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
