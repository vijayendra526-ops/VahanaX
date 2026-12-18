-- VahanaX initial schema (Supabase / Postgres)
-- Run in Supabase SQL editor or via `supabase db push`. No keys live in this repo.
create extension if not exists pgcrypto;

create type user_role as enum ('farmer','driver','admin');
create type vehicle_type as enum ('tractor_trolley','goods_auto','mini_truck','pickup','medium_truck','large_truck');
create type booking_status as enum ('requested','accepted','arriving_pickup','loading','on_the_way','delivered','cancelled');

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role user_role not null,
  full_name text,
  phone text not null unique,
  language text not null default 'te' check (language in ('te','en')),
  created_at timestamptz not null default now()
);

create table drivers (
  id uuid primary key references profiles(id) on delete cascade,
  licence_number text,
  rating numeric(2,1) not null default 5.0,
  is_online boolean not null default false,
  is_verified boolean not null default false,
  created_at timestamptz not null default now()
);

create table vehicles (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references drivers(id) on delete cascade,
  type vehicle_type not null,
  registration_number text not null unique,
  capacity_kg int not null check (capacity_kg > 0),
  is_active boolean not null default true
);

create table rate_config (
  id int primary key default 1 check (id = 1),
  -- Commission decision is OPEN. Keep null until Vijay/Sripavan decide.
  commission_percent numeric(5,2),
  loading_help_fee int not null default 200,
  free_loading_mins int not null default 90,
  rates jsonb not null default '{
    "tractor_trolley": {"per_hour": 650},
    "goods_auto":  {"base": 160, "per_km": 18},
    "mini_truck":  {"base": 249, "per_km": 24},
    "pickup":      {"base": 300, "per_km": 28},
    "medium_truck":{"base": 625, "per_km": 35},
    "large_truck": {"base": 999, "per_km": 50}
  }'::jsonb,
  updated_at timestamptz not null default now()
);
insert into rate_config (id) values (1) on conflict do nothing;

create table bookings (
  id uuid primary key default gen_random_uuid(),
  farmer_id uuid not null references profiles(id),
  driver_id uuid references drivers(id),
  vehicle_id uuid references vehicles(id),
  service_type text not null check (service_type in ('within_district','outstation')),
  pickup_name text not null, pickup_lat double precision not null, pickup_lng double precision not null,
  drop_name text not null, drop_lat double precision not null, drop_lng double precision not null,
  goods_type text not null check (goods_type in ('paddy','vegetables','fruits','coconut','fertilizer','seeds','cotton','turmeric','other')),
  weight_kg int not null check (weight_kg > 0),
  vehicle_type vehicle_type not null,
  distance_km numeric(8,1) not null,
  base_fare int not null, distance_fare int not null,
  loading_help_fee int not null default 0, discount int not null default 0,
  total_fare int not null,
  payment_method text not null default 'cash' check (payment_method in ('cash','upi')),
  payment_status text not null default 'pending' check (payment_status in ('pending','paid','failed','refunded')),
  status booking_status not null default 'requested',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index bookings_status_idx on bookings(status);
create index bookings_farmer_idx on bookings(farmer_id, created_at desc);
create index bookings_driver_idx on bookings(driver_id, created_at desc);

create table driver_locations (
  driver_id uuid primary key references drivers(id) on delete cascade,
  latitude double precision not null, longitude double precision not null,
  heading double precision, updated_at timestamptz not null default now()
);

create table ratings (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings(id) on delete cascade,
  from_user uuid not null references profiles(id),
  to_user uuid not null references profiles(id),
  stars int not null check (stars between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  unique (booking_id, from_user)
);

-- Row Level Security (sketch: tighten before launch)
alter table profiles enable row level security;
alter table drivers enable row level security;
alter table vehicles enable row level security;
alter table bookings enable row level security;
alter table driver_locations enable row level security;
alter table ratings enable row level security;
alter table rate_config enable row level security;

create policy "own profile" on profiles for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "read rates" on rate_config for select using (true);
create policy "farmer own bookings" on bookings for select using (auth.uid() = farmer_id or auth.uid() = driver_id);
create policy "farmer creates booking" on bookings for insert with check (auth.uid() = farmer_id);
create policy "parties update booking" on bookings for update using (auth.uid() = farmer_id or auth.uid() = driver_id);
create policy "driver own row" on drivers for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "driver own vehicles" on vehicles for all using (auth.uid() = driver_id) with check (auth.uid() = driver_id);
create policy "driver own location" on driver_locations for all using (auth.uid() = driver_id) with check (auth.uid() = driver_id);
create policy "read location for active booking" on driver_locations for select using (
  exists (select 1 from bookings b where b.driver_id = driver_locations.driver_id
          and b.farmer_id = auth.uid() and b.status not in ('delivered','cancelled')));
create policy "own ratings" on ratings for all using (auth.uid() = from_user) with check (auth.uid() = from_user);
