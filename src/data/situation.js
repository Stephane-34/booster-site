/* Référentiels de la page « Ma situation ».
 *
 * Repris de la maquette validée le 14/12/2026 : mêmes libellés, mêmes listes,
 * mêmes règles d'apparition. Ce qui est stocké en base est le `code`, jamais le
 * libellé, pour qu'un intitulé reformulé n'invalide pas les réponses déjà
 * données.
 *
 * Changement de doctrine par rapport au 29/11 : le recueil demandait des
 * tranches, il demande désormais des montants. Les calculs de la synthèse
 * (impôt, plafond PER, quotient familial) ne se contentent pas d'une fourchette.
 */

/* ─── Étape 1 · le foyer ─────────────────────────────────────────────────── */

export const STATUTS = [
  { code: 'salarie',     label: 'Salarié en poste' },
  { code: 'independant', label: 'Indépendant / Freelance' },
  { code: 'alternant',   label: 'Alternant' },
  { code: 'etudiant',    label: 'Étudiant' },
  { code: 'transition',  label: "En recherche d'emploi" },
  { code: 'retraite',    label: 'Retraité' },
  { code: 'autre',       label: 'Autre' },
];

/* Taux de cotisations retenus pour passer du brut au net et inversement. Ce
   sont des ordres de grandeur du salariat privé, pas un calcul de paie : le
   taux cadre dépend du passage de la tranche B, d'où les deux valeurs. */
export const CATEGORIES_SALARIALES = [
  { code: 'non_cadre',     label: 'Salarié non-cadre (~22 % de cotisations)',             taux: 0.22 },
  { code: 'cadre',         label: 'Salarié cadre (~23 % jusqu\'à 4 000 € brut, 25 % au-delà)', taux: 0.23, tauxHaut: 0.25, seuilBrut: 4000 },
  { code: 'fonctionnaire', label: 'Fonctionnaire (~15 % de cotisations)',                  taux: 0.15 },
];

/* Régime fiscal de l'indépendant : il fixe l'abattement appliqué au revenu
   déclaré avant l'impôt. Le réel n'en a aucun, le montant saisi est déjà net
   de charges. */
export const REGIMES_INDEPENDANT = [
  { code: 'reel',      label: 'Régime réel / résultat net fiscal (aucun abattement)', abattement: 0 },
  { code: 'micro_bnc', label: 'Micro-BNC (abattement forfaitaire 34 %)',              abattement: 0.34 },
  { code: 'micro_bic', label: 'Micro-BIC services (abattement forfaitaire 50 %)',     abattement: 0.50 },
  { code: 'sasu',      label: 'Assimilé salarié SASU / dirigeant (abattement 10 %)',  abattement: 0.10 },
];

/* Facultatif : sans effet sur les calculs, le régime matrimonial sert au
   conseiller pour la transmission et la séparation des patrimoines. */
export const REGIMES_MATRIMONIAUX = [
  { code: 'acquets',    label: 'Communauté réduite aux acquêts' },
  { code: 'separation', label: 'Séparation de biens' },
  { code: 'universelle', label: 'Communauté universelle' },
  { code: 'indivision', label: 'Indivision (PACS)' },
];

export const SITUATIONS_FAMILIALES = [
  { code: 'celibataire',  label: 'Célibataire' },
  { code: 'marie',        label: 'Marié(e)' },
  { code: 'pacse',        label: 'Pacsé(e)' },
  { code: 'concubinage',  label: 'Concubinage' },
  { code: 'divorce',      label: 'Divorcé(e)' },
  { code: 'veuf',         label: 'Veuf(ve)' },
];

/* Vivre à deux fait apparaître le bloc conjoint. Le concubinage en fait partie :
   le foyer est commun même si la déclaration ne l'est pas. */
const SITUATIONS_COUPLE = ['marie', 'pacse', 'concubinage'];

/* Imposition commune : seuls le mariage et le PACS donnent une déclaration
   unique. En concubinage chacun déclare de son côté, et l'impôt se calcule sur
   le seul déclarant. */
const SITUATIONS_IMPOSITION_COMMUNE = ['marie', 'pacse'];

export const estEnCouple = (code) => SITUATIONS_COUPLE.includes(code);
export const estImpositionCommune = (code) => SITUATIONS_IMPOSITION_COMMUNE.includes(code);

export const LOGEMENTS = [
  { code: 'proprietaire', label: 'Propriétaire' },
  { code: 'locataire',    label: 'Locataire' },
  { code: 'heberge',      label: 'Hébergé à titre gratuit' },
];

export const NOMBRES_ENFANTS = Array.from({ length: 11 }, (_, n) => ({
  code: String(n),
  label: n <= 1 ? `${n} enfant` : `${n} enfants`,
}));

/* ─── Étape 2 · revenus, charges, épargne ────────────────────────────────── */

export const RYTHMES_EPARGNE = [
  { code: 'reguliere',  label: 'Épargne mensuelle régulière' },
  { code: 'ponctuelle', label: 'Épargne ponctuelle / irrégulière' },
  { code: 'aucune',     label: 'Aucune épargne pour le moment' },
];

/* Crédits et réductions d'impôt, avec ce qui les distingue vraiment :
 *   - `nature` : un CRÉDIT est restitué même sans impôt à payer, une RÉDUCTION
 *     s'arrête à zéro. C'est la différence qui décide du montant final.
 *   - `plafondDepense` : la dépense n'est retenue que jusqu'à ce montant.
 *   - `plafondAvantage` : l'avantage lui-même est borné (borne de recharge).
 *   - `plafondGlobal` : le dispositif entre dans le plafond des niches
 *     fiscales (10 000 € par an), ou non (dons et cotisations syndicales).
 * Les codes sont ceux déjà enregistrés en base : seuls les libellés et les
 * métadonnées évoluent, pour ne pas invalider les lignes déjà saisies. */
export const CREDITS_IMPOT = [
  { code: 'emploi_domicile', label: 'Emploi à domicile / Services à la personne', tauxLabel: '50 %',
    nature: 'credit', taux: 0.50, plafondDepense: 12000, plafondGlobal: true },
  { code: 'garde_enfants',   label: "Frais de garde d'enfants (< 6 ans)", tauxLabel: '50 %',
    nature: 'credit', taux: 0.50, plafondDepense: 3500, plafondGlobal: true },
  { code: 'borne_ve',        label: 'Borne de recharge pour véhicule électrique', tauxLabel: '75 %, plafonné à 500 €',
    nature: 'credit', taux: 0.75, plafondAvantage: 500, plafondGlobal: true },
  { code: 'syndicales',      label: 'Cotisations syndicales', tauxLabel: '66 %',
    nature: 'credit', taux: 0.66, plafondDepense: 10000, plafondGlobal: false },
  { code: 'dons_coluche',    label: "Dons d'aide aux personnes en difficulté", tauxLabel: "75 % jusqu'à 1 000 €, puis 66 %",
    nature: 'reduction', taux: 0.75, plafondGlobal: false },
  { code: 'dons_general',    label: "Dons aux associations d'intérêt général", tauxLabel: '66 %',
    nature: 'reduction', taux: 0.66, plafondDepense: 50000, plafondGlobal: false },
  { code: 'ir_pme',          label: 'Investissement PME / FIP / FCPI', tauxLabel: '18 %',
    nature: 'reduction', taux: 0.18, plafondDepense: 50000, plafondGlobal: true },
  { code: 'autre',           label: "Autre crédit d'impôt direct", tauxLabel: '100 % du montant saisi',
    nature: 'credit', taux: 1.00, plafondDepense: 50000, plafondGlobal: true },
];

/* Plafond global des niches fiscales, et part du revenu imposable au-delà de
   laquelle les dons n'ouvrent plus droit à réduction. */
export const PLAFOND_NICHES = 10000;
export const PART_REVENU_DONS = 0.20;

/* Autres revenus du foyer. Trois régimes se croisent ici, d'où les trois
 * colonnes de taux :
 *   - `partImposable` : ce qui entre dans le barème de l'impôt sur le revenu ;
 *   - `prelevementsSociaux` : la part soumise aux 17,2 % (revenus fonciers) ;
 *   - `partBanque` : ce qu'une banque retient pour le taux d'endettement, qui
 *     n'a rien à voir avec la fiscalité (70 % pour un loyer, rien pour une
 *     aide sociale ou un dividende). */
export const TYPES_AUTRES_REVENUS = [
  { code: 'loc_nue',    label: 'Loyers — location nue',              detail: 'Micro-foncier : 30 % d\'abattement, prélèvements sociaux 17,2 %',
    partImposable: 0.70, prelevementsSociaux: true, partBanque: 0.70 },
  { code: 'loc_meublee', label: 'Loyers — location meublée (LMNP)',  detail: 'Micro-BIC : 50 % d\'abattement, prélèvements sociaux 17,2 %',
    partImposable: 0.50, prelevementsSociaux: true, partBanque: 0.70 },
  { code: 'financier',  label: 'Revenus financiers — dividendes, intérêts', detail: 'Prélèvement forfaitaire unique de 30 %',
    pfu: true, partImposable: 0, prelevementsSociaux: false, partBanque: 0 },
  { code: 'pension',    label: 'Pensions — alimentaire, retraite',   detail: 'Abattement de 10 %, retenue en totalité par la banque',
    partImposable: 0.90, prelevementsSociaux: false, partBanque: 1 },
  { code: 'aides',      label: 'Aides et allocations — CAF, APL, bourse', detail: "Exonérées d'impôt, non retenues par la banque",
    partImposable: 0, prelevementsSociaux: false, partBanque: 0 },
  { code: 'divers',     label: 'Autre revenu complémentaire imposable', detail: 'Imposé au barème, non retenu par la banque',
    partImposable: 1, prelevementsSociaux: false, partBanque: 0 },
];

export const FREQUENCES_REVENU = [
  { code: 'mensuel', label: 'par mois' },
  { code: 'annuel',  label: 'par an' },
];

/* Prêts en cours : seul le type change l'affichage, la mensualité alimente le
   taux d'endettement quel qu'il soit. */
export const TYPES_PRETS = [
  { code: 'immobilier',  label: 'Crédit immobilier' },
  { code: 'auto',        label: 'Crédit auto' },
  { code: 'etudiant',    label: 'Prêt étudiant' },
  { code: 'consommation', label: 'Crédit à la consommation ou autre' },
];

/* Postes de charges du détail facultatif. Leur somme remplace le total saisi
   dès qu'elle est renseignée. */
export const POSTES_CHARGES = [
  { cle: 'charge_loyer',        label: 'Loyer ou charges de copropriété' },
  { cle: 'charge_energie',      label: 'Énergie, eau, télécoms' },
  { cle: 'charge_alimentation', label: 'Alimentation' },
  { cle: 'charge_transport',    label: 'Transport' },
  { cle: 'charge_assurances',   label: 'Assurances' },
  { cle: 'charge_autres',       label: 'Autres charges courantes' },
];

/* Enveloppes du détail facultatif des placements. Le PER est isolé parce qu'il
   est bloqué jusqu'à la retraite : la synthèse le distingue du reste. */
export const ENVELOPPES_PLACEMENT = [
  { cle: 'env_assurance_vie', label: 'Assurance vie' },
  { cle: 'env_pea',           label: 'PEA' },
  { cle: 'env_cto',           label: 'Compte-titres' },
  { cle: 'env_pee',           label: 'PEE / épargne salariale' },
  { cle: 'env_per',           label: 'PER (bloqué jusqu\'à la retraite)' },
];

/* ─── Étape 3 · patrimoine ───────────────────────────────────────────────── */

export const ORIGINES_CAPITAUX = [
  { code: 'revenus',    label: "Épargne sur revenus d'activité" },
  { code: 'donation',   label: 'Donation / succession / patrimoine familial' },
  { code: 'placements', label: 'Revenus de placements / cession' },
  { code: 'aucun',      label: 'Aucun capital constitué à ce stade' },
];

/* ─── Structure du parcours ──────────────────────────────────────────────── */

export const ETAPES = [
  {
    id: 'perso',
    titre: 'Informations personnelles',
    resume: 'Qui tu es, ton foyer, où tu vis.',
  },
  {
    id: 'revenus',
    titre: 'Revenus, charges & épargne',
    resume: 'Ce qui entre, ce qui sort, ce que tu mets de côté.',
  },
  {
    id: 'patrimoine',
    titre: "Recueil d'informations sur le patrimoine",
    resume: 'Ce que tu possèdes déjà, et d\'où il vient.',
  },
];

/* ─── Complétion ─────────────────────────────────────────────────────────── */

/* Les quinze contrôles qui alimentent la jauge, repris de la maquette. Deux
   principes y sont tenus : une réponse négative vaut une réponse (« aucune
   épargne » compte comme renseigné), et ce qui est facultatif par nature (PER,
   crédits d'impôt, prêts, projets, nombre d'enfants) n'entre pas dans le
   calcul. Le revenu et l'épargne acceptent la contribution du conjoint, sans
   quoi un foyer où une seule personne gagne sa vie serait affiché incomplet.
   Les quatre contrôles du conjoint s'ajoutent quand le foyer est un couple. */
export function controlesCompletion(v) {
  const rempli = (x) => x !== null && x !== undefined && String(x).trim() !== '';
  const positif = (x) => Number(x) > 0;
  const couple = estEnCouple(v.situation_familiale);
  const sansCapital = v.origine_capitaux === 'aucun';
  const autresRevenus = Boolean(v.autres_revenus_actifs)
    && (v.autres_revenus ?? []).some((r) => Number(r?.montant) > 0);

  const checks = [
    rempli(v.lastName),
    rempli(v.firstName),
    rempli(v.birthDate),
    rempli(v.statut),
    rempli(v.situation_familiale),
    rempli(v.ville),
    rempli(v.logement),
    positif(v.revenu_mensuel) || (couple && positif(v.conjoint_revenu_mensuel)) || autresRevenus,
    positif(v.charges_mensuelles),
    rempli(v.rythme_epargne),
    positif(v.epargne_mensuelle) || (couple && positif(v.conjoint_epargne_mensuelle)) || v.rythme_epargne === 'aucune',
    positif(v.epargne_livret) || (couple && positif(v.conjoint_epargne_livret)) || sansCapital,
    positif(v.placements) || (couple && positif(v.conjoint_placements)) || sansCapital,
    positif(v.compte_courant) || positif(v.immobilier) || sansCapital,
    rempli(v.origine_capitaux),
  ];

  if (couple) {
    checks.push(
      rempli(v.conjoint_nom),
      rempli(v.conjoint_prenom),
      rempli(v.conjoint_naissance),
      rempli(v.conjoint_statut),
    );
  }

  const remplis = checks.filter(Boolean).length;
  return { remplis, total: checks.length, pct: Math.round((remplis / checks.length) * 100) };
}

/* Champs d'identité qui verrouillent l'étape patrimoine tant qu'ils manquent.
   Renvoie leurs libellés, pour pouvoir dire lesquels plutôt qu'afficher un
   « incomplet » sans indication. */
export function champsPersonnelsManquants(v) {
  const manquants = [];
  const exiger = (valeur, label) => {
    if (valeur === null || valeur === undefined || String(valeur).trim() === '') manquants.push(label);
  };

  exiger(v.lastName, 'nom');
  exiger(v.firstName, 'prénom');
  exiger(v.birthDate, 'date de naissance');
  exiger(v.statut, 'statut actuel');
  exiger(v.situation_familiale, 'situation familiale');
  exiger(v.ville, 'ville de résidence');
  exiger(v.logement, 'type de logement');

  if (estEnCouple(v.situation_familiale)) {
    exiger(v.conjoint_nom, 'nom du conjoint');
    exiger(v.conjoint_prenom, 'prénom du conjoint');
    exiger(v.conjoint_naissance, 'date de naissance du conjoint');
    exiger(v.conjoint_statut, 'statut du conjoint');
  }

  return manquants;
}
