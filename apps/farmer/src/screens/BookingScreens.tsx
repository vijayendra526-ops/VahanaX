import React, { useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { DEMO_PLACES, GOODS_TYPES, VEHICLES, colors, estimateFare, formatRupees, haversineKm, radius, recommendVehicle, spacing,
  type GoodsType, type StringKey, type VehicleType } from "@vahanax/shared";
import { Card, Chip, Icon, MockMap, PrimaryButton, ScreenTitle, VehicleArt, VehicleGlyph, useT, type IconName } from "../components/ui";
import type { BookingDraft } from "../types";

const GOODS_ICON: Record<string, IconName> = {
  paddy: "leaf", vegetables: "basket", fruits: "fruit", coconut: "coconut",
  fertilizer: "bag", seeds: "seeds", cotton: "cotton", turmeric: "spice", other: "box",
};

export function HomeScreen({ draft, setDraft, go }: { draft: BookingDraft; setDraft: (d: BookingDraft) => void; go: (s: any) => void }) {
  const tr = useT();
  const pick = (serviceType: BookingDraft["serviceType"]) => { setDraft({ ...draft, serviceType }); go("route"); };
  return (
    <ScrollView style={styles.homePage} contentContainerStyle={styles.content}>
      <View style={styles.promo}>
        <View style={{flex:1}}>
          <Text style={styles.promoTitle}>{tr("promoTitle")}</Text>
          <Text style={styles.promoSub}>{tr("promoSub")}</Text>
          <View style={styles.promoBtn}><Text style={{color:"#fff",fontWeight:"700"}}>{tr("knowMore")} →</Text></View>
        </View>
        <VehicleArt type="mini_truck" width={118} />
      </View>
      <Pressable onPress={() => go("route")} style={styles.pickupWrap}>
        <Card style={styles.pickupCard}>
          <View style={styles.pickupDot}><Icon name="pin" size={19} color="#fff" /></View>
          <View style={{flex:1}}><Text style={styles.bold}>{tr("pickUpFrom")}</Text><Text style={styles.muted}>{draft.pickup.name}, {draft.pickup.area}</Text></View>
          <Icon name="chevron" size={20} color={colors.muted} />
        </Card>
      </Pressable>
      <Text style={styles.section}>{tr("chooseService")}</Text>
      <View style={styles.tiles}>
        <Pressable style={styles.tile} onPress={() => pick("within_district")}>
          <VehicleArt type="pickup" width={92} />
          <Text style={styles.tileTitle}>{tr("withinDistrict")}</Text><Text style={styles.tileSub}>{tr("withinDistrictSub")}</Text>
        </Pressable>
        <Pressable style={styles.tile} onPress={() => pick("outstation")}>
          <View style={styles.tileArt}><Icon name="road" size={64} /></View>
          <Text style={styles.tileTitle}>{tr("outstation")}</Text><Text style={styles.tileSub}>{tr("outstationSub")}</Text>
        </Pressable>
      </View>
      <Pressable style={styles.tileWide} onPress={() => { setDraft({...draft, vehicleType:"tractor_trolley"}); go("route"); }}>
        <VehicleArt type="tractor_trolley" width={92} />
        <View style={{flex:1}}><Text style={styles.tileTitle}>{tr("vehicle_tractor_trolley")}</Text><Text style={styles.tileSub}>₹650{tr("perHour")}</Text></View>
        <Icon name="chevron" size={20} color={colors.muted} />
      </Pressable>
      <Card style={styles.rewards}>
        <Icon name="coin" size={48} />
        <View style={{flex:1}}><Text style={styles.rewardsTitle}>{tr("rewardsTitle")}</Text><Text style={{color:"#E0E7FF"}}>{tr("rewardsSub")}</Text></View>
      </Card>
      <Text style={styles.section}>{tr("announcements")}</Text>
      <Card style={styles.announce}>
        <View style={styles.announceIcon}><Icon name="megaphone" size={24} color={colors.orange} /></View>
        <View style={{flex:1}}><Text style={styles.bold}>{tr("announcementText")}</Text><Text style={styles.link}>{tr("viewAll")}</Text></View>
      </Card>
      <Pressable onPress={() => go("route")}>
        <Card style={styles.announce}>
          <View style={styles.announceIcon}><Icon name="repeat" size={24} color={colors.primary} /></View>
          <View style={{flex:1}}><Text style={styles.bold}>{tr("bookAgain")}</Text><Text style={styles.muted}>{draft.pickup.name}</Text></View>
        </Card>
      </Pressable>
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
      <ScreenTitle title={tr(draft.serviceType==="within_district" ? "withinDistrict" : "outstation")} onBack={back} step={0} steps={3} />
      <Card style={styles.routeCard}>
        <View style={styles.routeRow}><View style={[styles.arrow,{backgroundColor:colors.green}]}><Icon name="arrowUp" size={19} color="#fff" /></View>
          <View style={[styles.routeBox,{flex:1}]}><Text style={styles.bold}>{draft.pickup.name}</Text><Text style={styles.muted}>{draft.pickup.area}</Text></View></View>
        <View style={styles.dash} />
        <View style={styles.routeRow}><View style={[styles.arrow,{backgroundColor:colors.red}]}><Icon name="arrowDown" size={19} color="#fff" /></View>
          <TextInput style={styles.dropInput} placeholder={tr("whereDrop")} placeholderTextColor={colors.muted} value={query} onChangeText={setQuery} returnKeyType="search" />
          <View style={styles.plus}><Icon name="plus" size={20} color={colors.ink} /></View></View>
      </Card>
      <View style={styles.locateRow}><Icon name="locate" size={18} color={colors.primary} /><Text style={styles.link}>{tr("locateOnMap")}</Text></View>
      <MockMap pickupLabel={draft.pickup.area} dropLabel={draft.drop?.area ?? tr("drop")} progress={draft.drop ? 0.35 : 0.08} height={260} vehicleType={draft.vehicleType} />
      <Text style={styles.section}>{tr("recentPlaces")}</Text>
      {places.map(p => (
        <Pressable key={p.id} onPress={() => setDraft({ ...draft, drop: p })}>
          <Card style={[styles.placeRow, draft.drop?.id===p.id && styles.selected]}>
            <Icon name="pin" size={22} color={colors.red} />
            <View style={{flex:1}}><Text style={styles.bold}>{p.name}</Text><Text style={styles.muted}>{p.area}</Text></View>
            {draft.drop?.id===p.id ? <Icon name="check" size={20} color={colors.primary} /> : null}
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
  const tr = useT(); const [when, setWhen] = useState("now");
  const chooseWeight = (weightKg: number) => setDraft({ ...draft, weightKg, vehicleType: recommendVehicle(weightKg) });
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <ScreenTitle title={tr("loadDetails")} sub={`${draft.pickup.name} → ${draft.drop?.name ?? ""}`} onBack={back} step={1} steps={3} />
      <View style={styles.restricted}><Icon name="box" size={22} color="#B45309" /><Text style={styles.restrictedText}>{tr("restrictedItems")}</Text></View>
      <Text style={styles.section}>{tr("whatGoods")}</Text>
      <View style={styles.goodsGrid}>
        {GOODS_TYPES.map((g: GoodsType) => (
          <Pressable key={g} onPress={() => setDraft({...draft, goodsType:g})}
            style={[styles.goodsTile, draft.goodsType===g && styles.goodsTileOn]}>
            <Icon name={GOODS_ICON[g]} size={38} color={draft.goodsType===g ? colors.primary : colors.navy} />
            <Text style={[styles.goodsLabel, draft.goodsType===g && styles.goodsLabelOn]}>{tr(`goods_${g}` as StringKey)}</Text>
          </Pressable>
        ))}
      </View>
      <Card>
        <Text style={styles.section}>{tr("weight")}</Text>
        <Text style={styles.weightValue}>{draft.weightKg>=1000 ? `${draft.weightKg/1000} ${tr("tonne")}` : `${draft.weightKg} ${tr("kg")}`}</Text>
        <View style={styles.chips}>
          {WEIGHTS.map(w => <Chip key={w} label={w>=1000 ? `${w/1000} ${tr("tonne")}` : `${w} ${tr("kg")}`} selected={draft.weightKg===w} onPress={() => chooseWeight(w)} />)}
        </View>
      </Card>
      <Text style={styles.section}>{tr("whenNeeded")}</Text>
      <View style={styles.chips}>
        {(["now","today","tomorrow"] as const).map(w =>
          <Chip key={w} label={tr(w)} selected={when===w} onPress={() => setWhen(w)} />)}
      </View>
      <Card><View style={styles.rowBetween}><Text style={styles.bold}>{tr("needLoadingHelp")}</Text>
        <Switch value={draft.loadingHelp} onValueChange={v => setDraft({...draft, loadingHelp:v})} trackColor={{true: colors.green}} /></View></Card>
      <PrimaryButton label={tr("seeVehicles")} onPress={() => go("vehicle")} />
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
      <ScreenTitle title={tr("selectVehicle")} sub={`${tr(`goods_${draft.goodsType}` as StringKey)} · ${draft.weightKg} ${tr("kg")} · ${distanceKm} ${tr("km")}`} onBack={back} step={2} steps={3} />
      <MockMap pickupLabel={draft.pickup.area} dropLabel={draft.drop?.area ?? ""} progress={0.3} height={150} vehicleType={draft.vehicleType} />
      {sorted.map(v => {
        const fare = estimateFare(v.type, distanceKm, { loadingHelp: draft.loadingHelp });
        const isRec = v.type === recommended, selected = draft.vehicleType === v.type;
        const tooSmall = v.capacityKg < draft.weightKg;
        return (
          <Pressable key={v.type} onPress={() => setDraft({...draft, vehicleType: v.type as VehicleType})}>
            <Card style={[styles.vehicleRow, isRec && styles.vehicleRec, selected && styles.selected, tooSmall && styles.tooSmall]}>
              <VehicleArt type={v.type} width={isRec ? 118 : 86} />
              <View style={{flex:1}}>
                {isRec ? <Text style={styles.rec}>{tr("recommended")}</Text> : null}
                <Text style={isRec ? styles.vehicleNameBig : styles.bold}>{tr(`vehicle_${v.type}` as StringKey)}</Text>
                <Text style={styles.muted}>{v.capacityKg} {tr("kg")} · {v.etaMins} {tr("mins")} · {v.dimensionsFt} ft</Text>
                {tooSmall ? <View style={styles.tooSmallBadge}><Text style={styles.tooSmallText}>{tr("tooSmall")}</Text></View> : null}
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
      <Card style={{borderRadius:20}}>
        <View style={styles.vehicleRow}><VehicleArt type={draft.vehicleType} width={92} />
          <View style={{flex:1}}><Text style={styles.vehicleNameBig}>{tr(`vehicle_${draft.vehicleType}` as StringKey)}</Text>
          <Text style={styles.muted}>{draft.pickup.name} → {draft.drop?.name}</Text></View>
          <View style={styles.etaBox}><Text style={styles.etaNum}>{vehicle.etaMins}</Text><Text style={styles.muted}>{tr("mins")}</Text></View></View>
        <View style={styles.freeNote}><Icon name="clock" size={19} color={colors.primary} /><Text style={styles.freeText}>{tr("freeLoading",{mins:90})}</Text></View>
      </Card>
      <Card>
        <View style={styles.rowBetween}><Text style={styles.bold}>{tr("goods")}: {tr(`goods_${draft.goodsType}` as StringKey)} · {draft.weightKg} {tr("kg")}</Text>
          <Text style={styles.link} onPress={() => go("load")}>{tr("changeGoods")}</Text></View>
        <View style={[styles.rowBetween,{marginTop:10}]}><Text style={styles.bold}>{tr("vehicle")}: {tr(`vehicle_${draft.vehicleType}` as StringKey)}</Text>
          <Text style={styles.link} onPress={() => go("vehicle")}>{tr("changeVehicle")}</Text></View>
      </Card>
      <Card>
        <Text style={styles.section}>{tr("offers")}</Text>
        <View style={styles.offerRow}><Icon name="tag" size={22} color={colors.green} /><Text style={styles.bold}>{tr("applyCoupon")}</Text></View>
      </Card>
      <Card>
        <Text style={styles.section}>{tr("fareSummary")}</Text>
        <FareRow label={tr("baseFare")} value={fare.baseFare} />
        <FareRow label={`${tr("distanceFare")} (${distanceKm} ${tr("km")})`} value={fare.distanceFare} />
        {fare.loadingHelpFee ? <FareRow label={tr("loadingHelp")} value={fare.loadingHelpFee} /> : null}
        <View style={styles.divider} /><FareRow label={tr("total")} value={fare.total} bold />
      </Card>
      <Card style={{borderRadius:22}}>
        <View style={styles.rowBetween}>
          <Text style={styles.muted}>{tr("paymentMethod")}</Text>
          <Text style={styles.payAmount}>{formatRupees(fare.total)}</Text>
        </View>
        <View style={[styles.chips,{marginTop:8}]}>
          <Chip icon="cash" label={tr("cash")} selected={draft.paymentMethod==="cash"} onPress={() => setDraft({...draft,paymentMethod:"cash"})} />
          <Chip icon="upi" label={tr("upi")} selected={draft.paymentMethod==="upi"} onPress={() => setDraft({...draft,paymentMethod:"upi"})} />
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
  page:{flex:1,backgroundColor:colors.background}, homePage:{flex:1,backgroundColor:colors.homeBg},
  content:{padding:spacing.md,gap:14,paddingBottom:32},
  promo:{flexDirection:"row",alignItems:"center",backgroundColor:colors.promo,borderRadius:22,padding:spacing.lg,gap:8,paddingBottom:52},
  promoTitle:{fontSize:24,fontWeight:"800",color:colors.navy,lineHeight:30}, promoSub:{color:"#475569",marginTop:6},
  promoBtn:{backgroundColor:colors.primary,alignSelf:"flex-start",borderRadius:10,paddingHorizontal:16,paddingVertical:10,marginTop:12},
  pickupWrap:{marginTop:-38,marginHorizontal:6},
  pickupCard:{flexDirection:"row",alignItems:"center",gap:12,borderRadius:18},
  pickupDot:{width:36,height:36,borderRadius:18,backgroundColor:colors.green,alignItems:"center",justifyContent:"center"},
  bold:{fontWeight:"700",color:colors.ink,fontSize:16}, muted:{color:colors.muted,fontSize:13.5}, link:{color:colors.primary,fontWeight:"700"},
  section:{fontSize:17,fontWeight:"800",color:colors.ink,marginTop:4},
  tiles:{flexDirection:"row",gap:12},
  tile:{flex:1,backgroundColor:"#fff",borderRadius:20,padding:16,gap:6,minHeight:158,shadowColor:"#0A2A6B",shadowOpacity:0.08,shadowRadius:14,shadowOffset:{width:0,height:5},elevation:3},
  tileWide:{flexDirection:"row",alignItems:"center",gap:14,backgroundColor:"#fff",borderRadius:20,padding:16,shadowColor:"#0A2A6B",shadowOpacity:0.08,shadowRadius:14,shadowOffset:{width:0,height:5},elevation:3},
  tileArt:{height:64,justifyContent:"center"},
  tileTitle:{fontSize:14.5,fontWeight:"800",color:colors.ink}, tileSub:{color:colors.muted,fontSize:12.5,lineHeight:17},
  rewards:{flexDirection:"row",alignItems:"center",gap:14,backgroundColor:"#4C1D95"}, rewardsTitle:{color:"#fff",fontWeight:"800",fontSize:17},
  announce:{flexDirection:"row",alignItems:"center",gap:14},
  announceIcon:{width:46,height:46,borderRadius:14,backgroundColor:colors.sky,alignItems:"center",justifyContent:"center"},
  routeCard:{borderRadius:22},
  routeRow:{flexDirection:"row",alignItems:"center",gap:12}, arrow:{width:36,height:36,borderRadius:18,alignItems:"center",justifyContent:"center"},
  routeBox:{backgroundColor:colors.background,borderRadius:14,padding:12},
  dash:{borderLeftWidth:2,borderStyle:"dashed",borderColor:colors.border,height:20,marginLeft:17,marginVertical:4},
  dropInput:{flex:1,borderWidth:1,borderColor:colors.border,borderRadius:14,padding:14,fontSize:16,color:colors.ink,backgroundColor:"#fff"},
  plus:{width:44,height:44,borderRadius:22,backgroundColor:colors.background,alignItems:"center",justifyContent:"center"},
  locateRow:{flexDirection:"row",alignItems:"center",justifyContent:"center",gap:7},
  placeRow:{flexDirection:"row",gap:12,alignItems:"center"}, selected:{borderColor:colors.primary,borderWidth:2,backgroundColor:colors.sky},
  restricted:{flexDirection:"row",alignItems:"center",gap:10,backgroundColor:colors.warningBg,borderRadius:18,padding:14},
  restrictedText:{color:"#92400E",fontWeight:"700",flex:1},
  goodsGrid:{flexDirection:"row",flexWrap:"wrap",gap:10},
  goodsTile:{width:"31.5%",backgroundColor:"#fff",borderRadius:16,paddingVertical:16,alignItems:"center",gap:8,borderWidth:1,borderColor:colors.border},
  goodsTileOn:{borderColor:colors.primary,borderWidth:2,backgroundColor:colors.sky},
  goodsLabel:{fontSize:13.5,fontWeight:"600",color:colors.ink,textAlign:"center"}, goodsLabelOn:{color:colors.primaryDark,fontWeight:"800"},
  weightValue:{fontSize:29,fontWeight:"800",color:colors.navy,marginVertical:8},
  chips:{flexDirection:"row",flexWrap:"wrap",gap:10}, vehicleRow:{flexDirection:"row",alignItems:"center",gap:14},
  vehicleRec:{borderColor:colors.primary,borderWidth:2,borderRadius:20,backgroundColor:colors.sky},
  vehicleNameBig:{fontSize:19,fontWeight:"800",color:colors.ink},
  tooSmall:{opacity:0.45}, tooSmallBadge:{alignSelf:"flex-start",backgroundColor:"#FCE7F3",borderRadius:999,paddingHorizontal:9,paddingVertical:3,marginTop:5},
  tooSmallText:{color:"#BE185D",fontSize:11.5,fontWeight:"800"},
  rec:{color:colors.primary,fontWeight:"800",fontSize:12,textTransform:"uppercase"}, price:{fontWeight:"800",fontSize:17,color:colors.ink},
  etaBox:{backgroundColor:colors.background,borderRadius:14,padding:10,alignItems:"center"}, etaNum:{fontSize:22,fontWeight:"800",color:colors.ink},
  freeNote:{flexDirection:"row",alignItems:"center",gap:9,backgroundColor:"#E3EFFF",borderRadius:14,padding:12,marginTop:12},
  freeText:{color:colors.ink,flex:1},
  offerRow:{flexDirection:"row",alignItems:"center",gap:10,marginTop:8},
  payAmount:{fontSize:20,fontWeight:"800",color:colors.ink},
  rowBetween:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",paddingVertical:4},
  divider:{height:1,backgroundColor:colors.border,marginVertical:8,borderStyle:"dashed"},
});
