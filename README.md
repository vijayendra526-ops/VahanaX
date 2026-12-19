# VahanaX

Farmer transport platform for **Krishna District, Andhra Pradesh** — separate
farmer and driver apps on one shared backend. UI is rebuilt screen-by-screen from the approved prototype's own spec
(colors, Manrope/Noto Sans Telugu type, spacing, copy, defaults and flow),
in VahanaX branding.

## Project structure

```
vahanax/
  apps/
    farmer/     Expo React Native app (TypeScript)
    driver/     Expo React Native app (TypeScript)
  packages/
    shared/     Types, pricing, vehicle/goods catalog, Telugu/English strings, theme
  backend/
    supabase/migrations/0001_init.sql   Database schema + RLS sketch
```

## Run it on your laptop

You need [Node.js 22.13+ or 24.3+](https://nodejs.org) and the **Expo Go** app on your phone.
Both apps target **Expo SDK 58** (`sdkVersion 58.0.0`), matching the current
Expo Go release — if Expo Go says the project is incompatible, update Expo Go
or check the SDK version in `apps/*/package.json`.

```bash
# open the extracted folder (the one containing package.json)
npm install
npm run farmer     # then scan the QR code with Expo Go
npm run driver     # in a second terminal, for the driver app
npm test           # pricing unit tests
```

No API keys are needed yet: both apps run on a mock service layer.
Backend scaffolding is ready (Supabase client + service layer in
`packages/shared/src/backend/`); adding keys to `apps/*/.env` switches to
real mode with no screen changes. See `SETUP-SUNDAY.md`.
Demo login: any valid-looking 10-digit number, then any 6-digit OTP (hint: 123456).
After `git pull`, run `npm install` again — font packages were added
(`expo-font`, Manrope, Noto Sans Telugu).

## What is real vs mock

| Area | Status |
|---|---|
| Screens & flow (splash → login → OTP → booking → tracking, driver registration/request/trip) | ✅ Rebuilt from approved prototype spec |
| Telugu / English full switching | ✅ Built |
| Pricing logic + approved rates | ✅ Built, unit-tested |
| Vehicle recommendation by weight | ✅ Built |
| OTP SMS | 🟡 Mock — needs Supabase Phone auth + SMS provider (Twilio/MSG91) |
| Booking/driver matching, live tracking | 🟡 Mock timers — schema + RLS ready in `backend/` |
| Maps | ✅ Real map (`react-native-maps` + free OpenStreetMap tiles, OSRM road route, Porter-style pins/route/bottom sheet). Google Maps later for Places/search quality; standalone Android build will need a Maps API key for the native base map |
| Payments | 🟡 Cash/UPI selector only — Razorpay later |
| Commission | ⚠️ Open decision — `rate_config.commission_percent` is NULL on purpose |

## Approved rates

Tractor trolley ₹650/hour · Goods auto ₹160 + ₹18/km · Mini truck ₹249 + ₹24/km ·
Pickup ₹300 + ₹28/km · Medium truck ₹625 + ₹35/km · Large truck ₹999 + ₹50/km

## Next steps (need Vijay's accounts/keys)

1. Create a Supabase project and run the migration (see `SETUP-SUNDAY.md`).
2. Pick an OTP/SMS provider and enable Supabase Phone auth.
3. Later: Google Maps API key for Places/search (map view already runs free on OpenStreetMap).
4. Decide the commission model with Sripavan, then set it in `rate_config`.
5. Razorpay account for UPI payments.
6. EAS Build for Play Store / App Store releases.
