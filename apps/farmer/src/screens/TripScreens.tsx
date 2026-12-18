import React, { useEffect, useRef, useState } from "react";
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { colors, formatRupees, radius, spacing, type Booking, type BookingStatus, type StringKey } from "@vahanax/shared";
import { Card, Icon, LanguageToggle, Logo, MockMap, PrimaryButton, ScreenTitle, VehicleArt, VehicleGlyph, useT } from "../components/ui";
import { DEMO_DRIVER } from "../services/mockApi";

export function FindingDriverScreen({ booking, onAssigned, onCancel }: { booking: Booking; onAssigned: () => void; onCancel: () => void }) {
  const tr = useT();
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => { const id = setTimeout(onAssigned, 3200); return () => clearTimeout(id); }, [onAssigned]);
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1600, useNativeDriver: true }));
    loop.start(); return () => loop.stop();
  }, [pulse]);
  return (
    <View style={styles.center}>
      <View style={styles.radar}>
        {[210,150,92].map((d,i)=>(
          <Animated.View key={d} style={[styles.radarRing,{width:d,height:d,borderRadius:d/2,
            opacity: pulse.interpolate({inputRange:[0,1],outputRange:[0.5-i*0.12,0.12]}),
            transform:[{scale: pulse.interpolate({inputRange:[0,1],outputRange:[0.92,1.05]})}]}]} />
        ))}
        <View style={styles.radarCore}><VehicleArt type={booking.vehicleType} width={64} /></View>
      </View>
      <Text style={styles.findingTitle}>{tr("findingDriver")}</Text>
      <Text style={styles.muted}>{tr("findingSub")}</Text>
      <Card style={{alignSelf:"stretch"}}><Text style={styles.bold}>{booking.pickup.name} → {booking.drop.name}</Text>
        <Text style={styles.muted}>{tr(`vehicle_${booking.vehicleType}` as StringKey)} · {formatRupees(booking.fare.total)}</Text></Card>
      <Pressable onPress={onCancel} style={styles.ghostBtn}><Text style={{color:colors.red,fontWeight:"700"}}>{tr("cancelBooking")}</Text></Pressable>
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
  const etaMins = Math.max(1, DEMO_DRIVER.etaMins - step*2);
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <ScreenTitle title={tr("liveTracking")} sub={`${booking.pickup.name} → ${booking.drop.name}`} />
      <MockMap pickupLabel={booking.pickup.area} dropLabel={booking.drop.area}
        progress={0.12 + step*0.21} height={252} vehicleType={booking.vehicleType} />
      <Card style={styles.sheetCard}>
        <View style={styles.rowBetween}>
          <View><Text style={styles.etaBig}>{etaMins} {tr("mins")}</Text><Text style={styles.muted}>{tr("eta",{mins:etaMins})}</Text></View>
          <View style={styles.plate}><Text style={styles.plateText}>{DEMO_DRIVER.vehicleNumber}</Text></View>
        </View>
        <View style={styles.progressTrack}><View style={[styles.progressFill,{width:`${(step/(FLOW.length-1))*100}%`}]} /></View>
        <Text style={styles.bold}>{tr("driverAssigned")}</Text>
        <View style={styles.row}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{DEMO_DRIVER.name.slice(0,1)}</Text></View>
          <View style={{flex:1}}>
            <View style={styles.nameRow}><Text style={styles.bold}>{DEMO_DRIVER.name}</Text>
              <Icon name="star" size={16} color={colors.amber} /><Text style={styles.bold}>{DEMO_DRIVER.rating}</Text></View>
            <Text style={styles.muted}>{tr(`vehicle_${booking.vehicleType}` as StringKey)}</Text>
          </View>
        </View>
        <View style={styles.actionRow}>
          <Pressable style={styles.callBtn}><Icon name="phone" size={18} color="#fff" /><Text style={{color:"#fff",fontWeight:"700"}}>{tr("callDriver")}</Text></Pressable>
          <Pressable style={styles.msgBtn}><Icon name="message" size={18} color={colors.primary} /><Text style={{color:colors.primary,fontWeight:"700"}}>{tr("message")}</Text></Pressable>
        </View>
        <View style={styles.otpBanner}>
          <Text style={styles.otpLabel}>OTP</Text><Text style={styles.otpCode}>4 8 2 1</Text>
        </View>
      </Card>
      <Card>
        {FLOW.map((s,i) => (
          <View key={s} style={styles.statusRow}>
            <View style={[styles.stepDot, i<step && styles.stepDone, i===step && styles.stepNow]}>
              {i<step ? <Icon name="check" size={14} color="#fff" /> : <View style={[styles.stepInner, i===step && {backgroundColor:"#fff"}]} />}
            </View>
            <Text style={[styles.bold, i>step && styles.muted]}>{tr(`status_${s}` as StringKey)}</Text>
          </View>
        ))}
      </Card>
      {delivered ? (
        <Card style={{alignItems:"center",gap:10}}>
          <View style={styles.completeRing}><Icon name="check" size={40} color={colors.green} /></View>
          <Text style={styles.h1}>{tr("tripCompleted")}</Text>
          <Text style={styles.muted}>{tr("total")}: {formatRupees(booking.fare.total)} · {booking.paymentMethod==="cash"?tr("cash"):tr("upi")}</Text>
          <Text style={styles.bold}>{tr("rateDriver")}</Text>
          <View style={styles.row}>{[1,2,3,4,5].map(n=>(
            <Pressable key={n} onPress={()=>setRating(n)}><Icon name="star" size={36} color={n<=rating?"#FFB020":colors.border} /></Pressable>))}
          </View>
          <View style={{alignSelf:"stretch"}}><PrimaryButton label={tr("submit")} onPress={onDone} /></View>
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
          <Card key={b.id} style={{gap:6}}>
            <View style={styles.rowBetween}><Text style={[styles.bold,{flex:1}]}>{b.pickup.name} → {b.drop.name}</Text>
              <View style={styles.statusPill}><Text style={styles.statusPillText}>{tr(`status_${b.status}` as StringKey)}</Text></View></View>
            <Text style={styles.muted}>{tr(`goods_${b.goodsType}` as StringKey)} · {b.weightKg} {tr("kg")} · {formatRupees(b.fare.total)}</Text>
            <Text style={styles.link} onPress={()=>go("home")}>{tr("bookAgain")}</Text></Card>
        ))}
    </ScrollView>
  );
}
export function WalletScreen() {
  const tr=useT();
  return <View style={[styles.page,styles.content]}><ScreenTitle title={tr("wallet")} />
    <Card style={{backgroundColor:colors.navy,gap:6}}><Text style={{color:"#C7D8F5"}}>{tr("walletBalance")}</Text>
      <Text style={{color:"#fff",fontSize:36,fontWeight:"800"}}>₹0</Text>
      <View style={styles.coinRow}><Icon name="coin" size={22} /><Text style={{color:"#FDE68A",fontWeight:"700"}}>0 {tr("coins")}</Text></View></Card></View>;
}
export function PaymentsScreen() {
  const tr=useT();
  return <View style={[styles.page,styles.content]}><ScreenTitle title={tr("payments")} />
    <Card style={styles.payRow}><Icon name="cash" size={26} color={colors.green} />
      <View><Text style={styles.bold}>{tr("cash")}</Text><Text style={styles.muted}>UPI · Razorpay</Text></View></Card></View>;
}
export function AccountScreen({ phone, onLogout }: { phone: string; onLogout: () => void }) {
  const tr=useT();
  return (
    <View style={[styles.page,styles.content]}>
      <ScreenTitle title={tr("account")} />
      <Card><View style={styles.row}><Logo size={52}/><View><Text style={styles.bold}>{tr("profile")}</Text><Text style={styles.muted}>+91 {phone}</Text></View></View></Card>
      <Card><View style={styles.rowBetween}><Text style={styles.bold}>{tr("language")}</Text><LanguageToggle /></View></Card>
      <Card style={styles.payRow}><Icon name="support" size={24} color={colors.primary} /><Text style={styles.bold}>{tr("support")}</Text></Card>
      <Pressable onPress={onLogout}><Text style={{color:colors.red,fontWeight:"700",textAlign:"center"}}>{tr("logout")}</Text></Pressable>
    </View>
  );
}
const styles = StyleSheet.create({
  page:{flex:1,backgroundColor:colors.background}, content:{padding:spacing.md,gap:14,paddingBottom:32},
  center:{flex:1,backgroundColor:colors.background,alignItems:"center",justifyContent:"center",gap:16,padding:spacing.lg},
  h1:{fontSize:24,fontWeight:"800",color:colors.ink}, bold:{fontWeight:"700",color:colors.ink,fontSize:16}, muted:{color:colors.muted,fontSize:13.5},
  link:{color:colors.primary,fontWeight:"700",marginTop:8},
  radar:{width:210,height:210,alignItems:"center",justifyContent:"center"},
  radarRing:{position:"absolute",borderWidth:2,borderColor:colors.primary,backgroundColor:colors.sky},
  radarCore:{width:92,height:92,borderRadius:46,backgroundColor:colors.primary,alignItems:"center",justifyContent:"center"},
  findingTitle:{fontSize:23,fontWeight:"800",color:colors.ink,textAlign:"center"},
  ghostBtn:{borderWidth:1,borderColor:colors.border,borderRadius:14,paddingHorizontal:22,paddingVertical:12,backgroundColor:"#fff"},
  sheetCard:{borderRadius:18,gap:12,marginTop:-26,marginHorizontal:6},
  etaBig:{fontSize:29,fontWeight:"800",color:colors.ink},
  plate:{backgroundColor:"#FFF8D6",borderRadius:8,paddingHorizontal:10,paddingVertical:6,borderWidth:1,borderColor:"#F5D97E"},
  plateText:{fontWeight:"800",color:colors.ink,letterSpacing:0.5},
  progressTrack:{height:8,borderRadius:4,backgroundColor:colors.border,overflow:"hidden"},
  progressFill:{height:8,borderRadius:4,backgroundColor:colors.green},
  avatar:{width:56,height:56,borderRadius:28,backgroundColor:colors.navy,alignItems:"center",justifyContent:"center"},
  avatarText:{color:"#fff",fontSize:24,fontWeight:"800"},
  nameRow:{flexDirection:"row",alignItems:"center",gap:5},
  actionRow:{flexDirection:"row",gap:12},
  callBtn:{flex:1,flexDirection:"row",gap:8,alignItems:"center",justifyContent:"center",backgroundColor:colors.green,borderRadius:14,paddingVertical:13},
  msgBtn:{flex:1,flexDirection:"row",gap:8,alignItems:"center",justifyContent:"center",borderWidth:1.5,borderColor:colors.primary,borderRadius:14,paddingVertical:13,backgroundColor:"#fff"},
  otpBanner:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",backgroundColor:colors.navy,borderRadius:14,paddingHorizontal:18,paddingVertical:12},
  otpLabel:{color:"#C7D8F5",fontWeight:"700"}, otpCode:{color:colors.amber,fontSize:27,fontWeight:"800",letterSpacing:4},
  row:{flexDirection:"row",alignItems:"center",gap:12}, rowBetween:{flexDirection:"row",justifyContent:"space-between",alignItems:"center"},
  statusRow:{flexDirection:"row",gap:12,alignItems:"center",paddingVertical:7},
  stepDot:{width:24,height:24,borderRadius:12,borderWidth:2,borderColor:colors.border,alignItems:"center",justifyContent:"center",backgroundColor:"#fff"},
  stepDone:{backgroundColor:colors.green,borderColor:colors.green},
  stepNow:{backgroundColor:colors.primary,borderColor:colors.primary,shadowColor:colors.primary,shadowOpacity:0.4,shadowRadius:8,shadowOffset:{width:0,height:0},elevation:4},
  stepInner:{width:8,height:8,borderRadius:4,backgroundColor:colors.border},
  completeRing:{width:84,height:84,borderRadius:42,backgroundColor:"#E3F4E5",alignItems:"center",justifyContent:"center"},
  statusPill:{backgroundColor:colors.sky,borderRadius:999,paddingHorizontal:10,paddingVertical:4},
  statusPillText:{color:colors.primaryDark,fontSize:11.5,fontWeight:"800"},
  coinRow:{flexDirection:"row",alignItems:"center",gap:8},
  payRow:{flexDirection:"row",alignItems:"center",gap:14},
});
