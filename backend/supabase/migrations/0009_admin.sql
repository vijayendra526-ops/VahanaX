-- Admin website access. Run once in Supabase Dashboard -> SQL Editor.
-- Safe to re-run.
--
-- HOW VIJAY BECOMES ADMIN:
-- 1. Create the admin login in Supabase Dashboard -> Authentication -> Users
--    -> Add user (email + password), or sign up once with that email.
-- 2. Then run (replace the email):
--      insert into public.profiles (id, role, full_name, phone)
--      select id, 'admin', 'Vijayendra Varma', phone
--        from auth.users where email = '<admin email>'
--      on conflict (id) do update set role = 'admin';
--    If the profile row already exists (farmer/driver login), this flips
--    its role to admin. profiles.phone is NOT NULL; auth.users.phone may be
--    null for email users -- if the insert fails on phone, add a phone value:
--      insert into public.profiles (id, role, full_name, phone)
--      select id, 'admin', 'Vijayendra Varma', '<phone number>'
--        from auth.users where email = '<admin email>'
--      on conflict (id) do update set role = 'admin';
-- 3. Login to apps/admin with that email + password.

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles p where p.id = auth.uid() and p.role = 'admin');
$$;

-- Admin can read/manage everything the website shows.
drop policy if exists "admin all profiles" on public.profiles;
create policy "admin all profiles" on public.profiles for all
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin all drivers" on public.drivers;
create policy "admin all drivers" on public.drivers for all
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin all vehicles" on public.vehicles;
create policy "admin all vehicles" on public.vehicles for all
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin all bookings" on public.bookings;
create policy "admin all bookings" on public.bookings for all
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin all ratings" on public.ratings;
create policy "admin all ratings" on public.ratings for all
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin all driver locations" on public.driver_locations;
create policy "admin all driver locations" on public.driver_locations for all
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin writes rates" on public.rate_config;
create policy "admin writes rates" on public.rate_config for update
  using (public.is_admin()) with check (public.is_admin());

-- Admin reads driver document photos (private bucket) via signed URLs.
drop policy if exists "admin reads driver documents" on storage.objects;
create policy "admin reads driver documents" on storage.objects for select
  to authenticated
  using (bucket_id = 'driver-documents' and public.is_admin());

-- Support tickets (admin website Support screen; apps can insert later).
create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id),
  booking_id uuid references public.bookings(id),
  subject text not null,
  message text,
  status text not null default 'open' check (status in ('open','in_progress','solved')),
  created_at timestamptz not null default now()
);
alter table public.support_tickets enable row level security;
drop policy if exists "admin all support tickets" on public.support_tickets;
create policy "admin all support tickets" on public.support_tickets for all
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "own support tickets" on public.support_tickets;
create policy "own support tickets" on public.support_tickets for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.support_tickets to authenticated;
