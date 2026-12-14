-- DEMO ONLY: public read/insert policies are unsuitable for real patient data.
-- Use synthetic structured records only. Never put a service-role key in VITE_*.
-- The ASHA label never reaches these tables: only household/member codes, age, sex and village.
create or replace function public.demo_compact_json(value jsonb) returns text
language plpgsql immutable strict set search_path = public as $$
declare result text;
begin
  case jsonb_typeof(value)
    when 'object' then
      select '{' || coalesce(string_agg(to_jsonb(key)::text || ':' || public.demo_compact_json(val), ',' order by key), '') || '}'
        into result from jsonb_each(value) as entries(key, val);
    when 'array' then
      select '[' || coalesce(string_agg(public.demo_compact_json(val), ',' order by position), '') || ']'
        into result from jsonb_array_elements(value) with ordinality as entries(val, position);
    else result := value::text;
  end case;
  return result;
end
$$;

-- Older demo projects stored cases in public.patients. Rename once, keeping data and policies.
do $$
begin
  if to_regclass('public.patients') is not null and to_regclass('public.cases') is null then
    alter table public.patients rename to cases;
  end if;
  if to_regclass('public.patients_pkey') is not null and to_regclass('public.cases_pkey') is null then
    alter index public.patients_pkey rename to cases_pkey;
  end if;
  if to_regclass('public.patients_level_score_idx') is not null and to_regclass('public.cases_level_score_idx') is null then
    alter index public.patients_level_score_idx rename to cases_level_score_idx;
  end if;
end
$$;

create table if not exists public.households (
  id uuid primary key,
  code text not null unique check (code ~ '^[A-Z0-9]{2,4}-[A-Z0-9]{3}$'),
  village text not null check (char_length(village) between 1 and 80),
  created_at timestamptz not null default now()
);

create table if not exists public.patients (
  id uuid primary key,
  household_id uuid not null references public.households(id),
  member_code text not null check (member_code ~ '^M[0-9]{1,2}$'),
  age_years integer not null check (age_years between 0 and 120),
  sex text not null check (sex in ('female', 'male', 'other')),
  created_at timestamptz not null default now(),
  unique (household_id, member_code)
);
-- There is deliberately no name or label column here.

create table if not exists public.cases (
  id uuid primary key,
  level text not null check (level in ('RED', 'AMBER', 'GREEN')),
  score integer not null check (score >= 0),
  status text not null default 'open' check (status in ('open', 'review_completed')),
  patient_id uuid references public.patients(id),
  household_id uuid references public.households(id),
  follow_up_of uuid,
  patient_ref jsonb,
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  fhir jsonb not null check (jsonb_typeof(fhir) = 'object'),
  created_at timestamptz not null default now(),
  synced_at timestamptz not null default now()
);
alter table public.cases add column if not exists status text;
alter table public.cases add column if not exists patient_id uuid;
alter table public.cases add column if not exists household_id uuid;
alter table public.cases add column if not exists follow_up_of uuid;
alter table public.cases add column if not exists patient_ref jsonb;
update public.cases set status = 'open' where status is null;
alter table public.cases alter column status set default 'open';

do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.cases'::regclass and conname = 'cases_patient_fk'
  ) then
    alter table public.cases add constraint cases_patient_fk
      foreign key (patient_id) references public.patients(id) not valid;
  end if;
  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.cases'::regclass and conname = 'cases_household_fk'
  ) then
    alter table public.cases add constraint cases_household_fk
      foreign key (household_id) references public.households(id) not valid;
  end if;
end
$$;

-- Compact JSON counts the same UTF-8 upload object as the browser (no sync metadata).
alter table public.cases drop constraint if exists patient_packet_size;
alter table public.cases add constraint patient_packet_size check (
  octet_length(public.demo_compact_json(jsonb_build_object(
    'id', id, 'level', level, 'score', score, 'status', status,
    'patient_id', patient_id, 'household_id', household_id, 'follow_up_of', follow_up_of,
    'patient_ref', patient_ref, 'payload', payload, 'fhir', fhir,
    'created_at', to_char(created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
  ))) < 120000
);
alter table public.cases drop constraint if exists synthetic_only;
alter table public.cases add constraint synthetic_only
  check (coalesce(payload->'synthetic' = 'true'::jsonb, false)) not valid;
create index if not exists cases_level_score_idx on public.cases (level, score desc);

alter table public.households enable row level security;
alter table public.patients enable row level security;
alter table public.cases enable row level security;
grant select, insert on public.households, public.patients, public.cases to anon, authenticated;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'households' and policyname = 'demo_household_read') then
    create policy demo_household_read on public.households for select to anon, authenticated using (true);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'households' and policyname = 'demo_household_insert') then
    create policy demo_household_insert on public.households for insert to anon, authenticated with check (true);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'patients' and policyname = 'demo_patient_read') then
    create policy demo_patient_read on public.patients for select to anon, authenticated using (true);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'patients' and policyname = 'demo_patient_insert') then
    create policy demo_patient_insert on public.patients for insert to anon, authenticated with check (true);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'cases' and policyname = 'demo_read') then
    create policy demo_read on public.cases for select to anon, authenticated using (true);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'cases' and policyname = 'demo_insert') then
    create policy demo_insert on public.cases for insert to anon, authenticated with check (true);
  end if;
end
$$;

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'households') then
    alter publication supabase_realtime add table public.households;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'patients') then
    alter publication supabase_realtime add table public.patients;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'cases') then
    alter publication supabase_realtime add table public.cases;
  end if;
end
$$;

-- Run after schema.sql when upgrading an existing demo project.
-- DEMO ONLY: public read/insert, synthetic cases, preset notes, no clinician identity.
create table if not exists public.case_reviews (
  id uuid primary key,
  case_id uuid not null references public.cases(id),
  action text not null check (action in ('accept', 'note', 'complete', 'reopen')),
  note_code text check (note_code in ('reviewed', 'information_requested', 'follow_up_requested', 'referral_recorded')),
  outcome text check (outcome in ('reviewed', 'follow_up', 'referred')),
  created_at timestamptz not null default now(),
  constraint case_review_shape check (
    (action in ('accept', 'reopen') and note_code is null and outcome is null) or
    (action = 'note' and note_code is not null and outcome is null) or
    (action = 'complete' and note_code is null and outcome is not null)
  )
);
create index if not exists case_reviews_case_time_idx on public.case_reviews (case_id, created_at desc);
alter table public.case_reviews enable row level security;
grant select, insert on public.case_reviews to anon, authenticated;
revoke update, delete on public.case_reviews from anon, authenticated;
drop policy if exists demo_review_read on public.case_reviews;
create policy demo_review_read on public.case_reviews for select to anon, authenticated using (true);
drop policy if exists demo_review_insert on public.case_reviews;
create policy demo_review_insert on public.case_reviews for insert to anon, authenticated with check (
  exists (select 1 from public.cases where id = case_id and payload->'synthetic' = 'true'::jsonb)
);
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'case_reviews') then
    alter publication supabase_realtime add table public.case_reviews;
  end if;
end
$$;
