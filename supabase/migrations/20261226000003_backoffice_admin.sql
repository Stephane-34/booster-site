/* Habilitation de l'administrateur.
 *
 * La migration précédente n'a rien trouvé sous l'adresse professionnelle :
 * le compte Booster de Stéphane a été créé avec une autre adresse. Plutôt que
 * de deviner laquelle, on la cherche sur le patronyme, dont les deux
 * orthographes possibles sont couvertes.
 *
 * Deux garde-fous, parce qu'il s'agit d'accorder l'accès le plus large de
 * l'application :
 *   - si aucun compte ne correspond, rien n'est posé et un avertissement le
 *     dit ;
 *   - si plusieurs correspondent, rien n'est posé non plus : lever une
 *     ambiguïté au hasard serait la pire des réponses. L'avertissement liste
 *     alors les adresses trouvées, pour trancher à la main.
 */

do $$
declare
  trouves uuid[];
  adresses text[];
begin
  select array_agg(u.id), array_agg(u.email)
  into trouves, adresses
  from auth.users u
  where u.email ilike '%sobecki%' or u.email ilike '%sobeki%';

  if trouves is null or array_length(trouves, 1) = 0 then
    raise warning 'Back-office : aucun compte trouvé pour l''administrateur, accès non créé.';
  elsif array_length(trouves, 1) > 1 then
    raise warning 'Back-office : % comptes correspondent (%), accès non créé pour lever l''ambiguïté.',
      array_length(trouves, 1), array_to_string(adresses, ', ');
  else
    insert into public.app_admins (user_id, role, note)
    values (trouves[1], 'admin', 'Stéphane Sobecki')
    on conflict (user_id) do update
      set role = excluded.role,
          note = excluded.note;
    raise notice 'Back-office : % habilité comme admin.', adresses[1];
  end if;
end
$$;
