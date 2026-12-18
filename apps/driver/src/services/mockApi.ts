import { DEMO_PLACES, estimateFare, placeDistanceKm, type Booking } from "@vahanax/shared";

/**
 * Mock service layer shaped like the real API.
 * Demo OTP: 123456 (any 6 digits accepted). No real SMS is sent.
 * Demo request matches the prototype: Kaikalur -> Gudivada, paddy 1 tonne,
 * mini truck, loading help on, UPI. Trip fare ₹1,101 before launch discount.
 * Commission decision is still open (rate config commissionPercent = null);
 * the prototype demo copy shows 90%/10%, kept as demo display only.
 */
const delay = (ms: number) => new Promise(r => setTimeout(r, ms));

export const DEMO_REQUEST: Booking = (() => {
  const pickup = DEMO_PLACES[0], drop = DEMO_PLACES[1];
  return {
    id: "VX1001", farmerId: "demo-farmer", serviceType: "within_district",
    pickup, drop, goodsType: "paddy", weightKg: 1000, vehicleType: "mini_truck",
    fare: estimateFare("mini_truck", placeDistanceKm(pickup, drop), { loadingHelp: true }),
    status: "requested", paymentMethod: "upi", loadingHelp: true, when: "now",
    createdAt: new Date().toISOString(),
  };
})();

export const mockApi = {
  async sendOtp(_phone: string) { await delay(400); return { ok: true }; },
  async verifyOtp(_phone: string, _otp: string) { await delay(400); return { ok: true, driverId: "demo-driver" }; },
  async setOnline(isOnline: boolean) { await delay(200); return { ok: true, isOnline }; },
  async incomingRequest(): Promise<Booking> { await delay(300); return DEMO_REQUEST; },
  async respondToRequest(_id: string, accept: boolean) { await delay(300); return { ok: true, accept }; },
  async updateTripStatus(_id: string, status: Booking["status"]) { await delay(200); return { ok: true, status }; },
  async earnings() { await delay(200); return { today: 2840, week: 13260, tripsToday: 6 }; },
};
export const TRIP_OTP = "4821";
