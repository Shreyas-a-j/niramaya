-- Run after schema.sql when upgrading an existing demo project.
-- schema.sql already creates this table, its policies and its realtime entry;
-- this file remains as a standalone upgrade path and is safe to re-run.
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
