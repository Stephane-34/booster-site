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
  { code: 'etudiant',    label: 'Étudiant' },
  { code: 'alternant',   label: 'Alternant' },
  { code: 'salarie',     label: 'Salarié en poste' },
  { code: 'independant', label: 'Indépendant / Freelance' },
  { code: 'transition',  label: 'En transition' },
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
  { code: 'locataire',    label: 'Locataire' },
  { code: 'proprietaire', label: 'Propriétaire' },
  { code: 'heberge',      label: 'Hébergé(e) (famille / proche)' },
  { code: 'residence',    label: 'Résidence étudiante / autre' },
];

export const NOMBRES_ENFANTS = Array.from({ length: 11 }, (_, n) => ({
  code: String(n),
  label: n <= 1 ? `${n} enfant` : `${n} enfants`,
}));

/* ─── Étape 2 · revenus, charges, épargne ────────────────────────────────── */

export const RYTHMES_EPARGNE = [
  { code: 'aucune',     label: "Aucune épargne régulière pour l'instant" },
  { code: 'ponctuelle', label: 'Épargne ponctuelle (quand il reste du budget)' },
  { code: 'reguliere',  label: 'Épargne mensuelle régulière' },
];

/* Crédits et réductions d'impôt proposés, avec leur taux. `tauxLibre` marque la
   ligne dont le taux est saisi par l'utilisateur : les sept autres le tiennent
   d'ici, pour qu'une correction de taux n'ait pas à être répercutée ligne par
   ligne dans les données déjà enregistrées. */
export const CREDITS_IMPOT = [
  { code: 'emploi_domicile', label: 'Emploi à domicile / Services à la personne',        taux: 0.50, tauxLabel: '50 %' },
  { code: 'garde_enfants',   label: "Frais de garde d'enfants (< 6 ans)",                taux: 0.50, tauxLabel: '50 %' },
  { code: 'dons_general',    label: "Dons aux associations d'intérêt général",           taux: 0.66, tauxLabel: '66 %' },
  { code: 'dons_coluche',    label: "Dons aux organismes d'aide (Coluche)",              taux: 0.75, tauxLabel: '75 % / 66 %' },
  { code: 'syndicales',      label: 'Cotisations syndicales',                            taux: 0.66, tauxLabel: '66 %' },
  { code: 'ir_pme',          label: 'Investissement PME / FIP / FCPI (IR-PME)',          taux: 0.18, tauxLabel: '18 %' },
  { code: 'borne_ve',        label: 'Installation borne de recharge véhicule électrique', taux: 0.75, tauxLabel: '75 % (max 500 €)', plafond: 500 },
  { code: 'autre',           label: "Autre crédit / réduction d'impôt (taux personnalisé)", taux: 0.50, tauxLabel: 'Personnalisé', tauxLibre: true },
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

/* Les contrôles qui alimentent la jauge, dans l'ordre de la maquette. Le
   nombre d'enfants n'en fait pas partie : zéro est une réponse, pas un oubli.
   Le PER et les crédits d'impôt non plus, ils sont facultatifs par nature.
   Le total passe de 15 à 19 contrôles dès que le foyer est un couple. */
export function controlesCompletion(v) {
  const rempli = (x) => x !== null && x !== undefined && String(x).trim() !== '';
  const positif = (x) => Number(x) > 0;

  const checks = [
    rempli(v.lastName),
    rempli(v.firstName),
    rempli(v.birthDate),
    rempli(v.statut),
    rempli(v.situation_familiale),
    rempli(v.ville),
    rempli(v.logement),
    positif(v.revenu_mensuel),
    positif(v.charges_mensuelles),
    positif(v.epargne_mensuelle),
    rempli(v.rythme_epargne),
    positif(v.epargne_livret),
    positif(v.placements) || positif(v.compte_courant) || positif(v.immobilier),
    Boolean(v.dettes_renseignees) || positif(v.dettes),
    rempli(v.origine_capitaux),
  ];

  if (estEnCouple(v.situation_familiale)) {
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
