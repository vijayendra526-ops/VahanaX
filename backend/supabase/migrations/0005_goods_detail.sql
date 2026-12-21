-- Sea food sub-type (fish / prawns / crab / mixed) chosen on the farmer
-- goods screen. Run once in the Supabase SQL Editor on the live project;
-- until then sea food bookings will fail on insert (other goods unaffected),
-- so run this (with 0004) before a sea food booking test.
alter table public.bookings add column if not exists goods_detail text
  check (goods_detail is null or goods_detail in ('fish','prawns','crab','mixed'));
