/* Les trois accès au back-office.
 *
 * Les habilitations sont posées par email et non par identifiant : un
 * identifiant copié depuis une console est illisible et invérifiable six mois
 * plus tard, alors qu'un email se relit. La résolution se fait au moment de
 * la migration, contre `auth.users`.
 *
 * Un email sans compte ne provoque pas d'échec mais un avertissement : la
 * migration doit pouvoir passer même si l'un des trois n'a pas encore créé son
 * compte, et l'avertissement dit lequel manque. Repasser la migration après
 * l'inscription suffit à poser l'accès.
 *
 * Aucun accès n'est actif tant que la personne n'a pas inscrit un second
 * facteur : les politiques exigent les deux.
 */

do $$
declare
  acces constant jsonb := jsonb_build_array(
    jsonb_build_object('email', 'ssobecki@kaliop.com',          'role', 'admin',      'note', 'Stéphane Sobecki'),
    jsonb_build_object('email', 'eboulbet@gmail.com',           'role', 'conseiller', 'note', 'Edouard Boulbet'),
    jsonb_build_object('email', 'soumahoroibrahim@icloud.com',  'role', 'conseiller', 'note', 'Ibrahim Soumahoro')
  );
  entree jsonb;
  cible uuid;
begin
  for entree in select * from jsonb_array_elements(acces) loop
    select u.id into cible
    from auth.users u
    where lower(u.email) = lower(entree->>'email')
    limit 1;

    if cible is null then
      raise warning 'Back-office : aucun compte pour %, accès non créé.', entree->>'email';
    else
      insert into public.app_admins (user_id, role, note)
      values (cible, entree->>'role', entree->>'note')
      on conflict (user_id) do update
        set role = excluded.role,
            note = excluded.note;
      raise notice 'Back-office : % habilité comme %.', entree->>'email', entree->>'role';
    end if;
  end loop;
end
$$;
