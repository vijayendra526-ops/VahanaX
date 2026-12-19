import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { DEMO_PLACES, estimateFare, getServices, placeDistanceKm, type Booking } from "@vahanax/shared";

/**
 * Driver app services. Mock mode by default (no env keys) - behaviour is
 * exactly the approved demo. When EXPO_PUBLIC_SUPABASE_URL +
 * EXPO_PUBLIC_SUPABASE_ANON_KEY are set in apps/driver/.env, this becomes
 * the real Supabase implementation with no screen changes.
 * See SETUP-SUNDAY.md in the repo root.
 *
 * Commission decision is still open (rate config commissionPercent = null);
 * the prototype demo copy shows 90%/10%, kept as demo display only.
 */
export const api = getServices("driver", AsyncStorage);

/** Back-compat alias: existing screens import `mockApi`. */
export const mockApi = api;

/**
 * Demo request matches the prototype: Kaikalur -> Gudivada, paddy 1 tonne,
 * mini truck, loading help on, UPI. Trip fare Rs.1,101 before launch discount.
 * Mock mode only: in supabase mode App.tsx replaces this with the real
 * farmer booking from api.incomingRequest() / api.subscribeIncomingRequests().
 */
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

export const TRIP_OTP = "4821";
