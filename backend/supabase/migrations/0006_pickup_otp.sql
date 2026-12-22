-- Pickup OTP shown to farmer, driver enters it to start trip.
alter table public.bookings add column if not exists pickup_otp text;
