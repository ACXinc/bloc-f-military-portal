-- BLOC F Military Organization: Supabase schema
-- Apply this whole file in Supabase Dashboard > SQL Editor.
-- This is a fictional organization's personnel directory. Do not use for classified data.

create extension if not exists pgcrypto;

do $$ begin
  create type public.blocf_role as enum (
    'chief_of_staff',
    'vice_chief_of_staff',
    'high_command',
    'command',
    'staff',
    'personnel'
  );
exception when duplicate_object then null;
end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role public.blocf_role not null default 'personnel',
  unit text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rank_catalog (
  code text primary key,
  category text not null,
  english_name text not null,
  french_name text not null default '',
  sort_order integer not null unique,
  abbreviation text,
  pay_grade text
);

-- Upgrade an existing Phase 3 database with U.S. Army rank metadata.
alter table public.rank_catalog add column if not exists abbreviation text;
alter table public.rank_catalog add column if not exists pay_grade text;

-- This catalogue replacement is intended before entering personnel records.
-- If existing personnel or promotion rows still reference the old Tunisian rank
-- codes, PostgreSQL will safely reject the delete; migrate those records first.
delete from public.rank_catalog;

insert into public.rank_catalog
  (code, category, english_name, abbreviation, pay_grade, french_name, sort_order)
values
('general_of_the_army','Special grade','General of the Army','GA','Special','',1),
('general','Commissioned officers','General','GEN','O-10','',2),
('lieutenant_general','Commissioned officers','Lieutenant General','LTG','O-9','',3),
('major_general','Commissioned officers','Major General','MG','O-8','',4),
('brigadier_general','Commissioned officers','Brigadier General','BG','O-7','',5),
('colonel','Commissioned officers','Colonel','COL','O-6','',6),
('lieutenant_colonel','Commissioned officers','Lieutenant Colonel','LTC','O-5','',7),
('major','Commissioned officers','Major','MAJ','O-4','',8),
('captain','Commissioned officers','Captain','CPT','O-3','',9),
('first_lieutenant','Commissioned officers','First Lieutenant','1LT','O-2','',10),
('second_lieutenant','Commissioned officers','Second Lieutenant','2LT','O-1','',11),
('chief_warrant_officer_5','Warrant officers','Chief Warrant Officer 5','CW5','W-5','',12),
('chief_warrant_officer_4','Warrant officers','Chief Warrant Officer 4','CW4','W-4','',13),
('chief_warrant_officer_3','Warrant officers','Chief Warrant Officer 3','CW3','W-3','',14),
('chief_warrant_officer_2','Warrant officers','Chief Warrant Officer 2','CW2','W-2','',15),
('warrant_officer_1','Warrant officers','Warrant Officer 1','WO1','W-1','',16),
('sergeant_major_of_the_army','Senior enlisted leadership','Sergeant Major of the Army','SMA','E-9 (special)','',17),
('command_sergeant_major','Senior Noncommissioned Officers','Command Sergeant Major','CSM','E-9','',18),
('sergeant_major','Senior Noncommissioned Officers','Sergeant Major','SGM','E-9','',19),
('first_sergeant','Senior Noncommissioned Officers','First Sergeant','1SG','E-8','',20),
('master_sergeant','Senior Noncommissioned Officers','Master Sergeant','MSG','E-8','',21),
('sergeant_first_class','Noncommissioned Officers','Sergeant First Class','SFC','E-7','',22),
('staff_sergeant','Noncommissioned Officers','Staff Sergeant','SSG','E-6','',23),
('sergeant','Noncommissioned Officers','Sergeant','SGT','E-5','',24),
('corporal','Noncommissioned Officers','Corporal','CPL','E-4','',25),
('specialist','Enlisted personnel','Specialist','SPC','E-4','',26),
('private_first_class','Enlisted personnel','Private First Class','PFC','E-3','',27),
('private_e2','Enlisted personnel','Private','PV2','E-2','',28),
('private_e1','Enlisted personnel','Private','PV1','E-1','',29)
;
create table if not exists public.personnel (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles(id) on delete set null,
  service_number text not null unique,
  full_name text not null,
  rank_code text not null references public.rank_catalog(code),
  unit text not null,
  position text,
  service_status text not null default 'active'
    check (service_status in ('active','leave','suspended','discharged')),
  enlistment_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.promotions (
  id uuid primary key default gen_random_uuid(),
  personnel_id uuid not null references public.personnel(id) on delete cascade,
  previous_rank_code text references public.rank_catalog(code),
  new_rank_code text not null references public.rank_catalog(code),
  effective_date date not null,
  notes text check (char_length(coalesce(notes,'')) <= 500),
  approved_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

-- Keep profiles in sync with Supabase Auth. New accounts default to Personnel.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles(id, display_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)),
    'personnel'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_blocf on auth.users;
create trigger on_auth_user_created_blocf
after insert on auth.users
for each row execute procedure public.handle_new_auth_user();

-- Security-definer helper functions avoid recursive RLS evaluation on profiles.
create or replace function public.current_blocf_role()
returns public.blocf_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role from public.profiles p where p.id = (select auth.uid())
$$;

create or replace function public.current_blocf_unit()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.unit from public.profiles p where p.id = (select auth.uid())
$$;

create or replace function public.blocf_can_manage_all()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_blocf_role() in (
    'chief_of_staff','vice_chief_of_staff','high_command'
  ), false)
$$;

create or replace function public.blocf_can_manage_personnel(target_unit text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    public.blocf_can_manage_all()
    or (
      public.current_blocf_role() = 'command'
      and target_unit = public.current_blocf_unit()
    )
$$;

-- Profiles: a user can read their own profile. Senior administrators can read all.
alter table public.profiles enable row level security;
drop policy if exists "profiles_select_self_or_leadership" on public.profiles;
create policy "profiles_select_self_or_leadership"
on public.profiles for select to authenticated
using (
  id = (select auth.uid())
  or public.blocf_can_manage_all()
);

-- No client-side insert/update/delete policy for profiles.
-- Assign roles only through the trusted Supabase SQL editor / server-side admin process.

alter table public.rank_catalog enable row level security;
drop policy if exists "authenticated_read_rank_catalog" on public.rank_catalog;
create policy "authenticated_read_rank_catalog"
on public.rank_catalog for select to authenticated
using (true);

alter table public.personnel enable row level security;
drop policy if exists "personnel_read_policy" on public.personnel;
create policy "personnel_read_policy"
on public.personnel for select to authenticated
using (
  public.blocf_can_manage_all()
  or (public.current_blocf_role() = 'staff')
  or (public.current_blocf_role() = 'command' and unit = public.current_blocf_unit())
  or profile_id = (select auth.uid())
);

drop policy if exists "personnel_insert_policy" on public.personnel;
create policy "personnel_insert_policy"
on public.personnel for insert to authenticated
with check (
  public.blocf_can_manage_all()
  or (public.current_blocf_role() = 'command' and unit = public.current_blocf_unit())
);

drop policy if exists "personnel_update_policy" on public.personnel;
create policy "personnel_update_policy"
on public.personnel for update to authenticated
using (public.blocf_can_manage_personnel(unit))
with check (public.blocf_can_manage_personnel(unit));

drop policy if exists "personnel_delete_policy" on public.personnel;
create policy "personnel_delete_policy"
on public.personnel for delete to authenticated
using (public.blocf_can_manage_all());

alter table public.promotions enable row level security;
drop policy if exists "promotions_read_policy" on public.promotions;
create policy "promotions_read_policy"
on public.promotions for select to authenticated
using (
  public.blocf_can_manage_all()
  or exists (
    select 1 from public.personnel p
    where p.id = promotions.personnel_id
      and (
        p.profile_id = (select auth.uid())
        or (public.current_blocf_role() = 'command' and p.unit = public.current_blocf_unit())
        or public.current_blocf_role() = 'staff'
      )
  )
);

-- Promotion updates are performed atomically by this function, not by direct table writes.
revoke insert, update, delete on public.promotions from anon, authenticated;

create or replace function public.record_promotion(
  p_personnel_id uuid,
  p_new_rank_code text,
  p_effective_date date,
  p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_personnel public.personnel%rowtype;
  v_promotion_id uuid;
  v_old_rank_order integer;
  v_new_rank_order integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select * into v_personnel
  from public.personnel
  where id = p_personnel_id
  for update;

  if not found then
    raise exception 'Personnel record not found';
  end if;

  if not public.blocf_can_manage_personnel(v_personnel.unit) then
    raise exception 'You are not authorized to promote personnel in this unit';
  end if;

  select sort_order into v_old_rank_order
  from public.rank_catalog
  where code = v_personnel.rank_code;

  select sort_order into v_new_rank_order
  from public.rank_catalog
  where code = p_new_rank_code;

  if v_new_rank_order is null then
    raise exception 'Unknown rank code';
  end if;

  -- Lower sort_order values represent more senior ranks in this catalogue.
  if v_new_rank_order >= v_old_rank_order then
    raise exception 'The selected rank is not a promotion from the current rank';
  end if;

  if p_effective_date is null then
    raise exception 'An effective date is required';
  end if;

  if char_length(coalesce(p_notes,'')) > 500 then
    raise exception 'Notes must be 500 characters or fewer';
  end if;

  insert into public.promotions(
    personnel_id, previous_rank_code, new_rank_code, effective_date, notes, approved_by
  ) values (
    v_personnel.id, v_personnel.rank_code, p_new_rank_code, p_effective_date,
    nullif(trim(p_notes),''), auth.uid()
  ) returning id into v_promotion_id;

  update public.personnel
  set rank_code = p_new_rank_code, updated_at = now()
  where id = v_personnel.id;

  return v_promotion_id;
end;
$$;

revoke all on function public.record_promotion(uuid,text,date,text) from public;
grant execute on function public.record_promotion(uuid,text,date,text) to authenticated;

-- Grant the minimum table access needed by the browser SDK.
grant usage on schema public to authenticated;
grant select on public.profiles, public.rank_catalog, public.personnel, public.promotions to authenticated;
grant insert, update, delete on public.personnel to authenticated;

-- Note: RLS policies remain the authorization boundary. Do not grant service_role to browsers.
