/* Référentiels de la page « Ma situation ».
 *
 * Ce qui est stocké en base est toujours le `code`, jamais le libellé : un
 * intitulé peut être reformulé sans invalider les réponses déjà données.
 *
 * Deux règles tenues en réunion le 29/11/2026 et qui expliquent la forme de
 * ces listes :
 *   - aucune somme exacte n'est demandée, uniquement des tranches. Un montant
 *     au centime près n'apporte rien pour qualifier un rendez-vous et fait
 *     fuir les utilisateurs attentifs à leurs données ;
 *   - chaque question financière offre « Je préfère ne pas dire ». Sans cette
 *     sortie, l'utilisateur réticent abandonne le parcours ou invente une
 *     réponse, ce qui pollue la donnée au lieu de l'enrichir.
 */

/* ─── Étape 1 · Informations personnelles ─────────────────────────────────── */

export const STATUTS = [
  { code: 'etudiant',     label: 'Étudiant' },
  { code: 'alternant',    label: 'Alternant' },
  { code: 'salarie',      label: 'Salarié en poste' },
  { code: 'independant',  label: 'Indépendant / Freelance' },
  { code: 'transition',   label: 'En transition' },
];

export const SITUATIONS_FAMILIALES = [
  { code: 'celibataire',  label: 'Célibataire' },
  { code: 'en-couple',    label: 'En couple' },
  { code: 'marie-pacse',  label: 'Marié(e) ou pacsé(e)' },
  { code: 'separe',       label: 'Séparé(e) ou divorcé(e)' },
  { code: 'veuf',         label: 'Veuf / Veuve' },
];

export const LOGEMENTS = [
  { code: 'parents',      label: 'Hébergé chez mes parents' },
  { code: 'colocation',   label: 'En colocation' },
  { code: 'locataire',    label: 'Locataire' },
  { code: 'proprietaire', label: 'Propriétaire' },
  { code: 'autre',        label: 'Autre (logement de fonction, foyer…)' },
];

/* ─── Étape 2 · Revenus, charges & épargne ───────────────────────────────── */

const PREFERE_NE_PAS_DIRE = { code: 'non-communique', label: 'Je préfère ne pas dire' };

export const REVENUS_MENSUELS = [
  { code: 'moins-1000',   label: 'Moins de 1 000 € net' },
  { code: '1000-1500',    label: '1 000 à 1 500 € net' },
  { code: '1500-2000',    label: '1 500 à 2 000 € net' },
  { code: '2000-3000',    label: '2 000 à 3 000 € net' },
  { code: '3000-4000',    label: '3 000 à 4 000 € net' },
  { code: 'plus-4000',    label: 'Plus de 4 000 € net' },
  PREFERE_NE_PAS_DIRE,
];

export const CHARGES_MENSUELLES = [
  { code: 'moins-300',    label: 'Moins de 300 €' },
  { code: '300-600',      label: '300 à 600 €' },
  { code: '600-900',      label: '600 à 900 €' },
  { code: '900-1200',     label: '900 à 1 200 €' },
  { code: 'plus-1200',    label: 'Plus de 1 200 €' },
  PREFERE_NE_PAS_DIRE,
];

export const EPARGNE_MENSUELLE = [
  { code: 'rien',         label: 'Rien pour l\'instant' },
  { code: 'moins-50',     label: 'Moins de 50 €' },
  { code: '50-150',       label: '50 à 150 €' },
  { code: '150-300',      label: '150 à 300 €' },
  { code: '300-500',      label: '300 à 500 €' },
  { code: 'plus-500',     label: 'Plus de 500 €' },
  PREFERE_NE_PAS_DIRE,
];

export const EPARGNE_CONSTITUEE = [
  { code: 'moins-1000',   label: 'Moins de 1 000 €' },
  { code: '1000-5000',    label: '1 000 à 5 000 €' },
  { code: '5000-15000',   label: '5 000 à 15 000 €' },
  { code: '15000-50000',  label: '15 000 à 50 000 €' },
  { code: 'plus-50000',   label: 'Plus de 50 000 €' },
  PREFERE_NE_PAS_DIRE,
];

/* ─── Étape 3 · Recueil patrimoine ───────────────────────────────────────── */

export const PATRIMOINE_IMMOBILIER = [
  { code: 'aucun',        label: 'Aucun bien immobilier' },
  { code: 'residence',    label: 'Ma résidence principale' },
  { code: 'locatif',      label: 'Un ou plusieurs biens locatifs' },
  { code: 'residence-locatif', label: 'Résidence principale et locatif' },
  PREFERE_NE_PAS_DIRE,
];

export const PLACEMENTS_FINANCIERS = [
  { code: 'aucun',        label: 'Aucun placement' },
  { code: 'livrets',      label: 'Livrets réglementés uniquement (Livret A, LDDS, LEP)' },
  { code: 'livrets-av',   label: 'Livrets et assurance vie' },
  { code: 'diversifie',   label: 'Portefeuille diversifié (PEA, compte-titres, PER)' },
  PREFERE_NE_PAS_DIRE,
];

export const CREDITS_EN_COURS = [
  { code: 'aucun',        label: 'Aucun crédit' },
  { code: 'conso',        label: 'Crédit à la consommation' },
  { code: 'immobilier',   label: 'Crédit immobilier' },
  { code: 'les-deux',     label: 'Crédit immobilier et crédit conso' },
  PREFERE_NE_PAS_DIRE,
];

export const OBJECTIFS = [
  { code: 'precaution',   label: 'Me constituer une épargne de précaution' },
  { code: 'immobilier',   label: 'Préparer un achat immobilier' },
  { code: 'fructifier',   label: 'Faire fructifier mon épargne' },
  { code: 'retraite',     label: 'Préparer ma retraite' },
  { code: 'fiscalite',    label: 'Réduire mes impôts' },
  { code: 'indecis',      label: 'Je ne sais pas encore' },
];

/* ─── Structure du parcours ──────────────────────────────────────────────── */

/* Les trois étapes et les champs qu'elles portent, dans l'ordre d'affichage.
 * `source: 'profil'` marque les champs remontés du compte : ils vivent dans
 * `profiles` et restent modifiables ici, pour qu'une correction de nom se
 * répercute partout au lieu de créer un second nom qui diverge (la duplication
 * avec le profil était la réserve posée en réunion).
 *
 * Cette liste est aussi ce qui définit le compteur de complétion : 15 champs
 * au total, comme sur la maquette. */
export const ETAPES = [
  {
    id: 'perso',
    titre: 'Informations personnelles',
    resume: 'Qui tu es, où tu vis, ce que tu fais.',
    champs: [
      { cle: 'lastName',  label: 'Nom',                  source: 'profil' },
      { cle: 'firstName', label: 'Prénom',               source: 'profil' },
      { cle: 'birthDate', label: 'Date de naissance',    source: 'profil' },
      { cle: 'statut',             label: 'Statut actuel',       options: STATUTS },
      { cle: 'situation_familiale', label: 'Situation familiale', options: SITUATIONS_FAMILIALES },
      { cle: 'ville',              label: 'Ville de résidence',  texte: true },
      { cle: 'logement',           label: 'Type de logement',    options: LOGEMENTS },
    ],
  },
  {
    id: 'revenus',
    titre: 'Revenus, charges & épargne',
    resume: 'Des tranches, jamais de montant exact.',
    champs: [
      { cle: 'revenu_mensuel',     label: 'Revenu mensuel net',        options: REVENUS_MENSUELS },
      { cle: 'charges_mensuelles', label: 'Charges fixes mensuelles',  options: CHARGES_MENSUELLES },
      { cle: 'epargne_mensuelle',  label: 'Ce que tu mets de côté chaque mois', options: EPARGNE_MENSUELLE },
      { cle: 'epargne_constituee', label: 'Épargne déjà constituée',   options: EPARGNE_CONSTITUEE },
    ],
  },
  {
    id: 'patrimoine',
    titre: 'Recueil patrimoine',
    resume: 'Ce que tu possèdes déjà, et ce que tu vises.',
    champs: [
      { cle: 'patrimoine_immobilier', label: 'Patrimoine immobilier',  options: PATRIMOINE_IMMOBILIER },
      { cle: 'placements_financiers', label: 'Placements financiers',  options: PLACEMENTS_FINANCIERS },
      { cle: 'credits_en_cours',      label: 'Crédits en cours',       options: CREDITS_EN_COURS },
      { cle: 'objectif_principal',    label: 'Ton objectif principal', options: OBJECTIFS },
    ],
  },
];

export const TOTAL_CHAMPS = ETAPES.reduce((n, e) => n + e.champs.length, 0);

/* Libellé affichable d'un code stocké. Un code retiré d'un référentiel
 * ressort tel quel plutôt que vide : la réponse d'un utilisateur reste
 * lisible même si la liste a changé depuis. */
export function libelle(options, code) {
  if (!code) return null;
  return options.find((o) => o.code === code)?.label ?? code;
}
