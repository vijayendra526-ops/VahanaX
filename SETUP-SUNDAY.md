# VahanaX Backend Setup — Sunday Plan

Ippudu apps **mock mode** lo run avutunnayi (keys lekunda demo flow motham
pani chestundi). Sunday manam real backend connect cheddam. Code ready ga
undi: Supabase keys `.env` lo pedithe chalu, screens marchalsina pani ledu.

> **Keys eppudu chat lo paste cheyakandi.** Keys mee laptop `.env` file lone
> undali. `.env` git ki velladu (`.gitignore` lo undi).

---

## Step 0 — Laptop ready cheyandi (5 min)

```bash
git pull
npm install
npm run farmer   # QR scan chesi demo flow okasari chudandi
```

Pull aagithe: `git checkout -- package-lock.json` chesi malli `git pull`.

## Step 1 — Supabase project create cheyandi (10 min)

1. https://supabase.com ki velli GitHub tho sign up / login cheyandi.
2. **New project** → name: `vahanax` → region: **Mumbai (ap-south-1)** →
   database password strong ga petti safe ga save cheyandi (chat lo vaddu).
3. Project ready ayye varaku 1–2 minutes wait cheyandi.

## Step 2 — Database tables create cheyandi (5 min)

1. Supabase dashboard → **SQL Editor** → **New query**.
2. Repo lo `backend/supabase/migrations/0001_init.sql` file motham copy chesi
   paste cheyandi → **Run**.
3. **Table Editor** lo `profiles, drivers, vehicles, bookings,
   booking_rejections, driver_locations, ratings, rate_config` kanipinchali.
4. `rate_config` lo okka row untundi: approved prices, `commission_percent`
   **NULL** (commission decision inka open — Sripavan tho decide ayyaka
   akkada set cheddam, code lo hardcode cheyam).

## Step 3 — Phone OTP enable cheyandi (10 min)

1. Dashboard → **Authentication → Sign In / Providers → Phone** → enable.
2. **Sunday first test ki SMS provider avasaram ledu:** Phone settings lo
   **Test OTP numbers** add cheyandi (mee number + oka fixed OTP, ex: mee
   number ki `123456`). App lo aa number tho login ayithe SMS rakunda OTP
   pani chestundi. Real users ki matrame SMS provider kavali.
3. Real SMS ki rendu options:
   - **Twilio** — Supabase lo direct ga support undi, setup fast. India
     numbers ki SMS veltundi, per-SMS cost ekkuva. Trial account lo only
     verified numbers ke SMS vastundi.
   - **MSG91** — India ki cheap, kani Supabase lo direct option ledu;
     "Send SMS hook" (Edge Function) rayali. Plus India **DLT registration**
     (sender ID + template approval) ki konni rojulu padutundi.
   - **Suggestion:** Sunday test numbers tho start cheyandi, launch mundu
     MSG91 DLT process start cheyandi (cheap long-term), appati varaku
     avasaram ayithe Twilio.

## Step 4 — Keys .env lo pettandi (5 min)

1. Dashboard → **Project Settings → API** → **Project URL** mariyu
   **anon public** key copy cheyandi.
   - ⚠️ `service_role` key app lo **eppudu** pettakandi. Adi server kosame.
2. Repo lo rendu chotla `.env` create cheyandi (Expo prathi app folder
   nunchi `.env` chaduvutundi):

   `apps/farmer/.env` mariyu `apps/driver/.env` — renditilo same values:

   ```text
   EXPO_PUBLIC_SUPABASE_URL=https://mee-project.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=mee-anon-key
   ```

   (`.env.example` file copy chesi rename chesina saripothundi.)
3. Metro restart cheyandi cache clear chesi:

   ```bash
   npm run farmer -- --clear
   ```

## Step 5 — Real farmer → driver test (20 min)

Rendu **vere vere test numbers** vadandi (okati farmer, okati driver) —
Step 3 lo rendu numbers ni Test OTP numbers ga add cheyandi. Rendu phones
unte best; okka phone ayithe apps switch chestu test cheyandi (driver app
background lo unte request auto ga rakapovachu — app open chesi
new-request button tap chesthe vastundi).

1. **Driver first:** driver app (`npm run driver`) lo driver number tho
   login → OTP → registration screen complete chesi home ki vellandi →
   online toggle **ON** cheyandi. **drivers** table lo `is_online = true`
   avvali. Booking inka ledu kabatti "No booking requests yet" toast
   vastundi — adi correct ye, online lo ne undandi.
2. **Farmer booking:** farmer app (`npm run farmer`, vere terminal) lo
   farmer number tho login → OTP → home. **profiles** table lo rendu
   rows (farmer + driver) kanipinchali. Oka booking create cheyandi →
   **bookings** table lo row ravali (status `requested`), farmer app
   "Finding a driver…" screen lo wait chestundi (real driver accept
   chese varaku; 60 seconds ayithe "still finding" toast vastundi).
3. **Driver accept:** driver app lo request screen auto ga open avvali
   (farmer pettina route/goods/weight/fare tho). Rakapothe home lo
   new-request button tap cheyandi. **Accept** tap cheyandi →
   **bookings** status `accepted`, `driver_id` fill avvali → farmer app
   automatic ga "Driver found" (assigned) screen ki vellali.
4. **Trip complete varaku:** driver app lo "I have arrived at pickup"
   (status `loading`) → "Confirm OTP — Start trip" (status
   `on_the_way`) → trip screen lo fast-forward (status `delivered`).
   Prathi step ki **bookings** table lo status marutundo chudandi.
5. Optional: inko booking create chesi driver **Reject** chesthe farmer
   inka finding lone untadu; farmer **Cancel booking** chesthe status
   `cancelled` avvali.
6. Edaina error vasthe screenshot pampandi, nenu fix chestanu.
   Mock mode ki vellali ante `.env` lo `EXPO_PUBLIC_BACKEND_MODE=mock`
   petti Metro restart cheyandi. Mock mode lo flow motham demo ye
   (driver ki demo request, farmer ki 3.2 seconds lo driver found).

**Inka demo ga unnavi (honest ga):** farmer assigned/tracking screen lo
driver peru/vehicle/rating inka demo (Suresh Kumar, AP 39 TX 4821) —
real driver details save cheyadam inka TODO. Map, live tracking
progress, trip OTP (4821), earnings 90%/10% split, wallet/bookings list,
places list — ivi anni inka demo display ye. Real ga pani chesedi:
login/OTP, booking create, driver online, request accept/reject,
booking status changes, farmer ki driver-assigned avvadam.
**Sunday taruvata TODO:** driver registration details save cheyadam,
assigned driver real details chupinchadam, live location tracking map
meeda, Google Places.

## Step 6 — Maps: ippudu free OpenStreetMap, Google taruvata

Map view ippudu `react-native-maps` + OpenStreetMap tiles tho real map
chupistundi (Porter-style pins, route line, bottom sheet alage) — key
avasaram ledu, Expo Go lo pani chestundi. `git pull` taruvata
`npm install` cheyandi (kotha dependency vachindi).

Google Maps key (taruvata, Places/search quality kosam, 15 min):

1. https://console.cloud.google.com → new project `vahanax`.
2. **APIs & Services → Library**: Maps SDK for Android, Maps SDK for iOS,
   Places API, Directions API, Geocoding API enable cheyandi.
3. **Credentials → Create API key** → key ni restrict cheyandi
   (app restrictions + API restrictions).
4. Billing account link cheyalsi vastundi (free monthly credit untundi).
5. Key ni rendu `.env` files lo `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY=` ga
   pettandi. Note: real native map ki Expo Go saripodu, **development
   build** (EAS) kavali — adi next step.

## Step 7 — Razorpay (launch mundu)

1. https://razorpay.com account + KYC (PAN, bank account) complete cheyandi.
2. Mundu **test mode** keys tho start cheyandi.
3. ⚠️ Razorpay **secret key app lo pettakandi** — order create cheyadam
   Supabase Edge Function (server) lo jaragali. `bookings.payment_status`
   column ready ga undi webhook kosam.
4. Commission decide ayyaka driver payouts (Razorpay Route) plan cheddam.

---

### Gurthu pettukondi

- Keys chat lo / GitHub lo pettakandi. `.env` matrame.
- Commission inka decide kaledu — `rate_config.commission_percent` NULL.
- Edaina step lo aagithe screenshot pampandi, akkada nunchi continue cheddam.
