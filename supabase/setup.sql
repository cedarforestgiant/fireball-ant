-- Fireball setup: run once in Supabase Dashboard > SQL Editor. Safe to re-run.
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
  ('demo-patient-001', 'Jordan Ellis', $json${
  "id": "demo-patient-001",
  "name": "Jordan Ellis",
  "dob": "1984-03-14",
  "sex": "F",
  "mrn": "FAKE-000417",
  "insurer": "Sample Health Plan (fictional)",
  "conditions": [
    {
      "code": "J45.50",
      "label": "Severe persistent asthma, uncomplicated",
      "onset": "2019-06-02",
      "status": "active"
    },
    {
      "code": "J30.1",
      "label": "Allergic rhinitis due to pollen",
      "onset": "2012-04-10",
      "status": "active"
    }
  ],
  "medications": [
    {
      "name": "Fluticasone/salmeterol 500/50 mcg inhaler",
      "class": "ICS-LABA",
      "dose": "high",
      "start": "2025-08-01",
      "end": null
    },
    {
      "name": "Tiotropium 2.5 mcg inhaler",
      "class": "LAMA",
      "start": "2026-02-15",
      "end": null
    },
    {
      "name": "Albuterol 90 mcg inhaler (rescue)",
      "class": "SABA",
      "start": "2019-06-02",
      "end": null
    },
    {
      "name": "Prednisone 40 mg x5 days",
      "class": "oral corticosteroid",
      "start": "2026-05-20",
      "end": "2026-05-24"
    }
  ],
  "labs": [
    {
      "test": "Blood eosinophil count",
      "value": 410,
      "unit": "cells/µL",
      "date": "2026-09-18"
    },
    {
      "test": "Blood eosinophil count",
      "value": 180,
      "unit": "cells/µL",
      "date": "2025-07-02"
    },
    {
      "test": "FEV1 % predicted",
      "value": 64,
      "unit": "%",
      "date": "2026-09-18"
    }
  ],
  "encounters": [
    {
      "date": "2026-10-02",
      "type": "Office visit",
      "provider": "Dr. Sam Okafor",
      "specialty": "Family Medicine",
      "note": "Persistent symptoms despite high-dose ICS-LABA + LAMA. Pharmacy refill history shows on-time fills. Considering add-on biologic."
    },
    {
      "date": "2026-05-20",
      "type": "Urgent care",
      "provider": "Dr. Lee Park",
      "specialty": "Urgent Care",
      "note": "Asthma exacerbation after viral URI. Prednisone burst prescribed.",
      "exacerbation": true,
      "ocs_burst": true
    },
    {
      "date": "2026-01-11",
      "type": "Office visit",
      "provider": "Dr. Sam Okafor",
      "specialty": "Family Medicine",
      "note": "Routine follow-up. Night symptoms 2x/week. Inhaler technique reviewed."
    }
  ]
}$json$::jsonb)
on conflict (id) do update set name = excluded.name, record = excluded.record;

insert into public.pa_policies (id, drug, policy) values
  ('policy-zentrava-001', 'Zentrava (zentramab)', $json${
  "id": "policy-zentrava-001",
  "drug": "Zentrava (zentramab)",
  "drug_note": "Fictional injectable biologic, add-on maintenance for severe eosinophilic asthma",
  "est_cost": "$38,000 / year (fictional)",
  "payer": "Sample Health Plan (fictional)",
  "criteria": [
    {
      "id": "C1",
      "title": "Diagnosis of severe asthma",
      "text": "Patient has a documented diagnosis of severe persistent asthma (ICD-10 J45.5x).",
      "rule": {
        "type": "condition_code_prefix",
        "prefix": "J45.5"
      }
    },
    {
      "id": "C2",
      "title": "Age 12 or older",
      "text": "Patient is 12 years of age or older.",
      "rule": {
        "type": "min_age",
        "years": 12
      }
    },
    {
      "id": "C3",
      "title": "Eosinophilic phenotype",
      "text": "Blood eosinophil count ≥ 300 cells/µL within the past 12 months.",
      "rule": {
        "type": "lab_threshold",
        "test": "Blood eosinophil count",
        "min": 300,
        "withinMonths": 12
      }
    },
    {
      "id": "C4",
      "title": "Inadequate control on standard therapy",
      "text": "At least 3 consecutive months of high-dose inhaled corticosteroid + a controller (LABA).",
      "rule": {
        "type": "med_duration",
        "class": "ICS-LABA",
        "dose": "high",
        "minMonths": 3
      }
    },
    {
      "id": "C5",
      "title": "Exacerbation history",
      "text": "2 or more exacerbations requiring oral corticosteroids in the past 12 months.",
      "rule": {
        "type": "event_count",
        "flag": "ocs_burst",
        "min": 2,
        "withinMonths": 12
      }
    },
    {
      "id": "C6",
      "title": "Specialist involvement",
      "text": "Prescribed by, or in consultation with, a pulmonologist or allergist/immunologist.",
      "rule": {
        "type": "specialist_encounter",
        "specialties": [
          "Pulmonology",
          "Allergy/Immunology"
        ]
      }
    },
    {
      "id": "C7",
      "title": "Baseline lung function",
      "text": "Pre-bronchodilator FEV1 < 80% predicted within the past 12 months.",
      "rule": {
        "type": "lab_threshold",
        "test": "FEV1 % predicted",
        "max": 79.99,
        "withinMonths": 12
      }
    },
    {
      "id": "C8",
      "title": "Smoking status documented",
      "text": "Current smoking status is documented (non-smoker or cessation counseling).",
      "rule": {
        "type": "field_present",
        "field": "smoking_status"
      }
    }
  ]
}$json$::jsonb)
on conflict (id) do update set drug = excluded.drug, policy = excluded.policy;
