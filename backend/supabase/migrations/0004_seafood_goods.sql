-- Sea food (fish/prawns) goods type, added 2026-12-21.
-- Run once in Supabase SQL Editor on the live project: bookings with
-- goods_type='seafood' are rejected until this constraint is widened.
alter table public.bookings drop constraint if exists bookings_goods_type_check;
alter table public.bookings add constraint bookings_goods_type_check
  check (goods_type in
    ('paddy','maize','banana','coconut','chilli','vegetables','cotton','turmeric','seafood','other'));
