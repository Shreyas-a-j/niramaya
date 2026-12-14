-- DEMO ONLY: public read/insert policies are unsuitable for real patient data.
-- Use synthetic structured records only. Never put a service-role key in VITE_*.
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

create table if not exists public.patients (
  id uuid primary key,
  level text not null check (level in ('RED', 'AMBER', 'GREEN')),
  score integer not null check (score >= 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  fhir jsonb not null check (jsonb_typeof(fhir) = 'object'),
  created_at timestamptz not null default now(),
  synced_at timestamptz not null default now()
);
-- Compact JSON counts the same UTF-8 upload object as the browser (no sync metadata).
alter table public.patients drop constraint if exists patient_packet_size;
alter table public.patients add constraint patient_packet_size check (
  octet_length(public.demo_compact_json(jsonb_build_object(
    'id', id, 'level', level, 'score', score, 'payload', payload, 'fhir', fhir,
    'created_at', to_char(created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
  ))) < 120000
);
alter table public.patients drop constraint if exists synthetic_only;
alter table public.patients add constraint synthetic_only
  check (coalesce(payload->'synthetic' = 'true'::jsonb, false)) not valid;
create index if not exists patients_level_score_idx
  on public.patients (level, score desc);
alter table public.patients enable row level security;
grant select, insert on public.patients to anon, authenticated;
drop policy if exists demo_read on public.patients;
create policy demo_read on public.patients for select
  to anon, authenticated using (true);
drop policy if exists demo_insert on public.patients;
create policy demo_insert on public.patients for insert
  to anon, authenticated with check (true);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
     where pubname = 'supabase_realtime'
       and schemaname = 'public' and tablename = 'patients'
  ) then
    alter publication supabase_realtime add table public.patients;
  end if;
end
$$;
-- Run after schema.sql when upgrading an existing demo project.
-- DEMO ONLY: public read/insert, synthetic cases, preset notes, no clinician identity.
create table if not exists public.case_reviews (
  id uuid primary key,
  case_id uuid not null references public.patients(id),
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
  exists (select 1 from public.patients where id = case_id and payload->'synthetic' = 'true'::jsonb)
);
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'case_reviews') then
    alter publication supabase_realtime add table public.case_reviews;
  end if;
end
$$;
