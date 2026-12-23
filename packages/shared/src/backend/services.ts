import type { SupabaseClient } from "@supabase/supabase-js";
import { DEMO_PLACES, VEHICLES } from "../catalog";
import { DEFAULT_RATE_CONFIG, estimateFare } from "../pricing";
import { placeDistanceKm } from "../catalog";
import { isRequestExpired, isRequestVisibleNow, requestExpiresAt } from "../schedule";
import {
  hasExpiredDocument,
  type Booking, type BookingStatus, type DocumentStatus, type DriverDocumentState,
  type DriverDocumentType, type DriverLocation, type GoodsType, type Language,
  type Place, type RateConfig, type SeafoodSubtype, type ServiceType,
  type VehicleType, type WhenType,
} from "../types";
import type { PushEvent } from "../notifications";
import { getBackendConfig, type BackendMode } from "./config";
import { getSupabaseClient, type SessionStorage } from "./supabaseClient";

/**
 * Service layer abstraction used by both apps' screens.
 *
 * - Mock mode (default, no env keys): identical behaviour to the approved
 *   demo — any 6-digit OTP, in-memory bookings, demo driver request.
 * - Supabase mode (EXPO_PUBLIC_SUPABASE_URL + ANON key set): real phone OTP,
 *   bookings table, realtime subscriptions, driver online/location.
 *
 * Screens only ever call this interface, so switching modes needs no UI work.
 * TODO(Sunday): after first real login, confirm profiles/drivers rows are
 * created (verifyOtp upserts them) and test one farmer booking end to end.
 */
export type AppRole = "farmer" | "driver";

export interface CreateBookingInput {
  serviceType: ServiceType;
  pickup: Place;
  drop: Place;
  goodsType: GoodsType;
  goodsDetail?: SeafoodSubtype;
  weightKg: number;
  vehicleType: VehicleType;
  loadingHelp: boolean;
  paymentMethod: "cash" | "upi";
  when: WhenType;
  scheduledAt?: string;
}

export interface AuthResult { ok: true; userId: string; farmerId: string; driverId: string }

/** Assigned driver's public identity (profiles + drivers + vehicles rows). */
export interface DriverIdentity {
  name: string | null; phone: string | null;
  vehicleType: VehicleType | null; vehicleNumber: string | null;
  rating: number | null;
}
/** Booking-party profile (farmer seen by driver / driver seen by farmer). */
export interface PartyProfile { name: string | null; phone: string | null }
export interface DriverRegistrationInput { name: string; vehicleType: VehicleType; vehicleNumber: string }
/** Restored driver session state: online flag, registration, active trip. */
export interface DriverState {
  isOnline: boolean;
  /** Document review state; null when migration 0008 is not run yet. */
  documents: DriverDocumentState | null;
  registrationComplete: boolean;
  rating: number | null;
  name: string | null;
  vehicleType: VehicleType | null;
  vehicleNumber: string | null;
  activeBooking: Booking | null;
}
export type Unsubscribe = () => void;

export interface VahanaXServices {
  readonly mode: BackendMode;
  // Auth
  sendOtp(phone: string): Promise<{ ok: true }>;
  verifyOtp(phone: string, otp: string): Promise<AuthResult>;
  signOut(): Promise<void>;
  hasSession(): Promise<boolean>;
  profile(): Promise<{ name: string | null; phone: string | null; rating?: number | null; ratingCount?: number }>;
  /** Live admin rates (rate_config); falls back to approved defaults. */
  rateConfig(): Promise<RateConfig>;
  /** Delete/anonymise own account, then sign out. */
  deleteAccount(): Promise<{ ok: true }>;
  /** Save farmer name (+ phone display) to profiles row. */
  saveProfile(input: { name: string; phone?: string }): Promise<{ ok: true }>;
  // Places (demo list until Google Places is wired)
  searchPlaces(query: string): Promise<Place[]>;
  // Farmer bookings
  createBooking(input: CreateBookingInput): Promise<Booking>;
  listBookings(): Promise<Booking[]>;
  /** Farmer cancel (before trip start); notifies the assigned driver. */
  cancelBooking(id: string, reason?: string): Promise<{ ok: true }>;
  /** Driver cancel after accept: booking re-opens to other matching drivers. */
  driverCancelBooking(id: string, reason?: string): Promise<{ ok: true }>;
  /** No driver in time: open request expires. expired=false if a driver
   *  accepted in the meantime. */
  expireBooking(id: string): Promise<{ ok: true; expired: boolean }>;
  /** Driver confirms cash/UPI fare received after delivery. */
  confirmPaymentReceived(id: string): Promise<{ ok: true }>;
  updateBookingStatus(id: string, status: BookingStatus): Promise<{ ok: true; status: BookingStatus }>;
  subscribeBooking(id: string, onChange: (b: Booking) => void): Unsubscribe;
  // Driver
  setOnline(isOnline: boolean): Promise<{ ok: true; isOnline: boolean }>;
  incomingRequest(): Promise<Booking | null>;
  subscribeIncomingRequests(onRequest: (b: Booking) => void): Unsubscribe;
  respondToRequest(id: string, accept: boolean): Promise<{ ok: true; accept: boolean }>;
  updateTripStatus(id: string, status: BookingStatus): Promise<{ ok: true; status: BookingStatus }>;
  updateDriverLocation(latitude: number, longitude: number, heading?: number): Promise<{ ok: true }>;
  /** One-time fetch of a driver's last known GPS position (null if none). */
  fetchDriverLocation(driverId: string): Promise<DriverLocation | null>;
  /** Live GPS updates for a driver: fires once with the current row (if
   *  any), then on every realtime change. Returns an unsubscribe fn. */
  subscribeDriverLocation(driverId: string, onChange: (loc: DriverLocation) => void): Unsubscribe;
  earnings(): Promise<{ today: number; week: number; tripsToday: number }>;
  /** Rate the other party (farmer->driver or driver->farmer); averages
   *  update via the ratings trigger (migration 0012). */
  rateBooking(bookingId: string, stars: number): Promise<{ ok: true }>;
  /** Assigned driver identity; RLS lets the farmer read it for their booking. */
  fetchDriverIdentity(driverId: string): Promise<DriverIdentity | null>;
  /** Other party's name/phone; RLS booking-party policy (after accept). */
  fetchPartyProfile(userId: string): Promise<PartyProfile | null>;
  /** Driver session restore + registration prefill/completeness. */
  driverState(): Promise<DriverState>;
  /** Persist driver name (profiles) + vehicle (vehicles). */
  saveDriverRegistration(input: DriverRegistrationInput): Promise<{ ok: true }>;
  /** RC/licence/insurance paths + review status (null before migration 0008). */
  driverDocuments(): Promise<DriverDocumentState | null>;
  /** Upload one document image; status moves to pending review. */
  uploadDriverDocument(type: DriverDocumentType, file: { uri: string; mimeType?: string | null; expiryDate?: string | null }): Promise<DriverDocumentState>;
  /** Save this device's Expo push token (push_tokens, migration 0010).
   *  Never throws: missing table/permission must not break the app. */
  registerPushToken(input: { token: string; platform?: string; language: Language }): Promise<{ ok: true }>;
  /** Remove this device's token (logout). Never throws. */
  unregisterPushToken(token: string): Promise<{ ok: true }>;
  /** Support ticket -> support_tickets (migration 0009); admin lists them. */
  createSupportTicket(input: { subject: string; message: string }): Promise<{ ok: true }>;
}

const delay = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

/** Accept 10-digit Indian numbers from the UI; Supabase wants E.164. */
export const toE164India = (phone: string): string => {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  return phone.startsWith("+") ? phone : `+${digits}`;
};

// ---------------------------------------------------------------- mock ----
export function createMockServices(role: AppRole): VahanaXServices {
  let bookings: Booking[] = [];
  let mockProfile: { name: string | null; phone: string | null } = { name: null, phone: null };
  const demoRequest = (): Booking => {
    const pickup = DEMO_PLACES[0], drop = DEMO_PLACES[1];
    return {
      id: "VX1001", farmerId: "demo-farmer", serviceType: "within_district",
      pickup, drop, goodsType: "paddy", weightKg: 1000, vehicleType: "mini_truck",
      fare: estimateFare("mini_truck", placeDistanceKm(pickup, drop), { loadingHelp: true }),
      status: "requested",
        pickupOtp: String(Math.floor(1000 + Math.random() * 9000)), paymentMethod: "upi", paymentStatus: "pending", loadingHelp: true, when: "now",
      createdAt: new Date().toISOString(),
    };
  };
  const setStatus = (id: string, status: BookingStatus) => {
    bookings = bookings.map(b => (b.id === id ? { ...b, status } : b));
  };
  return {
    mode: "mock",
    async sendOtp() { await delay(400); return { ok: true }; },
    async verifyOtp() {
      await delay(400);
      const id = role === "farmer" ? "demo-farmer" : "demo-driver";
      return { ok: true, userId: id, farmerId: "demo-farmer", driverId: "demo-driver" };
    },
    async signOut() { /* mock: nothing to clear */ },
    async hasSession() { return false; },
async profile() { return mockProfile; },
    async rateConfig() { return DEFAULT_RATE_CONFIG; },
    async deleteAccount() { mockProfile = { name: null, phone: null }; bookings = []; return { ok: true }; },
    async saveProfile(input) { await delay(200); mockProfile = { name: input.name.trim(), phone: input.phone ?? mockProfile.phone }; return { ok: true }; },
    async searchPlaces(query) {
      await delay(150);
      const q = query.trim().toLowerCase();
      return q ? DEMO_PLACES.filter(p => p.name.toLowerCase().includes(q)) : DEMO_PLACES;
    },
    async createBooking(input) {
      await delay(300);
      const distanceKm = placeDistanceKm(input.pickup, input.drop);
      const booking: Booking = {
        id: "VX" + Date.now().toString().slice(-8), farmerId: "demo-farmer", ...input,
        fare: estimateFare(input.vehicleType, distanceKm, {
          loadingHelp: input.loadingHelp, discount: DEFAULT_RATE_CONFIG.launchDiscount,
        }),
        status: "requested", paymentStatus: "pending",
        pickupOtp: String(Math.floor(1000 + Math.random() * 9000)), createdAt: new Date().toISOString(),
        expiresAt: requestExpiresAt({ createdAt: new Date().toISOString(), scheduledAt: input.scheduledAt }),
      };
      bookings = [booking, ...bookings];
      return booking;
    },
    async listBookings() { await delay(200); return bookings; },
    async cancelBooking(id, reason) {
      bookings = bookings.map(b => b.id === id ? { ...b, status: "cancelled" as BookingStatus, cancelledBy: "farmer" as const, cancelReason: reason } : b);
      return { ok: true };
    },
    async driverCancelBooking(id, reason) {
      bookings = bookings.map(b => b.id === id ? { ...b, status: "requested" as BookingStatus, driverId: undefined,
        pickupOtp: String(Math.floor(1000 + Math.random() * 9000)),
        expiresAt: requestExpiresAt({ createdAt: new Date().toISOString(), scheduledAt: b.scheduledAt }),
        cancelledBy: "driver" as const, cancelReason: reason } : b);
      return { ok: true };
    },
    async expireBooking(id) {
      let expired = false;
      bookings = bookings.map(b => { if (b.id === id && b.status === "requested") { expired = true; return { ...b, status: "expired" as BookingStatus }; } return b; });
      return { ok: true, expired };
    },
    async confirmPaymentReceived(id) {
      bookings = bookings.map(b => b.id === id ? { ...b, paymentStatus: "paid" as const } : b);
      return { ok: true };
    },
    async updateBookingStatus(id, status) { setStatus(id, status); return { ok: true, status }; },
    subscribeBooking() { return () => undefined; }, // mock timers in screens drive the demo
    async setOnline(isOnline) { await delay(200); return { ok: true, isOnline }; },
    async incomingRequest() { await delay(300); return demoRequest(); },
    subscribeIncomingRequests() { return () => undefined; },
    async respondToRequest(_id, accept) { await delay(300); return { ok: true, accept }; },
    async updateTripStatus(id, status) { await delay(200); setStatus(id, status); return { ok: true, status }; },
    async updateDriverLocation() { return { ok: true }; },
    async fetchDriverLocation() { return null; }, // mock: no real GPS
    subscribeDriverLocation() { return () => undefined; },
    async earnings() { await delay(200); return { today: 2840, week: 13260, tripsToday: 6 }; },
    async rateBooking() { await delay(150); return { ok: true }; },
    async fetchDriverIdentity() { return null; }, // mock screens keep demo identity
    async fetchPartyProfile() { return null; },
    async driverState() {
      // Mock: registration not complete, so the approved demo flow shows it.
      return { isOnline: false, documents: null, registrationComplete: false, rating: null, name: null, vehicleType: null, vehicleNumber: null, activeBooking: null };
    },
    async saveDriverRegistration() { await delay(200); return { ok: true }; },
    async driverDocuments() {
      // Mock demo driver is already verified; no gating in the demo flow.
      const doc = { path: "demo", status: "approved" as DocumentStatus };
      return { status: "approved", documents: { rc: doc, licence: doc, insurance: doc } };
    },
    async uploadDriverDocument() {
      await delay(300);
      const doc = { path: "demo", status: "pending" as DocumentStatus };
      return { status: "pending", documents: { rc: doc, licence: doc, insurance: doc } };
    },
    // Mock: no push backend; demo flow unchanged.
    async registerPushToken() { return { ok: true }; },
    async unregisterPushToken() { return { ok: true }; },
    // Mock: no backend; screen shows the sent toast as demo feedback.
    async createSupportTicket() { await delay(300); return { ok: true }; },
  };
}

// ------------------------------------------------------------ supabase ----
type Row = Record<string, any>;

const rowToPlace = (prefix: "pickup" | "drop", r: Row): Place => ({
  id: r[`${prefix}_place_id`] ?? r[`${prefix}_name`],
  name: r[`${prefix}_name`],
  noteEn: "", noteTe: "", x: 0, y: 0,
  latitude: r[`${prefix}_lat`], longitude: r[`${prefix}_lng`],
});

export function rowToDriverLocation(r: Row): DriverLocation {
  return {
    driverId: r.driver_id,
    latitude: Number(r.latitude), longitude: Number(r.longitude),
    heading: r.heading ?? null, updatedAt: r.updated_at,
  };
}

export function bookingRowToBooking(r: Row): Booking {
  return {
    id: r.id,
    farmerId: r.farmer_id,
    driverId: r.driver_id ?? undefined,
    serviceType: r.service_type,
    pickup: rowToPlace("pickup", r),
    drop: rowToPlace("drop", r),
    goodsType: r.goods_type,
    goodsDetail: r.goods_detail ?? undefined,
    weightKg: r.weight_kg,
    vehicleType: r.vehicle_type,
    fare: {
      baseFare: r.base_fare, distanceFare: r.distance_fare,
      loadingHelpFee: r.loading_help_fee, discount: r.discount,
      total: r.total_fare, distanceKm: Number(r.distance_km),
    },
    status: r.status,
    paymentMethod: r.payment_method,
    paymentStatus: r.payment_status ?? "pending",
    expiresAt: requestExpiresAt({ createdAt: r.created_at, updatedAt: r.updated_at, scheduledAt: r.scheduled_at, expiresAt: r.expires_at }),
    cancelledBy: r.cancelled_by_role ?? undefined,
    cancelReason: r.cancel_reason ?? undefined,
    loadingHelp: Boolean(r.loading_help),
    when: r.when_type ?? "now",
    createdAt: r.created_at,
    pickupOtp: r.pickup_otp ?? undefined,
    scheduledAt: r.scheduled_at ?? undefined,
  };
}

export function createSupabaseServices(client: SupabaseClient, role: AppRole): VahanaXServices {
  const requireUserId = async (): Promise<string> => {
    const { data, error } = await client.auth.getUser();
    if (error || !data.user) throw new Error("Not signed in. Please log in again.");
    return data.user.id;
  };
  const throwIf = (error: { message: string } | null) => {
    if (error) throw new Error(error.message);
  };

  // Driver documents (migration 0008). Columns may not exist until it is
  // run live; reads then return null so the app keeps working, and the
  // online gate only applies once the columns are there.
  const DOC_COLUMNS =
    "rc_document_path, licence_document_path, insurance_document_path, " +
    "rc_document_status, licence_document_status, insurance_document_status, documents_status";
  const DOC_COLUMNS_V2 = DOC_COLUMNS +
    ", rc_expiry_date, licence_expiry_date, insurance_expiry_date, documents_reject_reason";
  const rowToDocuments = (r: Row): DriverDocumentState => ({
    status: (r.documents_status as DocumentStatus) ?? "not_uploaded",
    rejectReason: r.documents_reject_reason ?? null,
    documents: {
      rc: { path: r.rc_document_path ?? null, status: (r.rc_document_status as DocumentStatus) ?? "not_uploaded", expiryDate: r.rc_expiry_date ?? null },
      licence: { path: r.licence_document_path ?? null, status: (r.licence_document_status as DocumentStatus) ?? "not_uploaded", expiryDate: r.licence_expiry_date ?? null },
      insurance: { path: r.insurance_document_path ?? null, status: (r.insurance_document_status as DocumentStatus) ?? "not_uploaded", expiryDate: r.insurance_expiry_date ?? null },
    },
  });
  const fetchDocuments = async (driverId: string): Promise<DriverDocumentState | null> => {
    let { data, error } = await client.from("drivers")
      .select(DOC_COLUMNS_V2).eq("id", driverId).maybeSingle();
    if (error) { // migration 0012 not run yet: pre-expiry columns
      ({ data, error } = await client.from("drivers")
        .select(DOC_COLUMNS).eq("id", driverId).maybeSingle());
    }
    if (error || !data) return null; // migration 0008 not run yet
    return rowToDocuments(data as Row);
  };

  /**
   * Fire-and-forget push trigger. The send-push Edge Function verifies the
   * caller, resolves recipients and calls the Expo push API; the client
   * never reads other users' tokens. A missing function/table (migration
   * 0010 / deploy pending) must never fail a booking action.
   */
  const notifyBookingEvent = (bookingId: string, event: PushEvent): void => {
    void client.functions.invoke("send-push", { body: { bookingId, event } })
      .catch(() => undefined);
  };

  /** Migration 0011 columns may not exist yet: retry once without them so
   *  cancel/expiry/payment keep working before it is run live. */
  const NEW_COLUMNS = /expires_at|cancelled_by_role|cancelled_at|cancel_reason|payment_received/;
  const updateWithFallback = async (
    full: Row, fallback: Row,
    guard: (q: any) => any,
  ): Promise<Row | null> => {
    let { data, error } = await guard(client.from("bookings").update(full)).select().maybeSingle();
    if (error && NEW_COLUMNS.test(error.message)) {
      ({ data, error } = await guard(client.from("bookings").update(fallback)).select().maybeSingle());
    }
    throwIf(error);
    return (data as Row) ?? null;
  };
  /** This driver's registered vehicle type (request matching). */
  const myVehicleType = async (driverId: string): Promise<VehicleType | null> => {
    const { data } = await client.from("vehicles").select("type")
      .eq("driver_id", driverId).eq("is_active", true).limit(1).maybeSingle();
    return (data?.type as VehicleType) ?? null;
  };

  // Admin rates (rate_config id=1, public read). Cached per session;
  // any failure keeps the approved defaults so booking never breaks.
  let cachedRates: RateConfig | null = null;
  const fetchRateConfig = async (): Promise<RateConfig> => {
    if (cachedRates) return cachedRates;
    try {
      const { data, error } = await client.from("rate_config").select("*").eq("id", 1).maybeSingle();
      if (error || !data) return DEFAULT_RATE_CONFIG;
      const r = data as Row;
      const vehicles = { ...DEFAULT_RATE_CONFIG.vehicles };
      for (const t of Object.keys(vehicles) as VehicleType[]) {
        const v = r.rates?.[t];
        if (v) vehicles[t] = {
          baseFare: Number(v.base ?? vehicles[t].baseFare),
          perKm: Number(v.per_km ?? vehicles[t].perKm),
          ...(v.per_hour != null ? { perHour: Number(v.per_hour) } : {}),
        };
      }
      cachedRates = {
        commissionPercent: r.commission_percent != null ? Number(r.commission_percent) : null,
        loadingHelpFee: Number(r.loading_help_fee ?? DEFAULT_RATE_CONFIG.loadingHelpFee),
        freeLoadingMins: Number(r.free_loading_mins ?? DEFAULT_RATE_CONFIG.freeLoadingMins),
        launchDiscount: Number(r.launch_discount ?? DEFAULT_RATE_CONFIG.launchDiscount),
        vehicles,
      };
      return cachedRates;
    } catch { return DEFAULT_RATE_CONFIG; }
  };

  const services: VahanaXServices = {
    mode: "supabase",
    async rateConfig() { return fetchRateConfig(); },
    async deleteAccount() {
      await requireUserId();
      const { error } = await client.rpc("delete_my_account");
      throwIf(error);
      await client.auth.signOut().catch(() => undefined);
      return { ok: true };
    },
    async sendOtp(phone) {
      const { error } = await client.auth.signInWithOtp({ phone: toE164India(phone) });
      throwIf(error);
      return { ok: true };
    },
    async verifyOtp(phone, otp) {
      const e164 = toE164India(phone);
      const { data, error } = await client.auth.verifyOtp({ phone: e164, token: otp, type: "sms" });
      throwIf(error);
      const userId = data.user?.id;
      if (!userId) throw new Error("OTP verified but no user returned.");
      // First-login profile bootstrap (RLS: own row only).
      const { error: profileError } = await client.from("profiles")
        .upsert({ id: userId, role, phone: e164 }, { onConflict: "id" });
      throwIf(profileError);
      if (role === "driver") {
        const { error: driverError } = await client.from("drivers")
          .upsert({ id: userId }, { onConflict: "id" });
        throwIf(driverError);
      }
      return { ok: true, userId, farmerId: userId, driverId: userId };
    },
    async signOut() { await client.auth.signOut(); },
    async hasSession() {
      const { data } = await client.auth.getSession();
      return Boolean(data.session);
    },
    async profile() {
      const { data } = await client.auth.getUser();
      const user = data.user;
      if (!user) return { name: null, phone: null };
      let { data: row, error } = await client.from("profiles")
        .select("full_name, phone, rating, rating_count").eq("id", user.id).maybeSingle();
      if (error) { // migration 0012 not run yet
        ({ data: row } = await client.from("profiles").select("full_name, phone").eq("id", user.id).maybeSingle());
      }
      const r = row as Row | null;
      return { name: r?.full_name ?? null, phone: r?.phone ?? user.phone ?? null,
        rating: r?.rating != null ? Number(r.rating) : null, ratingCount: r?.rating_count ?? 0 };
    },
    async saveProfile(input) {
      const userId = await requireUserId();
      const name = input.name.trim();
      if (!name) throw new Error("Name is required.");
      const { error } = await client.from("profiles")
        .upsert({ id: userId, role, full_name: name, ...(input.phone ? { phone: toE164India(input.phone) } : {}) }, { onConflict: "id" });
      throwIf(error);
      return { ok: true };
    },
    async searchPlaces(query) {
      // TODO(Sunday+): Google Places autocomplete with EXPO_PUBLIC_GOOGLE_MAPS_API_KEY.
      const q = query.trim().toLowerCase();
      return q ? DEMO_PLACES.filter(p => p.name.toLowerCase().includes(q)) : DEMO_PLACES;
    },
    async createBooking(input) {
      const farmerId = await requireUserId();
      const distanceKm = placeDistanceKm(input.pickup, input.drop);
      const rates = await fetchRateConfig();
      const fare = estimateFare(input.vehicleType, distanceKm, {
        loadingHelp: input.loadingHelp, discount: rates.launchDiscount, config: rates,
      });
      const payload: Row = {
        farmer_id: farmerId,
        service_type: input.serviceType,
        pickup_place_id: input.pickup.id, pickup_name: input.pickup.name,
        pickup_lat: input.pickup.latitude, pickup_lng: input.pickup.longitude,
        drop_place_id: input.drop.id, drop_name: input.drop.name,
        drop_lat: input.drop.latitude, drop_lng: input.drop.longitude,
        goods_type: input.goodsType,
        // Only sent for sea food so other bookings still work before migration 0005 is run.
        ...(input.goodsType === "seafood" && input.goodsDetail ? { goods_detail: input.goodsDetail } : {}),
        weight_kg: input.weightKg,
        vehicle_type: input.vehicleType, distance_km: distanceKm,
        base_fare: fare.baseFare, distance_fare: fare.distanceFare,
        loading_help_fee: fare.loadingHelpFee, discount: fare.discount,
        total_fare: fare.total, payment_method: input.paymentMethod,
        loading_help: input.loadingHelp, when_type: input.when,
        // Only sent when scheduling so book-now works before migration 0007.
        ...(input.when === "scheduled" && input.scheduledAt ? { scheduled_at: input.scheduledAt } : {}),
        status: "requested",
        pickup_otp: String(Math.floor(1000 + Math.random() * 9000)),
        expires_at: requestExpiresAt({ createdAt: new Date().toISOString(), scheduledAt: input.scheduledAt }),
      };
      let { data, error } = await client.from("bookings").insert(payload).select().single();
      if (error && NEW_COLUMNS.test(error.message)) {
        const { expires_at: _drop, ...rest } = payload;
        ({ data, error } = await client.from("bookings").insert(rest).select().single());
      }
      throwIf(error);
      const booking = bookingRowToBooking(data as Row);
      // Push online drivers, unless scheduled beyond the 2h window (they
      // would not see it in the app yet either).
      if (isRequestVisibleNow(booking.scheduledAt)) {
        notifyBookingEvent(booking.id, "new_request");
      }
      return booking;
    },
    async listBookings() {
      // RLS limits rows to bookings where the user is farmer or driver.
      const { data, error } = await client.from("bookings")
        .select("*").order("created_at", { ascending: false }).limit(50);
      throwIf(error);
      const list = (data as Row[]).map(bookingRowToBooking);
      if (role === "farmer") {
        // Clean up stale open requests so admin/drivers stop seeing them.
        for (const b of list) {
          if (b.status === "requested" && isRequestExpired(b)) {
            b.status = "expired";
            void services.expireBooking(b.id).catch(() => undefined);
          }
        }
      }
      return list;
    },
    async cancelBooking(id, reason) {
      const farmerId = await requireUserId();
      const row = await updateWithFallback(
        { status: "cancelled", cancelled_by_role: "farmer", cancelled_at: new Date().toISOString(), cancel_reason: reason ?? null },
        { status: "cancelled" },
        q => q.eq("id", id).eq("farmer_id", farmerId)
          .in("status", ["requested", "accepted", "arriving_pickup", "loading"]),
      );
      if (!row) throw new Error("This booking can no longer be cancelled.");
      if (row.driver_id) notifyBookingEvent(id, "farmer_cancelled");
      return { ok: true };
    },
    async driverCancelBooking(id, reason) {
      const driverId = await requireUserId();
      // Never offer it back to the cancelling driver.
      await client.from("booking_rejections")
        .upsert({ booking_id: id, driver_id: driverId }, { onConflict: "booking_id,driver_id" });
      const { data: current } = await client.from("bookings")
        .select("scheduled_at").eq("id", id).maybeSingle();
      const row = await updateWithFallback(
        { status: "requested", driver_id: null,
          pickup_otp: String(Math.floor(1000 + Math.random() * 9000)),
          // Fresh expiry window, atomically with the re-open.
          expires_at: requestExpiresAt({ createdAt: new Date().toISOString(), scheduledAt: current?.scheduled_at }),
          cancelled_by_role: "driver", cancelled_at: new Date().toISOString(), cancel_reason: reason ?? null },
        { status: "requested", driver_id: null,
          pickup_otp: String(Math.floor(1000 + Math.random() * 9000)) },
        q => q.eq("id", id).eq("driver_id", driverId)
          .in("status", ["accepted", "arriving_pickup", "loading"]),
      );
      if (!row) throw new Error("This trip can no longer be cancelled.");
      notifyBookingEvent(id, "driver_cancelled");
      if (isRequestVisibleNow(row.scheduled_at)) notifyBookingEvent(id, "new_request");
      return { ok: true };
    },
    async expireBooking(id) {
      const farmerId = await requireUserId();
      const { data, error } = await client.from("bookings")
        .update({ status: "expired" }).eq("id", id).eq("farmer_id", farmerId)
        .eq("status", "requested").select().maybeSingle();
      // Enum value arrives with migration 0011; before that the request is
      // still hidden from drivers by the expiry filter.
      if (error) return { ok: true, expired: true };
      return { ok: true, expired: Boolean(data) };
    },
    async confirmPaymentReceived(id) {
      const driverId = await requireUserId();
      const row = await updateWithFallback(
        { payment_status: "paid", payment_received_at: new Date().toISOString(), payment_received_by: driverId },
        { payment_status: "paid" },
        q => q.eq("id", id).eq("driver_id", driverId).eq("status", "delivered"),
      );
      if (!row) throw new Error("Payment can be confirmed after delivery.");
      return { ok: true };
    },
    async updateBookingStatus(id, status) {
      const { error } = await client.from("bookings").update({ status }).eq("id", id);
      throwIf(error);
      // Farmer push: driver reached pickup / trip completed. (Accept is
      // notified in respondToRequest; other transitions stay silent.)
      if (status === "loading") notifyBookingEvent(id, "driver_arrived");
      else if (status === "delivered") notifyBookingEvent(id, "trip_completed");
      return { ok: true, status };
    },
    subscribeBooking(id, onChange) {
      const channel = client.channel(`booking:${id}`)
        .on("postgres_changes",
          { event: "UPDATE", schema: "public", table: "bookings", filter: `id=eq.${id}` },
          payload => onChange(bookingRowToBooking(payload.new as Row)))
        .subscribe();
      return () => { void client.removeChannel(channel); };
    },
    async setOnline(isOnline) {
      const driverId = await requireUserId();
      if (isOnline) {
        // Review gating: no rides until documents are approved. The DB
        // trigger + is_online_driver() enforce the same server-side.
        const docs = await fetchDocuments(driverId);
        if (docs && docs.status !== "approved") {
          throw new Error("DOCUMENTS_NOT_APPROVED");
        }
        if (hasExpiredDocument(docs)) throw new Error("DOCUMENT_EXPIRED");
      }
      const { error } = await client.from("drivers")
        .upsert({ id: driverId, is_online: isOnline }, { onConflict: "id" });
      throwIf(error);
      return { ok: true, isOnline };
    },
    async incomingRequest() {
      // Only requests matching this driver's registered vehicle type,
      // still inside their expiry + scheduled-visibility windows.
      const driverId = await requireUserId();
      const vehicleType = await myVehicleType(driverId);
      if (!vehicleType) return null;
      const { data, error } = await client.from("bookings").select("*")
        .eq("status", "requested").is("driver_id", null).eq("vehicle_type", vehicleType)
        .order("created_at", { ascending: true }).limit(20);
      throwIf(error);
      const visible = ((data ?? []) as Row[])
        .map(bookingRowToBooking)
        .find(b => isRequestVisibleNow(b.scheduledAt) && !isRequestExpired(b));
      return visible ?? null;
    },
    subscribeIncomingRequests(onRequest) {
      let vehicleType: VehicleType | null = null;
      void requireUserId().then(myVehicleType).then(v => { vehicleType = v; }).catch(() => undefined);
      const handle = (row: Row) => {
        const b = bookingRowToBooking(row);
        if (b.status !== "requested" || b.driverId) return;
        if (vehicleType && b.vehicleType !== vehicleType) return;
        if (!vehicleType) {
          // Vehicle type not loaded yet: verify before showing.
          void services.incomingRequest().then(found => { if (found) onRequest(found); }).catch(() => undefined);
          return;
        }
        if (isRequestVisibleNow(b.scheduledAt) && !isRequestExpired(b)) onRequest(b);
      };
      const channel = client.channel("incoming-requests")
        .on("postgres_changes",
          { event: "INSERT", schema: "public", table: "bookings", filter: "status=eq.requested" },
          payload => handle(payload.new as Row))
        // Driver-cancel re-open arrives as an UPDATE back to requested.
        .on("postgres_changes",
          { event: "UPDATE", schema: "public", table: "bookings", filter: "status=eq.requested" },
          payload => handle(payload.new as Row))
        .subscribe();
      return () => { void client.removeChannel(channel); };
    },
    async respondToRequest(id, accept) {
      const driverId = await requireUserId();
      if (!accept) {
        const { error } = await client.from("booking_rejections")
          .upsert({ booking_id: id, driver_id: driverId }, { onConflict: "booking_id,driver_id" });
        throwIf(error);
        return { ok: true, accept };
      }
      const vehicleType = await myVehicleType(driverId);
      if (!vehicleType) throw new Error("Register your vehicle first.");
      const { data: open } = await client.from("bookings").select("*").eq("id", id).maybeSingle();
      if (!open || open.status !== "requested" || open.driver_id) {
        throw new Error("This request was already taken by another driver.");
      }
      if (open.vehicle_type !== vehicleType) throw new Error("This request is for a different vehicle type.");
      if (isRequestExpired(bookingRowToBooking(open as Row))) {
        throw new Error("This request has expired.");
      }
      // Race-safe accept: only succeeds while still unassigned, unexpired
      // and matching this driver's vehicle type.
      const { data, error } = await client.from("bookings")
        .update({ driver_id: driverId, status: "accepted" })
        .eq("id", id).is("driver_id", null).eq("status", "requested")
        .eq("vehicle_type", vehicleType)
        .select().maybeSingle();
      throwIf(error);
      if (!data) throw new Error("This request was already taken by another driver.");
      notifyBookingEvent(id, "driver_accepted");
      return { ok: true, accept };
    },
    async updateTripStatus(id, status) {
      return services.updateBookingStatus(id, status);
    },
    async updateDriverLocation(latitude, longitude, heading) {
      const driverId = await requireUserId();
      const { error } = await client.from("driver_locations").upsert(
        { driver_id: driverId, latitude, longitude, heading: heading ?? null, updated_at: new Date().toISOString() },
        { onConflict: "driver_id" });
      throwIf(error);
      return { ok: true };
    },
    async fetchDriverLocation(driverId) {
      const { data, error } = await client.from("driver_locations")
        .select("*").eq("driver_id", driverId).maybeSingle();
      throwIf(error);
      return data ? rowToDriverLocation(data as Row) : null;
    },
    subscribeDriverLocation(driverId, onChange) {
      let live = true;
      // One-time fetch first so the marker shows immediately, then realtime.
      services.fetchDriverLocation(driverId)
        .then(loc => { if (live && loc) onChange(loc); })
        .catch(() => undefined); // RLS/transient: realtime may still deliver
      const channel = client.channel(`driver-location:${driverId}`)
        .on("postgres_changes",
          { event: "*", schema: "public", table: "driver_locations", filter: `driver_id=eq.${driverId}` },
          payload => { if (payload.new) onChange(rowToDriverLocation(payload.new as Row)); })
        .subscribe();
      return () => { live = false; void client.removeChannel(channel); };
    },
    async earnings() {
      const driverId = await requireUserId();
      const startOfToday = new Date(); startOfToday.setHours(0, 0, 0, 0);
      const startOfWeek = new Date(startOfToday); startOfWeek.setDate(startOfWeek.getDate() - 6);
      const { data, error } = await client.from("bookings")
        .select("total_fare, created_at")
        .eq("driver_id", driverId).eq("status", "delivered")
        .gte("created_at", startOfWeek.toISOString());
      throwIf(error);
      // Gross fares: commission_percent is still NULL (open decision).
      let today = 0, week = 0, tripsToday = 0;
      for (const r of data as Row[]) {
        week += r.total_fare;
        if (new Date(r.created_at) >= startOfToday) { today += r.total_fare; tripsToday += 1; }
      }
      return { today, week, tripsToday };
    },
    async rateBooking(bookingId, stars) {
      const fromUser = await requireUserId();
      const { data: booking, error: bookingError } = await client.from("bookings")
        .select("farmer_id, driver_id").eq("id", bookingId).maybeSingle();
      throwIf(bookingError);
      if (!booking?.driver_id) throw new Error("No driver assigned to this booking yet.");
      // Farmer rates driver; driver rates farmer. Average updates by trigger.
      const toUser = fromUser === booking.farmer_id ? booking.driver_id : booking.farmer_id;
      const { error } = await client.from("ratings").upsert(
        { booking_id: bookingId, from_user: fromUser, to_user: toUser, stars },
        { onConflict: "booking_id,from_user" });
      throwIf(error);
      return { ok: true };
    },
    async fetchDriverIdentity(driverId) {
      const [profile, driver, vehicle] = await Promise.all([
        client.from("profiles").select("full_name, phone").eq("id", driverId).maybeSingle(),
        client.from("drivers").select("rating").eq("id", driverId).maybeSingle(),
        client.from("vehicles").select("type, registration_number")
          .eq("driver_id", driverId).eq("is_active", true).limit(1).maybeSingle(),
      ]);
      if (!profile.data && !driver.data && !vehicle.data) return null;
      return {
        name: profile.data?.full_name ?? null,
        phone: profile.data?.phone ?? null,
        vehicleType: (vehicle.data?.type as VehicleType) ?? null,
        vehicleNumber: vehicle.data?.registration_number ?? null,
        rating: driver.data?.rating != null ? Number(driver.data.rating) : null,
      };
    },
    async fetchPartyProfile(userId) {
      const { data, error } = await client.from("profiles")
        .select("full_name, phone").eq("id", userId).maybeSingle();
      throwIf(error);
      return data ? { name: data.full_name ?? null, phone: data.phone ?? null } : null;
    },
    async driverState() {
      const driverId = await requireUserId();
      const [profile, driver, vehicle, active, documents] = await Promise.all([
        client.from("profiles").select("full_name").eq("id", driverId).maybeSingle(),
        client.from("drivers").select("is_online, rating").eq("id", driverId).maybeSingle(),
        client.from("vehicles").select("type, registration_number")
          .eq("driver_id", driverId).eq("is_active", true).limit(1).maybeSingle(),
        client.from("bookings").select("*").eq("driver_id", driverId)
          .in("status", ["accepted", "arriving_pickup", "loading", "on_the_way"])
          .order("created_at", { ascending: false }).limit(1).maybeSingle(),
        fetchDocuments(driverId),
      ]);
      const name = profile.data?.full_name ?? null;
      const vehicleNumber = vehicle.data?.registration_number ?? null;
      return {
        isOnline: Boolean(driver.data?.is_online) && (!documents || documents.status === "approved")
          && !hasExpiredDocument(documents),
        documents,
        rating: driver.data?.rating != null ? Number(driver.data.rating) : null,
        registrationComplete: Boolean(name?.trim() && vehicleNumber?.trim()),
        name,
        vehicleType: (vehicle.data?.type as VehicleType) ?? null,
        vehicleNumber,
        activeBooking: active.data ? bookingRowToBooking(active.data as Row) : null,
      };
    },
    async saveDriverRegistration(input) {
      const driverId = await requireUserId();
      const name = input.name.trim();
      const vehicleNumber = input.vehicleNumber.trim().toUpperCase();
      if (!name || !vehicleNumber) throw new Error("Name and vehicle number are required.");
      const { error: profileError } = await client.from("profiles")
        .update({ full_name: name }).eq("id", driverId);
      throwIf(profileError);
      const { error: driverError } = await client.from("drivers")
        .upsert({ id: driverId }, { onConflict: "id" });
      throwIf(driverError);
      const capacityKg = VEHICLES.find(v => v.type === input.vehicleType)?.capacityKg ?? 1000;
      const { data: existing, error: existingError } = await client.from("vehicles")
        .select("id").eq("driver_id", driverId).limit(1).maybeSingle();
      throwIf(existingError);
      const row = {
        driver_id: driverId, type: input.vehicleType,
        registration_number: vehicleNumber, capacity_kg: capacityKg, is_active: true,
      };
      const { error: vehicleError } = existing
        ? await client.from("vehicles").update(row).eq("id", existing.id)
        : await client.from("vehicles").insert(row);
      throwIf(vehicleError);
      return { ok: true };
    },
    async driverDocuments() {
      const driverId = await requireUserId();
      return fetchDocuments(driverId);
    },
    async uploadDriverDocument(type, file) {
      const driverId = await requireUserId();
      const ext = (file.mimeType?.split("/")[1] || "jpg").replace("jpeg", "jpg");
      const path = `${driverId}/${type}-${Date.now()}.${ext}`;
      // React Native fetch reads the picked file URI into bytes.
      const bytes = await (await fetch(file.uri)).arrayBuffer();
      const { error: uploadError } = await client.storage
        .from("driver-documents")
        .upload(path, bytes, { contentType: file.mimeType || "image/jpeg", upsert: false });
      throwIf(uploadError);
      const before = await fetchDocuments(driverId);
      const allUploaded = (["rc", "licence", "insurance"] as DriverDocumentType[])
        .every(t => t === type || before?.documents[t].path);
      const baseUpdate: Row = {
        [`${type}_document_path`]: path,
        [`${type}_document_status`]: "pending",
        // Overall: pending review once all three are in; re-upload after
        // approval/rejection also goes back to pending.
        documents_status: allUploaded ? "pending" : (before?.status === "approved" ? "pending" : before?.status ?? "not_uploaded"),
        is_online: false,
      };
      let { data, error } = await client.from("drivers").update({
        ...baseUpdate,
        ...(file.expiryDate ? { [`${type}_expiry_date`]: file.expiryDate } : {}),
        documents_reject_reason: null,
      }).eq("id", driverId).select(DOC_COLUMNS_V2).single();
      if (error && /expiry_date|reject_reason/.test(error.message)) {
        // Migration 0012 not run yet.
        ({ data, error } = await client.from("drivers").update(baseUpdate)
          .eq("id", driverId).select(DOC_COLUMNS).single());
      }
      if (error) {
        // Do not leave an orphaned file the profile does not point at.
        await client.storage.from("driver-documents").remove([path]).catch(() => undefined);
        throw new Error(error.message);
      }
      return rowToDocuments(data as Row);
    },
    async registerPushToken(input) {
      try {
        const userId = await requireUserId();
        const { error } = await client.from("push_tokens").upsert({
          user_id: userId, role, token: input.token,
          platform: input.platform ?? null, language: input.language,
          last_seen_at: new Date().toISOString(),
        }, { onConflict: "token" });
        // Migration 0010 not run yet: warn once, keep the app working.
        if (error) console.warn("[VahanaX] push token not saved:", error.message);
      } catch { /* signed out / offline: next login retries */ }
      return { ok: true };
    },
    async unregisterPushToken(token) {
      try {
        const userId = await requireUserId();
        await client.from("push_tokens").delete()
          .eq("token", token).eq("user_id", userId);
      } catch { /* logout must proceed regardless */ }
      return { ok: true };
    },
    async createSupportTicket(input) {
      const userId = await requireUserId();
      const subject = input.subject.trim();
      const message = input.message.trim();
      if (!subject || !message) throw new Error("Subject and message are required.");
      // RLS "own support tickets": user_id must be the signed-in user.
      const { error } = await client.from("support_tickets")
        .insert({ user_id: userId, subject, message });
      throwIf(error);
      return { ok: true };
    },
  };
  return services;
}

/**
 * Pick mock or Supabase based on env. Safe to call at module load in the
 * apps: with no keys it returns mock services and never touches the network.
 */
export function getServices(role: AppRole, storage?: SessionStorage): VahanaXServices {
  const { mode } = getBackendConfig();
  if (mode === "supabase") {
    const client = getSupabaseClient(storage);
    if (client) return createSupabaseServices(client, role);
  }
  return createMockServices(role);
}
