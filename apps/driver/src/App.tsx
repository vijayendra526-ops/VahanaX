import React, { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, formatRupees, radius, spacing, type Booking, type BookingStatus, type Language, type StringKey } from "@vahanax/shared";
import { Card, LangContext, LanguageToggle, Logo, PrimaryButton, ScreenTitle, VehicleGlyph, useT } from "./components/ui";
import { LoginScreen, OtpScreen, SplashScreen } from "./screens/AuthScreens";
import { mockApi } from "./services/mockApi";

type Screen = "splash"|"login"|"otp"|"home"|"trip"|"earnings"|"account";
const TABS: { key: Screen; icon: string; label: StringKey }[] = [
  { key:"home", icon:"⌂", label:"home" }, { key:"earnings", icon:"₹", label:"earnings" }, { key:"account", icon:"◉", label:"account" },
];
const NEXT: Partial<Record<BookingStatus,{label:StringKey;next:BookingStatus}>> = {
  accepted:{label:"reachedPickup",next:"arriving_pickup"},
  arriving_pickup:{label:"startLoading",next:"loading"},
  loading:{label:"startTrip",next:"on_the_way"},
  on_the_way:{label:"completeDelivery",next:"delivered"},
};

export default function App() {
  const [lang, setLang] = useState<Language>("te");
  return <LangContext.Provider value={{lang,setLang}}><StatusBar style="dark" /><DriverApp /></LangContext.Provider>;
}

function DriverApp() {
  const tr = useT();
  const [screen,setScreen]=useState<Screen>("splash");
  const [phone,setPhone]=useState("");
  const [online,setOnline]=useState(false);
  const [request,setRequest]=useState<Booking|null>(null);
  const [trip,setTrip]=useState<Booking|null>(null);
  const [earnings,setEarnings]=useState({today:0,week:0,tripsToday:0});
  const go=useCallback((s:Screen)=>setScreen(s),[]);

  useEffect(()=>{ if(screen==="earnings") mockApi.earnings().then(setEarnings); },[screen]);
  const toggleOnline=async(v:boolean)=>{
    setOnline(v); await mockApi.setOnline(v);
    if(v && !trip){ const r=await mockApi.incomingRequest(); setTimeout(()=>setRequest(r),1500); }
    else setRequest(null);
  };
  const accept=async()=>{ if(!request) return; await mockApi.respondToRequest(request.id,true);
    setTrip({...request,status:"accepted"}); setRequest(null); go("trip"); };
  const reject=async()=>{ if(!request) return; await mockApi.respondToRequest(request.id,false); setRequest(null); };
  const advance=async()=>{ if(!trip) return; const step=NEXT[trip.status]; if(!step) return;
    await mockApi.updateTripStatus(trip.id,step.next); setTrip({...trip,status:step.next}); };

  return (
    <SafeAreaView style={styles.root}>
      {screen==="splash" && <SplashScreen appLabel={tr("driverApp")} onDone={()=>go("login")} />}
      {screen==="login" && <LoginScreen onOtpSent={p=>{setPhone(p);go("otp");}} />}
      {screen==="otp" && <OtpScreen phone={phone} onBack={()=>go("login")} onVerified={()=>go("home")} />}
      {screen==="home" && (
        <ScrollView style={styles.page} contentContainerStyle={styles.content}>
          <ScreenTitle title={tr("driverApp")} />
          <Card style={online?styles.onlineCard:undefined}>
            <View style={styles.rowBetween}>
              <View><Text style={styles.bold}>{online?tr("youAreOnline"):tr("offline")}</Text>
                <Text style={styles.muted}>{online?"":tr("goOnline")}</Text></View>
              <Switch value={online} onValueChange={toggleOnline} />
            </View>
          </Card>
          <Card><View style={styles.row}><VehicleGlyph type="pickup"/>
            <View><Text style={styles.bold}>{tr("vehicle_pickup")} · AP 39 TX 4821</Text><Text style={styles.muted}>★ 4.8</Text></View></View></Card>
          {request && (
            <Card style={styles.requestCard}>
              <Text style={styles.requestTitle}>🔔 {tr("newRequest")}</Text>
              <Text style={styles.bold}>{request.pickup.name} → {request.drop.name}</Text>
              <Text style={styles.muted}>{tr(`goods_${request.goodsType}` as StringKey)} · {request.weightKg} {tr("kg")} · {request.fare.distanceKm} {tr("km")}</Text>
              <Text style={styles.earn}>{tr("youEarn")}: {formatRupees(request.fare.total)}</Text>
              <View style={styles.row}>
                <Pressable style={[styles.actionBtn,{backgroundColor:colors.green}]} onPress={accept}><Text style={styles.actionText}>{tr("accept")}</Text></Pressable>
                <Pressable style={[styles.actionBtn,{backgroundColor:"#fff",borderWidth:1,borderColor:colors.red}]} onPress={reject}><Text style={{color:colors.red,fontWeight:"700"}}>{tr("reject")}</Text></Pressable>
              </View>
            </Card>
          )}
          {trip && trip.status!=="delivered" && <PrimaryButton label={tr("liveTracking")} onPress={()=>go("trip")} />}
        </ScrollView>
      )}
      {screen==="trip" && trip && (
        <ScrollView style={styles.page} contentContainerStyle={styles.content}>
          <ScreenTitle title={tr("liveTracking")} onBack={()=>go("home")} />
          <View style={styles.map}><Text style={styles.mapLabel}>{trip.pickup.area} → {trip.drop.area}</Text>
            <Text style={styles.mapTruck}>🚚</Text></View>
          <Card>
            <Text style={styles.bold}>{tr("pickup")}: {trip.pickup.name}</Text>
            <Text style={styles.bold}>{tr("drop")}: {trip.drop.name}</Text>
            <Text style={styles.muted}>{tr(`goods_${trip.goodsType}` as StringKey)} · {trip.weightKg} {tr("kg")} · {formatRupees(trip.fare.total)} · {trip.paymentMethod==="cash"?tr("cash"):tr("upi")}</Text>
            <Text style={[styles.bold,{color:colors.primary,marginTop:8}]}>{tr(`status_${trip.status}` as StringKey)}</Text>
          </Card>
          {NEXT[trip.status] ? <PrimaryButton label={tr(NEXT[trip.status]!.label)} onPress={advance} />
            : <Card><Text style={styles.bold}>✓ {tr("tripCompleted")}</Text></Card>}
        </ScrollView>
      )}
      {screen==="earnings" && (
        <View style={[styles.page,styles.content]}>
          <ScreenTitle title={tr("earnings")} />
          <Card style={{backgroundColor:colors.navy}}><Text style={{color:"#C7D8F5"}}>{tr("todayEarnings")}</Text>
            <Text style={{color:"#fff",fontSize:34,fontWeight:"800"}}>{formatRupees(earnings.today)}</Text>
            <Text style={{color:"#C7D8F5"}}>{tr("tripsToday")}: {earnings.tripsToday}</Text></Card>
          <Card><Text style={styles.muted}>{tr("weekEarnings")}</Text><Text style={styles.bold}>{formatRupees(earnings.week)}</Text></Card>
        </View>
      )}
      {screen==="account" && (
        <View style={[styles.page,styles.content]}>
          <ScreenTitle title={tr("account")} />
          <Card><View style={styles.row}><Logo size={52}/><View><Text style={styles.bold}>{tr("profile")}</Text><Text style={styles.muted}>+91 {phone}</Text></View></View></Card>
          <Card><View style={styles.rowBetween}><Text style={styles.bold}>{tr("language")}</Text><LanguageToggle /></View></Card>
          <Card><Text style={styles.bold}>🚚 {tr("myVehicles")}</Text><Text style={styles.muted}>{tr("vehicle_pickup")} · AP 39 TX 4821</Text></Card>
          <Pressable onPress={()=>go("splash")}><Text style={{color:colors.red,fontWeight:"700",textAlign:"center"}}>{tr("logout")}</Text></Pressable>
        </View>
      )}
      {["home","earnings","account"].includes(screen) && (
        <View style={styles.tabBar}>{TABS.map(tab=>(
          <Pressable key={tab.key} style={styles.tab} onPress={()=>go(tab.key)}>
            <Text style={[styles.tabIcon,screen===tab.key&&styles.tabOn]}>{tab.icon}</Text>
            <Text style={[styles.tabLabel,screen===tab.key&&styles.tabOn]}>{tr(tab.label)}</Text>
          </Pressable>))}
        </View>
      )}
    </SafeAreaView>
  );
}
const styles=StyleSheet.create({
  root:{flex:1,backgroundColor:colors.background}, page:{flex:1,backgroundColor:colors.background},
  content:{padding:spacing.md,gap:14,paddingBottom:32},
  bold:{fontWeight:"700",color:colors.ink,fontSize:16}, muted:{color:colors.muted},
  row:{flexDirection:"row",alignItems:"center",gap:12,marginTop:6}, rowBetween:{flexDirection:"row",justifyContent:"space-between",alignItems:"center"},
  onlineCard:{borderColor:colors.green,backgroundColor:"#F0FDF4"}, requestCard:{borderColor:colors.orange,borderWidth:2,gap:6},
  requestTitle:{fontWeight:"800",color:colors.orange,fontSize:17}, earn:{fontWeight:"800",fontSize:20,color:colors.ink},
  actionBtn:{flex:1,borderRadius:radius.md,paddingVertical:14,alignItems:"center"}, actionText:{color:"#fff",fontWeight:"700"},
  map:{height:260,backgroundColor:"#DCEBDD",borderRadius:radius.lg,borderWidth:1,borderColor:colors.border,alignItems:"center",justifyContent:"center"},
  mapTruck:{fontSize:52}, mapLabel:{position:"absolute",left:14,top:12,backgroundColor:"#fff",borderRadius:radius.pill,paddingHorizontal:12,paddingVertical:6,fontWeight:"700",color:colors.ink,overflow:"hidden"},
  tabBar:{flexDirection:"row",backgroundColor:"#fff",borderTopWidth:1,borderTopColor:colors.border,paddingTop:8,paddingBottom:10},
  tab:{flex:1,alignItems:"center",gap:2}, tabIcon:{fontSize:22,color:colors.muted}, tabLabel:{fontSize:12,color:colors.muted}, tabOn:{color:colors.primary,fontWeight:"700"},
});
