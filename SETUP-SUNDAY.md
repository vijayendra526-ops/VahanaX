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

## Step 5 — Test cheyandi (15 min)

1. Farmer app lo test number tho login → OTP → home ravali.
2. Supabase **Table Editor → profiles** lo mee row kanipinchali.
3. Oka booking create cheyandi → **bookings** table lo row ravali
   (status `requested`).
4. Driver app (vere terminal: `npm run driver`) lo login → online toggle
   ON cheyandi → **drivers** table lo `is_online = true` avvali.
5. Edaina error vasthe screenshot pampandi, nenu fix chestanu.
   Mock mode ki vellali ante `.env` lo `EXPO_PUBLIC_BACKEND_MODE=mock`
   petti Metro restart cheyandi.

**Inka TODO (Sunday taruvata):** driver request screen ni real incoming
requests ki connect cheyadam, live location tracking map meeda chupinchadam,
driver registration details save cheyadam. Code lo `TODO(Sunday)` ani
mark chesanu.

## Step 6 — Google Maps key (taruvata, 15 min)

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
