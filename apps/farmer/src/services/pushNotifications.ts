import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { PUSH_CHANNEL_ID, type Language, type PushEvent } from "@vahanax/shared";
import { api } from "./mockApi";

/**
 * Push registration (real mode only — mock demo is untouched).
 *
 * Remote push needs a development/production build with an EAS projectId
 * (app.json -> expo.extra.eas.projectId, set by `eas init`); Expo Go on
 * Android cannot receive remote pushes. Until then every step here fails
 * soft: no crash, no blocked login, booking flow unchanged.
 *
 * Events: driver new booking request; farmer driver accepted / arrived /
 * completed. Sending happens in the Supabase `send-push` Edge Function,
 * triggered from the shared service layer after each booking change.
 */
const TOKEN_KEY = "vahanax-push-token";
let handlerSet = false;

function ensureForegroundHandler() {
  if (handlerSet) return;
  handlerSet = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/** Ask permission, fetch the Expo token and save it to Supabase.
 *  Returns the token, or null when push is unavailable (mock, simulator,
 *  permission denied, no EAS projectId yet). Safe to call on every login. */
export async function registerForPushNotifications(language: Language): Promise<string | null> {
  if (api.mode !== "supabase") return null;
  try {
    ensureForegroundHandler();
    if (!Device.isDevice) return null; // push needs a physical phone
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(PUSH_CHANNEL_ID, {
        name: "Booking updates",
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#0B2A5B",
      });
    }
    const existing = await Notifications.getPermissionsAsync();
    const status = existing.status === "granted"
      ? existing.status
      : (await Notifications.requestPermissionsAsync()).status;
    if (status !== "granted") return null;

    const projectId =
      (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)?.projectId
      ?? Constants.easConfig?.projectId;
    if (!projectId) {
      console.warn("[VahanaX] No EAS projectId yet (run `eas init`); push token skipped.");
      return null;
    }
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await api.registerPushToken({ token, platform: Platform.OS, language });
    await AsyncStorage.setItem(TOKEN_KEY, token).catch(() => undefined);
    return token;
  } catch (e) {
    console.warn("[VahanaX] Push registration skipped:", e instanceof Error ? e.message : e);
    return null;
  }
}

/** Logout: stop pushes to this device for the signed-out account. */
export async function unregisterPushNotifications(): Promise<void> {
  try {
    const token = await AsyncStorage.getItem(TOKEN_KEY);
    if (token) await api.unregisterPushToken(token);
    await AsyncStorage.removeItem(TOKEN_KEY);
  } catch { /* logout proceeds regardless */ }
}

/** Notification tap -> let the app route (bookings / request screen). */
export function addPushTapListener(
  onTap: (data: { event?: PushEvent; bookingId?: string }) => void,
): () => void {
  if (api.mode !== "supabase") return () => undefined;
  ensureForegroundHandler();
  const sub = Notifications.addNotificationResponseReceivedListener(response => {
    const data = response.notification.request.content.data as
      { event?: PushEvent; bookingId?: string } | undefined;
    onTap(data ?? {});
  });
  return () => sub.remove();
}
