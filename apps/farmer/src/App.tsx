import React, { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import { DEMO_PLACES, colors, recommendVehicle, type Booking, type Language, type StringKey } from "@vahanax/shared";
import { Icon, LangContext, useT, type IconName } from "./components/ui";
import { LoginScreen, OtpScreen, SplashScreen } from "./screens/AuthScreens";
import { HomeScreen, LoadScreen, ReviewScreen, RouteScreen, VehicleScreen } from "./screens/BookingScreens";
import { AccountScreen, BookingsScreen, FindingDriverScreen, PaymentsScreen, TrackingScreen, WalletScreen } from "./screens/TripScreens";
import { mockApi } from "./services/mockApi";
import type { BookingDraft, FarmerScreen } from "./types";

const initialDraft: BookingDraft = {
  serviceType: "within_district", pickup: DEMO_PLACES[2], drop: null,
  goodsType: "paddy", weightKg: 1000, vehicleType: recommendVehicle(1000),
  loadingHelp: false, paymentMethod: "cash",
};
const TABS: { key: FarmerScreen; icon: IconName; label: StringKey }[] = [
  { key:"home", icon:"home", label:"home" }, { key:"bookings", icon:"bookings", label:"bookings" },
  { key:"wallet", icon:"wallet", label:"wallet" }, { key:"payments", icon:"payments", label:"payments" },
  { key:"account", icon:"account", label:"account" },
];

export default function App() {
  const [lang, setLang] = useState<Language>("te");
  return (
    <LangContext.Provider value={{ lang, setLang }}>
      <StatusBar style="dark" />
      <FarmerApp />
    </LangContext.Provider>
  );
}

function FarmerApp() {
  const tr = useT();
  const [screen, setScreen] = useState<FarmerScreen>("splash");
  const [phone, setPhone] = useState("");
  const [draft, setDraft] = useState<BookingDraft>(initialDraft);
  const [booking, setBooking] = useState<Booking | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const go = useCallback((s: FarmerScreen) => setScreen(s), []);

  const book = async () => {
    if (!draft.drop) return;
    const created = await mockApi.createBooking({ ...draft, drop: draft.drop });
    setBooking(created); setBookings(await mockApi.listBookings()); setScreen("finding");
  };
  const showTabs = ["home","bookings","wallet","payments","account"].includes(screen);

  return (
    <SafeAreaView style={styles.root}>
      {screen==="splash" && <SplashScreen appLabel={tr("farmerApp")} onDone={() => go("login")} />}
      {screen==="login" && <LoginScreen onOtpSent={p => { setPhone(p); go("otp"); }} />}
      {screen==="otp" && <OtpScreen phone={phone} onBack={() => go("login")} onVerified={() => go("home")} />}
      {screen==="home" && <HomeScreen draft={draft} setDraft={setDraft} go={go} />}
      {screen==="route" && <RouteScreen draft={draft} setDraft={setDraft} go={go} back={() => go("home")} />}
      {screen==="load" && <LoadScreen draft={draft} setDraft={setDraft} go={go} back={() => go("route")} />}
      {screen==="vehicle" && <VehicleScreen draft={draft} setDraft={setDraft} go={go} back={() => go("load")} />}
      {screen==="review" && <ReviewScreen draft={draft} setDraft={setDraft} go={go} back={() => go("vehicle")} onBook={book} />}
      {screen==="finding" && booking && <FindingDriverScreen booking={booking} onAssigned={() => go("tracking")}
        onCancel={async () => { await mockApi.cancelBooking(booking.id); go("home"); }} />}
      {screen==="tracking" && booking && <TrackingScreen booking={booking} onDone={() => go("bookings")} />}
      {screen==="bookings" && <BookingsScreen bookings={bookings} go={go} />}
      {screen==="wallet" && <WalletScreen />}
      {screen==="payments" && <PaymentsScreen />}
      {screen==="account" && <AccountScreen phone={phone} onLogout={() => go("splash")} />}
      {showTabs && (
        <View style={styles.tabBar}>
          {TABS.map(tab => (
            <Pressable key={tab.key} style={styles.tab} onPress={() => go(tab.key)}>
              <View style={[styles.tabIconWrap, screen===tab.key && styles.tabIconOn]}><Icon name={tab.icon} size={21} color={screen===tab.key?colors.primary:colors.faint} /></View>
              <Text style={[styles.tabLabel, screen===tab.key && styles.tabOn]}>{tr(tab.label)}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  root:{flex:1,backgroundColor:colors.background},
  tabBar:{flexDirection:"row",backgroundColor:"#fff",paddingTop:8,paddingBottom:10,shadowColor:"#0A2A6B",shadowOpacity:0.10,shadowRadius:14,shadowOffset:{width:0,height:-4},elevation:8},
  tab:{flex:1,alignItems:"center",gap:2}, tabIconWrap:{paddingTop:5,borderTopWidth:3,borderTopColor:"transparent",paddingHorizontal:10}, tabIconOn:{borderTopColor:colors.primary}, tabLabel:{fontSize:11,color:colors.faint}, tabOn:{color:colors.primary,fontWeight:"700"},
});
