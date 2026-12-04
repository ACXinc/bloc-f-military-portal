-- BLOC F Phase 5.1: profile medals and Chief of Staff award authority
-- ADDITIVE migration. It preserves existing profiles, personnel, units,
-- leadership appointments, promotions, and authentication records.
-- Run in Supabase Dashboard > SQL Editor while signed in as project owner.

begin;

-- Keep the organizational hierarchy links available on both profiles and
-- personnel records. These are nullable so existing records remain valid.
alter table public.profiles
  add column if not exists unit_id uuid references public.units(id) on delete set null;

alter table public.personnel
  add column if not exists unit_id uuid references public.units(id) on delete set null;

create index if not exists profiles_unit_id_idx
  on public.profiles(unit_id);

create index if not exists personnel_unit_id_idx
  on public.personnel(unit_id);

-- Medal catalogue: exactly the ten names requested for BLOC F.
create table if not exists public.medal_awards (
  id uuid primary key default gen_random_uuid(),
  personnel_id uuid not null references public.personnel(id) on delete cascade,
  medal_name text not null check (medal_name in (
    'Misconduct Medal',
    'Loyality Medal',
    'Officer Medal',
    'General Medal',
    'Honor Medal',
    'Leadership Medal',
    'Sun Medal',
    'Valuabliy Medal',
    'War Medal',
    'Chaos Medal'
  )),
  awarded_by uuid not null references public.profiles(id) on delete restrict,
  awarded_at timestamptz not null default now(),
  reason text check (char_length(coalesce(reason, '')) <= 1000),
  created_at timestamptz not null default now()
);

create index if not exists medal_awards_personnel_id_idx
  on public.medal_awards(personnel_id, awarded_at desc);

alter table public.medal_awards enable row level security;

drop policy if exists "medals_read_own_or_chief" on public.medal_awards;
create policy "medals_read_own_or_chief"
on public.medal_awards
for select
to authenticated
using (
  public.current_blocf_role() = 'chief_of_staff'
  or exists (
    select 1
    from public.personnel p
    where p.id = medal_awards.personnel_id
      and p.profile_id = (select auth.uid())
  )
);

-- No direct client writes: all awards must go through the Chief-of-Staff-only RPC.
revoke insert, update, delete on public.medal_awards from anon, authenticated;
grant select on public.medal_awards to authenticated;

create or replace function public.award_blocf_medal(
  target_personnel_id uuid,
  target_medal_name text,
  award_reason text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_award_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if public.current_blocf_role() is distinct from 'chief_of_staff'::public.blocf_role then
    raise exception 'Only the Chief of Staff can award medals';
  end if;

  if target_medal_name not in (
    'Misconduct Medal',
    'Loyality Medal',
    'Officer Medal',
    'General Medal',
    'Honor Medal',
    'Leadership Medal',
    'Sun Medal',
    'Valuabliy Medal',
    'War Medal',
    'Chaos Medal'
  ) then
    raise exception 'Unknown medal type';
  end if;

  if char_length(coalesce(award_reason, '')) > 1000 then
    raise exception 'Award reason must be 1000 characters or fewer';
  end if;

  if not exists (
    select 1 from public.personnel
    where id = target_personnel_id
  ) then
    raise exception 'Personnel record not found';
  end if;

  insert into public.medal_awards(
    personnel_id, medal_name, awarded_by, reason
  )
  values (
    target_personnel_id,
    target_medal_name,
    auth.uid(),
    nullif(trim(award_reason), '')
  )
  returning id into v_award_id;

  return v_award_id;
end;
$$;

revoke all on function public.award_blocf_medal(uuid, text, text) from public;
revoke all on function public.award_blocf_medal(uuid, text, text) from anon;
grant execute on function public.award_blocf_medal(uuid, text, text) to authenticated;

commit;

-- Verification: should return the medal table and its RLS status.
select
  c.relname as table_name,
  c.relrowsecurity as rls_enabled
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname = 'medal_awards';
