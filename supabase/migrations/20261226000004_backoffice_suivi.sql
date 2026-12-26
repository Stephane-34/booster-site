/* Suivi commercial : où en est-on avec chaque candidat, et ce qu'il faut en
 * retenir.
 *
 * Une table à part, et non des colonnes sur `profiles` ou `user_situation`,
 * pour une raison qui n'est pas cosmétique : ces deux tables contiennent ce
 * que le candidat a écrit sur lui-même et qu'il peut relire, alors que ce
 * suivi est le regard des conseillers sur lui. Les mélanger exposerait les
 * notes internes à la première politique de lecture un peu large, et
 * compliquerait la réponse à une demande d'accès RGPD, où la frontière entre
 * les deux compte.
 *
 * Attention tout de même : une note reste une donnée personnelle, et le
 * candidat peut en demander communication. Ce qui s'écrit ici doit pouvoir
 * être lu par l'intéressé sans embarras.
 */

create table if not exists public.candidat_suivi (
  /* Le candidat suivi. Une ligne par candidat : le suivi est l'état courant,
     pas un historique. */
  user_id    uuid primary key references auth.users(id) on delete cascade,
  statut     text        not null default 'nouveau'
               check (statut in ('nouveau', 'contacte', 'rdv_pris', 'client', 'sans_suite')),
  note       text,
  /* Qui a mis à jour en dernier, pour savoir à qui demander des précisions. */
  maj_par    uuid        references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

create index if not exists candidat_suivi_statut_idx on public.candidat_suivi (statut);

alter table public.candidat_suivi enable row level security;

/* Lecture et écriture réservées au back-office, aux mêmes conditions que le
   reste : être habilité ET avoir présenté son second facteur. Les deux rôles
   écrivent : un conseiller qui passe un appel doit pouvoir noter ce qu'il en
   retient sans demander à l'administrateur.

   Le candidat, lui, ne voit pas son suivi : aucune politique ne le lui ouvre.
   Cela ne le prive d'aucun droit, une demande d'accès se traite à la main. */
drop policy if exists "Lecture du suivi" on public.candidat_suivi;
create policy "Lecture du suivi"
  on public.candidat_suivi for select
  using (public.acces_backoffice());

drop policy if exists "Creation du suivi" on public.candidat_suivi;
create policy "Creation du suivi"
  on public.candidat_suivi for insert
  with check (public.acces_backoffice() and maj_par = auth.uid());

drop policy if exists "Modification du suivi" on public.candidat_suivi;
create policy "Modification du suivi"
  on public.candidat_suivi for update
  using      (public.acces_backoffice())
  with check (public.acces_backoffice() and maj_par = auth.uid());

/* Pas de politique de suppression : on ferme un dossier en le passant à
   « sans suite », on ne l'efface pas. Effacer ferait perdre la trace d'un
   candidat déjà contacté, qui serait rappelé par un autre conseiller. */

comment on table public.candidat_suivi is
  'Suivi commercial d''un candidat par les conseillers : état d''avancement et note interne.';

/* L'horodatage est posé par la base : laisser l''application l''envoyer
   reviendrait à faire confiance à l''horloge du navigateur. */
create or replace function public.touch_candidat_suivi()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists candidat_suivi_touch on public.candidat_suivi;
create trigger candidat_suivi_touch
  before update on public.candidat_suivi
  for each row execute function public.touch_candidat_suivi();

/* La liste du back-office remonte le suivi avec le reste, pour pouvoir trier
   et filtrer dessus sans un aller-retour par candidat. */
create or replace function public.backoffice_candidats()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  resultat jsonb;
begin
  if not public.acces_backoffice() then
    raise exception 'Acces refuse' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(ligne order by ligne->>'created_at' desc), '[]'::jsonb)
  into resultat
  from (
    select jsonb_build_object(
      'id',                 p.id,
      'first_name',         p.first_name,
      'last_name',          p.last_name,
      'email',              u.email,
      'phone',              p.phone,
      'school',             p.school,
      'created_at',         p.created_at,
      'derniere_connexion', u.last_sign_in_at,
      'email_confirme',     (u.email_confirmed_at is not null),
      'ville',              s.ville,
      'statut',             s.statut,
      'situation',          s.situation_familiale,
      'enfants',            s.nombre_enfants,
      'revenu',             s.revenu_mensuel,
      'charges',            s.charges_mensuelles,
      'epargne',            s.epargne_mensuelle,
      'situation_maj',      s.updated_at,
      'suivi_statut',       coalesce(t.statut, 'nouveau'),
      'suivi_note',         t.note,
      'suivi_maj',          t.updated_at,
      'modules_valides',    (select count(*) from public.academy_quiz_results r where r.user_id = p.id)
    ) as ligne
    from public.profiles p
    join auth.users u on u.id = p.id
    left join public.user_situation s on s.user_id = p.id
    left join public.candidat_suivi t on t.user_id = p.id
  ) lignes;

  return resultat;
end;
$$;

/* Même chose pour le dossier : le suivi y est joint, avec le prénom de la
   personne qui l'a touché en dernier. */
create or replace function public.backoffice_dossier(cible uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  resultat jsonb;
begin
  if not public.acces_backoffice() then
    raise exception 'Acces refuse' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'profil', to_jsonb(p) || jsonb_build_object(
      'email', u.email,
      'derniere_connexion', u.last_sign_in_at,
      'email_confirme', (u.email_confirmed_at is not null)
    ),
    'situation', to_jsonb(s),
    'suivi', case when t.user_id is null then null else to_jsonb(t) || jsonb_build_object(
      'maj_par_nom', (select coalesce(pa.first_name, 'un conseiller') from public.profiles pa where pa.id = t.maj_par)
    ) end,
    'resultats', coalesce((
      select jsonb_agg(jsonb_build_object(
        'module_id', r.module_id, 'score', r.score, 'total', r.total,
        'title', r.title, 'theme', r.theme, 'completed_at', r.completed_at
      ) order by r.completed_at desc)
      from public.academy_quiz_results r where r.user_id = p.id
    ), '[]'::jsonb)
  )
  into resultat
  from public.profiles p
  join auth.users u on u.id = p.id
  left join public.user_situation s on s.user_id = p.id
  left join public.candidat_suivi t on t.user_id = p.id
  where p.id = cible;

  return resultat;
end;
$$;

revoke all on function public.backoffice_candidats() from public, anon;
revoke all on function public.backoffice_dossier(uuid) from public, anon;
grant execute on function public.backoffice_candidats() to authenticated;
grant execute on function public.backoffice_dossier(uuid) to authenticated;
