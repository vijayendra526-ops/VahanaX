import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getServices } from "@vahanax/shared";

/**
 * Farmer app services. Mock mode by default (no env keys) - behaviour is
 * exactly the approved demo. When EXPO_PUBLIC_SUPABASE_URL +
 * EXPO_PUBLIC_SUPABASE_ANON_KEY are set in apps/farmer/.env, this becomes
 * the real Supabase implementation with no screen changes.
 * See SETUP-SUNDAY.md in the repo root.
 */
export const api = getServices("farmer", AsyncStorage);

/** Back-compat alias: existing screens import `mockApi`. */
export const mockApi = api;

// Demo-only display data (prototype). TODO(Sunday): replace with the assigned
// driver row from the booking subscription once matching is live.
export const DEMO_DRIVER = { name: "Suresh Kumar", vehicleNumber: "AP 39 TX 4821", rating: 4.8, trips: 320, etaMins: 12 };
export const TRIP_OTP = "4821";
