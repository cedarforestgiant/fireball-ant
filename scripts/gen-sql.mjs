// Generates supabase/setup.sql from src/data/demoData.js so the seed never drifts.
import { writeFileSync } from 'node:fs'
import { DEMO_PATIENT, DEMO_POLICY } from '../src/data/demoData.js'
const j = (o) => "$json$" + JSON.stringify(o, null, 2) + "$json$::jsonb"
const sql = `-- Fireball setup: run once in Supabase Dashboard > SQL Editor. Safe to re-run.
-- All seed data is FICTIONAL.

create table if not exists public.patients (
  id text primary key,
  name text not null,
  record jsonb not null
);

create table if not exists public.pa_policies (
  id text primary key,
  drug text not null,
  policy jsonb not null
);

create table if not exists public.comparison_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  patient_id text not null references public.patients(id),
  policy_id text not null references public.pa_policies(id),
  summary jsonb not null,
  results jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.patients enable row level security;
alter table public.pa_policies enable row level security;
alter table public.comparison_runs enable row level security;

drop policy if exists "signed-in users read patients" on public.patients;
create policy "signed-in users read patients" on public.patients for select to authenticated using (true);

drop policy if exists "signed-in users read policies" on public.pa_policies;
create policy "signed-in users read policies" on public.pa_policies for select to authenticated using (true);

drop policy if exists "users insert own runs" on public.comparison_runs;
create policy "users insert own runs" on public.comparison_runs for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "users read own runs" on public.comparison_runs;
create policy "users read own runs" on public.comparison_runs for select to authenticated using (user_id = auth.uid());

insert into public.patients (id, name, record) values
  ('${DEMO_PATIENT.id}', '${DEMO_PATIENT.name}', ${j(DEMO_PATIENT)})
on conflict (id) do update set name = excluded.name, record = excluded.record;

insert into public.pa_policies (id, drug, policy) values
  ('${DEMO_POLICY.id}', '${DEMO_POLICY.drug}', ${j(DEMO_POLICY)})
on conflict (id) do update set drug = excluded.drug, policy = excluded.policy;
`
writeFileSync(new URL('../supabase/setup.sql', import.meta.url), sql)
console.log('wrote supabase/setup.sql')
