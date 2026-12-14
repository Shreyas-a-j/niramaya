create table if not exists public.patients (
  id uuid primary key,
  level text not null check (level in ('RED', 'AMBER', 'GREEN')),
  score integer not null check (score >= 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  fhir jsonb not null check (jsonb_typeof(fhir) = 'object'),
  created_at timestamptz not null default now(),
  synced_at timestamptz not null default now(),
  constraint patient_packet_size check (
    octet_length(jsonb_build_object(
      'id', id, 'level', level, 'score', score, 'payload', payload,
      'fhir', fhir, 'created_at', created_at, 'synced_at', synced_at
    )::text) < 120000
  )
);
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
