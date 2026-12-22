import React, { useCallback, useRef, useState } from "react";
import { View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFonts } from "expo-font";
import { Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold } from "@expo-google-fonts/manrope";
import { NotoSansTelugu_500Medium, NotoSansTelugu_600SemiBold, NotoSansTelugu_700Bold, NotoSansTelugu_800ExtraBold } from "@expo-google-fonts/noto-sans-telugu";
import { DEMO_PLACES, colors, isInKrishnaDistrict, type Booking, type Language } from "@vahanax/shared";
import { BottomNav, LangContext, ToastProvider, useT, useToast } from "./components/ui";
import { LoginScreen, OtpScreen, SplashScreen } from "./screens/AuthScreens";
import { HomeScreen, LoadScreen, ReviewScreen, RouteScreen, VehicleScreen } from "./screens/BookingScreens";
import { AccountScreen, AssignedScreen, BookingsScreen, CompleteScreen, FindingScreen, PaymentsScreen, TrackingScreen, WalletScreen } from "./screens/TripScreens";
import { api, mockApi } from "./services/mockApi";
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
  const [lang, setLang] = useState<Language>("te");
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
  const tr = useT(); const toast = useToast();
  const [screen, setScreen] = useState<FarmerScreen>("splash");
  const [phone, setPhone] = useState("");
  const [draft, setDraft] = useState<BookingDraft>(initialDraft);
  // The booking just created (mock or real). FindingScreen watches its
  // status in supabase mode; mock mode keeps the approved 3.2s timer.
  const [booking, setBooking] = useState<Booking | null>(null);
  const go = useCallback((s: FarmerScreen) => setScreen(s), []);
  const busyRef = useRef(false); // double-tap must not create two bookings

  const book = async () => {
    // Final geofence check: pickup inside Krishna District (drop may be outside).
    if (!isInKrishnaDistrict(draft.pickup.latitude, draft.pickup.longitude)) {
      toast(tr("noServiceHere")); return;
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
      go("finding");
    } catch {
      toast(tr("actionFailedToast")); // stay on review
    } finally {
      busyRef.current = false;
    }
  };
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
  const bg = screen === "splash" ? colors.deepNavy
    : screen === "login" ? colors.loginBg
    : screen === "otp" || screen === "finding" ? "#fff"
    : screen === "home" || screen === "vehicle" ? colors.homeBg
    : screen === "route" || screen === "load" || screen === "review" ? colors.background
    : colors.scrollBg;
  const showTabs = TAB_SCREENS.includes(screen);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }} edges={["top", "left", "right"]}>
      <StatusBar style={screen === "splash" ? "light" : "dark"} />
      {screen === "splash" && <SplashScreen onDone={async () => go(await api.hasSession().catch(() => false) ? "home" : "login")} />}
      {screen === "login" && <LoginScreen onOtpSent={p => { setPhone(p); go("otp"); }} />}
      {screen === "otp" && <OtpScreen phone={phone} onBack={() => go("login")}
        onVerified={() => { toast(tr("welcomeToast")); go("home"); }} />}
      {screen === "home" && <HomeScreen draft={draft} setDraft={setDraft} go={go} />}
      {screen === "route" && <RouteScreen draft={draft} setDraft={setDraft} go={go} back={() => go("home")} />}
      {screen === "load" && <LoadScreen draft={draft} setDraft={setDraft} go={go} back={() => go("route")} />}
      {screen === "vehicle" && <VehicleScreen draft={draft} setDraft={setDraft} go={go} back={() => go("load")} />}
      {screen === "review" && <ReviewScreen draft={draft} setDraft={setDraft} go={go} back={() => go("vehicle")} onBook={book} />}
      {screen === "finding" && <FindingScreen draft={draft} booking={booking}
        onCancel={cancelFinding}
        onFound={(b?: Booking) => { if (b) setBooking(b); go("assigned"); }} />}
      {screen === "assigned" && <AssignedScreen draft={draft} booking={booking} go={go} />}
      {screen === "tracking" && <TrackingScreen draft={draft} booking={booking} go={go} />}
      {screen === "complete" && <CompleteScreen draft={draft} go={go} />}
      {screen === "bookings" && <BookingsScreen draft={draft} go={go} />}
      {screen === "wallet" && <WalletScreen go={go} />}
      {screen === "payments" && <PaymentsScreen draft={draft} setDraft={setDraft} />}
      {screen === "account" && <AccountScreen draft={draft} go={go} onLogout={async () => { await api.signOut().catch(() => undefined); go("login"); }} />}
      {showTabs && (
        <BottomNav active={screen} onSelect={k => go(k as FarmerScreen)} tabs={[
          { key: "home", icon: "home", label: tr("home") },
          { key: "bookings", icon: "box", label: tr("bookings") },
          { key: "wallet", icon: "pin", label: tr("wallet") },
          { key: "payments", icon: "wallet", label: tr("payments") },
          { key: "account", icon: "user", label: tr("account") },
        ]} />
      )}
    </SafeAreaView>
  );
}
