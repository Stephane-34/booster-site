/* Calculs de la synthèse « Ma situation ».
 *
 * Portage des formules de la maquette du 21/12/2026. Isolées ici plutôt que
 * fondues dans le composant : ce sont les seules lignes du projet qui ont une
 * réponse juste et une réponse fausse indépendamment de l'affichage, et elles
 * doivent pouvoir être relues, corrigées et testées sans ouvrir une page React.
 *
 * ATTENTION — ce que ces fonctions produisent est une ESTIMATION, à partir de
 * ce que l'utilisateur déclare et d'hypothèses simplificatrices assumées :
 *   - les taux de cotisations qui font passer du brut au net sont des ordres de
 *     grandeur par catégorie, pas un bulletin de paie ;
 *   - l'abattement de 10 % est appliqué sans son plafond ni son plancher ;
 *   - aucun revenu non déclaré ici n'est pris en compte, et la contribution
 *     exceptionnelle sur les hauts revenus est ignorée ;
 *   - le barème, la décote et les plafonds sont ceux de l'imposition 2025 des
 *     revenus 2024. Ils changent à chaque loi de finances.
 * Rien de tout cela ne vaut avis fiscal, et le site n'est pas habilité à en
 * donner (cf. mentions légales).
 */

import {
  estEnCouple, estImpositionCommune,
  CATEGORIES_SALARIALES, REGIMES_INDEPENDANT, CREDITS_IMPOT, TYPES_AUTRES_REVENUS,
  PLAFOND_NICHES, PART_REVENU_DONS,
} from '../data/situation.js';

/* Barème progressif de l'impôt sur le revenu, imposition 2025 des revenus 2024. */
const TRANCHES_IR = [
  { plancher: 0,      plafond: 11497,    taux: 0 },
  { plancher: 11497,  plafond: 29315,    taux: 0.11 },
  { plancher: 29315,  plafond: 83823,    taux: 0.30 },
  { plancher: 83823,  plafond: 180294,   taux: 0.41 },
  { plancher: 180294, plafond: Infinity, taux: 0.45 },
];

/* Épargne retraite : la déduction est plafonnée à 10 % des revenus
   professionnels nets, entre un plancher et un plafond annuels. */
const PER_PLAFOND = 37094;
const PER_PLANCHER = 4710;

/* Plafonnement du quotient familial : l'avantage tiré des enfants est borné,
   à 1 791 € par demi-part, et à 4 224 € pour la première part entière d'un
   parent isolé. */
const AVANTAGE_MAX_DEMI_PART = 1791;
const AVANTAGE_MAX_PARENT_ISOLE = 4224;

/* Décote : elle efface l'impôt des foyers faiblement imposés, sous un seuil
   d'impôt brut qui dépend de la composition du foyer. */
const DECOTE_SEUIL_SEUL = 1964;
const DECOTE_SEUIL_COUPLE = 3248;
const DECOTE_FORFAIT_SEUL = 889;
const DECOTE_FORFAIT_COUPLE = 1470;
const DECOTE_TAUX = 0.4525;

/* Prélèvements sociaux sur les revenus fonciers, et prélèvement forfaitaire
   unique sur les revenus financiers. */
const TAUX_PRELEVEMENTS_SOCIAUX = 0.172;
const TAUX_PFU = 0.30;

/* Seuil d'entrée dans l'impôt sur la fortune immobilière. */
export const SEUIL_IFI = 1300000;

/* Part des revenus qu'une banque accepte de voir partir en mensualités. */
export const TAUX_ENDETTEMENT_MAX = 0.35;

const nombre = (x) => {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
};

const trouver = (liste, code) => liste.find((o) => o.code === code);

/* ─── Revenus professionnels ─────────────────────────────────────────────── */

/* Taux de cotisations applicable à une personne. Un indépendant déclare un
   revenu déjà net de charges : pour lui le taux est nul et le montant saisi
   est retenu tel quel. Le taux cadre dépend du passage d'un seuil de brut,
   qu'il faut donc reconstituer quand la saisie est en net. */
function tauxCotisations(statut, categorie, montantSaisi, modeSaisie) {
  if (statut === 'independant' || statut === 'alternant') return 0;
  if (statut !== 'salarie') return 0.22;

  const cat = trouver(CATEGORIES_SALARIALES, categorie) ?? CATEGORIES_SALARIALES[0];
  if (!cat.tauxHaut) return cat.taux;

  /* Le seuil se compare à un brut : quand la saisie est en net, on le
     reconstitue avec 24 %, la moyenne des deux taux cadre. Utiliser le taux
     bas ferait basculer le calcul sur lui-même au voisinage du seuil. */
  const brutEstime = modeSaisie === 'brut' ? montantSaisi : montantSaisi / 0.76;
  return brutEstime <= cat.seuilBrut ? cat.taux : cat.tauxHaut;
}

/* Net et brut mensuels d'une personne, quel que soit le sens de saisie. */
export function revenusPersonne(v, personne) {
  const conjoint = personne === 'conjoint';
  if (conjoint && !estEnCouple(v.situation_familiale)) {
    return { net: 0, brut: 0, taux: 0, independant: false };
  }

  const statut = conjoint ? v.conjoint_statut : v.statut;
  const categorie = conjoint ? v.conjoint_categorie_salariale : v.categorie_salariale;
  const saisi = Math.max(0, nombre(conjoint ? v.conjoint_revenu_mensuel : v.revenu_mensuel));

  if (statut === 'independant') return { net: saisi, brut: saisi, taux: 0, independant: true };

  const mode = v.mode_saisie_revenu === 'brut' ? 'brut' : 'net';
  const taux = tauxCotisations(statut, categorie, saisi, mode);
  return mode === 'brut'
    ? { net: saisi * (1 - taux), brut: saisi, taux, independant: false }
    : { net: saisi, brut: taux < 1 ? saisi / (1 - taux) : saisi, taux, independant: false };
}

/* Base imposable annuelle d'une personne : abattement de 10 % pour un salarié,
   abattement propre au régime pour un indépendant. */
function baseProfessionnelle(v, personne) {
  const r = revenusPersonne(v, personne);
  const statut = personne === 'conjoint' ? v.conjoint_statut : v.statut;
  const regime = personne === 'conjoint' ? v.conjoint_regime_independant : v.regime_independant;
  const netAnnuel = r.net * 12;

  let apresAbattement = netAnnuel * 0.90;
  if (statut === 'independant') {
    const reg = trouver(REGIMES_INDEPENDANT, regime) ?? REGIMES_INDEPENDANT[0];
    apresAbattement = netAnnuel * (1 - reg.abattement);
  }

  return { netAnnuel, brutAnnuel: r.brut * 12, apresAbattement };
}

/* Base professionnelle du foyer. Les frais réels, quand ils sont déclarés,
   remplacent l'abattement des deux membres : c'est un choix global, pas un
   choix par personne, dans le recueil comme dans la maquette. */
export function baseProfessionnelleFoyer(v) {
  const commune = estImpositionCommune(v.situation_familiale);
  const b1 = baseProfessionnelle(v, 'declarant');
  const b2 = commune ? baseProfessionnelle(v, 'conjoint') : { netAnnuel: 0, brutAnnuel: 0, apresAbattement: 0 };

  let apresAbattement = b1.apresAbattement + b2.apresAbattement;
  const fraisReels = nombre(v.frais_reels_montant);
  if (v.frais_reels_actif && fraisReels > 0) {
    apresAbattement = Math.max(0, b1.netAnnuel + b2.netAnnuel - fraisReels);
  }

  return {
    commune, b1, b2,
    netAnnuel: b1.netAnnuel + b2.netAnnuel,
    brutAnnuel: b1.brutAnnuel + b2.brutAnnuel,
    apresAbattement,
  };
}

/* ─── Autres revenus ─────────────────────────────────────────────────────── */

/* Ventile les autres revenus selon les trois logiques qui les gouvernent :
   ce que la banque retient pour l'endettement, ce qui entre dans le barème de
   l'impôt, et ce qui subit prélèvements sociaux ou prélèvement forfaitaire.
   En concubinage, la déclaration est séparée : seul ce qui revient au
   déclarant (et la moitié du commun) est retenu pour l'impôt. */
export function autresRevenus(v, usage = 'foyer') {
  const vide = {
    totalMensuel: 0, retenuBanqueMensuel: 0,
    brutAnnuel: 0, imposableAnnuel: 0, baremeAnnuel: 0,
    prelevementsSociaux: 0, pfu: 0,
  };
  if (!v.autres_revenus_actifs) return vide;

  const lignes = Array.isArray(v.autres_revenus) ? v.autres_revenus : [];
  if (!lignes.length) return vide;

  const separe = usage === 'fiscal' && v.situation_familiale === 'concubinage';
  const total = { ...vide };

  for (const ligne of lignes) {
    let part = 1;
    if (separe) {
      if (ligne?.beneficiaire === 'conjoint') part = 0;
      else if (ligne?.beneficiaire === 'commun') part = 0.5;
    }
    if (part <= 0) continue;

    const montant = Math.max(0, nombre(ligne?.montant)) * part;
    const annuel = ligne?.frequence === 'annuel' ? montant : montant * 12;
    const mensuel = ligne?.frequence === 'annuel' ? montant / 12 : montant;
    const type = trouver(TYPES_AUTRES_REVENUS, ligne?.type) ?? TYPES_AUTRES_REVENUS[0];

    total.totalMensuel += mensuel;
    total.retenuBanqueMensuel += mensuel * type.partBanque;
    total.brutAnnuel += annuel;

    if (type.pfu) {
      total.pfu += annuel * TAUX_PFU;
      continue;
    }

    const imposable = annuel * type.partImposable;
    total.imposableAnnuel += imposable;
    /* `baremeAnnuel` sert au comparateur de prélèvement à la source, qui
       raisonne sur le revenu perçu, pas sur l'assiette après abattement. */
    if (type.partImposable > 0) total.baremeAnnuel += annuel;
    if (type.prelevementsSociaux) total.prelevementsSociaux += imposable * TAUX_PRELEVEMENTS_SOCIAUX;
  }

  total.prelevementsSociaux = Math.round(total.prelevementsSociaux);
  total.pfu = Math.round(total.pfu);
  return total;
}

/* ─── Quotient familial ──────────────────────────────────────────────────── */

/* Parts du foyer. Les deux premiers enfants comptent pour une demi-part
   chacun, les suivants pour une part entière. Seuls le mariage et le PACS
   donnent deux parts : en concubinage chacun déclare pour soi. Un parent qui
   élève seul ses enfants gagne une demi-part supplémentaire (case T). */
export function partsFiscales(v) {
  const base = estImpositionCommune(v.situation_familiale) ? 2 : 1;
  const enfants = Math.max(0, nombre(v.nombre_enfants));
  const partsEnfants = enfants <= 2 ? enfants * 0.5 : 1 + (enfants - 2);
  const isole = parentIsoleActif(v) ? 0.5 : 0;
  return { base, partsEnfants: partsEnfants + isole, total: base + partsEnfants + isole };
}

/* La case T ne s'ouvre qu'à une personne seule qui a au moins un enfant à
   charge. Vivre en concubinage la ferme, même si la déclaration reste
   séparée. */
export function parentIsoleActif(v) {
  return Boolean(v.parent_isole)
    && !estEnCouple(v.situation_familiale)
    && ['celibataire', 'divorce', 'veuf'].includes(v.situation_familiale)
    && Math.max(0, nombre(v.nombre_enfants)) > 0;
}

/* ─── Impôt progressif ───────────────────────────────────────────────────── */

/* Applique le barème à un revenu imposable annuel réparti sur les parts du
   foyer. Renvoie aussi le détail tranche par tranche, qui sert à montrer où
   le revenu s'arrête dans le barème. */
export function impotProgressif(baseAnnuelle, parts) {
  const qf = parts > 0 ? baseAnnuelle / parts : baseAnnuelle;

  let impotParPart = 0;
  let tmi = 0;
  const tranches = TRANCHES_IR.map((t) => {
    const part = Math.max(0, Math.min(qf, t.plafond) - t.plancher);
    impotParPart += part * t.taux;
    if (qf > t.plancher) tmi = Math.round(t.taux * 100);
    const largeur = t.plafond === Infinity
      ? (part > 0 ? 100 : 0)
      : Math.min(100, Math.round((part / (t.plafond - t.plancher)) * 100));
    return { ...t, part, impot: Math.round(part * t.taux * parts), remplissage: largeur };
  });

  return { qf: Math.round(qf), tmi, impotBrut: Math.round(impotParPart * parts), tranches };
}

/* Impôt brut après plafonnement du quotient familial : l'avantage tiré des
   enfants ne peut pas dépasser un montant par demi-part. On compare donc
   l'impôt avec enfants à l'impôt sans eux, diminué de l'avantage maximal. */
function impotPlafonne(base, parts, isole) {
  const avecEnfants = impotProgressif(base, parts.total);
  if (parts.partsEnfants <= 0) return { ...avecEnfants, plafonnementApplique: false };

  const sansEnfants = impotProgressif(base, parts.base);
  const avantageMax = isole
    ? AVANTAGE_MAX_PARENT_ISOLE + Math.max(0, (parts.partsEnfants - 1) * 2) * AVANTAGE_MAX_DEMI_PART
    : Math.round(parts.partsEnfants * 2 * AVANTAGE_MAX_DEMI_PART);
  const minimum = Math.max(0, sansEnfants.impotBrut - avantageMax);

  return avecEnfants.impotBrut < minimum
    ? { ...avecEnfants, impotBrut: minimum, plafonnementApplique: true }
    : { ...avecEnfants, plafonnementApplique: false };
}

/* ─── Plan d'épargne retraite ────────────────────────────────────────────── */

/* Plafonds de déduction de chaque membre du foyer, et ce qui est réellement
   déductible. Le plafond figurant sur l'avis d'imposition prime quand il est
   saisi : il tient compte des reports des trois années précédentes, que le
   recueil ne demande pas. Mariés et pacsés mutualisent leurs plafonds. */
export function montantsPer(v) {
  const commune = estImpositionCommune(v.situation_familiale);
  const couple = estEnCouple(v.situation_familiale);
  const pro = baseProfessionnelleFoyer(v);

  const plafondAuto = (base) => Math.min(PER_PLAFOND, Math.max(PER_PLANCHER, Math.round(base * 0.10)));
  const auto1 = plafondAuto(pro.b1.apresAbattement);
  const auto2 = couple
    ? plafondAuto(commune ? pro.b2.apresAbattement : revenusPersonne(v, 'conjoint').net * 12 * 0.90)
    : 0;

  const saisi1 = nombre(v.per_plafond_perso);
  const saisi2 = nombre(v.conjoint_per_plafond_perso);
  const plafond1 = saisi1 > 0 ? Math.round(saisi1) : auto1;
  const plafond2 = couple ? (saisi2 > 0 ? Math.round(saisi2) : auto2) : 0;

  const verse1 = Math.max(0, nombre(v.per_montant_annuel));
  const verse2 = couple ? Math.max(0, nombre(v.conjoint_per_montant)) : 0;

  const totalDeductible = commune
    ? Math.min(verse1 + verse2, plafond1 + plafond2)
    : Math.min(verse1, plafond1);

  return {
    commune, couple,
    plafond1, plafond2, auto1, auto2,
    plafondSaisi1: saisi1 > 0, plafondSaisi2: saisi2 > 0,
    verse1, verse2,
    totalVerse: verse1 + verse2,
    totalDeductible: Math.round(totalDeductible),
    mutualise: commune && (verse1 > plafond1 || verse2 > plafond2),
  };
}

/* ─── Crédits et réductions d'impôt ──────────────────────────────────────── */

/* Plafond de dépense d'une ligne. Deux dispositifs voient le leur bouger avec
   le nombre d'enfants, d'où le passage du recueil complet. */
export function plafondDepense(code, v) {
  const enfants = Math.max(0, nombre(v.nombre_enfants));
  if (code === 'emploi_domicile') return Math.min(15000, 12000 + enfants * 1500);
  if (code === 'garde_enfants') return 3500 * Math.max(1, enfants);
  return trouver(CREDITS_IMPOT, code)?.plafondDepense ?? null;
}

/* Avantage fiscal d'une ligne prise isolément. Les dons sortent de ce calcul :
   leur plafond se calcule sur le cumul du foyer, pas ligne par ligne. */
export function avantageLigne(ligne, v) {
  const code = ligne?.type ?? ligne?.code;
  const item = trouver(CREDITS_IMPOT, code) ?? CREDITS_IMPOT[0];
  const depense = Math.max(0, nombre(ligne?.montant));
  if (depense <= 0) return { depense: 0, retenue: 0, avantage: 0, item };

  if (item.code === 'dons_coluche') {
    const avantage = Math.min(depense, 1000) * 0.75 + Math.max(0, depense - 1000) * 0.66;
    return { depense, retenue: depense, avantage: Math.round(avantage), item };
  }
  if (item.plafondAvantage) {
    return { depense, retenue: depense, avantage: Math.min(item.plafondAvantage, Math.round(depense * item.taux)), item };
  }

  const plafond = plafondDepense(item.code, v);
  const retenue = plafond ? Math.min(depense, plafond) : depense;
  return { depense, retenue, avantage: Math.round(retenue * item.taux), item };
}

/* Total des avantages du foyer, une fois appliqués les deux plafonnements qui
   ne se voient pas ligne à ligne : les dons au-delà de 20 % du revenu
   imposable, et le plafond global des niches fiscales. Sépare les crédits
   (restitués même sans impôt) des réductions (qui s'arrêtent à zéro). */
export function avantagesFiscaux(v, imposableAnnuel = null) {
  const vide = { reductions: 0, credits: 0, totalNiches: 0, excesNiches: 0, plafondDons: 0, excesDons: 0 };
  if (!v.credits_impot_actifs) return vide;

  const lignes = Array.isArray(v.credits_impot) ? v.credits_impot : [];
  if (!lignes.length) return vide;

  let reductionsPlafonnees = 0;
  let reductionsLibres = 0;
  let creditsPlafonnes = 0;
  let creditsLibres = 0;
  let depenseColuche = 0;
  let depenseDons = 0;

  for (const ligne of lignes) {
    const code = ligne?.type ?? ligne?.code;
    if (code === 'dons_coluche') { depenseColuche += Math.max(0, nombre(ligne?.montant)); continue; }
    if (code === 'dons_general') { depenseDons += Math.max(0, nombre(ligne?.montant)); continue; }

    const { avantage, item } = avantageLigne(ligne, v);
    if (item.nature === 'reduction') {
      if (item.plafondGlobal) reductionsPlafonnees += avantage;
      else reductionsLibres += avantage;
    } else if (item.plafondGlobal) creditsPlafonnes += avantage;
    else creditsLibres += avantage;
  }

  /* Dons : les 1 000 premiers euros versés aux organismes d'aide ouvrent droit
     à 75 %, le reste rejoint les dons à 66 %, dont le total est retenu dans la
     limite de 20 % du revenu imposable. */
  const base75 = Math.min(depenseColuche, 1000);
  const base66 = Math.max(0, depenseColuche - 1000) + depenseDons;
  let base66Retenue = base66;
  let plafondDons = 0;
  let excesDons = 0;
  if (imposableAnnuel !== null && base66 > 0) {
    plafondDons = Math.max(0, Math.round(imposableAnnuel * PART_REVENU_DONS));
    base66Retenue = Math.min(base66, plafondDons);
    excesDons = Math.max(0, Math.round(base66 - plafondDons));
  }
  reductionsLibres += base75 * 0.75 + base66Retenue * 0.66;

  /* Plafond global : il n'écrête que les dispositifs qui y sont soumis, en
     commençant par les réductions, moins favorables que les crédits puisque
     non restituables. */
  const soumisAuPlafond = reductionsPlafonnees + creditsPlafonnes;
  const exces = Math.max(0, soumisAuPlafond - PLAFOND_NICHES);
  let reductionsRetenues = reductionsPlafonnees;
  let creditsRetenus = creditsPlafonnes;
  if (exces > 0) {
    const coupeSurReductions = Math.min(reductionsRetenues, exces);
    reductionsRetenues -= coupeSurReductions;
    creditsRetenus = Math.max(0, creditsRetenus - (exces - coupeSurReductions));
  }

  return {
    reductions: Math.round(reductionsRetenues + reductionsLibres),
    credits: Math.round(creditsRetenus + creditsLibres),
    totalNiches: Math.min(PLAFOND_NICHES, Math.round(soumisAuPlafond)),
    excesNiches: Math.round(exces),
    plafondDons,
    excesDons,
  };
}

/* ─── Prêts en cours et capacité d'emprunt ───────────────────────────────── */

export function totauxPrets(v) {
  if (!v.credits_en_cours_actifs) return { mensualites: 0, capitalRestant: 0, lignes: [] };
  const lignes = Array.isArray(v.credits_en_cours) ? v.credits_en_cours : [];
  return {
    mensualites: lignes.reduce((s, l) => s + Math.max(0, nombre(l?.mensualite)), 0),
    capitalRestant: lignes.reduce((s, l) => s + Math.max(0, nombre(l?.capital_restant)), 0),
    lignes,
  };
}

/* Capital qu'une mensualité permet d'emprunter sur une durée donnée, à taux
   fixe : c'est la somme actualisée des mensualités. */
export function capaciteEmprunt(mensualite, annees, tauxAnnuel) {
  if (mensualite <= 0) return 0;
  const n = annees * 12;
  const t = tauxAnnuel / 12;
  if (t <= 0) return Math.round(mensualite * n);
  return Math.round(mensualite * ((1 - Math.pow(1 + t, -n)) / t));
}

/* Taux d'endettement au sens du HCSF, qui retient les revenus nets du travail
   et une fraction seulement des revenus annexes. */
export function endettement(v) {
  const r1 = revenusPersonne(v, 'declarant');
  const r2 = revenusPersonne(v, 'conjoint');
  const autres = autresRevenus(v);
  const prets = totauxPrets(v);

  const revenusRetenus = r1.net + r2.net + autres.retenuBanqueMensuel;
  const mensualiteMax = revenusRetenus * TAUX_ENDETTEMENT_MAX;
  const taux = revenusRetenus > 0 ? (prets.mensualites / revenusRetenus) * 100 : 0;
  const tauxSimulation = (nombre(v.taux_simulation_pret) || 3.5) / 100;
  const residuelle = Math.max(0, mensualiteMax - prets.mensualites);

  return {
    revenusRetenus,
    mensualites: prets.mensualites,
    capitalRestant: prets.capitalRestant,
    taux,
    conforme: taux <= TAUX_ENDETTEMENT_MAX * 100,
    mensualiteMax,
    resteAVivre: Math.max(0, revenusRetenus - prets.mensualites),
    mensualiteResiduelle: residuelle,
    tauxSimulation: tauxSimulation * 100,
    capacites: [15, 20, 25].map((annees) => ({
      annees,
      capital: capaciteEmprunt(residuelle, annees, tauxSimulation),
    })),
  };
}

/* ─── Charges, épargne et patrimoine ─────────────────────────────────────── */

/* Total des charges. Le détail par poste ne s'y substitue pas tout seul :
   l'utilisateur le reporte d'un bouton quand il l'a fini, sinon un détail
   saisi à moitié écraserait un total juste. */
export function chargesMensuelles(v) {
  return Math.max(0, nombre(v.charges_mensuelles));
}

/* Matelas de sécurité : combien de mois de charges l'épargne disponible sur
   livret couvre-t-elle. Le repère usuel est de trois mois ; la jauge est
   graduée jusqu'à neuf, au-delà le matelas n'est plus le sujet. */
export const MATELAS_REPERE_MOIS = 3;
export const MATELAS_ECHELLE_MOIS = 9;

export function matelasSecurite(v) {
  const couple = estEnCouple(v.situation_familiale);
  const livret = Math.max(0, nombre(v.epargne_livret)) + (couple ? Math.max(0, nombre(v.conjoint_epargne_livret)) : 0);
  const sorties = chargesMensuelles(v) + totauxPrets(v).mensualites;
  const mois = sorties > 0 ? livret / sorties : 0;
  return {
    livret, sorties, mois,
    suffisant: mois >= MATELAS_REPERE_MOIS,
    pct: Math.min(100, Math.round((mois / MATELAS_ECHELLE_MOIS) * 100)),
  };
}

/* Mensualités qui se libèrent, année par année, à mesure que les prêts
   arrivent à leur terme. Les années déjà passées sont ignorées : un prêt dont
   la fin est antérieure à l'année en cours n'a rien à libérer. */
export function liberationsPrets(v) {
  const annee = new Date().getFullYear();
  const parAnnee = new Map();

  for (const l of totauxPrets(v).lignes) {
    const fin = parseInt(String(l?.annee_fin ?? '').trim(), 10);
    const mensualite = Math.max(0, nombre(l?.mensualite));
    if (!mensualite || !Number.isFinite(fin) || fin < annee || fin > annee + 45) continue;
    const entree = parAnnee.get(fin) ?? { annee: fin, montant: 0, types: [] };
    entree.montant += mensualite;
    entree.types.push(l?.type ?? 'autre');
    parAnnee.set(fin, entree);
  }

  return [...parAnnee.values()].sort((a, b) => a.annee - b.annee);
}

/* Capacité d'épargne mensuelle du foyer et sa comparaison à l'épargne déjà en
   place. Le repère est fixé à la moitié de la capacité, l'autre moitié restant
   disponible pour les imprévus. */
export function capaciteEpargne(v) {
  const couple = estEnCouple(v.situation_familiale);
  const r1 = revenusPersonne(v, 'declarant');
  const r2 = revenusPersonne(v, 'conjoint');
  const autres = autresRevenus(v);
  const prets = totauxPrets(v);

  const revenus = r1.net + r2.net + autres.totalMensuel;
  const charges = chargesMensuelles(v);
  const capacite = revenus - charges - prets.mensualites;

  const epargne1 = Math.max(0, nombre(v.epargne_mensuelle));
  const epargne2 = couple ? Math.max(0, nombre(v.conjoint_epargne_mensuelle)) : 0;
  const epargne = epargne1 + epargne2;

  const per = montantsPer(v);
  const perMensualise = per.totalVerse / 12;
  const compteDansTaux = v.per_dans_taux_epargne !== false;
  const epargneRetenue = epargne + (compteDansTaux ? perMensualise : 0);

  const repere = capacite > 0 ? capacite * 0.5 : 0;

  return {
    revenus, charges, mensualitesPrets: prets.mensualites,
    capacite, repere, margeImprevus: repere,
    epargne, epargne1, epargne2, perMensualise, compteDansTaux,
    tauxEpargne: revenus > 0 ? Math.round((epargneRetenue / revenus) * 100) : 0,
    ecart: repere - epargne,
    deficit: capacite < 0,
    /* Épargner plus que ce que le budget permet n'est pas impossible (on peut
       puiser dans des réserves), mais c'est le signe d'un oubli de saisie
       assez fréquent pour mériter d'être signalé. */
    incoherence: capacite >= 0 && epargne > 0 && epargne - capacite >= 1,
  };
}

/* Patrimoine du foyer, par poste et par liquidité. Le PER est isolé du reste
   des placements : il est bloqué jusqu'à la retraite. */
export function patrimoine(v) {
  const couple = estEnCouple(v.situation_familiale);
  const livret = Math.max(0, nombre(v.epargne_livret)) + (couple ? Math.max(0, nombre(v.conjoint_epargne_livret)) : 0);
  const placements = Math.max(0, nombre(v.placements)) + (couple ? Math.max(0, nombre(v.conjoint_placements)) : 0);
  const courant = Math.max(0, nombre(v.compte_courant));
  const immobilier = Math.max(0, nombre(v.immobilier));

  const brut = livret + placements + courant + immobilier;
  const perBloque = Math.min(placements, Math.max(0, nombre(v.env_per)));

  /* Les prêts détaillés à l'étape 2 font foi : saisir leurs capitaux restants
     puis un total de dettes à l'étape 3 reviendrait à les compter deux fois. */
  const prets = totauxPrets(v);
  const dettesDepuisPrets = prets.lignes.length > 0;
  const dettes = dettesDepuisPrets ? prets.capitalRestant : Math.max(0, nombre(v.dettes));
  const capitalImmobilier = prets.lignes
    .filter((l) => l?.type === 'immobilier')
    .reduce((s, l) => s + Math.max(0, nombre(l?.capital_restant)), 0);

  return {
    livret, placements, courant, immobilier, dettes, dettesDepuisPrets,
    brut, net: brut - dettes,
    liquide: livret + courant,
    financierDisponible: Math.max(0, placements - perBloque),
    perBloque,
    immobilierNet: Math.max(0, immobilier - capitalImmobilier),
    seuilIfiAtteint: Math.max(0, immobilier - capitalImmobilier) >= SEUIL_IFI,
  };
}

/* ─── Projets de vie ─────────────────────────────────────────────────────── */

/* Effort mensuel que demande chaque projet : ce qu'il reste à réunir, étalé
   sur l'horizon choisi. */
export function projetsDeVie(v) {
  if (!v.projets_actifs) return { effortMensuel: 0, cible: 0, dejaEpargne: 0, reste: 0, lignes: [] };
  const lignes = Array.isArray(v.projets) ? v.projets : [];
  const annee = new Date().getFullYear();

  const detail = lignes.map((p) => {
    const cible = Math.max(0, nombre(p?.montant_cible));
    const deja = Math.max(0, nombre(p?.deja_epargne));
    const reste = Math.max(0, cible - deja);
    const horizon = Math.max(1, Math.round(nombre(p?.horizon_ans)) || 1);
    return { ...p, cible, deja, reste, horizon, anneeCible: annee + horizon, effortMensuel: reste / (horizon * 12) };
  });

  return {
    lignes: detail,
    effortMensuel: detail.reduce((s, p) => s + p.effortMensuel, 0),
    cible: detail.reduce((s, p) => s + p.cible, 0),
    dejaEpargne: detail.reduce((s, p) => s + p.deja, 0),
    reste: detail.reduce((s, p) => s + p.reste, 0),
  };
}

/* ─── Impôt du foyer ─────────────────────────────────────────────────────── */

export function impotDuFoyer(v) {
  const parts = partsFiscales(v);
  const isole = parentIsoleActif(v);
  const pro = baseProfessionnelleFoyer(v);
  const concubinage = v.situation_familiale === 'concubinage';
  const autres = autresRevenus(v, concubinage ? 'fiscal' : 'foyer');
  const per = montantsPer(v);

  const netAnnuel = pro.netAnnuel + autres.totalMensuel * 12;
  const brutAnnuel = pro.brutAnnuel + autres.brutAnnuel;
  const imposableAvantPer = pro.apresAbattement + autres.imposableAnnuel;
  const imposableAnnuel = Math.max(0, imposableAvantPer - per.totalDeductible);

  const sansPer = impotPlafonne(imposableAvantPer, parts, isole);
  const avecPer = impotPlafonne(imposableAnnuel, parts, isole);
  const economiePer = Math.max(0, sansPer.impotBrut - avecPer.impotBrut);

  /* Décote : elle s'applique à l'impôt brut sous un seuil, et ne peut pas le
     rendre négatif. */
  let decote = 0;
  const seuil = pro.commune ? DECOTE_SEUIL_COUPLE : DECOTE_SEUIL_SEUL;
  const forfait = pro.commune ? DECOTE_FORFAIT_COUPLE : DECOTE_FORFAIT_SEUL;
  if (avecPer.impotBrut > 0 && avecPer.impotBrut < seuil) {
    decote = Math.max(0, Math.min(avecPer.impotBrut, Math.round(forfait - avecPer.impotBrut * DECOTE_TAUX)));
  }
  const apresDecote = Math.max(0, avecPer.impotBrut - decote);

  const avantages = avantagesFiscaux(v, imposableAnnuel);
  /* Une réduction ne descend pas sous zéro, un crédit si : c'est toute la
     différence entre les deux, et elle décide du signe du montant final. */
  const reductionEffective = Math.min(apresDecote, avantages.reductions);
  const impotNet = Math.max(0, apresDecote - reductionEffective) - avantages.credits;

  const totalAPayer = impotNet + autres.prelevementsSociaux + autres.pfu;

  return {
    parts: parts.total, partsBase: parts.base, partsEnfants: parts.partsEnfants, parentIsole: isole,
    impositionCommune: pro.commune, concubinage,
    netAnnuel, brutAnnuel,
    baseProfessionnelle: pro.apresAbattement,
    fraisReels: Boolean(v.frais_reels_actif) && nombre(v.frais_reels_montant) > 0,
    autres, per, deductionPer: per.totalDeductible,
    imposableAnnuel: Math.round(imposableAnnuel),
    qf: avecPer.qf, tmi: avecPer.tmi, tranches: avecPer.tranches,
    impotBrut: avecPer.impotBrut,
    plafonnementQf: avecPer.plafonnementApplique,
    decote, economiePer,
    reductions: reductionEffective, credits: avantages.credits,
    excesNiches: avantages.excesNiches, excesDons: avantages.excesDons, plafondDons: avantages.plafondDons,
    prelevementsSociaux: autres.prelevementsSociaux, pfu: autres.pfu,
    impotNet: Math.round(impotNet),
    totalAPayer: Math.round(totalAPayer),
    tauxMoyen: netAnnuel > 0 ? Math.max(0, (Math.max(0, totalAPayer) / netAnnuel) * 100) : 0,
    economieTotale: Math.round(economiePer + reductionEffective + avantages.credits),
    /* Base servant au comparateur de prélèvement à la source : le PAS est
       calculé sur le revenu perçu, avant déduction du PER. */
    basePas: Math.round(pro.netAnnuel + autres.baremeAnnuel),
    tauxPas: nombre(v.taux_pas),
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
