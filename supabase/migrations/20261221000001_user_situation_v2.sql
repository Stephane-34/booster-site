/* « Ma situation » v2 : alignement sur la maquette du 21/12/2026.
 *
 * Le recueil passe de trois blocs de questions à six sous-sections : revenus
 * professionnels avec conversion brut/net, autres revenus du foyer, versements
 * PER, crédits d'impôt, prêts en cours, projets de vie. La synthèse passe de
 * quatre à six blocs (endettement HCSF et projets s'ajoutent).
 *
 * Les listes à longueur variable (autres revenus, prêts, projets) sont en jsonb,
 * comme les crédits d'impôt déjà en place : ce sont des lignes saisies par
 * l'utilisateur, jamais interrogées une par une en SQL. Une table par liste
 * coûterait trois jointures et trois politiques RLS pour un gain nul.
 */

alter table public.user_situation

  /* Étape 1 — précisions sur le statut, qui changent le calcul du net et de
     l'assiette imposable. */
  add column if not exists categorie_salariale            text,
  add column if not exists regime_independant             text,
  add column if not exists conjoint_categorie_salariale   text,
  add column if not exists conjoint_regime_independant    text,
  add column if not exists regime_matrimonial             text,
  add column if not exists parent_isole                   boolean not null default false,

  /* Étape 2A — le montant saisi peut être un net ou un brut ; les frais réels
     remplacent l'abattement forfaitaire de 10 %. */
  add column if not exists mode_saisie_revenu             text    not null default 'net',
  add column if not exists frais_reels_actif              boolean not null default false,
  add column if not exists frais_reels_montant            integer,
  add column if not exists taux_pas                       numeric(5,2),

  /* Étape 2A-bis — autres revenus : [{ id, type, montant, frequence, beneficiaire }] */
  add column if not exists autres_revenus_actifs          boolean not null default false,
  add column if not exists autres_revenus                 jsonb   not null default '[]'::jsonb,

  /* Étape 2B — plafond PER repris de l'avis d'imposition, qui prime sur le
     plafond calculé quand il est renseigné. */
  add column if not exists per_plafond_perso              integer,
  add column if not exists conjoint_per_plafond_perso     integer,

  /* Étape 2D — prêts : [{ id, type, mensualite, capital_restant, annee_fin }] */
  add column if not exists credits_en_cours_actifs        boolean not null default false,
  add column if not exists credits_en_cours               jsonb   not null default '[]'::jsonb,
  add column if not exists taux_simulation_pret           numeric(4,2) not null default 3.5,

  /* Étape 2E — projets : [{ id, libelle, montant_cible, deja_epargne, horizon_ans }] */
  add column if not exists projets_actifs                 boolean not null default false,
  add column if not exists projets                        jsonb   not null default '[]'::jsonb,

  /* Charges : total, et détail facultatif en six postes. */
  add column if not exists charges_detaillees             boolean not null default false,
  add column if not exists charge_loyer                   integer,
  add column if not exists charge_energie                 integer,
  add column if not exists charge_alimentation            integer,
  add column if not exists charge_transport               integer,
  add column if not exists charge_assurances              integer,
  add column if not exists charge_autres                  integer,

  /* Épargne et patrimoine du conjoint, jusqu'ici confondus avec ceux du foyer. */
  add column if not exists conjoint_epargne_mensuelle     integer,
  add column if not exists conjoint_epargne_livret        integer,
  add column if not exists conjoint_placements            integer,
  add column if not exists per_dans_taux_epargne          boolean not null default true,

  /* Étape 3 — détail facultatif des placements par enveloppe. */
  add column if not exists enveloppes_detaillees          boolean not null default false,
  add column if not exists env_assurance_vie              integer,
  add column if not exists env_pea                        integer,
  add column if not exists env_cto                        integer,
  add column if not exists env_pee                        integer,
  add column if not exists env_per                        integer;

/* Les deux bascules « as-tu un PER ? » disparaissent : la maquette demande
   directement le montant versé, et un montant nul dit la même chose qu'un
   « non ». Les montants, eux, sont conservés. */
alter table public.user_situation
  drop column if exists per_actif,
  drop column if exists conjoint_per_actif;

/* Valeurs attendues côté application. Les contraintes restent permissives sur
   les listes jsonb : leur forme est validée dans le front, et un contrôle SQL
   strict interdirait toute évolution de ligne sans migration. */
alter table public.user_situation
  drop constraint if exists user_situation_mode_saisie_revenu_check,
  add constraint user_situation_mode_saisie_revenu_check
    check (mode_saisie_revenu in ('net', 'brut'));

alter table public.user_situation
  drop constraint if exists user_situation_autres_revenus_est_liste,
  add constraint user_situation_autres_revenus_est_liste
    check (jsonb_typeof(autres_revenus) = 'array'),
  drop constraint if exists user_situation_credits_en_cours_est_liste,
  add constraint user_situation_credits_en_cours_est_liste
    check (jsonb_typeof(credits_en_cours) = 'array'),
  drop constraint if exists user_situation_projets_est_liste,
  add constraint user_situation_projets_est_liste
    check (jsonb_typeof(projets) = 'array');

comment on column public.user_situation.mode_saisie_revenu is
  'net ou brut : indique comment lire revenu_mensuel et conjoint_revenu_mensuel';
comment on column public.user_situation.autres_revenus is
  'Lignes [{ id, type, montant, frequence, beneficiaire }] — type parmi le catalogue front';
comment on column public.user_situation.credits_en_cours is
  'Lignes [{ id, type, mensualite, capital_restant, annee_fin }]';
comment on column public.user_situation.projets is
  'Lignes [{ id, libelle, montant_cible, deja_epargne, horizon_ans }]';
