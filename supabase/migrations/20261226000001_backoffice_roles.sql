/* Back-office : qui peut lire les données des autres, et à quelles conditions.
 *
 * Trois principes tiennent ce fichier, et ils sont tous les trois délibérés.
 *
 * 1. Le rôle vit dans sa propre table, pas dans `profiles`. Une colonne sur le
 *    profil ferait de n'importe quelle faille sur la mise à jour du profil une
 *    élévation de privilège. Ici, aucune politique ne permet d'écrire dans
 *    `app_admins` : les accès s'ajoutent depuis la console Supabase.
 *
 * 2. Le second facteur est exigé par la base, pas par l'écran. Supabase note
 *    dans le jeton si la session a été ouverte avec un simple mot de passe
 *    (`aal1`) ou avec un code à usage unique en plus (`aal2`). Un mot de passe
 *    d'administrateur qui fuite ne donne donc rien : Postgres renvoie zéro
 *    ligne. Les utilisateurs ordinaires, eux, continuent de lire leurs propres
 *    données sans second facteur.
 *
 * 3. Tout accès laisse une trace. Consulter une fiche ou exporter la liste
 *    écrit une ligne dans `admin_access_log`, que personne ne peut modifier ni
 *    effacer. C'est une obligation de traçabilité dès lors qu'on manipule des
 *    données personnelles, et le seul moyen de répondre à « qui a vu quoi »
 *    le jour où la question se pose.
 */

/* ─── Les deux niveaux d'accès ───────────────────────────────────────────── */

create table if not exists public.app_admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  /* `admin` administre les accès et peut exporter ; `conseiller` consulte. */
  role       text        not null default 'conseiller' check (role in ('admin', 'conseiller')),
  note       text,
  created_at timestamptz not null default now()
);

comment on table public.app_admins is
  'Accès au back-office. Alimentée à la main depuis la console Supabase : aucune politique n''autorise l''écriture par l''application.';

alter table public.app_admins enable row level security;

/* Chacun peut lire SA propre ligne, et rien d'autre : c'est ce qui permet à
   l'interface de savoir s'il faut afficher le back-office, sans révéler la
   liste des administrateurs. */
drop policy if exists "Lecture de son propre acces" on public.app_admins;
create policy "Lecture de son propre acces"
  on public.app_admins for select
  using (auth.uid() = user_id);

/* ─── Les deux fonctions qui décident ────────────────────────────────────── */

/* `security definer` est indispensable : sans cela, la fonction lirait
   `app_admins` avec les droits de l'appelant, donc à travers la politique
   ci-dessus, et un conseiller ne pourrait jamais être reconnu en lisant une
   autre ligne que la sienne. Le chemin de recherche est figé pour qu'une table
   homonyme créée ailleurs ne puisse pas détourner la vérification. */
create or replace function public.est_admin(niveau text default null)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.app_admins a
    where a.user_id = auth.uid()
      and (niveau is null or a.role = niveau)
  );
$$;

comment on function public.est_admin(text) is
  'Vrai si l''utilisateur courant figure dans app_admins (et, si un niveau est passé, avec ce rôle).';

/* Le second facteur a-t-il été présenté sur cette session ? */
create or replace function public.second_facteur_valide()
returns boolean
language sql
stable
as $$
  select coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2';
$$;

/* La condition complète, utilisée par toutes les politiques de consultation :
   être habilité ET avoir présenté son second facteur. */
create or replace function public.acces_backoffice()
returns boolean
language sql
stable
as $$
  select public.est_admin() and public.second_facteur_valide();
$$;

/* ─── Ouverture en lecture, et en lecture seulement ──────────────────────── */

/* Ces politiques s'ajoutent à celles qui existent : un utilisateur continue de
   lire sa propre ligne. Aucune politique d'écriture n'est ajoutée nulle part,
   le back-office ne modifie pas les données des inscrits. */

drop policy if exists "Lecture back-office des profils" on public.profiles;
create policy "Lecture back-office des profils"
  on public.profiles for select
  using (public.acces_backoffice());

drop policy if exists "Lecture back-office des situations" on public.user_situation;
create policy "Lecture back-office des situations"
  on public.user_situation for select
  using (public.acces_backoffice());

drop policy if exists "Lecture back-office des resultats" on public.academy_quiz_results;
create policy "Lecture back-office des resultats"
  on public.academy_quiz_results for select
  using (public.acces_backoffice());

drop policy if exists "Lecture back-office de la progression" on public.user_progress;
create policy "Lecture back-office de la progression"
  on public.user_progress for select
  using (public.acces_backoffice());

/* ─── Journal des accès ──────────────────────────────────────────────────── */

create table if not exists public.admin_access_log (
  id          bigint generated always as identity primary key,
  admin_id    uuid        not null references auth.users(id) on delete cascade,
  action      text        not null check (action in ('liste', 'fiche', 'export')),
  /* Qui a été consulté. Nul pour une consultation de liste, qui ne cible
     personne en particulier. */
  cible_id    uuid        references auth.users(id) on delete set null,
  /* Nombre d'enregistrements sortis, pour un export. */
  volume      integer,
  created_at  timestamptz not null default now()
);

create index if not exists admin_access_log_date_idx on public.admin_access_log (created_at desc);

alter table public.admin_access_log enable row level security;

/* Un habilité peut écrire son propre journal, et seulement sous son nom. */
drop policy if exists "Ecriture de son journal" on public.admin_access_log;
create policy "Ecriture de son journal"
  on public.admin_access_log for insert
  with check (auth.uid() = admin_id and public.acces_backoffice());

/* Seul un administrateur relit le journal, y compris celui des autres : c'est
   tout l'intérêt d'un journal. Personne ne peut le modifier ni l'effacer,
   faute de politique update ou delete. */
drop policy if exists "Lecture du journal par un administrateur" on public.admin_access_log;
create policy "Lecture du journal par un administrateur"
  on public.admin_access_log for select
  using (public.est_admin('admin') and public.second_facteur_valide());

comment on table public.admin_access_log is
  'Trace des consultations et exports du back-office. En écriture seule : aucune politique ne permet de modifier ou supprimer une ligne.';

/* ─── Les deux portes d'entrée du back-office ────────────────────────────── */

/* L'adresse email vit dans `auth.users`, qui n'est pas exposée par l'API. Ces
   deux fonctions sont donc le seul chemin pour la lire, et elles portent leur
   propre contrôle d'accès plutôt que de s'en remettre à l'appelant.
   `security definer` leur donne le droit de lire `auth.users` ; le `raise`
   en tête est ce qui empêche n'importe qui de s'en servir.

   Elles renvoient du jsonb et non des colonnes typées : le recueil compte
   soixante champs et continuera d'évoluer, une signature à rallonge devrait
   être réécrite à chaque migration. */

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
      'modules_valides',    (select count(*) from public.academy_quiz_results r where r.user_id = p.id)
    ) as ligne
    from public.profiles p
    join auth.users u on u.id = p.id
    left join public.user_situation s on s.user_id = p.id
  ) lignes;

  return resultat;
end;
$$;

comment on function public.backoffice_candidats() is
  'Liste des inscrits pour le back-office. Lève une erreur si l''appelant n''est pas habilité ou n''a pas présenté son second facteur.';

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
  where p.id = cible;

  return resultat;
end;
$$;

comment on function public.backoffice_dossier(uuid) is
  'Dossier complet d''un inscrit : profil, recueil, résultats de quiz. Même contrôle d''accès que backoffice_candidats().';

/* Les fonctions sont exécutables par tout utilisateur connecté : c'est le
   `raise` qui filtre, pas la permission. Un visiteur anonyme, lui, n'a rien à
   y faire. */
revoke all on function public.backoffice_candidats() from public, anon;
revoke all on function public.backoffice_dossier(uuid) from public, anon;
grant execute on function public.backoffice_candidats() to authenticated;
grant execute on function public.backoffice_dossier(uuid) to authenticated;
