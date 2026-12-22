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
