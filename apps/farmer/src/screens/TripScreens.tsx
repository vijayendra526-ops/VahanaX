import React, { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { colors, formatRupees, radius, spacing, type Booking, type BookingStatus, type StringKey } from "@vahanax/shared";
import { Card, LanguageToggle, Logo, PrimaryButton, ScreenTitle, VehicleGlyph, useT } from "../components/ui";
import { DEMO_DRIVER } from "../services/mockApi";

export function FindingDriverScreen({ booking, onAssigned, onCancel }: { booking: Booking; onAssigned: () => void; onCancel: () => void }) {
  const tr = useT();
  useEffect(() => { const id = setTimeout(onAssigned, 3500); return () => clearTimeout(id); }, [onAssigned]);
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={styles.h1}>{tr("findingDriver")}</Text>
      <Text style={styles.muted}>{tr("findingSub")}</Text>
      <Card style={{alignSelf:"stretch"}}><Text style={styles.bold}>{booking.pickup.name} → {booking.drop.name}</Text>
        <Text style={styles.muted}>{tr(`vehicle_${booking.vehicleType}` as StringKey)} · {formatRupees(booking.fare.total)}</Text></Card>
      <Pressable onPress={onCancel}><Text style={{color:colors.red,fontWeight:"700"}}>{tr("cancelBooking")}</Text></Pressable>
    </View>
  );
}

const FLOW: BookingStatus[] = ["accepted","arriving_pickup","loading","on_the_way","delivered"];
export function TrackingScreen({ booking, onDone }: { booking: Booking; onDone: () => void }) {
  const tr = useT(); const [step, setStep] = useState(0); const [rating, setRating] = useState(0);
  useEffect(() => {
    if (step >= FLOW.length-1) return;
    const id = setTimeout(() => setStep(s => s+1), 4000); return () => clearTimeout(id);
  }, [step]);
  const delivered = FLOW[step] === "delivered";
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <ScreenTitle title={tr("liveTracking")} />
      {/* Mock map placeholder: replace with Google Maps (react-native-maps) once an API key exists. */}
      <View style={styles.map}>
        <View style={styles.mapRoad} />
        <Text style={[styles.mapPin,{left:"12%",bottom:"18%"}]}>🟢</Text>
        <Text style={[styles.mapTruck,{left:`${18+step*16}%`,bottom:`${28+step*11}%`}]}>🚚</Text>
        <Text style={[styles.mapPin,{right:"12%",top:"14%"}]}>🔴</Text>
        <Text style={styles.mapLabel}>{booking.pickup.area} → {booking.drop.area}</Text>
      </View>
      <Card>
        <Text style={styles.bold}>{tr("driverAssigned")}</Text>
        <View style={styles.row}>
          <VehicleGlyph type={booking.vehicleType} />
          <View style={{flex:1}}><Text style={styles.bold}>{DEMO_DRIVER.name} ★ {DEMO_DRIVER.rating}</Text>
            <Text style={styles.muted}>{DEMO_DRIVER.vehicleNumber} · {tr("eta",{mins:Math.max(1,DEMO_DRIVER.etaMins-step*2)})}</Text></View>
          <Pressable style={styles.callBtn}><Text style={{color:"#fff",fontWeight:"700"}}>📞 {tr("callDriver")}</Text></Pressable>
        </View>
      </Card>
      <Card>
        {FLOW.map((s,i) => (
          <View key={s} style={styles.statusRow}>
            <Text style={{color:i<=step?colors.green:colors.border,fontSize:18}}>{i<=step?"●":"○"}</Text>
            <Text style={[styles.bold, i>step && styles.muted]}>{tr(`status_${s}` as StringKey)}</Text>
          </View>
        ))}
      </Card>
      {delivered ? (
        <Card>
          <Text style={styles.h1}>✓ {tr("tripCompleted")}</Text>
          <Text style={styles.muted}>{tr("total")}: {formatRupees(booking.fare.total)} · {booking.paymentMethod==="cash"?tr("cash"):tr("upi")}</Text>
          <Text style={[styles.bold,{marginTop:10}]}>{tr("rateDriver")}</Text>
          <View style={styles.row}>{[1,2,3,4,5].map(n=>(
            <Pressable key={n} onPress={()=>setRating(n)}><Text style={{fontSize:34,color:n<=rating?"#F59E0B":colors.border}}>★</Text></Pressable>))}
          </View>
          <PrimaryButton label={tr("submit")} onPress={onDone} />
        </Card>
      ) : null}
    </ScrollView>
  );
}

export function BookingsScreen({ bookings, go }: { bookings: Booking[]; go: (s:any)=>void }) {
  const tr = useT();
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <ScreenTitle title={tr("bookings")} />
      {bookings.length===0 ? <Card><Text style={styles.bold}>{tr("noBookings")}</Text><Text style={styles.muted}>{tr("noBookingsSub")}</Text></Card> :
        bookings.map(b=>(
          <Card key={b.id}><Text style={styles.bold}>{b.pickup.name} → {b.drop.name}</Text>
            <Text style={styles.muted}>{tr(`goods_${b.goodsType}` as StringKey)} · {b.weightKg} {tr("kg")} · {formatRupees(b.fare.total)}</Text>
            <Text style={styles.link} onPress={()=>go("home")}>{tr("bookAgain")}</Text></Card>
        ))}
    </ScrollView>
  );
}
export function WalletScreen() {
  const tr=useT();
  return <View style={[styles.page,styles.content]}><ScreenTitle title={tr("wallet")} />
    <Card style={{backgroundColor:colors.navy}}><Text style={{color:"#C7D8F5"}}>{tr("walletBalance")}</Text>
      <Text style={{color:"#fff",fontSize:32,fontWeight:"800"}}>₹0</Text><Text style={{color:"#FDE68A"}}>🪙 0 {tr("coins")}</Text></Card></View>;
}
export function PaymentsScreen() {
  const tr=useT();
  return <View style={[styles.page,styles.content]}><ScreenTitle title={tr("payments")} />
    <Card><Text style={styles.bold}>💵 {tr("cash")}</Text><Text style={styles.muted}>UPI · Razorpay (coming with real backend)</Text></Card></View>;
}
export function AccountScreen({ phone, onLogout }: { phone: string; onLogout: () => void }) {
  const tr=useT();
  return (
    <View style={[styles.page,styles.content]}>
      <ScreenTitle title={tr("account")} />
      <Card><View style={styles.row}><Logo size={52}/><View><Text style={styles.bold}>{tr("profile")}</Text><Text style={styles.muted}>+91 {phone}</Text></View></View></Card>
      <Card><View style={styles.rowBetween}><Text style={styles.bold}>{tr("language")}</Text><LanguageToggle /></View></Card>
      <Card><Text style={styles.bold}>🛟 {tr("support")}</Text></Card>
      <Pressable onPress={onLogout}><Text style={{color:colors.red,fontWeight:"700",textAlign:"center"}}>{tr("logout")}</Text></Pressable>
    </View>
  );
}
const styles = StyleSheet.create({
  page:{flex:1,backgroundColor:colors.background}, content:{padding:spacing.md,gap:14,paddingBottom:32},
  center:{flex:1,backgroundColor:colors.background,alignItems:"center",justifyContent:"center",gap:16,padding:spacing.lg},
  h1:{fontSize:24,fontWeight:"800",color:colors.ink}, bold:{fontWeight:"700",color:colors.ink,fontSize:16}, muted:{color:colors.muted},
  link:{color:colors.primary,fontWeight:"700",marginTop:8},
  map:{height:280,backgroundColor:"#DCEBDD",borderRadius:radius.lg,overflow:"hidden",borderWidth:1,borderColor:colors.border},
  mapRoad:{position:"absolute",left:"-10%",bottom:"8%",width:"130%",height:10,backgroundColor:"#fff",transform:[{rotate:"-24deg"}]},
  mapPin:{position:"absolute",fontSize:24}, mapTruck:{position:"absolute",fontSize:38},
  mapLabel:{position:"absolute",left:14,top:12,backgroundColor:"#fff",borderRadius:radius.pill,paddingHorizontal:12,paddingVertical:6,fontWeight:"700",color:colors.ink,overflow:"hidden"},
  row:{flexDirection:"row",alignItems:"center",gap:12,marginTop:10}, rowBetween:{flexDirection:"row",justifyContent:"space-between",alignItems:"center"},
  callBtn:{backgroundColor:colors.green,borderRadius:radius.pill,paddingHorizontal:14,paddingVertical:10},
  statusRow:{flexDirection:"row",gap:12,alignItems:"center",paddingVertical:7},
});
