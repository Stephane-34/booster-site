/* Calculs fiscaux de la synthèse « Ma situation ».
 *
 * Portage des formules de la maquette du 14/12/2026. Isolées ici plutôt que
 * fondues dans le composant : ce sont les seules lignes du projet qui ont une
 * réponse juste et une réponse fausse indépendamment de l'affichage, et elles
 * doivent pouvoir être relues, corrigées et testées sans ouvrir une page React.
 *
 * ATTENTION — ce que ces fonctions produisent est une ESTIMATION, à partir de
 * ce que l'utilisateur déclare et d'hypothèses simplificatrices assumées :
 *   - le revenu saisi est net mensuel ; le brut annuel est reconstitué par
 *     net / 0,78, ratio moyen du salariat du privé, faux pour un indépendant,
 *     un fonctionnaire ou un revenu non salarial ;
 *   - l'abattement de 10 % est appliqué sans son plafond ni son plancher ;
 *   - aucun autre revenu que celui déclaré n'est pris en compte (foncier,
 *     mobilier, BIC/BNC), et aucune décote ni contribution exceptionnelle ;
 *   - le barème est celui de l'imposition 2025 des revenus 2024. Il change
 *     chaque année : ces montants sont à revoir à chaque loi de finances.
 * Rien de tout cela ne vaut avis fiscal, et le site n'est pas habilité à en
 * donner (cf. mentions légales).
 */

import { estEnCouple, estImpositionCommune } from '../data/situation.js';

/* Barème progressif de l'impôt sur le revenu, imposition 2025 des revenus 2024. */
const TRANCHES_IR = [
  { limite: 11497,    taux: 0 },
  { limite: 29315,    taux: 0.11 },
  { limite: 83823,    taux: 0.30 },
  { limite: 180294,   taux: 0.41 },
  { limite: Infinity, taux: 0.45 },
];

/* Épargne retraite : la déduction est plafonnée à 10 % des revenus
   professionnels nets, entre un plancher et un plafond annuels. */
const PER_PLAFOND = 37094;
const PER_PLANCHER = 4710;

const nombre = (x) => {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
};

/* ─── Quotient familial ──────────────────────────────────────────────────── */

/* Parts du foyer. Les deux premiers enfants comptent pour une demi-part
   chacun, les suivants pour une part entière. Seuls le mariage et le PACS
   donnent deux parts : en concubinage chacun déclare pour soi. */
export function partsFiscales({ situation_familiale, nombre_enfants }) {
  let parts = estImpositionCommune(situation_familiale) ? 2 : 1;

  const enfants = nombre(nombre_enfants);
  if (enfants === 1) parts += 0.5;
  else if (enfants === 2) parts += 1;
  else if (enfants >= 3) parts += 1 + (enfants - 2);

  return parts;
}

/* ─── Impôt progressif ───────────────────────────────────────────────────── */

/* Applique le barème à un revenu imposable annuel, réparti sur les parts du
   foyer. Renvoie le quotient familial, la tranche marginale atteinte et
   l'impôt brut du foyer. */
export function impotProgressif(baseAnnuelle, parts) {
  const qf = parts > 0 ? baseAnnuelle / parts : 0;

  let tmi = 0;
  let impotParPart = 0;
  let limitePrecedente = 0;

  for (const tranche of TRANCHES_IR) {
    if (qf > limitePrecedente) {
      tmi = Math.round(tranche.taux * 100);
      impotParPart += (Math.min(qf, tranche.limite) - limitePrecedente) * tranche.taux;
    }
    limitePrecedente = tranche.limite;
  }

  return { qf, tmi, impotBrut: Math.round(impotParPart * parts) };
}

/* ─── Plan d'épargne retraite ────────────────────────────────────────────── */

/* Plafonds de déduction de chaque membre du foyer, et ce qui est réellement
   déductible. Mariés et pacsés peuvent mutualiser : ce que l'un verse au-delà
   de son propre plafond s'impute sur le plafond inutilisé de l'autre. */
export function montantsPer(v) {
  const impositionCommune = estImpositionCommune(v.situation_familiale);
  const enCouple = estEnCouple(v.situation_familiale);

  const plafondDe = (revenuMensuel) => {
    const netProfessionnel = nombre(revenuMensuel) * 12 * 0.9;
    return Math.min(PER_PLAFOND, Math.max(PER_PLANCHER, Math.round(netProfessionnel * 0.10)));
  };

  const plafond1 = plafondDe(v.revenu_mensuel);
  const verse1 = v.per_actif ? nombre(v.per_montant_annuel) : 0;

  const plafond2 = enCouple ? plafondDe(v.conjoint_revenu_mensuel) : 0;
  const verse2 = enCouple && v.conjoint_per_actif ? nombre(v.conjoint_per_montant) : 0;

  let deduit1 = Math.min(verse1, plafond1);
  let deduit2 = Math.min(verse2, plafond2);
  let totalDeductible = deduit1;
  let mutualise = false;

  if (impositionCommune) {
    totalDeductible = Math.min(verse1 + verse2, plafond1 + plafond2);
    if (verse1 > plafond1 || verse2 > plafond2) {
      mutualise = true;
      /* Répartition purement informative : le total déductible est déjà fixé
         ci-dessus, cette ventilation sert seulement à afficher qui a mordu sur
         le plafond de l'autre. */
      if (verse1 > plafond1) deduit1 = plafond1 + Math.min(verse1 - plafond1, Math.max(0, plafond2 - verse2));
      if (verse2 > plafond2) deduit2 = plafond2 + Math.min(verse2 - plafond2, Math.max(0, plafond1 - verse1));
    }
  }

  return {
    impositionCommune, enCouple,
    plafond1, verse1, deduit1,
    plafond2, verse2, deduit2,
    totalVerse: verse1 + (enCouple ? verse2 : 0),
    totalDeductible,
    mutualise,
  };
}

/* ─── Base servant aux plafonds de crédits d'impôt ───────────────────────── */

export function baseFiscale(v) {
  const impositionCommune = estImpositionCommune(v.situation_familiale);
  const netMensuel = impositionCommune
    ? nombre(v.revenu_mensuel) + nombre(v.conjoint_revenu_mensuel)
    : nombre(v.revenu_mensuel);

  const netAnnuel = netMensuel * 12;
  const per = montantsPer(v);

  return {
    impositionCommune,
    netAnnuel,
    brutAnnuel: netAnnuel / 0.78,
    imposableAnnuel: Math.max(0, netAnnuel * 0.9 - per.totalDeductible),
  };
}

/* ─── Crédits et réductions d'impôt ──────────────────────────────────────── */

/* Une ligne de crédit : dépense déclarée, part retenue après plafond, et
   avantage fiscal. Chaque type a son propre plafond, c'est tout l'intérêt de
   les distinguer plutôt que d'appliquer un taux unique. */
export function creditImpotLigne(ligne, v) {
  const depense = Math.max(0, nombre(ligne?.montant));
  const { impositionCommune, brutAnnuel, imposableAnnuel } = baseFiscale(v);
  const enfants = nombre(v.nombre_enfants);

  let retenue = depense;
  let credit;
  let tauxLabel = '50 %';

  switch (ligne?.type) {
    case 'emploi_domicile': {
      /* 12 000 € de base, majorés de 1 500 € par enfant, sans dépasser 15 000 €. */
      retenue = Math.min(depense, Math.min(15000, 12000 + enfants * 1500));
      credit = retenue * 0.50;
      break;
    }
    case 'garde_enfants': {
      retenue = Math.min(depense, 3500 * Math.max(1, enfants));
      credit = retenue * 0.50;
      break;
    }
    case 'dons_general': {
      /* Les dons sont retenus dans la limite de 20 % du revenu imposable. */
      retenue = Math.min(depense, imposableAnnuel > 0 ? imposableAnnuel * 0.20 : depense);
      credit = retenue * 0.66;
      tauxLabel = '66 %';
      break;
    }
    case 'dons_coluche': {
      /* Les 1 000 premiers euros ouvrent droit à 75 %, le reste à 66 %. */
      retenue = Math.min(depense, imposableAnnuel > 0 ? imposableAnnuel * 0.20 : depense);
      credit = Math.min(retenue, 1000) * 0.75 + Math.max(0, retenue - 1000) * 0.66;
      tauxLabel = retenue > 1000 ? '75 % / 66 %' : '75 %';
      break;
    }
    case 'syndicales': {
      retenue = Math.min(depense, brutAnnuel > 0 ? brutAnnuel * 0.01 : depense);
      credit = retenue * 0.66;
      tauxLabel = '66 %';
      break;
    }
    case 'ir_pme': {
      retenue = Math.min(depense, impositionCommune ? 100000 : 50000);
      credit = retenue * 0.18;
      tauxLabel = '18 %';
      break;
    }
    case 'borne_ve': {
      credit = Math.min(500, depense * 0.75);
      tauxLabel = '75 % (max 500 €)';
      break;
    }
    default: {
      const pct = Math.max(0, Math.min(100, nombre(ligne?.taux)));
      credit = depense * (pct / 100);
      tauxLabel = `${pct} %`;
      break;
    }
  }

  return { depense, retenue: Math.round(retenue), credit: Math.round(credit), tauxLabel };
}

export function totalCreditsImpot(v) {
  if (!v.credits_impot_actifs) return 0;
  return (v.credits_impot ?? []).reduce((somme, ligne) => somme + creditImpotLigne(ligne, v).credit, 0);
}

export function totalDepensesCredits(v) {
  if (!v.credits_impot_actifs) return 0;
  return (v.credits_impot ?? []).reduce((somme, ligne) => somme + nombre(ligne?.montant), 0);
}

/* ─── Impôt du foyer ─────────────────────────────────────────────────────── */

export function impotDuFoyer(v) {
  const parts = partsFiscales(v);
  const { impositionCommune, netAnnuel, brutAnnuel } = baseFiscale(v);
  const apresAbattement = netAnnuel * 0.9;

  const per = montantsPer(v);
  const imposableAnnuel = Math.max(0, apresAbattement - per.totalDeductible);

  const sansPer = impotProgressif(apresAbattement, parts);
  const avecPer = impotProgressif(imposableAnnuel, parts);
  const economiePer = Math.max(0, sansPer.impotBrut - avecPer.impotBrut);

  const credits = totalCreditsImpot(v);

  return {
    concubinage: v.situation_familiale === 'concubinage',
    impositionCommune,
    parts,
    netAnnuel,
    brutAnnuel,
    per,
    deductionPer: per.totalDeductible,
    imposableAnnuel,
    qf: avecPer.qf,
    tmi: avecPer.tmi,
    impotBrut: avecPer.impotBrut,
    economiePer,
    credits,
    impotNet: avecPer.impotBrut - credits,
  };
}

/* ─── Horizon retraite ───────────────────────────────────────────────────── */

/* Temps restant avant 67 ans, l'âge du taux plein automatique, et avancement
   sur l'amplitude 18-67 ans. Ne tient aucun compte des trimestres cotisés :
   c'est un repère de temps, pas un calcul de droits. */
export function horizonRetraite(dateISO) {
  if (!dateISO) return null;
  const [annee, mois, jour] = String(dateISO).split('-').map((n) => parseInt(n, 10));
  if (!annee || !mois || !jour) return null;

  const naissance = new Date(annee, mois - 1, jour);
  if (Number.isNaN(naissance.getTime())) return null;

  const aujourdhui = new Date();
  const cible = new Date(annee + 67, mois - 1, jour);

  let moisRestants = (cible.getFullYear() - aujourdhui.getFullYear()) * 12
    + (cible.getMonth() - aujourdhui.getMonth());
  if (cible.getDate() < aujourdhui.getDate()) moisRestants -= 1;
  moisRestants = Math.max(0, moisRestants);

  const ageExact = (aujourdhui.getTime() - naissance.getTime()) / (365.2425 * 24 * 60 * 60 * 1000);

  return {
    ageActuel: Math.max(0, Math.floor(ageExact)),
    anneeCible: annee + 67,
    annees: Math.floor(moisRestants / 12),
    mois: moisRestants % 12,
    moisRestants,
    atteint: moisRestants === 0,
    pct: Math.max(0, Math.min(100, ((ageExact - 18) / (67 - 18)) * 100)),
  };
}
