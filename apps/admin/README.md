# VahanaX Admin website

Clean admin panel: dashboard, bookings (manual driver assignment), drivers,
driver document review (approve/reject), farmers, pricing/commission,
payments, support, settings. Admin-role login only.

## Run locally
1. `cp apps/admin/.env.example apps/admin/.env` — add the Supabase URL and anon key
   (Dashboard -> Settings -> API). Do not commit `.env`.
2. Run `backend/supabase/migrations/0009_admin.sql` in the Supabase SQL Editor,
   then set your profile role to `admin` as described in that file's header.
3. From the repo root: `npm install`, then `npm run admin` — http://localhost:5174

## Host for free (Vercel)
The repo root `vercel.json` is ready (builds the admin workspace, output: apps/admin/dist).
Live site: https://vahanax-admin.vercel.app

1. Log in to vercel.com with GitHub -> Add New Project -> import `vijayendra526-ops/VahanaX`.
   Do not change the Root Directory (keep the repo root) — `vercel.json` handles the rest.
2. Add these Environment Variables (Production):
   - `VITE_SUPABASE_URL` = `https://innntihtlkerdqpqhmwq.supabase.co`
   - `VITE_SUPABASE_ANON_KEY` = Supabase Dashboard -> Settings -> API -> anon public key
     (this is a public key protected by RLS; never use the service_role key here)
3. Click Deploy. The resulting `https://....vercel.app` link is the admin link.
4. After that, pushing code redeploys automatically if the GitHub integration is connected.

Netlify alternative: the repo root `netlify.toml` works with the same environment variables.
