import React, { useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { DEMO_PLACES, GOODS_TYPES, VEHICLES, colors, estimateFare, formatRupees, haversineKm, radius, recommendVehicle, spacing,
  type GoodsType, type Place, type StringKey, type VehicleType } from "@vahanax/shared";
import { Card, Chip, PrimaryButton, ScreenTitle, VehicleGlyph, useT } from "../components/ui";
import type { BookingDraft } from "../types";

export function HomeScreen({ draft, setDraft, go }: { draft: BookingDraft; setDraft: (d: BookingDraft) => void; go: (s: any) => void }) {
  const tr = useT();
  const pick = (serviceType: BookingDraft["serviceType"]) => { setDraft({ ...draft, serviceType }); go("route"); };
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <View style={styles.promo}>
        <Text style={styles.promoTitle}>{tr("promoTitle")}</Text>
        <Text style={styles.promoSub}>{tr("promoSub")}</Text>
        <View style={styles.promoBtn}><Text style={{color:"#fff",fontWeight:"700"}}>{tr("knowMore")} →</Text></View>
      </View>
      <Pressable onPress={() => go("route")}>
        <Card style={styles.pickupCard}>
          <Text style={styles.pin}>●</Text>
          <View style={{flex:1}}><Text style={styles.bold}>{tr("pickUpFrom")}</Text><Text style={styles.muted}>{draft.pickup.name}, {draft.pickup.area}</Text></View>
          <Text style={styles.muted}>⌄</Text>
        </Card>
      </Pressable>
      <Text style={styles.section}>{tr("chooseService")}</Text>
      <View style={styles.tiles}>
        <Pressable style={styles.tile} onPress={() => pick("within_district")}>
          <Text style={styles.tileGlyph}>🚚</Text><Text style={styles.bold}>{tr("withinDistrict")}</Text><Text style={styles.muted}>{tr("withinDistrictSub")}</Text>
        </Pressable>
        <Pressable style={styles.tile} onPress={() => pick("outstation")}>
          <Text style={styles.tileGlyph}>🛣️</Text><Text style={styles.bold}>{tr("outstation")}</Text><Text style={styles.muted}>{tr("outstationSub")}</Text>
        </Pressable>
        <Pressable style={styles.tile} onPress={() => { setDraft({...draft, vehicleType:"tractor_trolley"}); go("route"); }}>
          <Text style={styles.tileGlyph}>🚜</Text><Text style={styles.bold}>{tr("vehicle_tractor_trolley")}</Text><Text style={styles.muted}>₹650{tr("perHour")}</Text>
        </Pressable>
      </View>
      <Card style={styles.rewards}><Text style={styles.rewardsTitle}>🪙 {tr("rewardsTitle")}</Text><Text style={{color:"#E0E7FF"}}>{tr("rewardsSub")}</Text></Card>
      <Text style={styles.section}>{tr("announcements")}</Text>
      <Card><Text style={styles.bold}>📣 {tr("announcementText")}</Text><Text style={styles.link}>{tr("viewAll")}</Text></Card>
    </ScrollView>
  );
}

export function RouteScreen({ draft, setDraft, go, back }: any) {
  const tr = useT(); const [query, setQuery] = useState("");
  const places = DEMO_PLACES.filter(p => (p.name+p.area).toLowerCase().includes(query.toLowerCase()));
  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={0}>
    <ScrollView style={styles.page} contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
      automaticallyAdjustKeyboardInsets>
      <ScreenTitle title={tr(draft.serviceType==="within_district" ? "withinDistrict" : "outstation")} onBack={back} />
      <Card>
        <View style={styles.routeRow}><View style={[styles.arrow,{backgroundColor:colors.green}]}><Text style={styles.arrowText}>↑</Text></View>
          <View style={{flex:1}}><Text style={styles.bold}>{draft.pickup.name}</Text><Text style={styles.muted}>{draft.pickup.area}</Text></View></View>
        <View style={styles.dash} />
        <View style={styles.routeRow}><View style={[styles.arrow,{backgroundColor:colors.red}]}><Text style={styles.arrowText}>↓</Text></View>
          <TextInput style={styles.dropInput} placeholder={tr("whereDrop")} placeholderTextColor={colors.muted} value={query} onChangeText={setQuery} returnKeyType="search" />
          <View style={styles.plus}><Text style={{fontSize:20}}>＋</Text></View></View>
      </Card>
      <Text style={[styles.link,{textAlign:"center"}]}>◎ {tr("locateOnMap")}</Text>
      <Text style={styles.section}>{tr("recentPlaces")}</Text>
      {places.map(p => (
        <Pressable key={p.id} onPress={() => setDraft({ ...draft, drop: p })}>
          <Card style={[styles.placeRow, draft.drop?.id===p.id && styles.selected]}>
            <Text>📍</Text><View style={{flex:1}}><Text style={styles.bold}>{p.name}</Text><Text style={styles.muted}>{p.area}</Text></View>
            {draft.drop?.id===p.id ? <Text style={styles.link}>✓</Text> : null}
          </Card>
        </Pressable>
      ))}
      <PrimaryButton label={tr("continue")} disabled={!draft.drop} onPress={() => go("load")} />
    </ScrollView>
    </KeyboardAvoidingView>
  );
}

const WEIGHTS = [100,250,500,750,1000,1500,2000,4000,8000];
export function LoadScreen({ draft, setDraft, go, back }: any) {
  const tr = useT();
  const chooseWeight = (weightKg: number) => setDraft({ ...draft, weightKg, vehicleType: recommendVehicle(weightKg) });
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <ScreenTitle title={tr("loadDetails")} onBack={back} />
      <Text style={styles.section}>{tr("whatGoods")}</Text>
      <View style={styles.chips}>
        {GOODS_TYPES.map((g: GoodsType) => <Chip key={g} label={tr(`goods_${g}` as StringKey)} selected={draft.goodsType===g} onPress={() => setDraft({...draft, goodsType:g})} />)}
      </View>
      <Text style={styles.section}>{tr("weight")}</Text>
      <View style={styles.chips}>
        {WEIGHTS.map(w => <Chip key={w} label={w>=1000 ? `${w/1000} ${tr("tonne")}` : `${w} ${tr("kg")}`} selected={draft.weightKg===w} onPress={() => chooseWeight(w)} />)}
      </View>
      <Card><View style={styles.rowBetween}><Text style={styles.bold}>{tr("needLoadingHelp")}</Text>
        <Switch value={draft.loadingHelp} onValueChange={v => setDraft({...draft, loadingHelp:v})} /></View></Card>
      <PrimaryButton label={tr("selectVehicle")} onPress={() => go("vehicle")} />
    </ScrollView>
  );
}

export function VehicleScreen({ draft, setDraft, go, back }: any) {
  const tr = useT();
  const distanceKm = useMemo(() => draft.drop ? haversineKm(draft.pickup, draft.drop) : 0, [draft]);
  const recommended = recommendVehicle(draft.weightKg);
  const sorted = [...VEHICLES].sort((a,b) => (a.type===recommended?-1:0) - (b.type===recommended?-1:0));
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <ScreenTitle title={tr("selectVehicle")} onBack={back} />
      <Text style={styles.muted}>{tr(`goods_${draft.goodsType}` as StringKey)} · {draft.weightKg} {tr("kg")} · {distanceKm} {tr("km")}</Text>
      {sorted.map(v => {
        const fare = estimateFare(v.type, distanceKm, { loadingHelp: draft.loadingHelp });
        const isRec = v.type === recommended, selected = draft.vehicleType === v.type;
        return (
          <Pressable key={v.type} onPress={() => setDraft({...draft, vehicleType: v.type as VehicleType})}>
            <Card style={[styles.vehicleRow, selected && styles.selected]}>
              <VehicleGlyph type={v.type} size={isRec?72:54} />
              <View style={{flex:1}}>
                {isRec ? <Text style={styles.rec}>{tr("recommended")}</Text> : null}
                <Text style={styles.bold}>{tr(`vehicle_${v.type}` as StringKey)}</Text>
                <Text style={styles.muted}>{v.capacityKg} {tr("kg")} · {v.etaMins} {tr("mins")} · {v.dimensionsFt} ft</Text>
              </View>
              <Text style={styles.price}>{v.type==="tractor_trolley" ? `₹650${tr("perHour")}` : formatRupees(fare.total)}</Text>
            </Card>
          </Pressable>
        );
      })}
      <PrimaryButton label={`${tr("proceedWith")} ${tr(`vehicle_${draft.vehicleType}` as StringKey)}`} onPress={() => go("review")} />
    </ScrollView>
  );
}

export function ReviewScreen({ draft, setDraft, go, back, onBook }: any) {
  const tr = useT();
  const distanceKm = draft.drop ? haversineKm(draft.pickup, draft.drop) : 0;
  const fare = estimateFare(draft.vehicleType, distanceKm, { loadingHelp: draft.loadingHelp });
  const vehicle = VEHICLES.find(v => v.type===draft.vehicleType)!;
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <ScreenTitle title={tr("reviewBooking")} onBack={back} />
      <Card>
        <View style={styles.vehicleRow}><VehicleGlyph type={draft.vehicleType} />
          <View style={{flex:1}}><Text style={styles.bold}>{tr(`vehicle_${draft.vehicleType}` as StringKey)}</Text>
          <Text style={styles.muted}>{draft.pickup.name} → {draft.drop?.name}</Text></View>
          <View style={styles.etaBox}><Text style={styles.etaNum}>{vehicle.etaMins}</Text><Text style={styles.muted}>{tr("mins")}</Text></View></View>
        <Text style={styles.freeNote}>◷ {tr("freeLoading",{mins:90})}</Text>
      </Card>
      <Card>
        <View style={styles.rowBetween}><Text style={styles.bold}>{tr("goods")}: {tr(`goods_${draft.goodsType}` as StringKey)} · {draft.weightKg} {tr("kg")}</Text>
          <Text style={styles.link} onPress={() => go("load")}>{tr("changeGoods")}</Text></View>
        <View style={[styles.rowBetween,{marginTop:10}]}><Text style={styles.bold}>{tr("selectVehicle")}: {tr(`vehicle_${draft.vehicleType}` as StringKey)}</Text>
          <Text style={styles.link} onPress={() => go("vehicle")}>{tr("changeVehicle")}</Text></View>
      </Card>
      <Card><Text style={styles.section}>{tr("offers")}</Text><Text style={styles.bold}>🏷️ {tr("applyCoupon")}</Text></Card>
      <Card>
        <Text style={styles.section}>{tr("fareSummary")}</Text>
        <FareRow label={tr("baseFare")} value={fare.baseFare} />
        <FareRow label={`${tr("distanceFare")} (${distanceKm} ${tr("km")})`} value={fare.distanceFare} />
        {fare.loadingHelpFee ? <FareRow label={tr("loadingHelp")} value={fare.loadingHelpFee} /> : null}
        <View style={styles.divider} /><FareRow label={tr("total")} value={fare.total} bold />
      </Card>
      <Card>
        <Text style={styles.muted}>{tr("paymentMethod")}</Text>
        <View style={[styles.chips,{marginTop:8}]}>
          <Chip label={`💵 ${tr("cash")}`} selected={draft.paymentMethod==="cash"} onPress={() => setDraft({...draft,paymentMethod:"cash"})} />
          <Chip label={`📱 ${tr("upi")}`} selected={draft.paymentMethod==="upi"} onPress={() => setDraft({...draft,paymentMethod:"upi"})} />
        </View>
      </Card>
      <PrimaryButton label={`${tr("book")} ${tr(`vehicle_${draft.vehicleType}` as StringKey)} · ${formatRupees(fare.total)}`} onPress={onBook} />
    </ScrollView>
  );
}
function FareRow({ label, value, bold }: any) {
  return <View style={styles.rowBetween}><Text style={bold?styles.bold:styles.muted}>{label}</Text><Text style={bold?styles.price:styles.bold}>{formatRupees(value)}</Text></View>;
}
const styles = StyleSheet.create({
  page:{flex:1,backgroundColor:colors.background}, content:{padding:spacing.md,gap:14,paddingBottom:32},
  promo:{backgroundColor:"#FDE68A",borderRadius:radius.lg,padding:spacing.lg,gap:8},
  promoTitle:{fontSize:24,fontWeight:"800",color:colors.navy}, promoSub:{color:"#475569"},
  promoBtn:{backgroundColor:colors.primary,alignSelf:"flex-start",borderRadius:10,paddingHorizontal:16,paddingVertical:10,marginTop:6},
  pickupCard:{flexDirection:"row",alignItems:"center",gap:12,marginTop:-6}, pin:{color:colors.green,fontSize:22},
  bold:{fontWeight:"700",color:colors.ink,fontSize:16}, muted:{color:colors.muted}, link:{color:colors.primary,fontWeight:"700"},
  section:{fontSize:17,fontWeight:"800",color:colors.ink,marginTop:4},
  tiles:{flexDirection:"row",gap:10}, tile:{flex:1,backgroundColor:"#fff",borderRadius:radius.lg,borderWidth:1,borderColor:colors.border,padding:14,gap:6,minHeight:132},
  tileGlyph:{fontSize:38}, rewards:{backgroundColor:"#4C1D95",gap:4}, rewardsTitle:{color:"#fff",fontWeight:"800",fontSize:17},
  routeRow:{flexDirection:"row",alignItems:"center",gap:12}, arrow:{width:34,height:34,borderRadius:17,alignItems:"center",justifyContent:"center"},
  arrowText:{color:"#fff",fontWeight:"800"}, dash:{borderLeftWidth:2,borderStyle:"dashed",borderColor:colors.border,height:22,marginLeft:16,marginVertical:4},
  dropInput:{flex:1,borderWidth:1,borderColor:colors.border,borderRadius:radius.md,padding:14,fontSize:16,color:colors.ink},
  plus:{width:42,height:42,borderRadius:21,backgroundColor:colors.background,alignItems:"center",justifyContent:"center"},
  placeRow:{flexDirection:"row",gap:12,alignItems:"center"}, selected:{borderColor:colors.primary,borderWidth:2,backgroundColor:colors.sky},
  chips:{flexDirection:"row",flexWrap:"wrap",gap:10}, vehicleRow:{flexDirection:"row",alignItems:"center",gap:14},
  rec:{color:colors.primary,fontWeight:"800",fontSize:12,textTransform:"uppercase"}, price:{fontWeight:"800",fontSize:18,color:colors.ink},
  etaBox:{backgroundColor:colors.background,borderRadius:radius.md,padding:10,alignItems:"center"}, etaNum:{fontSize:22,fontWeight:"800",color:colors.ink},
  freeNote:{backgroundColor:colors.sky,borderRadius:radius.md,padding:12,marginTop:12,color:colors.ink},
  rowBetween:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",paddingVertical:4},
  divider:{height:1,backgroundColor:colors.border,marginVertical:8},
});
