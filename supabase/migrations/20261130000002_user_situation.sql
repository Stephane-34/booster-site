-- Page « Ma situation » : recueil en trois étapes (informations personnelles,
-- revenus/charges/épargne, patrimoine) destiné à qualifier un rendez-vous
-- avant qu'il soit pris. Décidé en réunion le 29/11/2026.
--
-- Table séparée de `profiles`, pour trois raisons :
--   1. `profiles` est chargé à chaque ouverture de session (getProfile) ;
--      il n'y a aucune raison de faire transiter la situation financière à
--      chaque navigation ;
--   2. ces données sont d'une autre nature que l'identité. Les isoler permet
--      de les effacer seules, sans toucher au compte — le droit à
--      l'effacement ne se limite pas à la suppression totale ;
--   3. l'identité n'est PAS dupliquée ici. Nom, prénom et date de naissance
--      restent dans `profiles` et sont modifiés là-bas depuis l'étape 1
--      (réserve posée en réunion sur le doublon avec le profil existant).
--
-- Toutes les colonnes sont `text` et contiennent un code de référentiel
-- (cf. src/data/situation.js), jamais une somme : la réunion a tranché pour
-- des tranches de revenus et non des montants exacts. Aucune colonne n'est
-- `not null` : le parcours s'interrompt et se reprend, et « Je préfère ne pas
-- dire » est une réponse recevable partout sur le volet financier.

create table if not exists public.user_situation (
  user_id                uuid primary key references auth.users(id) on delete cascade,

  -- Étape 1 · informations personnelles
  statut                 text,
  situation_familiale    text,
  ville                  text,
  logement               text,

  -- Étape 2 · revenus, charges & épargne
  revenu_mensuel         text,
  charges_mensuelles     text,
  epargne_mensuelle      text,
  epargne_constituee     text,

  -- Étape 3 · recueil patrimoine
  patrimoine_immobilier  text,
  placements_financiers  text,
  credits_en_cours       text,
  objectif_principal     text,

  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

comment on table public.user_situation is
  'Recueil « Ma situation » : statut, charges et patrimoine sous forme de '
  'tranches. Aucun montant exact n''y est stocké. Supprimée en cascade avec '
  'le compte (RGPD, droit à l''oubli).';

-- ─── RLS ────────────────────────────────────────────────────────────────────
-- Chaque policy porte `using` ET `with check`, comme les trois autres tables
-- depuis le durcissement du 15/09/2026 : sans `with check`, un utilisateur
-- peut réassigner sa ligne à un tiers et injecter sa situation financière
-- dans le compte de quelqu'un d'autre.
alter table public.user_situation enable row level security;

drop policy if exists "Lecture situation personnelle" on public.user_situation;
create policy "Lecture situation personnelle"
  on public.user_situation for select
  using (auth.uid() = user_id);

drop policy if exists "Creation situation personnelle" on public.user_situation;
create policy "Creation situation personnelle"
  on public.user_situation for insert
  with check (auth.uid() = user_id);

drop policy if exists "Modification situation personnelle" on public.user_situation;
create policy "Modification situation personnelle"
  on public.user_situation for update
  using      (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Effacement de la seule situation, compte conservé. Le droit à l'effacement
-- ne se limite pas à la suppression du compte : un utilisateur doit pouvoir
-- retirer ses données financières et continuer à suivre l'Académie.
drop policy if exists "Effacement situation personnelle" on public.user_situation;
create policy "Effacement situation personnelle"
  on public.user_situation for delete
  using (auth.uid() = user_id);

-- ─── Horodatage ─────────────────────────────────────────────────────────────
-- `updated_at` est posé côté serveur plutôt que confié au client : une date de
-- dernière mise à jour qui vient du navigateur n'est pas une date, c'est une
-- déclaration.
create or replace function public.touch_user_situation()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_touch_user_situation on public.user_situation;
create trigger trg_touch_user_situation
  before update on public.user_situation
  for each row execute function public.touch_user_situation();
