// VahanaX push sender (Supabase Edge Function, Deno).
//
// Deploy:  supabase functions deploy send-push
// Needs migration 0010_push_tokens.sql. SUPABASE_URL, SUPABASE_ANON_KEY and
// SUPABASE_SERVICE_ROLE_KEY are injected by Supabase automatically — the
// service-role key never ships in the apps.
//
// The apps call this after a booking event (fire-and-forget):
//   POST { bookingId, event }
//   new_request      farmer created a booking -> online, document-approved
//                    drivers (minus drivers who already rejected it)
//   driver_accepted  driver accepted          -> farmer
//   driver_arrived   driver reached pickup    -> farmer
//   trip_completed   trip delivered           -> farmer
//   driver_cancelled driver cancelled, re-opened -> farmer
//   farmer_cancelled farmer cancelled         -> driver
// new_request goes only to drivers whose vehicle type matches the booking.
//
// The caller's JWT is verified and must match the booking party allowed to
// fire that event, so a user cannot spam notifications for other bookings.
// Recipient tokens are read with the service role (RLS hides them from app
// users) and sent through the Expo push API. Dead tokens
// (DeviceNotRegistered) are deleted.
//
// Copy mirrors packages/shared/src/notifications.ts — keep the two in sync.

import { createClient } from "npm:@supabase/supabase-js@2";

type PushEvent = "new_request" | "driver_accepted" | "driver_arrived" | "trip_completed" | "driver_cancelled" | "farmer_cancelled";
const EVENTS: PushEvent[] = ["new_request", "driver_accepted", "driver_arrived", "trip_completed", "driver_cancelled", "farmer_cancelled"];
const CHANNEL_ID = "booking-updates"; // created by both apps on Android

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function copy(event: PushEvent, lang: string, pickup: string, drop: string, fare: number) {
  const route = pickup && drop ? `${pickup} → ${drop}` : "";
  const amount = fare != null ? `₹${fare}` : "";
  if (lang === "en") {
    switch (event) {
      case "new_request": return { title: "New booking request", body: [route, amount].filter(Boolean).join(" · ") || "Open VahanaX Driver to see the request." };
      case "driver_accepted": return { title: "Driver assigned", body: "Your driver accepted the booking and is on the way to pickup." };
      case "driver_arrived": return { title: "Driver reached pickup", body: "Please share the pickup OTP with your driver to start the trip." };
      case "trip_completed": return { title: "Trip completed", body: [route, amount].filter(Boolean).join(" · ") || "Your goods have been delivered." };
      case "driver_cancelled": return { title: "Driver cancelled", body: "We are finding another driver for your booking." };
      case "farmer_cancelled": return { title: "Booking cancelled", body: "The farmer cancelled this booking." };
    }
  }
  switch (event) {
    case "new_request": return { title: "కొత్త బుకింగ్ రిక్వెస్ట్", body: [route, amount].filter(Boolean).join(" · ") || "రిక్వెస్ట్ చూడటానికి VahanaX Driver తెరవండి." };
    case "driver_accepted": return { title: "డ్రైవర్ కేటాయించబడ్డాడు", body: "మీ డ్రైవర్ బుకింగ్ అంగీకరించి పికప్ వైపు వస్తున్నాడు." };
    case "driver_arrived": return { title: "డ్రైవర్ పికప్‌కు చేరుకున్నాడు", body: "ట్రిప్ మొదలుపెట్టడానికి పికప్ OTPని డ్రైవర్‌కు చెప్పండి." };
    case "trip_completed": return { title: "ట్రిప్ పూర్తయింది", body: [route, amount].filter(Boolean).join(" · ") || "మీ సరుకు చేరవేయబడింది." };
    case "driver_cancelled": return { title: "డ్రైవర్ రద్దు చేశాడు", body: "మీ బుకింగ్ కోసం మరో డ్రైవర్‌ను వెతుకుతున్నాం." };
    case "farmer_cancelled": return { title: "బుకింగ్ రద్దయింది", body: "రైతు ఈ బుకింగ్‌ను రద్దు చేశాడు." };
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  // Verify the caller is a signed-in app user.
  const authHeader = req.headers.get("Authorization") ?? "";
  const caller = createClient(url, anonKey, { global: { headers: { Authorization: authHeader } } });
  const { data: userData, error: userError } = await caller.auth.getUser();
  if (userError || !userData.user) return json({ error: "Not signed in" }, 401);
  const callerId = userData.user.id;

  let bookingId = "", event = "";
  try {
    const body = await req.json();
    bookingId = String(body.bookingId ?? "");
    event = String(body.event ?? "");
  } catch { /* handled below */ }
  if (!bookingId || !EVENTS.includes(event as PushEvent)) {
    return json({ error: "bookingId and a valid event are required" }, 400);
  }
  const pushEvent = event as PushEvent;

  const admin = createClient(url, serviceKey);
  let { data: booking, error: bookingError } = await admin.from("bookings")
    .select("id, farmer_id, driver_id, status, pickup_name, drop_name, total_fare, scheduled_at, vehicle_type, expires_at, cancelled_by_role")
    .eq("id", bookingId).maybeSingle();
  if (bookingError) {
    // Migration 0011 not run yet: retry without its columns.
    ({ data: booking, error: bookingError } = await admin.from("bookings")
      .select("id, farmer_id, driver_id, status, pickup_name, drop_name, total_fare, scheduled_at, vehicle_type")
      .eq("id", bookingId).maybeSingle());
  }
  if (bookingError || !booking) return json({ error: "Booking not found" }, 404);

  // Only the party who caused the event may fire it, and only in the
  // matching booking state.
  const allowed =
    (pushEvent === "new_request" && callerId === booking.farmer_id
      && booking.status === "requested" && !booking.driver_id)
    || (pushEvent === "driver_accepted" && callerId === booking.driver_id
      && ["accepted", "arriving_pickup"].includes(booking.status))
    || (pushEvent === "driver_arrived" && callerId === booking.driver_id
      && booking.status === "loading")
    || (pushEvent === "trip_completed" && callerId === booking.driver_id
      && booking.status === "delivered")
    // Driver cancelled: booking is re-opened; caller is in rejections.
    || (pushEvent === "driver_cancelled" && booking.status === "requested" && !booking.driver_id)
    || (pushEvent === "farmer_cancelled" && callerId === booking.farmer_id
      && booking.status === "cancelled" && Boolean(booking.driver_id));
  if (!allowed) return json({ error: "Event not allowed for this booking/caller" }, 403);
  if (pushEvent === "driver_cancelled") {
    const { data: rej } = await admin.from("booking_rejections")
      .select("driver_id").eq("booking_id", bookingId).eq("driver_id", callerId).maybeSingle();
    if (!rej) return json({ error: "Event not allowed for this booking/caller" }, 403);
  }
  // Expired requests must not ping drivers.
  if (pushEvent === "new_request" && booking.expires_at
    && new Date(booking.expires_at).getTime() <= Date.now()) {
    return json({ sent: 0, skipped: "request expired" });
  }

  // Scheduled bookings far in the future stay quiet; drivers see them in
  // the app once inside the 2-hour visibility window (no push yet then —
  // a scheduled reminder job can reuse this function later).
  if (pushEvent === "new_request" && booking.scheduled_at
    && new Date(booking.scheduled_at).getTime() > Date.now() + 2 * 60 * 60 * 1000) {
    return json({ sent: 0, skipped: "scheduled beyond 2h window" });
  }

  // Resolve recipient user ids + which app's tokens to use.
  let recipientIds: string[] = [];
  let recipientRole: "farmer" | "driver" = "farmer";
  if (pushEvent === "new_request") {
    recipientRole = "driver";
    // Online + documents approved (migration 0008 gating). If the documents
    // columns are missing (0008 not run), fall back to online-only.
    let drivers = await admin.from("drivers").select("id")
      .eq("is_online", true).eq("documents_status", "approved").limit(100);
    if (drivers.error) {
      drivers = await admin.from("drivers").select("id").eq("is_online", true).limit(100);
    }
    // Vehicle-type matching: only drivers registered with this type.
    const { data: vehicles } = await admin.from("vehicles").select("driver_id")
      .eq("type", booking.vehicle_type).eq("is_active", true).limit(200);
    const matchingIds = new Set((vehicles ?? []).map((v: { driver_id: string }) => v.driver_id));
    const { data: rejected } = await admin.from("booking_rejections")
      .select("driver_id").eq("booking_id", bookingId);
    const rejectedIds = new Set((rejected ?? []).map((r: { driver_id: string }) => r.driver_id));
    recipientIds = (drivers.data ?? [])
      .map((d: { id: string }) => d.id)
      .filter((id: string) => id !== callerId && !rejectedIds.has(id) && matchingIds.has(id));
  } else if (pushEvent === "farmer_cancelled") {
    recipientRole = "driver";
    recipientIds = booking.driver_id ? [booking.driver_id] : [];
  } else {
    recipientIds = [booking.farmer_id];
  }
  if (recipientIds.length === 0) return json({ sent: 0, skipped: "no recipients" });

  const { data: tokens, error: tokenError } = await admin.from("push_tokens")
    .select("token, language")
    .in("user_id", recipientIds).eq("role", recipientRole);
  if (tokenError) return json({ error: tokenError.message }, 500);
  if (!tokens || tokens.length === 0) return json({ sent: 0, skipped: "no push tokens" });

  const messages = tokens.map((t: { token: string; language: string }) => ({
    to: t.token,
    sound: "default",
    channelId: CHANNEL_ID,
    priority: "high",
    ...copy(pushEvent, t.language, booking.pickup_name, booking.drop_name, booking.total_fare),
    data: { event: pushEvent, bookingId },
  }));

  // Expo push API accepts up to 100 messages per request.
  let sent = 0;
  const deadTokens: string[] = [];
  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100);
    const res = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(chunk),
    });
    const payload = await res.json().catch(() => null);
    const tickets = Array.isArray(payload?.data) ? payload.data : [];
    tickets.forEach((ticket: { status?: string; details?: { error?: string } }, idx: number) => {
      if (ticket.status === "ok") sent += 1;
      else if (ticket.details?.error === "DeviceNotRegistered") deadTokens.push(chunk[idx].to);
    });
  }
  if (deadTokens.length > 0) {
    await admin.from("push_tokens").delete().in("token", deadTokens);
  }
  return json({ sent, removed: deadTokens.length });
});
