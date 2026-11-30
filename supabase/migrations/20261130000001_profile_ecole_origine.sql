-- École d'origine de l'utilisateur, saisie à l'inscription.
--
-- Décidé en réunion le 29/11/2026 : l'inscription propose une liste d'écoles
-- partenaires (Montpellier Business School en premier) plus une option
-- « aucune ». La donnée sert à rattacher un prospect à une école partenaire,
-- et plus tard à filtrer les candidats dans l'export destiné aux associés.
--
-- Pas de `check` sur les valeurs : la liste vit côté front
-- (src/data/ecoles.js) et s'allongera au rythme des partenariats. Une
-- contrainte SQL imposerait une migration à chaque nouvelle école, pour un
-- champ que seul notre propre formulaire alimente. La valeur stockée est le
-- code (slug), jamais le libellé affiché.

alter table public.profiles
  add column if not exists school text;

comment on column public.profiles.school is
  'Code de l''école d''origine (cf. src/data/ecoles.js). '
  '''aucune'' = l''utilisateur n''est rattaché à aucune école partenaire. '
  'NULL = compte créé avant la mise en place du champ.';

-- ─── Trigger d'inscription ──────────────────────────────────────────────────
-- Reprise à l'identique de 20260917000001_academy_demarrage_lundi.sql, à
-- l'ajout de `school` près. Recopié en entier plutôt que patché : `create or
-- replace function` remplace le corps complet, une version partielle ferait
-- régresser academy_start_monday().
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_birth_date date;
  v_age        int;
begin
  v_birth_date := nullif(new.raw_user_meta_data->>'birth_date', '')::date;
  v_age := case
    when v_birth_date is not null
      then extract(year from age(current_date, v_birth_date))::int
    else nullif(new.raw_user_meta_data->>'age', '')::int
  end;

  insert into public.profiles (
    id, first_name, last_name, full_name,
    gender, birth_date, phone, newsletter_opt_in,
    school, age, academy_start_date
  )
  values (
    new.id,
    new.raw_user_meta_data->>'first_name',
    new.raw_user_meta_data->>'last_name',
    coalesce(
      new.raw_user_meta_data->>'full_name',
      trim(concat_ws(' ',
        new.raw_user_meta_data->>'first_name',
        new.raw_user_meta_data->>'last_name'
      ))
    ),
    new.raw_user_meta_data->>'gender',
    v_birth_date,
    new.raw_user_meta_data->>'phone',
    coalesce((new.raw_user_meta_data->>'newsletter_opt_in')::boolean, false),
    nullif(new.raw_user_meta_data->>'school', ''),
    v_age,
    public.academy_start_monday(now())
  );

  insert into public.user_progress (user_id)
  values (new.id);

  return new;
end;
$$;

-- ─── Droit d'écriture ───────────────────────────────────────────────────────
-- `revoke update on profiles` (20260915000001) a retiré le privilège au niveau
-- de la table : toute colonne que l'utilisateur doit pouvoir corriger depuis
-- son profil doit être ré-accordée nommément. L'école en fait partie, un
-- étudiant pouvant changer d'établissement.
grant update (school) on public.profiles to authenticated;
