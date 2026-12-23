# VahanaX Admin website

Clean admin panel: dashboard, bookings (manual driver assign), drivers,
driver documents review (approve/reject), farmers, pricing/commission,
payments, support, settings. Login admin role matrame.

## Run locally
1. `cp apps/admin/.env.example apps/admin/.env` — Supabase URL + anon key pettandi
   (Dashboard -> Settings -> API). .env commit cheyakandi.
2. Supabase SQL Editor lo `backend/supabase/migrations/0009_admin.sql` run cheyandi,
   tarvatha aa file header lo unna vidham ga mee profile role ni `admin` cheyandi.
3. Root nunchi: `npm install` tarvatha `npm run admin` — http://localhost:5174

## Host free ga (Vercel — Sripavan link open cheyadaniki)
Repo root lo `vercel.json` ready undi (build: admin workspace, output: apps/admin/dist).

1. vercel.com lo GitHub tho login -> Add New Project -> `vijayendra526-ops/VahanaX` import cheyandi.
   Root Directory marchakandi (repo root ae undani) — vercel.json anni chusukuntundi.
2. Environment Variables lo ivi add cheyandi (Production):
   - `VITE_SUPABASE_URL` = `https://innntihtlkerdqpqhmwq.supabase.co`
   - `VITE_SUPABASE_ANON_KEY` = Supabase Dashboard -> Settings -> API -> anon public key
     (idi public key, RLS protect chestundi; service_role key matram eppudu pettakandi)
3. Deploy click cheyandi. Vachina `https://....vercel.app` link ae admin link.
   Sripavan ki aa link + tana admin email/password pampandi.
4. Tarvatha code push chesthe Vercel auto ga redeploy chestundi.

Netlify alternative: repo root lo `netlify.toml` kuda undi, ade env vars set chesthe saripothundi.
