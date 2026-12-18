# VahanaX backend (Supabase)

The apps currently run fully on a mock service layer — no backend keys needed.
When you are ready for the real backend:

1. Create a free project at https://supabase.com (needs Vijay's account).
2. In the Supabase dashboard → SQL Editor, run `supabase/migrations/0001_init.sql`
   (or use the Supabase CLI: `supabase link` then `supabase db push`).
3. Enable Phone auth: Authentication → Providers → Phone. You will need an SMS
   provider (Twilio / MSG91) for real OTPs; Supabase test numbers work for dev.
4. Copy Project URL + anon key into `.env` at repo root as
   `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` (never commit `.env`).
5. Replace `apps/*/src/services/mockApi.ts` internals with Supabase queries —
   the function signatures already match the schema.
6. Live tracking: drivers upsert into `driver_locations`; farmers subscribe via
   Supabase Realtime on that table (RLS already limits it to the active booking).
7. Payments: add Razorpay later; `bookings.payment_status` is ready for webhooks.

`rate_config.commission_percent` is deliberately NULL — the commission model is
still an open decision. Set it in the database once decided; do not hardcode it.
