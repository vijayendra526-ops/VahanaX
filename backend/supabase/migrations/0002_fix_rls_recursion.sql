-- Fix: infinite recursion detected in policy for relation "bookings".
-- Cross-table RLS subqueries (profiles -> bookings -> drivers -> bookings)
-- recurse. Security-definer helpers read those tables bypassing RLS, so
-- policies no longer trigger each other. Safe to re-run.

create or replace function public.is_booking_party(other_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from bookings b
    where (b.farmer_id = auth.uid() and b.driver_id = other_id)
       or (b.driver_id = auth.uid() and b.farmer_id = other_id));
$$;

create or replace function public.is_my_assigned_driver(driver uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from bookings b
    where b.driver_id = driver and b.farmer_id = auth.uid());
$$;

create or replace function public.is_online_driver()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from drivers d where d.id = auth.uid() and d.is_online);
$$;

create or replace function public.has_rejected(booking uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from booking_rejections r
    where r.booking_id = booking and r.driver_id = auth.uid());
$$;

create or replace function public.can_read_driver_location(driver uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from bookings b where b.driver_id = driver
    and b.farmer_id = auth.uid() and b.status not in ('delivered','cancelled'));
$$;

drop policy if exists "booking party profile" on profiles;
create policy "booking party profile" on profiles for select
  using (public.is_booking_party(profiles.id));

drop policy if exists "farmer reads assigned driver" on drivers;
create policy "farmer reads assigned driver" on drivers for select
  using (public.is_my_assigned_driver(drivers.id));

drop policy if exists "farmer reads assigned vehicle" on vehicles;
create policy "farmer reads assigned vehicle" on vehicles for select
  using (public.is_my_assigned_driver(vehicles.driver_id));

drop policy if exists "online drivers read open requests" on bookings;
create policy "online drivers read open requests" on bookings for select using (
  status = 'requested' and driver_id is null
  and public.is_online_driver()
  and not public.has_rejected(bookings.id));

drop policy if exists "driver accepts open request" on bookings;
create policy "driver accepts open request" on bookings for update
  using (status = 'requested' and driver_id is null and public.is_online_driver())
  with check (driver_id = auth.uid());

drop policy if exists "read location for active booking" on driver_locations;
create policy "read location for active booking" on driver_locations for select
  using (public.can_read_driver_location(driver_locations.driver_id));
