-- Fix: permission denied for table profiles (and other tables).
-- RLS policies exist, but the authenticated role also needs table grants.
grant select, insert, update, delete on
  public.profiles, public.drivers, public.vehicles, public.bookings,
  public.booking_rejections, public.driver_locations, public.ratings
  to authenticated;
grant select on public.rate_config to anon, authenticated;
