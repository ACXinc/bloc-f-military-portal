-- BLOC F Phase 5.3: Chief of Staff identity, Bureau and personal profile support
-- Additive and guarded. Does not create auth users, change passwords, or invent ranks.
begin;

do $$
declare
  v_user_id uuid;
  v_other_chief_count integer;
begin
  select id into v_user_id
  from auth.users
  where lower(email) = lower('chebbiadem454@gmail.com')
  limit 1;

  if v_user_id is null then
    raise exception 'No Supabase Auth account found for chebbiadem454@gmail.com. Create or verify that account first; no role was changed.';
  end if;

  if not exists (select 1 from public.profiles where id = v_user_id) then
    raise exception 'The Auth account exists, but its public.profiles row is missing. No role was changed.';
  end if;

  select count(*) into v_other_chief_count
  from public.profiles
  where role = 'chief_of_staff'::public.blocf_role
    and id <> v_user_id;

  if v_other_chief_count > 0 then
    raise exception 'Another Chief of Staff profile already exists. Resolve that assignment before transferring the role to Adem Chebbi.';
  end if;

  update public.profiles
  set role = 'chief_of_staff'::public.blocf_role,
      display_name = 'Adem Chebbi'
  where id = v_user_id;

  -- Update the linked personnel name if a record is already linked.
  -- Preserve rank, service number, unit, position and all other details.
  update public.personnel
  set full_name = 'Adem Chebbi'
  where profile_id = v_user_id;
end;
$$;

commit;

-- Verification: should return one profile for the requested email.
select
  u.email,
  p.display_name,
  p.role,
  pe.full_name,
  pe.rank_code,
  pe.service_number
from auth.users u
join public.profiles p on p.id = u.id
left join public.personnel pe on pe.profile_id = p.id
where lower(u.email) = lower('chebbiadem454@gmail.com');
