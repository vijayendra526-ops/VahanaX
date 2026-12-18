import { DEFAULT_RATE_CONFIG, DEMO_PLACES, estimateFare, placeDistanceKm, type Booking, type GoodsType, type Place, type ServiceType, type VehicleType, type WhenType } from "@vahanax/shared";

/**
 * Mock service layer shaped like the real API.
 * Swap these functions for Supabase calls later; screens do not change.
 * Demo OTP: 123456 (any 6 digits accepted). No real SMS is sent.
 */
const delay = (ms: number) => new Promise(r => setTimeout(r, ms));
let bookings: Booking[] = [];

export const mockApi = {
  async sendOtp(_phone: string) { await delay(400); return { ok: true }; },
  async verifyOtp(_phone: string, _otp: string) { await delay(400); return { ok: true, farmerId: "demo-farmer" }; },
  async searchPlaces(query: string): Promise<Place[]> {
    await delay(150);
    const q = query.trim().toLowerCase();
    return q ? DEMO_PLACES.filter(p => p.name.toLowerCase().includes(q)) : DEMO_PLACES;
  },
  async createBooking(input: { serviceType: ServiceType; pickup: Place; drop: Place; goodsType: GoodsType; weightKg: number; vehicleType: VehicleType; loadingHelp: boolean; paymentMethod: "cash"|"upi"; when: WhenType }): Promise<Booking> {
    await delay(300);
    const distanceKm = placeDistanceKm(input.pickup, input.drop);
    const booking: Booking = {
      id: "VX" + Date.now().toString().slice(-8), farmerId: "demo-farmer", ...input,
      fare: estimateFare(input.vehicleType, distanceKm, { loadingHelp: input.loadingHelp, discount: DEFAULT_RATE_CONFIG.launchDiscount }),
      status: "requested", createdAt: new Date().toISOString(),
    };
    bookings = [booking, ...bookings];
    return booking;
  },
  async listBookings(): Promise<Booking[]> { await delay(200); return bookings; },
  async cancelBooking(id: string) { bookings = bookings.map(b => b.id === id ? { ...b, status: "cancelled" as const } : b); return { ok: true }; },
};
export const DEMO_DRIVER = { name: "Suresh Kumar", vehicleNumber: "AP 39 TX 4821", rating: 4.8, trips: 320, etaMins: 12 };
export const TRIP_OTP = "4821";
