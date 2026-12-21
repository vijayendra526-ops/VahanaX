-- VahanaX initial schema (Supabase / Postgres)
-- Sunday setup: paste this whole file into Supabase Dashboard -> SQL Editor
-- -> New query -> Run. Safe on a fresh project; re-running mostly no-ops
-- (tables/policies use IF NOT EXISTS / DROP POLICY IF EXISTS guards).
-- No keys live in this repo. Commission is NULL on purpose (open decision).
create extension if not exists pgcrypto;

do $$ begin
  create type user_role as enum ('farmer','driver','admin');
exception when duplicate_object then null; end $$;
do $$ begin
  create type vehicle_type as enum ('tractor_trolley','goods_auto','mini_truck','pickup','medium_truck','large_truck');
exception when duplicate_object then null; end $$;
do $$ begin
  create type booking_status as enum ('requested','accepted','arriving_pickup','loading','on_the_way','delivered','cancelled');
exception when duplicate_object then null; end $$;

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role user_role not null,
  full_name text,
  phone text not null unique,
  language text not null default 'te' check (language in ('te','en')),
  created_at timestamptz not null default now()
);

create table if not exists drivers (
  id uuid primary key references profiles(id) on delete cascade,
  licence_number text,
  rating numeric(2,1) not null default 5.0,
  is_online boolean not null default false,
  is_verified boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists vehicles (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references drivers(id) on delete cascade,
  type vehicle_type not null,
  registration_number text not null unique,
  capacity_kg int not null check (capacity_kg > 0),
  is_active boolean not null default true
);

-- Approved starter rates (2026-12-18, Sripavan approved Edith's picked prices).
-- Commission decision is OPEN: keep commission_percent NULL until decided.
create table if not exists rate_config (
  id int primary key default 1 check (id = 1),
  commission_percent numeric(5,2),
  loading_help_fee int not null default 300,
  free_loading_mins int not null default 30,
  launch_discount int not null default 100,
  rates jsonb not null default '{
    "tractor_trolley": {"base": 0,   "per_km": 0,  "per_hour": 650},
    "goods_auto":      {"base": 160, "per_km": 18},
    "mini_truck":      {"base": 249, "per_km": 24},
    "pickup":          {"base": 300, "per_km": 28},
    "medium_truck":    {"base": 625, "per_km": 35},
    "large_truck":     {"base": 999, "per_km": 50}
  }'::jsonb,
  updated_at timestamptz not null default now()
);
insert into rate_config (id, commission_percent, loading_help_fee, free_loading_mins, launch_discount)
values (1, null, 300, 30, 100)
on conflict (id) do nothing;

create table if not exists bookings (
  id uuid primary key default gen_random_uuid(),
  farmer_id uuid not null references profiles(id),
  driver_id uuid references drivers(id),
  vehicle_id uuid references vehicles(id),
  service_type text not null check (service_type in ('within_district','outstation')),
  pickup_place_id text, pickup_name text not null,
  pickup_lat double precision not null, pickup_lng double precision not null,
  drop_place_id text, drop_name text not null,
  drop_lat double precision not null, drop_lng double precision not null,
  -- Goods types exactly as in the approved prototype / shared catalog.
  goods_type text not null check (goods_type in
    ('paddy','maize','banana','coconut','chilli','vegetables','cotton','turmeric','seafood','other')),
  goods_detail text check (goods_detail is null or goods_detail in ('fish','prawns','crab','mixed')),
  weight_kg int not null check (weight_kg > 0),
  vehicle_type vehicle_type not null,
  distance_km numeric(8,1) not null,
  base_fare int not null, distance_fare int not null,
  loading_help_fee int not null default 0, discount int not null default 0,
  total_fare int not null,
  loading_help boolean not null default false,
  when_type text not null default 'now' check (when_type in ('now','today','tomorrow')),
  payment_method text not null default 'cash' check (payment_method in ('cash','upi')),
  payment_status text not null default 'pending' check (payment_status in ('pending','paid','failed','refunded')),
  status booking_status not null default 'requested',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists bookings_status_idx on bookings(status);
create index if not exists bookings_farmer_idx on bookings(farmer_id, created_at desc);
create index if not exists bookings_driver_idx on bookings(driver_id, created_at desc);
create index if not exists bookings_open_requests_idx
  on bookings(created_at) where status = 'requested' and driver_id is null;

-- Drivers who rejected a request, so it is not offered to them again.
create table if not exists booking_rejections (
  booking_id uuid not null references bookings(id) on delete cascade,
  driver_id uuid not null references drivers(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (booking_id, driver_id)
);

create table if not exists driver_locations (
  driver_id uuid primary key references drivers(id) on delete cascade,
  latitude double precision not null, longitude double precision not null,
  heading double precision, updated_at timestamptz not null default now()
);

create table if not exists ratings (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings(id) on delete cascade,
  from_user uuid not null references profiles(id),
  to_user uuid not null references profiles(id),
  stars int not null check (stars between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  unique (booking_id, from_user)
);

-- Keep bookings.updated_at fresh.
create or replace function set_updated_at() returns trigger as $$
begin new.updated_at = now(); return new; end;
$$ language plpgsql;
drop trigger if exists bookings_set_updated_at on bookings;
create trigger bookings_set_updated_at before update on bookings
  for each row execute function set_updated_at();

-- Row Level Security. The service_role key (server/admin only, never in the
-- apps) bypasses RLS; the apps use the anon key + the user's JWT.
alter table profiles enable row level security;
alter table drivers enable row level security;
alter table vehicles enable row level security;
alter table bookings enable row level security;
alter table booking_rejections enable row level security;
alter table driver_locations enable row level security;
alter table ratings enable row level security;
alter table rate_config enable row level security;

-- recurse. Security-definer helpers read those tables bypassing RLS, so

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

drop policy if exists "own profile" on profiles;
create policy "own profile" on profiles for all
  using (auth.uid() = id) with check (auth.uid() = id);
-- Booking parties can see each other's name/phone (farmer <-> assigned driver).
drop policy if exists "booking party profile" on profiles;
create policy "booking party profile" on profiles for select
  using (public.is_booking_party(profiles.id));

drop policy if exists "read rates" on rate_config;
create policy "read rates" on rate_config for select using (true);

drop policy if exists "driver own row" on drivers;
create policy "driver own row" on drivers for all
  using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists "farmer reads assigned driver" on drivers;
create policy "farmer reads assigned driver" on drivers for select
  using (public.is_my_assigned_driver(drivers.id));

drop policy if exists "driver own vehicles" on vehicles;
create policy "driver own vehicles" on vehicles for all
  using (auth.uid() = driver_id) with check (auth.uid() = driver_id);
drop policy if exists "farmer reads assigned vehicle" on vehicles;
create policy "farmer reads assigned vehicle" on vehicles for select
  using (public.is_my_assigned_driver(vehicles.driver_id));

drop policy if exists "farmer own bookings" on bookings;
drop policy if exists "parties read booking" on bookings;
create policy "parties read booking" on bookings for select
  using (auth.uid() = farmer_id or auth.uid() = driver_id);
-- Online drivers can see open (unassigned) requests to accept them.
-- TODO before launch: also match vehicle_type/capacity and distance.
drop policy if exists "online drivers read open requests" on bookings;
create policy "online drivers read open requests" on bookings for select using (
  status = 'requested' and driver_id is null
  and public.is_online_driver()
  and not public.has_rejected(bookings.id));
drop policy if exists "farmer creates booking" on bookings;
create policy "farmer creates booking" on bookings for insert
  with check (auth.uid() = farmer_id);
drop policy if exists "parties update booking" on bookings;
create policy "parties update booking" on bookings for update
  using (auth.uid() = farmer_id or auth.uid() = driver_id)
  with check (auth.uid() = farmer_id or auth.uid() = driver_id);
-- Race-safe accept: an online driver claims an open request as themselves.
drop policy if exists "driver accepts open request" on bookings;
create policy "driver accepts open request" on bookings for update
  using (status = 'requested' and driver_id is null and public.is_online_driver())
  with check (driver_id = auth.uid());

drop policy if exists "driver own rejections" on booking_rejections;
create policy "driver own rejections" on booking_rejections for all
  using (auth.uid() = driver_id) with check (auth.uid() = driver_id);

drop policy if exists "driver own location" on driver_locations;
create policy "driver own location" on driver_locations for all
  using (auth.uid() = driver_id) with check (auth.uid() = driver_id);
drop policy if exists "read location for active booking" on driver_locations;
create policy "read location for active booking" on driver_locations for select
  using (public.can_read_driver_location(driver_locations.driver_id));

drop policy if exists "own ratings" on ratings;
create policy "own ratings" on ratings for all
  using (auth.uid() = from_user) with check (auth.uid() = from_user);
drop policy if exists "read ratings about me" on ratings;
create policy "read ratings about me" on ratings for select
  using (auth.uid() = to_user);

-- Realtime: farmer watches booking status, driver watches new requests,
-- farmer watches driver location. (Dashboard -> Database -> Replication
-- shows the same toggles; this does it in SQL.)
do $$ begin
  alter publication supabase_realtime add table bookings;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table driver_locations;
exception when duplicate_object then null; end $$;

-- Table grants for the app roles (RLS policies above still restrict rows).
grant select, insert, update, delete on
  public.profiles, public.drivers, public.vehicles, public.bookings,
  public.booking_rejections, public.driver_locations, public.ratings
  to authenticated;
grant select on public.rate_config to anon, authenticated;
