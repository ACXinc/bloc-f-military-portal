-- BLOC F Phase 5.4: two-division organization, three-level personnel assignment,
-- Chief-of-Staff recruitment, assignment and discharge RPCs.
-- ADDITIVE: preserves existing personnel, profiles, ranks, promotions and units.
-- Review the unit mapping section before running against the live database.
begin;

-- Three explicit membership levels. Existing unit_id remains the battalion-level
-- compatibility field used by older profile and personnel pages.
alter table public.personnel add column if not exists headquarters_unit_id uuid references public.units(id) on delete set null;
alter table public.personnel add column if not exists division_unit_id uuid references public.units(id) on delete set null;
alter table public.personnel add column if not exists battalion_unit_id uuid references public.units(id) on delete set null;
create index if not exists personnel_hq_unit_id_idx on public.personnel(headquarters_unit_id);
create index if not exists personnel_division_unit_id_idx on public.personnel(division_unit_id);
create index if not exists personnel_battalion_unit_id_idx on public.personnel(battalion_unit_id);

-- Locate the existing Headquarters record; never create a duplicate root.
do $$
declare v_hq uuid; v_div uuid; v_special uuid;
begin
  select id into v_hq from public.units where unit_code='BF-HQ' or unit_type='headquarters' order by case when unit_code='BF-HQ' then 0 else 1 end limit 1;
  if v_hq is null then raise exception 'BLOC F Headquarters was not found in public.units. Stop and inspect the existing Phase 4 unit records.'; end if;

  -- Reuse the existing 1st Fight Division when present; otherwise create it.
  insert into public.units(unit_code,unit_name,unit_type,parent_unit_id,description,status)
  values('BF-1FD','1st Fight Division','division',v_hq,
    'Combat division. Its Alpha Group conducts fighting and battles; its Beta Group handles intelligence, reconnaissance and espionage.','active')
  on conflict(unit_code) do update set unit_name=excluded.unit_name,unit_type='division',parent_unit_id=v_hq,description=excluded.description,status='active'
  returning id into v_div;

  insert into public.units(unit_code,unit_name,unit_type,parent_unit_id,description,status)
  values('BF-2SOD','2nd Special Operation Division','division',v_hq,
    'Special operations division, bringing together BLOC F’s elite fighters and operators for special operations.','active')
  on conflict(unit_code) do update set unit_name=excluded.unit_name,unit_type='division',parent_unit_id=v_hq,description=excluded.description,status='active'
  returning id into v_special;

  -- Preserve existing battalion IDs and commander assignments while moving them
  -- under the new two-division structure.
  update public.units set unit_type='battalion',parent_unit_id=v_div,unit_name='Alpha Group',
    description='Assigned to fighting and battles.',status='active' where unit_code='BF-ALPHA-BN';
  update public.units set unit_type='battalion',parent_unit_id=v_div,unit_name='Beta Group',
    description='Assigned to intelligence, reconnaissance and espionage.',status='active' where unit_code='BF-BETA-BN';
  update public.units set unit_type='battalion',parent_unit_id=v_special,unit_name='Delta Group',
    description='BLOC F’s elite fighters and operators, assigned to special operations.',status='active' where unit_code='BF-DELTA-BN';

  -- Retire obsolete formations from the active directory without deleting them.
  update public.units set status='inactive' where unit_code in ('BF-1IU','BF-1IDIV','BF-3SD','BF-2SFU','BF-MAIN-BN');
  -- Set authoritative HQ identity and keep it active.
  update public.units set unit_name='Bloc F Headquarters',status='active' where id=v_hq;

  -- Backfill assignments only where the old unit path unambiguously contains a
  -- battalion -> division -> headquarters chain. Unmappable records are preserved.
  update public.personnel p set
    battalion_unit_id=b.id,
    division_unit_id=d.id,
    headquarters_unit_id=h.id,
    unit_id=b.id,
    unit=b.unit_name
  from public.units b
  join public.units d on d.id=b.parent_unit_id and d.unit_type='division'
  join public.units h on h.id=d.parent_unit_id and h.unit_type='headquarters'
  where p.unit_id=b.id and b.unit_type='battalion';
end $$;

-- Chief-of-Staff-only helper for validating the full membership path.
create or replace function public.blocf_validate_assignment(
  p_headquarters_unit_id uuid,p_division_unit_id uuid,p_battalion_unit_id uuid
) returns boolean language plpgsql stable security definer set search_path=''
as $$
begin
  if public.current_blocf_role() is distinct from 'chief_of_staff'::public.blocf_role then raise exception 'Only the Chief of Staff can administer personnel assignments'; end if;
  if not exists(select 1 from public.units h where h.id=p_headquarters_unit_id and h.unit_type='headquarters' and h.status='active') then raise exception 'Select an active Headquarters'; end if;
  if not exists(select 1 from public.units d where d.id=p_division_unit_id and d.unit_type='division' and d.parent_unit_id=p_headquarters_unit_id and d.status='active') then raise exception 'The selected division does not belong to the selected Headquarters'; end if;
  if not exists(select 1 from public.units b where b.id=p_battalion_unit_id and b.unit_type='battalion' and b.parent_unit_id=p_division_unit_id and b.status='active') then raise exception 'The selected battalion does not belong to the selected division'; end if;
  return true;
end $$;

create or replace function public.blocf_recruit_personnel(
  p_service_number text,p_full_name text,p_headquarters_unit_id uuid,p_division_unit_id uuid,p_battalion_unit_id uuid,p_enlistment_date date default null
) returns uuid language plpgsql security definer set search_path=''
as $$
declare v_id uuid; v_e1 text; v_unit_name text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if public.current_blocf_role() is distinct from 'chief_of_staff'::public.blocf_role then raise exception 'Only the Chief of Staff can recruit personnel'; end if;
  if nullif(trim(p_service_number),'') is null or nullif(trim(p_full_name),'') is null then raise exception 'Member ID and full name are required'; end if;
  perform public.blocf_validate_assignment(p_headquarters_unit_id,p_division_unit_id,p_battalion_unit_id);
  select code into v_e1 from public.rank_catalog where pay_grade='E-1' or code='private_e1' order by case when code='private_e1' then 0 else 1 end limit 1;
  if v_e1 is null then raise exception 'E-1 rank is missing from rank_catalog'; end if;
  select unit_name into v_unit_name from public.units where id=p_battalion_unit_id;
  insert into public.personnel(service_number,full_name,rank_code,unit,unit_id,headquarters_unit_id,division_unit_id,battalion_unit_id,enlistment_date,service_status)
  values(trim(p_service_number),trim(p_full_name),v_e1,v_unit_name,p_battalion_unit_id,p_headquarters_unit_id,p_division_unit_id,p_battalion_unit_id,p_enlistment_date,'active') returning id into v_id;
  return v_id;
end $$;

create or replace function public.blocf_assign_personnel_formation(
  p_personnel_id uuid,p_headquarters_unit_id uuid,p_division_unit_id uuid,p_battalion_unit_id uuid
) returns void language plpgsql security definer set search_path=''
as $$
declare v_unit_name text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if public.current_blocf_role() is distinct from 'chief_of_staff'::public.blocf_role then raise exception 'Only the Chief of Staff can assign personnel'; end if;
  perform public.blocf_validate_assignment(p_headquarters_unit_id,p_division_unit_id,p_battalion_unit_id);
  select unit_name into v_unit_name from public.units where id=p_battalion_unit_id;
  update public.personnel set headquarters_unit_id=p_headquarters_unit_id,division_unit_id=p_division_unit_id,
    battalion_unit_id=p_battalion_unit_id,unit_id=p_battalion_unit_id,unit=v_unit_name,updated_at=now()
  where id=p_personnel_id and service_status='active';
  if not found then raise exception 'Active personnel record not found'; end if;
end $$;

create or replace function public.blocf_discharge_personnel(p_personnel_id uuid,p_reason text default null)
returns void language plpgsql security definer set search_path=''
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if public.current_blocf_role() is distinct from 'chief_of_staff'::public.blocf_role then raise exception 'Only the Chief of Staff can discharge personnel'; end if;
  if char_length(coalesce(p_reason,''))>500 then raise exception 'Discharge reason must be 500 characters or fewer'; end if;
  update public.personnel set service_status='discharged',updated_at=now() where id=p_personnel_id and service_status='active';
  if not found then raise exception 'Active personnel record not found'; end if;
  update public.units set commander_personnel_id=null where commander_personnel_id=p_personnel_id;
  -- The personnel row and promotion/medal history are intentionally retained.
end $$;

-- Refresh the public-facing hierarchy RPC with the new division/battalion labels.
create or replace function public.get_blocf_organization_directory()
returns jsonb language sql stable security definer set search_path=''
as $$
  select jsonb_build_object(
    'chief_of_staff_count',(select count(*) from public.profiles pr where pr.role='chief_of_staff'::public.blocf_role),
    'chief_of_staff',(select jsonb_build_object('display_name',coalesce(nullif(pr.display_name,''),p.full_name,'Adem Chebbi'),'full_name',p.full_name,'rank_code',p.rank_code,'position','Chief of Staff') from public.profiles pr left join public.personnel p on p.profile_id=pr.id where pr.role='chief_of_staff'::public.blocf_role limit 1),
    'units',coalesce((select jsonb_agg(jsonb_build_object('id',u.id,'unit_code',u.unit_code,'unit_name',u.unit_name,'unit_type',u.unit_type,'parent_unit_id',u.parent_unit_id,'description',u.description,'status',u.status,'commander',case when c.id is null then null else jsonb_build_object('full_name',c.full_name,'rank_code',c.rank_code,'position',c.position) end) order by u.unit_type,u.unit_name) from public.units u left join public.personnel c on c.id=u.commander_personnel_id where u.status='active' and u.unit_type in ('headquarters','division','battalion')),'[]'::jsonb)
  );
$$;

revoke all on function public.blocf_validate_assignment(uuid,uuid,uuid) from public,anon;
revoke all on function public.blocf_recruit_personnel(text,text,uuid,uuid,uuid,date) from public,anon;
revoke all on function public.blocf_assign_personnel_formation(uuid,uuid,uuid,uuid) from public,anon;
revoke all on function public.blocf_discharge_personnel(uuid,text) from public,anon;
revoke all on function public.get_blocf_organization_directory() from public;
grant execute on function public.blocf_validate_assignment(uuid,uuid,uuid) to authenticated;
grant execute on function public.blocf_recruit_personnel(text,text,uuid,uuid,uuid,date) to authenticated;
grant execute on function public.blocf_assign_personnel_formation(uuid,uuid,uuid,uuid) to authenticated;
grant execute on function public.blocf_discharge_personnel(uuid,text) to authenticated;
grant execute on function public.get_blocf_organization_directory() to anon,authenticated;

grant select on public.units,public.personnel,public.profiles,public.rank_catalog,public.leadership_appointments to authenticated;
commit;

-- Verification: confirm the active two-division structure and new personnel columns.
select unit_code,unit_name,unit_type,parent_unit_id,status from public.units where status='active' order by unit_type,unit_name;
select column_name from information_schema.columns where table_schema='public' and table_name='personnel' and column_name in ('headquarters_unit_id','division_unit_id','battalion_unit_id');
