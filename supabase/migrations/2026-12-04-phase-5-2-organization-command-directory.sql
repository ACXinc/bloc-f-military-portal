-- BLOC F Phase 5.2: live hierarchical organization directory
-- Additive migration. No existing organizational/personnel records are deleted.

begin;

-- Enforce exactly one profile with the Chief of Staff role.
-- If duplicates already exist, stop safely and ask the administrator to resolve them.
do $$
begin
  if (
    select count(*) from public.profiles
    where role = 'chief_of_staff'::public.blocf_role
  ) > 1 then
    raise exception 'More than one Chief of Staff profile exists. Resolve the duplicate profiles before applying Phase 5.2.';
  end if;
end;
$$;

create unique index if not exists profiles_single_chief_of_staff_idx
  on public.profiles (role)
  where role = 'chief_of_staff'::public.blocf_role;

-- Return only the public-facing information needed by the authenticated
-- Organization page. SECURITY DEFINER allows this read-only directory to
-- show commander names/ranks without broadly opening the underlying tables.
create or replace function public.get_blocf_organization_directory()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'chief_of_staff_count', (
      select count(*)
      from public.profiles pr
      where pr.role = 'chief_of_staff'::public.blocf_role
    ),
    'chief_of_staff', (
      select jsonb_build_object(
        'display_name', coalesce(nullif(pr.display_name, ''), p.full_name, 'Chief of Staff'),
        'full_name', p.full_name,
        'rank_code', p.rank_code,
        'position', coalesce(p.position, 'Chief of Staff')
      )
      from public.profiles pr
      left join public.personnel p on p.profile_id = pr.id
      where pr.role = 'chief_of_staff'::public.blocf_role
      limit 1
    ),
    'units', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', u.id,
          'unit_code', u.unit_code,
          'unit_name', u.unit_name,
          'unit_type', u.unit_type,
          'parent_unit_id', u.parent_unit_id,
          'description', u.description,
          'status', u.status,
          'commander', case when c.id is null then null else jsonb_build_object(
            'full_name', c.full_name,
            'rank_code', c.rank_code,
            'position', c.position
          ) end
        )
        order by u.unit_name
      )
      from public.units u
      left join public.personnel c on c.id = u.commander_personnel_id
      where u.status = 'active'
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.get_blocf_organization_directory() from public;
revoke all on function public.get_blocf_organization_directory() from anon;
grant execute on function public.get_blocf_organization_directory() to authenticated;

commit;

-- Verification: should return one function and one unique index.
select routine_name
from information_schema.routines
where routine_schema = 'public'
  and routine_name = 'get_blocf_organization_directory';

select indexname
from pg_indexes
where schemaname = 'public'
  and indexname = 'profiles_single_chief_of_staff_idx';
