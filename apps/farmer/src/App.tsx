import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, useWindowDimensions } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFonts } from "expo-font";
import { Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold } from "@expo-google-fonts/manrope";
import { NotoSansTelugu_500Medium, NotoSansTelugu_600SemiBold, NotoSansTelugu_700Bold, NotoSansTelugu_800ExtraBold } from "@expo-google-fonts/noto-sans-telugu";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { DEMO_PLACES, colors, formatScheduledAt, isInKrishnaDistrict, type Booking, type Language } from "@vahanax/shared";
import { BottomNav, LangContext, ToastProvider, useLang, useT, useToast } from "./components/ui";
import { LoginScreen, OtpScreen, ProfileSetupScreen, SplashScreen } from "./screens/AuthScreens";
import { HomeScreen, LoadScreen, ReviewScreen, RouteScreen, VehicleScreen } from "./screens/BookingScreens";
import { AccountScreen, AssignedScreen, BookingsScreen, CompleteScreen, FindingScreen, PaymentsScreen, TrackingScreen, WalletScreen } from "./screens/TripScreens";
import { api, mockApi } from "./services/mockApi";
import { addPushTapListener, registerForPushNotifications, unregisterPushNotifications } from "./services/pushNotifications";
import type { BookingDraft, FarmerScreen } from "./types";

// Prototype defaults: Kaikalur -> Gudivada, paddy 1 tonne, now, loading help on, mini truck, UPI.
const initialDraft: BookingDraft = {
  serviceType: "within_district",
  pickup: DEMO_PLACES[0], drop: DEMO_PLACES[1], stop: null,
  goodsType: "paddy", weightKg: 1000, vehicleType: "mini_truck",
  loadingHelp: true, paymentMethod: "upi", when: "now",
};
const TAB_SCREENS: FarmerScreen[] = ["home", "bookings", "wallet", "payments", "account"];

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
        <FarmerApp />
      </ToastProvider>
    </LangContext.Provider>
  );
}

function FarmerApp() {
  const { width } = useWindowDimensions();
  const tr = useT(); const toast = useToast(); const { lang } = useLang();
  const langOf = () => lang;
  const [screen, setScreen] = useState<FarmerScreen>("splash");
  const [phone, setPhone] = useState("");
  const [draft, setDraft] = useState<BookingDraft>(initialDraft);
  // The booking just created (mock or real). FindingScreen watches its
  // status in supabase mode; mock mode keeps the approved 3.2s timer.
  const [booking, setBooking] = useState<Booking | null>(null);
  const go = useCallback((s: FarmerScreen) => setScreen(s), []);
  const busyRef = useRef(false); // double-tap must not create two bookings

  // Push: tapping a driver accepted/arrived/completed notification opens
  // Bookings, where the live booking row routes to the right screen.
  useEffect(() => addPushTapListener(() => go("bookings")), [go]);

  const book = async () => {
    // Final geofence check: pickup inside Krishna District (drop may be outside).
    if (!isInKrishnaDistrict(draft.pickup.latitude, draft.pickup.longitude)) {
      toast(tr("noServiceHere")); return;
    }
    if (draft.pickup.id === draft.drop.id
      || (Math.abs(draft.pickup.latitude - draft.drop.latitude) < 0.0001
        && Math.abs(draft.pickup.longitude - draft.drop.longitude) < 0.0001)) {
      toast(tr("samePlaceToast")); return;
    }
    if (draft.when === "scheduled"
      && (!draft.scheduledAt || new Date(draft.scheduledAt).getTime() <= Date.now())) {
      toast(tr("scheduledPastToast")); return;
    }
    if (busyRef.current) return;
    busyRef.current = true;
    try {
      const created = await mockApi.createBooking({
        serviceType: draft.serviceType, pickup: draft.pickup, drop: draft.drop,
        goodsType: draft.goodsType, goodsDetail: draft.goodsType === "seafood" ? draft.goodsDetail : undefined, weightKg: draft.weightKg, vehicleType: draft.vehicleType,
        loadingHelp: draft.loadingHelp, paymentMethod: draft.paymentMethod, when: draft.when,
        scheduledAt: draft.when === "scheduled" ? draft.scheduledAt : undefined,
      });
      setBooking(created);
      // Scheduled more than 2h away: drivers only see it inside the 2h
      // window, so confirm and land on Bookings instead of the radar.
      const farScheduled = created.scheduledAt
        && new Date(created.scheduledAt).getTime() > Date.now() + 2 * 60 * 60 * 1000;
      if (farScheduled) {
        toast(tr("scheduledBookedToast", { when: formatScheduledAt(created.scheduledAt!, langOf()) }));
        go("bookings");
      } else {
        go("finding");
      }
    } catch {
      toast(tr("actionFailedToast")); // stay on review
    } finally {
      busyRef.current = false;
    }
  };
  const cancelAssigned = async (reason?: string) => {
    if (!booking) return;
    try {
      await api.cancelBooking(booking.id, reason);
      toast(tr("bookingCancelledToast"));
      setBooking(null);
      go("home");
    } catch {
      toast(tr("actionFailedToast"));
    }
  };
  const driverCancelled = (b: Booking) => {
    toast(tr("driverCancelledToast"));
    setBooking(b);
    go("finding");
  };
  const bookingEnded = () => { setBooking(null); go("bookings"); };
  const cancelFinding = async () => {
    if (api.mode === "supabase" && booking) {
      try {
        await api.cancelBooking(booking.id);
      } catch {
        toast(tr("actionFailedToast")); // stay on finding
        return;
      }
    }
    setBooking(null);
    go("home");
  };
  /** Bookings live-row tap: load that booking and route by its status. */
  const openBooking = (b: Booking) => {
    setBooking(b);
    setDraft({
      ...draft, serviceType: b.serviceType, pickup: b.pickup, drop: b.drop, stop: null,
      goodsType: b.goodsType, goodsDetail: b.goodsDetail, weightKg: b.weightKg,
      vehicleType: b.vehicleType, loadingHelp: b.loadingHelp,
      paymentMethod: b.paymentMethod, when: b.when, scheduledAt: b.scheduledAt,
    });
    if (b.status === "requested") {
      if (b.scheduledAt && new Date(b.scheduledAt).getTime() > Date.now() + 2 * 60 * 60 * 1000) {
        toast(tr("scheduledBookedToast", { when: formatScheduledAt(b.scheduledAt, lang) }));
        return; // stay on Bookings until the 2h window
      }
      go("finding");
    } else if (b.status === "on_the_way") {
      go("tracking");
    } else if (b.status === "delivered") {
      go("complete");
    } else if (b.status === "cancelled" || b.status === "expired") {
      toast(tr(b.status === "expired" ? "status_expired" : "status_cancelled"));
    } else {
      go("assigned"); // accepted / arriving_pickup / loading
    }
  };
  const bg = screen === "splash" ? colors.deepNavy
    : screen === "login" ? colors.loginBg
    : screen === "otp" || screen === "profileSetup" || screen === "editProfile" || screen === "finding" ? "#fff"
    : screen === "home" || screen === "vehicle" ? colors.homeBg
    : screen === "route" || screen === "load" || screen === "review" ? colors.background
    : colors.scrollBg;
  const showTabs = TAB_SCREENS.includes(screen);

  // Responsive: phone design stays as approved; on tablet/large screens
  // the app column is capped and centred instead of stretching.
  return (
    <View style={{ flex: 1, backgroundColor: bg, alignItems: "center" }}>
    <SafeAreaView style={{ flex: 1, width: Math.min(width, 640), backgroundColor: bg }} edges={["top", "left", "right"]}>
      <StatusBar style={screen === "splash" ? "light" : "dark"} />
      {screen === "splash" && <SplashScreen onDone={async () => {
        if (!await api.hasSession().catch(() => false)) { go("login"); return; }
        void registerForPushNotifications(lang);
        // Real mode: first login with no name -> ask details before home.
        if (api.mode === "supabase") {
          const p = await api.profile().catch(() => null);
          if (p && !p.name?.trim()) { go("profileSetup"); return; }
        }
        go("home");
      }} />}
      {screen === "login" && <LoginScreen onOtpSent={p => { setPhone(p); go("otp"); }} />}
      {screen === "otp" && <OtpScreen phone={phone} onBack={() => go("login")}
        onVerified={async () => {
          toast(tr("welcomeToast"));
          void registerForPushNotifications(lang);
          if (api.mode === "supabase") {
            const p = await api.profile().catch(() => null);
            if (p && !p.name?.trim()) { go("profileSetup"); return; }
          } else {
            const p = await api.profile().catch(() => null);
            if (!p?.name?.trim()) { go("profileSetup"); return; }
          }
          go("home");
        }} />}
      {screen === "profileSetup" && <ProfileSetupScreen phone={phone} onDone={() => go("home")} />}
      {screen === "editProfile" && <ProfileSetupScreen phone={phone} onBack={() => go("account")} onDone={() => go("account")} />}
      {screen === "home" && <HomeScreen draft={draft} setDraft={setDraft} go={go} />}
      {screen === "route" && <RouteScreen draft={draft} setDraft={setDraft} go={go} back={() => go("home")} />}
      {screen === "load" && <LoadScreen draft={draft} setDraft={setDraft} go={go} back={() => go("route")} />}
      {screen === "vehicle" && <VehicleScreen draft={draft} setDraft={setDraft} go={go} back={() => go("load")} />}
      {screen === "review" && <ReviewScreen draft={draft} setDraft={setDraft} go={go} back={() => go("vehicle")} onBook={book} />}
      {screen === "finding" && <FindingScreen draft={draft} booking={booking}
        onCancel={cancelFinding}
        onRetry={() => { setBooking(null); void book(); }}
        onHome={() => { setBooking(null); go("home"); }}
        onFound={(b?: Booking) => { if (b) setBooking(b); go("assigned"); }} />}
      {screen === "assigned" && <AssignedScreen draft={draft} booking={booking} go={go}
        onCancelBooking={cancelAssigned} onDriverCancelled={driverCancelled} onEnded={bookingEnded} />}
      {screen === "tracking" && <TrackingScreen draft={draft} booking={booking} go={go}
        onCancelBooking={cancelAssigned} onDriverCancelled={driverCancelled} onEnded={bookingEnded} />}
      {screen === "complete" && <CompleteScreen draft={draft} booking={booking} go={go} />}
      {screen === "bookings" && <BookingsScreen draft={draft} go={go} onOpenBooking={openBooking} />}
      {screen === "wallet" && <WalletScreen go={go} />}
      {screen === "payments" && <PaymentsScreen draft={draft} setDraft={setDraft} />}
      {screen === "account" && <AccountScreen draft={draft} go={go} onLogout={async () => { await unregisterPushNotifications(); await api.signOut().catch(() => undefined); go("login"); }} />}
      {showTabs && (
        <BottomNav active={screen} onSelect={k => go(k as FarmerScreen)} tabs={[
          { key: "home", icon: "home", label: tr("home") },
          { key: "bookings", icon: "box", label: tr("bookings") },
          { key: "wallet", icon: "wallet", label: tr("wallet") },
          { key: "payments", icon: "cash", label: tr("payments") },
          { key: "account", icon: "user", label: tr("account") },
        ]} />
      )}
    </SafeAreaView>
    </View>
  );
}
