-- Push notifications: Expo push tokens per user/device.
-- Run once in Supabase Dashboard -> SQL Editor (after 0009). Safe to re-run.
--
-- How it works:
--   * Each app, after login, upserts its Expo push token here (own row only).
--   * On booking events the app calls the `send-push` Edge Function
--     (backend/supabase/functions/send-push), which uses the service role
--     to read recipient tokens and sends via the Expo push API:
--       new_request      -> online, document-approved drivers
--       driver_accepted  -> farmer
--       driver_arrived   -> farmer
--       trip_completed   -> farmer
--   * Tokens are never readable by other app users (RLS below), so nobody
--     can harvest tokens and spam drivers/farmers.
-- Deploy the function with:  supabase functions deploy send-push
-- (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are injected automatically.)

create table if not exists public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  -- Which app the token belongs to (same person may use both apps).
  role text not null check (role in ('farmer','driver')),
  token text not null unique,
  platform text check (platform in ('ios','android','web')),
  -- Recipient language for notification copy (app language at register time).
  language text not null default 'te' check (language in ('te','en')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index if not exists push_tokens_user_idx on public.push_tokens(user_id);
create index if not exists push_tokens_role_idx on public.push_tokens(role);

drop trigger if exists push_tokens_set_updated_at on public.push_tokens;
create trigger push_tokens_set_updated_at before update on public.push_tokens
  for each row execute function public.set_updated_at();

alter table public.push_tokens enable row level security;

-- Own tokens only: insert/update/delete/read your own device rows.
drop policy if exists "own push tokens" on public.push_tokens;
create policy "own push tokens" on public.push_tokens for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Admin website may inspect registrations (never the send path; the Edge
-- Function uses the service role and bypasses RLS). is_admin() comes from
-- migration 0009, which must run before this file.
drop policy if exists "admin reads push tokens" on public.push_tokens;
create policy "admin reads push tokens" on public.push_tokens for select
  to authenticated
  using (public.is_admin());

grant select, insert, update, delete on public.push_tokens to authenticated;
