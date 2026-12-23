import type { Language } from "./types";

/**
 * Push-notification events + copy, shared by both apps and mirrored by the
 * Supabase Edge Function (backend/supabase/functions/send-push), which is
 * the only place that reads other users' push tokens and calls the Expo
 * push API. Clients only trigger an event for a booking they are part of;
 * they never see anyone else's token.
 */
export type PushEvent =
  /** New booking request -> online, document-approved drivers. */
  | "new_request"
  /** Driver accepted -> farmer. */
  | "driver_accepted"
  /** Driver reached pickup (status loading) -> farmer. */
  | "driver_arrived"
  /** Trip delivered -> farmer. */
  | "trip_completed"
  /** Driver cancelled; booking re-opened -> farmer. */
  | "driver_cancelled"
  /** Farmer cancelled after accept -> driver. */
  | "farmer_cancelled";

export interface PushCopy { title: string; body: string }

/** Android notification channel both apps create; keep in sync with the
 *  channelId the Edge Function sends. */
export const PUSH_CHANNEL_ID = "booking-updates";

/**
 * Notification text per recipient language (push_tokens.language).
 * `pickup`/`drop` are place names; `fare` is the total fare in rupees.
 * English mode is fully English; Telugu mode is Telugu script.
 */
export function pushCopy(
  event: PushEvent,
  lang: Language,
  ctx: { pickup?: string; drop?: string; fare?: number } = {},
): PushCopy {
  const route = ctx.pickup && ctx.drop ? `${ctx.pickup} → ${ctx.drop}` : "";
  const fare = ctx.fare != null ? `₹${ctx.fare}` : "";
  if (lang === "en") {
    switch (event) {
      case "new_request":
        return { title: "New booking request", body: [route, fare].filter(Boolean).join(" · ") || "Open VahanaX Driver to see the request." };
      case "driver_accepted":
        return { title: "Driver assigned", body: "Your driver accepted the booking and is on the way to pickup." };
      case "driver_arrived":
        return { title: "Driver reached pickup", body: "Please share the pickup OTP with your driver to start the trip." };
      case "trip_completed":
        return { title: "Trip completed", body: [route, fare].filter(Boolean).join(" · ") || "Your goods have been delivered." };
      case "driver_cancelled":
        return { title: "Driver cancelled", body: "We are finding another driver for your booking." };
      case "farmer_cancelled":
        return { title: "Booking cancelled", body: "The farmer cancelled this booking." };
    }
  }
  switch (event) {
    case "new_request":
      return { title: "కొత్త బుకింగ్ రిక్వెస్ట్", body: [route, fare].filter(Boolean).join(" · ") || "రిక్వెస్ట్ చూడటానికి VahanaX Driver తెరవండి." };
    case "driver_accepted":
      return { title: "డ్రైవర్ కేటాయించబడ్డాడు", body: "మీ డ్రైవర్ బుకింగ్ అంగీకరించి పికప్ వైపు వస్తున్నాడు." };
    case "driver_arrived":
      return { title: "డ్రైవర్ పికప్‌కు చేరుకున్నాడు", body: "ట్రిప్ మొదలుపెట్టడానికి పికప్ OTPని డ్రైవర్‌కు చెప్పండి." };
    case "trip_completed":
      return { title: "ట్రిప్ పూర్తయింది", body: [route, fare].filter(Boolean).join(" · ") || "మీ సరుకు చేరవేయబడింది." };
    case "driver_cancelled":
      return { title: "డ్రైవర్ రద్దు చేశాడు", body: "మీ బుకింగ్ కోసం మరో డ్రైవర్‌ను వెతుకుతున్నాం." };
    case "farmer_cancelled":
      return { title: "బుకింగ్ రద్దయింది", body: "రైతు ఈ బుకింగ్‌ను రద్దు చేశాడు." };
  }
}
