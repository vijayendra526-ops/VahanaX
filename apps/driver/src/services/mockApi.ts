import { DEMO_PLACES, estimateFare, haversineKm, type Booking } from "@vahanax/shared";
/** Mock service layer shaped like the real API. Demo OTP: any 6 digits. */
const delay = (ms: number) => new Promise(r => setTimeout(r, ms));
export const mockApi = {
  async sendOtp(_phone: string) { await delay(400); return { ok: true }; },
  async verifyOtp(_phone: string, _otp: string) { await delay(400); return { ok: true, driverId: "demo-driver" }; },
  async setOnline(isOnline: boolean) { await delay(200); return { ok: true, isOnline }; },
  async incomingRequest(): Promise<Booking> {
    await delay(300);
    const pickup = DEMO_PLACES[2], drop = DEMO_PLACES[0];
    const distanceKm = haversineKm(pickup, drop);
    return { id: "VX1001", farmerId: "demo-farmer", serviceType: "within_district", pickup, drop,
      goodsType: "paddy", weightKg: 1200, vehicleType: "pickup",
      fare: estimateFare("pickup", distanceKm, { loadingHelp: true }), status: "requested",
      paymentMethod: "cash", createdAt: new Date().toISOString() };
  },
  async respondToRequest(_id: string, accept: boolean) { await delay(300); return { ok: true, accept }; },
  async updateTripStatus(_id: string, status: Booking["status"]) { await delay(200); return { ok: true, status }; },
  async earnings() { await delay(200); return { today: 1840, week: 9260, tripsToday: 4 }; },
};
