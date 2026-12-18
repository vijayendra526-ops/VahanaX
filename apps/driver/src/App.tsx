import React, { useCallback, useState } from "react";
import { View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFonts } from "expo-font";
import { Manrope_500Medium, Manrope_600SemiBold, Manrope_700Bold, Manrope_800ExtraBold } from "@expo-google-fonts/manrope";
import { NotoSansTelugu_500Medium, NotoSansTelugu_600SemiBold, NotoSansTelugu_700Bold, NotoSansTelugu_800ExtraBold } from "@expo-google-fonts/noto-sans-telugu";
import { colors, type Language } from "@vahanax/shared";
import { BottomNav, LangContext, ToastProvider, useT } from "./components/ui";
import { LoginScreen, OtpScreen, SplashScreen } from "./screens/AuthScreens";
import { DriverAccountScreen, DriverCompleteScreen, DriverHomeScreen, DriverTripScreen, EarningsScreen, PickupScreen, RegistrationScreen, RequestScreen } from "./screens/DriverScreens";
import { DEMO_REQUEST, mockApi } from "./services/mockApi";

type Screen = "splash" | "login" | "otp" | "registration" | "home" | "request" | "pickup" | "trip" | "complete" | "earnings" | "account";
const TAB_SCREENS: Screen[] = ["home", "earnings", "account"];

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
        <DriverApp />
      </ToastProvider>
    </LangContext.Provider>
  );
}

function DriverApp() {
  const tr = useT();
  const [screen, setScreen] = useState<Screen>("splash");
  const [phone, setPhone] = useState("");
  const [online, setOnlineState] = useState(false);
  const go = useCallback((s: Screen) => setScreen(s), []);
  const setOnline = (v: boolean) => { setOnlineState(v); mockApi.setOnline(v); };

  const bg = screen === "splash" ? colors.deepNavy
    : screen === "login" ? colors.loginBg
    : screen === "otp" ? "#fff"
    : colors.scrollBg;
  const showTabs = TAB_SCREENS.includes(screen);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }} edges={["top", "left", "right"]}>
      <StatusBar style={screen === "splash" ? "light" : "dark"} />
      {screen === "splash" && <SplashScreen onDone={() => go("login")} />}
      {screen === "login" && <LoginScreen driver onOtpSent={p => { setPhone(p); go("otp"); }} />}
      {screen === "otp" && <OtpScreen phone={phone} onBack={() => go("login")} onVerified={() => go("registration")} />}
      {screen === "registration" && <RegistrationScreen onDone={() => go("home")} />}
      {screen === "home" && <DriverHomeScreen online={online} setOnline={setOnline} go={go} />}
      {screen === "request" && <RequestScreen request={DEMO_REQUEST}
        onAccept={() => { mockApi.respondToRequest(DEMO_REQUEST.id, true); go("pickup"); }}
        onReject={() => { mockApi.respondToRequest(DEMO_REQUEST.id, false); go("home"); }} />}
      {screen === "pickup" && <PickupScreen request={DEMO_REQUEST} onStartTrip={() => go("trip")} />}
      {screen === "trip" && <DriverTripScreen request={DEMO_REQUEST} onComplete={() => go("complete")} />}
      {screen === "complete" && <DriverCompleteScreen request={DEMO_REQUEST} go={go} />}
      {screen === "earnings" && <EarningsScreen />}
      {screen === "account" && <DriverAccountScreen onLogout={() => { setOnlineState(false); go("splash"); }} />}
      {showTabs && (
        <BottomNav active={screen} onSelect={k => go(k as Screen)} tabs={[
          { key: "home", icon: "home", label: tr("home") },
          { key: "earnings", icon: "wallet", label: tr("earnings") },
          { key: "account", icon: "user", label: tr("account") },
        ]} />
      )}
    </SafeAreaView>
  );
}
