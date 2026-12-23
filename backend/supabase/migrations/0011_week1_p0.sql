-- Week-1 P0 fixes: farmer/driver cancel, no-driver expiry,
-- vehicle-type matching, payment-received confirm.
-- Run once in Supabase Dashboard -> SQL Editor (after 0010). Safe to re-run.
-- NOTE: 'expired' is only added to the enum here, never used in this file
-- (Postgres cannot use a new enum value in the same transaction).

alter type public.booking_status add value if not exists 'expired';

alter table public.bookings
  add column if not exists expires_at timestamptz,
  add column if not exists cancelled_by_role text
    check (cancelled_by_role is null or cancelled_by_role in ('farmer','driver','admin')),
  add column if not exists cancelled_at timestamptz,
  add column if not exists cancel_reason text check (cancel_reason is null or length(cancel_reason) <= 200),
  add column if not exists payment_received_at timestamptz,
  add column if not exists payment_received_by uuid references public.profiles(id);

-- Backfill open requests: book-now = updated_at + 5 min (a driver-cancel
-- re-open bumps updated_at), scheduled = pickup + 30 min grace.
update public.bookings
set expires_at = case
  when scheduled_at is not null then scheduled_at + interval '30 minutes'
  else updated_at + interval '5 minutes'
end
where status = 'requested' and expires_at is null;

create index if not exists bookings_open_expiry_idx
  on public.bookings(expires_at) where status = 'requested' and driver_id is null;

-- Exact vehicle-type match for the signed-in driver.
create or replace function public.has_matching_vehicle(v public.vehicle_type)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.vehicles veh
    where veh.driver_id = auth.uid() and veh.is_active and veh.type = v);
$$;

-- Open requests: online + approved (is_online_driver, 0008), matching
-- vehicle only, not rejected, not expired.
drop policy if exists "online drivers read open requests" on public.bookings;
create policy "online drivers read open requests" on public.bookings for select using (
  status = 'requested' and driver_id is null
  and public.is_online_driver()
  and public.has_matching_vehicle(bookings.vehicle_type)
  and not public.has_rejected(bookings.id)
  and coalesce(bookings.expires_at,
        case when bookings.scheduled_at is not null
             then bookings.scheduled_at + interval '30 minutes'
             else bookings.updated_at + interval '5 minutes' end) > now());

drop policy if exists "driver accepts open request" on public.bookings;
create policy "driver accepts open request" on public.bookings for update
  using (status = 'requested' and driver_id is null
    and public.is_online_driver()
    and public.has_matching_vehicle(bookings.vehicle_type)
    and not public.has_rejected(bookings.id)
    and coalesce(bookings.expires_at,
          case when bookings.scheduled_at is not null
               then bookings.scheduled_at + interval '30 minutes'
               else bookings.updated_at + interval '5 minutes' end) > now())
  with check (driver_id = auth.uid());

-- Transition guard: only the right party may cancel / re-open / expire /
-- confirm payment, and never after the trip has started. Admins (0009)
-- and the service role (auth.uid() null) bypass.
create or replace function public.guard_booking_transition()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  actor uuid := auth.uid();
begin
  if actor is null or public.is_admin() then
    return new;
  end if;

  -- Payment confirm: assigned driver, after delivery, pending -> paid.
  if new.payment_status is distinct from old.payment_status
     or new.payment_received_at is distinct from old.payment_received_at then
    if not (actor = old.driver_id and old.status = 'delivered'
            and new.payment_status = 'paid') then
      raise exception 'Payment can only be confirmed by the driver after delivery';
    end if;
  end if;

  if new.status is not distinct from old.status then
    return new;
  end if;

  -- Farmer cancel before trip start.
  if new.status = 'cancelled' and actor = old.farmer_id
     and old.status in ('requested','accepted','arriving_pickup','loading') then
    return new;
  end if;
  -- Driver cancel: re-open to other drivers (driver cleared).
  if new.status = 'requested' and new.driver_id is null
     and actor = old.driver_id
     and old.status in ('accepted','arriving_pickup','loading') then
    return new;
  end if;
  -- No-driver expiry by the farmer once the deadline has passed.
  -- (status compared as text: 'expired' was added in this migration)
  if new.status::text = 'expired' and actor = old.farmer_id
     and old.status = 'requested'
     and coalesce(old.expires_at,
           case when old.scheduled_at is not null
                then old.scheduled_at + interval '30 minutes'
                else old.updated_at + interval '5 minutes' end) <= now() then
    return new;
  end if;
  -- Accept + driver trip progression.
  if actor = new.driver_id and (
       (old.status = 'requested' and new.status = 'accepted')
       or (old.status in ('accepted','arriving_pickup','loading','on_the_way')
           and new.status in ('arriving_pickup','loading','on_the_way','delivered'))
     ) then
    return new;
  end if;

  raise exception 'Booking status change not allowed: % -> %', old.status, new.status;
end;
$$;
drop trigger if exists bookings_guard_transition on public.bookings;
create trigger bookings_guard_transition
  before update on public.bookings
  for each row execute function public.guard_booking_transition();
