import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, useWindowDimensions } from "react-native";
import { StatusBar } from "expo-status-bar";
import * as Location from "expo-location";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFonts } from "expo-font";
import { Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold } from "@expo-google-fonts/manrope";
import { NotoSansTelugu_500Medium, NotoSansTelugu_600SemiBold, NotoSansTelugu_700Bold, NotoSansTelugu_800ExtraBold } from "@expo-google-fonts/noto-sans-telugu";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { colors, type Booking, type BookingStatus, type Language } from "@vahanax/shared";
import { BottomNav, LangContext, ToastProvider, useLang, useT, useToast } from "./components/ui";
import { LoginScreen, OtpScreen, SplashScreen } from "./screens/AuthScreens";
import { DriverAccountScreen, DriverCompleteScreen, DriverHomeScreen, DriverTripScreen, EarningsScreen, PickupScreen, RegistrationScreen, RequestScreen } from "./screens/DriverScreens";
import { DEMO_REQUEST, api, mockApi } from "./services/mockApi";
import { addPushTapListener, registerForPushNotifications, unregisterPushNotifications } from "./services/pushNotifications";

type Screen = "splash" | "login" | "otp" | "registration" | "home" | "request" | "pickup" | "trip" | "complete" | "earnings" | "account";
const TAB_SCREENS: Screen[] = ["home", "earnings", "account"];

export default function App() {
  const [lang, setLangState] = useState<Language>("te");
  // Language persists across restarts (AsyncStorage, per app install).
  useEffect(() => {
    AsyncStorage.getItem("vahanax-language")
      .then(v => { if (v === "en" || v === "te") setLangState(v); })
      .catch(() => undefined);
  }, []);
  const setLang = useCallback((l: Language) => {
    setLangState(l);
    void AsyncStorage.setItem("vahanax-language", l).catch(() => undefined);
  }, []);
  const [fontsLoaded] = useFonts({
    Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold,
    NotoSansTelugu_500Medium, NotoSansTelugu_600SemiBold, NotoSansTelugu_700Bold, NotoSansTelugu_800ExtraBold,
  });
  if (!fontsLoaded) return <View style={{ flex: 1, backgroundColor: colors.deepNavy }} />;
  return (
    <LangContext.Provider value={{ lang, setLang }}>
      <ToastProvider>
        <DriverApp />
      </ToastProvider>
    </LangContext.Provider>
  );
}

function DriverApp() {
  const { width } = useWindowDimensions();
  const tr = useT(); const toast = useToast(); const { lang } = useLang();
  const [screen, setScreen] = useState<Screen>("splash");
  const [phone, setPhone] = useState("");
  const [online, setOnlineState] = useState(false);
  // Current request shown on request/pickup/trip/complete. Mock mode always
  // keeps DEMO_REQUEST (approved demo); supabase mode replaces it with the
  // real farmer booking fetched/subscribed below.
  const [request, setRequest] = useState<Booking>(DEMO_REQUEST);
  // Remount key so a failed "delivered" update can be retried from the trip
  // screen (progress restarts; driver fast-forwards again). Mock never bumps.
  const [tripKey, setTripKey] = useState(0);
  const go = useCallback((s: Screen) => setScreen(s), []);
  const screenRef = useRef(screen); screenRef.current = screen;
  const busyRef = useRef(false);
  const supabase = api.mode === "supabase";

  const showRequest = useCallback((b: Booking) => { setRequest(b); go("request"); }, [go]);

  // Supabase: while online, a new farmer booking opens the request screen
  // (from a tab screen only — never hijack an in-progress request/trip).
  useEffect(() => {
    if (!supabase || !online) return;
    return api.subscribeIncomingRequests(b => {
      if (TAB_SCREENS.includes(screenRef.current)) showRequest(b);
    });
  }, [supabase, online, showRequest]);

  // Re-check every 60s while online: scheduled bookings entering the 2h
  // visibility window (and any missed realtime insert) pop up on their own.
  useEffect(() => {
    if (!supabase || !online) return;
    const id = setInterval(() => {
      if (!TAB_SCREENS.includes(screenRef.current)) return;
      api.incomingRequest()
        .then(b => { if (b && TAB_SCREENS.includes(screenRef.current)) showRequest(b); })
        .catch(() => undefined);
    }, 60000);
    return () => clearInterval(id);
  }, [supabase, online, showRequest]);

  // Live location: while online (real mode), publish GPS to
  // driver_locations so the farmer can watch the vehicle move. Stops on
  // offline/logout/unmount. Permission denied -> toast once, stay online
  // for requests, never crash.
  const locToastShown = useRef(false);
  useEffect(() => {
    if (!supabase || !online) return;
    let sub: Location.LocationSubscription | null = null;
    let cancelled = false;
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") {
          if (!locToastShown.current) { locToastShown.current = true; toast(tr("locationDenied")); }
          return;
        }
        const watch = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.Balanced, timeInterval: 5000, distanceInterval: 25 },
          pos => {
            void api.updateDriverLocation(
              pos.coords.latitude, pos.coords.longitude,
              pos.coords.heading != null && pos.coords.heading >= 0 ? pos.coords.heading : undefined,
            ).catch(() => undefined); // transient network: next fix retries
          },
        );
        if (cancelled) watch.remove(); else sub = watch;
      } catch {
        if (!locToastShown.current) { locToastShown.current = true; toast(tr("locationDenied")); }
      }
    })();
    return () => { cancelled = true; sub?.remove(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase, online]);

  /** Fetch the oldest open request. Returns true if one was shown. */
  const fetchRequest = async (): Promise<boolean> => {
    const incoming = await api.incomingRequest();
    if (!incoming) return false;
    showRequest(incoming);
    return true;
  };

  const setOnline = async (v: boolean): Promise<boolean> => {
    if (!supabase) {
      // Mock: exactly the approved demo behaviour.
      setOnlineState(v); mockApi.setOnline(v);
      toast(v ? tr("onlineToast") : tr("offlineToast"));
      return true;
    }
    try {
      // Await first: RLS only lets online drivers see open requests.
      await api.setOnline(v);
    } catch (e) {
      // Documents not approved yet: clear message, stay offline.
      toast(e instanceof Error && e.message === "DOCUMENT_EXPIRED" ? tr("docExpiredGateBody")
        : e instanceof Error && e.message === "DOCUMENTS_NOT_APPROVED"
        ? tr("docGateBody") : tr("actionFailedToast"));
      return false;
    }
    setOnlineState(v);
    if (!v) { toast(tr("offlineToast")); return true; }
    try {
      if (!(await fetchRequest())) toast(tr("noRequestsYet"));
    } catch {
      toast(tr("actionFailedToast"));
    }
    return true;
  };

  /** New-request CTA on driver home. */
  const openRequest = async () => {
    if (!supabase) { go("request"); return; } // mock: DEMO_REQUEST, as before
    if (busyRef.current) return;
    busyRef.current = true;
    try {
      if (!(await fetchRequest())) toast(tr("noRequestsYet")); // stay on home
    } catch {
      toast(tr("actionFailedToast")); // stay on home
    } finally {
      busyRef.current = false;
    }
  };

  // Push: tapping a new-request notification opens that request (when
  // online and not mid-trip); otherwise it just lands on home.
  useEffect(() => addPushTapListener(data => {
    if (data.event !== "new_request" || !online) { if (TAB_SCREENS.includes(screenRef.current)) go("home"); return; }
    if (!TAB_SCREENS.includes(screenRef.current)) return;
    api.incomingRequest()
      .then(b => { if (b && TAB_SCREENS.includes(screenRef.current)) showRequest(b); else go("home"); })
      .catch(() => go("home"));
  }), [online, go, showRequest]);

  const respond = async (accept: boolean): Promise<boolean> => {
    if (!supabase) {
      mockApi.respondToRequest(request.id, accept);
      go(accept ? "pickup" : "home");
      return true;
    }
    if (busyRef.current) return false;
    busyRef.current = true;
    try {
      await api.respondToRequest(request.id, accept);
      if (accept) {
        setRequest({ ...request, status: "accepted" });
        go("pickup");
      } else {
        setRequest(DEMO_REQUEST);
        go("home");
      }
      return true;
    } catch (e) {
      toast(e instanceof Error ? e.message : tr("actionFailedToast")); // stay on the request screen
      return false;
    } finally {
      busyRef.current = false;
    }
  };

  /** Trip status transitions (supabase only; mock screens drive themselves). */
  const advanceTrip = async (status: BookingStatus, next: Screen): Promise<boolean> => {
    if (!supabase) { go(next); return true; }
    try {
      await api.updateTripStatus(request.id, status);
      setRequest({ ...request, status });
      go(next);
      return true;
    } catch {
      toast(tr("actionFailedToast")); // stay on the current screen
      return false;
    }
  };
  const arrivedAtPickup = async (): Promise<boolean> => {
    if (!supabase) return true;
    try {
      await api.updateTripStatus(request.id, "loading");
      setRequest({ ...request, status: "loading" });
      return true;
    } catch {
      toast(tr("actionFailedToast"));
      return false;
    }
  };
  const cancelTrip = async (reason?: string) => {
    if (!supabase) { go("home"); return; }
    try {
      await api.driverCancelBooking(request.id, reason);
      toast(tr("tripCancelledToast"));
      setRequest(DEMO_REQUEST);
      go("home");
    } catch {
      toast(tr("actionFailedToast"));
    }
  };
  // Farmer cancels while driver is heading to pickup / on trip: tell the
  // driver and return home instead of leaving a dead trip on screen.
  useEffect(() => {
    if (!supabase || (screen !== "pickup" && screen !== "trip")) return;
    const check = (b: Booking) => {
      if (b.id !== request.id) return;
      if (b.status === "cancelled") {
        toast(tr("farmerCancelledToast"));
        setRequest(DEMO_REQUEST);
        go("home");
      }
    };
    const unsubscribe = api.subscribeBooking(request.id, check);
    const poll = setInterval(() => {
      api.listBookings().then(list => { const b = list.find(x => x.id === request.id); if (b) check(b); }).catch(() => undefined);
    }, 8000);
    return () => { unsubscribe(); clearInterval(poll); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase, screen, request.id]);
  const completeTrip = async () => {
    if (!(await advanceTrip("delivered", "complete"))) setTripKey(k => k + 1);
  };

  /**
   * Session restore (splash with saved session, or fresh OTP login):
   * restore online state, resume an active booking on the right screen,
   * skip registration when already complete.
   */
  const enterApp = async () => {
    if (!supabase) { go("home"); return; }
    void registerForPushNotifications(lang);
    try {
      const state = await api.driverState();
      setOnlineState(state.isOnline);
      if (state.activeBooking) {
        setRequest(state.activeBooking);
        go(state.activeBooking.status === "on_the_way" ? "trip" : "pickup");
        return;
      }
      go(state.registrationComplete ? "home" : "registration");
    } catch {
      go("home");
    }
  };
  const bg = screen === "splash" ? colors.deepNavy
    : screen === "login" ? colors.loginBg
    : screen === "otp" ? "#fff"
    : colors.scrollBg;
  const showTabs = TAB_SCREENS.includes(screen);

  // Responsive: phone design stays as approved; on tablet/large screens
  // the app column is capped and centred instead of stretching.
  return (
    <View style={{ flex: 1, backgroundColor: bg, alignItems: "center" }}>
    <SafeAreaView style={{ flex: 1, width: Math.min(width, 640), backgroundColor: bg }} edges={["top", "left", "right"]}>
      <StatusBar style={screen === "splash" ? "light" : "dark"} />
      {screen === "splash" && <SplashScreen onDone={async () => {
        if (await api.hasSession().catch(() => false)) await enterApp();
        else go("login");
      }} />}
      {screen === "login" && <LoginScreen driver onOtpSent={p => { setPhone(p); go("otp"); }} />}
      {screen === "otp" && <OtpScreen phone={phone} onBack={() => go("login")}
        onVerified={async () => { if (supabase) await enterApp(); else go("registration"); }} />}
      {screen === "registration" && <RegistrationScreen onDone={() => go("home")} />}
      {screen === "home" && <DriverHomeScreen online={online} setOnline={setOnline} onNewRequest={openRequest} />}
      {screen === "request" && <RequestScreen request={request}
        onAccept={() => respond(true)}
        onReject={() => respond(false)} />}
      {screen === "pickup" && <PickupScreen request={request} onArrived={arrivedAtPickup}
        onCancelTrip={cancelTrip}
        onStartTrip={() => advanceTrip("on_the_way", "trip")} />}
      {screen === "trip" && <DriverTripScreen key={tripKey} request={request} onComplete={completeTrip} />}
      {screen === "complete" && <DriverCompleteScreen request={request} go={go} />}
      {screen === "earnings" && <EarningsScreen />}
      {screen === "account" && <DriverAccountScreen onLogout={async () => {
        // Go offline first (awaited) so no requests arrive after logout,
        // then sign out.
        if (supabase && online) {
          try { await api.setOnline(false); } catch { /* still sign out */ }
        }
        setOnlineState(false); setRequest(DEMO_REQUEST);
        await unregisterPushNotifications();
        await api.signOut().catch(() => undefined);
        go("login");
      }} />}
      {showTabs && (
        <BottomNav active={screen} onSelect={k => go(k as Screen)} tabs={[
          { key: "home", icon: "home", label: tr("home") },
          { key: "earnings", icon: "wallet", label: tr("earnings") },
          { key: "account", icon: "user", label: tr("account") },
        ]} />
      )}
    </SafeAreaView>
    </View>
  );
}
