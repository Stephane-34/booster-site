-- « Ma situation » : passage du recueil par tranches au recueil chiffré.
--
-- La maquette validée le 14/12/2026 remplace les fourchettes par des montants
-- saisis, ajoute le foyer (conjoint, enfants), le PER par personne, les crédits
-- et réductions d'impôt, et détaille le patrimoine poste par poste. Les
-- colonnes de tranches n'ont plus d'emploi : elles stockaient des codes
-- (« 1500-2000 ») qu'aucune conversion honnête ne transforme en montant, on ne
-- peut pas deviner où se situait quelqu'un dans sa fourchette. Elles sont donc
-- supprimées plutôt que converties.
--
-- Rappel de la décision du 29/11 qu'elle renverse : les tranches avaient été
-- retenues comme « moins intrusives ». Les calculs de la synthèse (impôt sur le
-- revenu, plafond PER, quotient familial) exigent des montants exacts, d'où ce
-- retour en arrière assumé.

-- ─── Colonnes de tranches, devenues sans objet ──────────────────────────────
alter table public.user_situation
  drop column if exists revenu_mensuel,
  drop column if exists charges_mensuelles,
  drop column if exists epargne_mensuelle,
  drop column if exists epargne_constituee,
  drop column if exists patrimoine_immobilier,
  drop column if exists placements_financiers,
  drop column if exists credits_en_cours,
  drop column if exists objectif_principal;

-- ─── Étape 1 · le foyer ─────────────────────────────────────────────────────
-- `statut`, `situation_familiale`, `ville` et `logement` sont conservées.
-- Le bloc conjoint n'est rempli que pour « Marié(e) », « Pacsé(e) » ou
-- « Concubinage ». Ces colonnes décrivent une personne qui n'a pas de compte :
-- elle n'a consenti à rien, et c'est l'utilisateur qui répond pour elle.
alter table public.user_situation
  add column if not exists nombre_enfants      smallint    default 0 check (nombre_enfants between 0 and 10),
  add column if not exists conjoint_nom        text,
  add column if not exists conjoint_prenom     text,
  add column if not exists conjoint_naissance  date,
  add column if not exists conjoint_statut     text;

-- ─── Étape 2 · revenus, charges, épargne, fiscalité ─────────────────────────
-- Montants mensuels en euros, sauf le PER et les dépenses ouvrant droit à
-- crédit d'impôt, qui sont annuels comme sur la déclaration.
alter table public.user_situation
  add column if not exists revenu_mensuel          numeric(12,2) check (revenu_mensuel          >= 0),
  add column if not exists conjoint_revenu_mensuel numeric(12,2) check (conjoint_revenu_mensuel >= 0),
  add column if not exists charges_mensuelles      numeric(12,2) check (charges_mensuelles      >= 0),
  add column if not exists epargne_mensuelle       numeric(12,2) check (epargne_mensuelle       >= 0),
  add column if not exists rythme_epargne          text,
  add column if not exists per_actif               boolean not null default false,
  add column if not exists per_montant_annuel      numeric(12,2) check (per_montant_annuel      >= 0),
  add column if not exists conjoint_per_actif      boolean not null default false,
  add column if not exists conjoint_per_montant    numeric(12,2) check (conjoint_per_montant    >= 0),
  add column if not exists credits_impot_actifs    boolean not null default false,
  -- Liste de longueur variable : chaque ligne porte un type, un montant annuel
  -- de dépense et, pour le type « autre », un taux personnalisé. Du jsonb
  -- plutôt qu'une table fille, parce que rien n'interroge ces lignes
  -- individuellement : elles sont lues et réécrites en bloc avec l'étape.
  add column if not exists credits_impot           jsonb not null default '[]'::jsonb;

-- ─── Étape 3 · patrimoine ───────────────────────────────────────────────────
-- `dettes_renseignees` distingue « pas de dette » d'« un champ pas encore
-- touché » : sans ce témoin, un zéro ne dit pas lequel des deux il signifie, et
-- le compteur de complétion ne saurait pas s'il doit compter la ligne.
alter table public.user_situation
  add column if not exists epargne_livret      numeric(14,2) check (epargne_livret      >= 0),
  add column if not exists placements          numeric(14,2) check (placements          >= 0),
  add column if not exists compte_courant      numeric(14,2) check (compte_courant      >= 0),
  add column if not exists immobilier          numeric(14,2) check (immobilier          >= 0),
  add column if not exists dettes              numeric(14,2) check (dettes              >= 0),
  add column if not exists dettes_renseignees  boolean not null default false,
  add column if not exists origine_capitaux    text;

comment on column public.user_situation.credits_impot is
  'Lignes de crédits et réductions d''impôt : [{ "type": "...", "montant": 0, "taux": 0.5 }]. '
  'Le taux n''est porté que par le type « autre », les autres le tiennent du référentiel front.';

comment on column public.user_situation.conjoint_nom is
  'Données d''un tiers sans compte, saisies par l''utilisateur. Supprimées avec '
  'le compte (cascade) et effaçables seules via deleteSituation().';
