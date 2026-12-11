# 🔥 Fireball: prior auth check (hackathon demo)

Log in, see a fictional patient's chart in a chat, open a fictional drug's prior authorization
criteria as an artifact, and compare them. Each criterion comes back **MET**, **NOT MET**, or
**MISSING EVIDENCE** with a one-line explanation. **All data is fictional.**

Stack: Vite + React + `@supabase/supabase-js`. Comparison is deterministic and rule-based (`src/lib/compare.js`).

## Run

```bash
npm install
npm run dev          # http://localhost:5173
```

Without env vars it runs in **demo mode** (simulated login, bundled data). To use Supabase:

1. Supabase Dashboard > **SQL Editor** > paste and run `supabase/setup.sql` (tables, RLS, fictional seed).
2. **Authentication > Users > Add user**: create e.g. `demo@fireball.test` with a password and tick *Auto Confirm User*.
3. `cp .env.example .env.local` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
   (Project Settings > API; the anon or publishable key, never the service_role/secret key).
4. `npm run dev` and sign in. Each comparison run is saved to `comparison_runs`.

## Deploy (GitHub Pages)

Pushes to `main` build and deploy via `.github/workflows/pages.yml`.
One-time: repo **Settings > Pages > Source: GitHub Actions**. Optional: add repository variables
`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (Settings > Secrets and variables > Actions > Variables);
without them the site runs in demo mode. Live at https://cedarforestgiant.github.io/fireball-ant/

## Demo script

1. Sign in. The chat shows Jordan Ellis's record card and the Zentrava criteria artifact.
2. Click **Compare record against criteria** (or type "compare").
3. Comparison pane: 5 met, 1 not met (C5, only 1 steroid burst), 2 missing evidence (C6 no specialist note, C8 no smoking status).
4. Type "what is missing" or "C6" for chat explanations.

## Files

- `src/data/demoData.js`: fictional patient + policy (edit here, then `npm run gen:sql`)
- `src/lib/compare.js`: the rules. `npm run check` asserts the expected results.
- `supabase/setup.sql`: generated schema + seed
