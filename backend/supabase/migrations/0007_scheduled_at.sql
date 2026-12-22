-- Scheduled booking + any-goods types, added 2026-12-22.
-- Run once in Supabase SQL Editor on the live project.
-- Until then: book-now bookings work; scheduled bookings and the new
-- goods types (household/shop_goods/construction/furniture) will fail.
alter table public.bookings add column if not exists scheduled_at timestamptz;
alter table public.bookings drop constraint if exists bookings_goods_type_check;
alter table public.bookings add constraint bookings_goods_type_check
  check (goods_type in
    ('paddy','maize','banana','coconut','chilli','vegetables','cotton','turmeric','seafood','household','shop_goods','construction','furniture','other'));
alter table public.bookings drop constraint if exists bookings_when_type_check;
alter table public.bookings add constraint bookings_when_type_check
  check (when_type in ('now','today','tomorrow','scheduled'));
