# VahanaX backend (Supabase)

**Start here: [`../SETUP-SUNDAY.md`](../SETUP-SUNDAY.md)** — step-by-step
(Supabase project, SQL paste, phone OTP test numbers, `.env` keys, Maps,
Razorpay) in simple English/Roman Telugu.

## How it is wired

- `packages/shared/src/backend/config.ts` — reads `EXPO_PUBLIC_SUPABASE_URL` /
  `EXPO_PUBLIC_SUPABASE_ANON_KEY`. **No keys = mock mode**; the approved demo
  flow runs exactly as before. `EXPO_PUBLIC_BACKEND_MODE=mock` forces mock.
- `packages/shared/src/backend/supabaseClient.ts` — client singleton (null in
  mock mode), AsyncStorage session persistence passed in from each app.
- `packages/shared/src/backend/services.ts` — `VahanaXServices` interface
  (auth OTP, bookings CRUD + realtime subscribe, driver online / incoming
  requests / accept-reject / location / earnings) with mock and Supabase
  implementations. Screens call `api`/`mockApi` from
  `apps/*/src/services/mockApi.ts`, which picks the implementation by env.
- `supabase/migrations/0001_init.sql` — paste-ready schema + RLS + realtime
  publication + seeded `rate_config` (approved prices,
  `commission_percent` NULL — still an open decision, do not hardcode).

Expo reads `.env` from each app folder (`apps/farmer/.env`,
`apps/driver/.env`); copy the `.env.example` next to it. Never commit `.env`,
never put the `service_role` key in an app.

## Push notifications

Migration `0010_push_tokens.sql` + Edge Function
`supabase/functions/send-push` (`supabase functions deploy send-push`).
Apps register their Expo token after login; booking events trigger the
function, which sends via the Expo push API: new request -> online,
document-approved drivers; accepted / arrived / completed -> farmer.
Remote push needs a dev/production build with an EAS projectId
(`eas init`); in Expo Go / mock mode registration quietly no-ops.
