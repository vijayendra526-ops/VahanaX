import React, { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { VEHICLES, colors, formatRupees, weightLabel, type Booking, type StringKey, type VehicleType } from "@vahanax/shared";
import { AppHead, Avatar, BillRow, Card, Chip, GhostButton, Icon, Label, Logo, MenuList, MockMap, Plate, PrimaryButton, RouteSummary, Stars, Toggle, shadows, useF, useLang, useT, useToast } from "../components/ui";
import { TRIP_OTP } from "../services/mockApi";

// Demo earnings split shown in the prototype (90% driver / 10% app).
// The real commission decision is still open: DEFAULT_RATE_CONFIG.commissionPercent = null.
const DEMO_DRIVER_SHARE = 0.9;
export const driverEarnings = (tripFare: number) => Math.round(tripFare * DEMO_DRIVER_SHARE);

// ---------------- Registration ----------------
export function RegistrationScreen({ onDone }: { onDone: () => void }) {
  const tr = useT(); const f = useF(); const toast = useToast();
  const [name, setName] = useState(tr("driverName"));
  const [vehicleType, setVehicleType] = useState<VehicleType>("mini_truck");
  const [vehicleNumber, setVehicleNumber] = useState("AP 39 TX 4821");
  const [docs, setDocs] = useState<Record<string, boolean>>({});
  const docRows = [
    { id: "rc", title: tr("docRc"), sub: tr("docRcSub") },
    { id: "license", title: tr("docLicense"), sub: tr("docLicenseSub") },
    { id: "insurance", title: tr("docInsurance"), sub: tr("docInsuranceSub") },
  ];
  return (
    <View style={{ flex: 1, backgroundColor: colors.scrollBg }}>
      <AppHead title={tr("driverRegistration")} sub={tr("driverRegSub")} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.pad} keyboardShouldPersistTaps="handled">
        <Label first>{tr("yourName")}</Label>
        <TextInput style={[styles.input, f(700)]} value={name} onChangeText={setName} />
        <Label>{tr("vehicleType")}</Label>
        <View style={styles.chips}>
          {VEHICLES.map(v => (
            <Chip key={v.type} label={tr(`vehicle_${v.type}` as StringKey)}
              selected={vehicleType === v.type} onPress={() => setVehicleType(v.type)} />
          ))}
        </View>
        <Label>{tr("vehicleNumber")}</Label>
        <TextInput style={[styles.input, f(700)]} value={vehicleNumber} onChangeText={setVehicleNumber} autoCapitalize="characters" />
        <Label>{tr("uploadDocs")}</Label>
        {docRows.map(d => {
          const done = !!docs[d.id];
          return (
            <Pressable key={d.id} onPress={() => setDocs({ ...docs, [d.id]: !done })}
              style={[styles.docRow, done && styles.docRowDone]}>
              <Icon name={done ? "check" : "upload"} size={22} color={done ? colors.green : colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.docTitle, f(800)]}>{d.title}</Text>
                <Text style={[styles.docSub, f(600)]}>{d.sub}</Text>
              </View>
              <Text style={[styles.docAction, f(800), done && { color: colors.greenDark }]}>
                {done ? tr("uploaded") : tr("upload")}
              </Text>
            </Pressable>
          );
        })}
        <Text style={[styles.hint, f(600)]}>{tr("docHint")}</Text>
      </ScrollView>
      <View style={styles.footer}>
        <PrimaryButton label={tr("completeRegistration")} onPress={() => { toast(tr("regCompleteToast")); onDone(); }} />
      </View>
    </View>
  );
}

// ---------------- Driver home ----------------
export function DriverHomeScreen({ online, setOnline, go }: { online: boolean; setOnline: (v: boolean) => void; go: (s: any) => void }) {
  const tr = useT(); const f = useF(); const toast = useToast();
  const toggle = (v: boolean) => { setOnline(v); toast(v ? tr("onlineToast") : tr("offlineToast")); };
  return (
    <View style={{ flex: 1, backgroundColor: colors.scrollBg }}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View>
          <MockMap pickupLabel="Kaikalur" dropLabel="Gudivada" height={205} progress={0.12} />
          <View style={styles.homeHead}>
            <Logo size={42} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.hello, f(800)]}>{tr("helloDriver")}</Text>
              <Text style={[styles.helloSub, f(600)]}>{tr("vehicle_mini_truck")} · AP 39 TX 4821</Text>
            </View>
            <Pressable style={styles.bell} onPress={() => toast(tr("noNotifications"))}>
              <Icon name="bell" size={21} color={colors.ink} />
            </Pressable>
          </View>
        </View>
        <View style={styles.homeSheet}>
          <View style={styles.grip} />
          <View style={styles.onlineCard}>
            <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
              <Defs><LinearGradient id="oc" x1="0" y1="0" x2="1" y2="0.3">
                <Stop offset="0" stopColor={online ? colors.greenDark : colors.body}/>
                <Stop offset="1" stopColor={online ? colors.green : colors.ink2}/>
              </LinearGradient></Defs>
              <Rect x="0" y="0" width="100%" height="100%" fill="url(#oc)"/>
            </Svg>
            <View style={{ flex: 1 }}>
              <Text style={[styles.onlineTitle, f(800)]}>{online ? tr("youAreOnline") : tr("youAreOffline")}</Text>
              <Text style={[styles.onlineSub, f(600)]}>{online ? tr("onlineSub") : tr("offlineSub")}</Text>
            </View>
            <Toggle big value={online} onChange={toggle} />
          </View>
          <View style={styles.statGrid}>
            <Stat value="₹2,840" label={tr("todayEarnings")} />
            <Stat value="6" label={tr("tripsToday")} />
            <Stat value="4.8 ★" label={tr("statRating")} />
          </View>
          {online ? (
            <PrimaryButton label={tr("newRequestCta")} onPress={() => go("request")} />
          ) : (
            <Text style={[styles.offlineHint, f(600)]}>{tr("offlineHint")}</Text>
          )}
          <View style={styles.peakBanner}>
            <View style={styles.peakIcon}><Icon name="wallet" size={24} color={colors.amber} /></View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.peakTitle, f(800)]}>{tr("peakTitle")}</Text>
              <Text style={[styles.peakSub, f(600)]}>{tr("peakSub")}</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
function Stat({ value, label }: { value: string; label: string }) {
  const f = useF();
  return (
    <View style={styles.statCard}>
      <Text style={[styles.statValue, f(800)]}>{value}</Text>
      <Text style={[styles.statLabel, f(700)]}>{label}</Text>
    </View>
  );
}

// ---------------- New request ----------------
export function RequestScreen({ request, onAccept, onReject }: { request: Booking; onAccept: () => void; onReject: () => void }) {
  const tr = useT(); const f = useF(); const toast = useToast(); const { lang } = useLang();
  const tripFare = request.fare.total;
  const earn = driverEarnings(tripFare);
  return (
    <View style={{ flex: 1, backgroundColor: colors.scrollBg }}>
      <AppHead title={tr("newBookingRequest")} sub={tr("farmerWaiting")} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.pad}>
        <View style={styles.requestCard}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
            <View style={styles.pulseDot} />
            <Text style={[styles.requestTitle, f(800)]}>{tr("bookingRequest")}</Text>
            <View style={{ flex: 1 }} />
            <View style={styles.timerPill}><Text style={[styles.timerText, f(800)]}>0:28</Text></View>
          </View>
          <View style={{ marginTop: 14 }}>
            <RouteSummary pickup={request.pickup} drop={request.drop} distanceKm={request.fare.distanceKm} />
          </View>
          <View style={styles.metaGrid}>
            <Meta label={tr("distance")} value={`${request.fare.distanceKm} ${tr("km")}`} />
            <Meta label={tr(`goods_${request.goodsType}` as StringKey)} value={weightLabel(lang, request.weightKg)} />
            <Meta label={tr("loadingHelpShort")} value={request.loadingHelp ? tr("helpers2") : "—"} />
          </View>
          <View style={styles.earnBox}>
            <Text style={[styles.earnLabel, f(700)]}>{tr("yourEarnings90")}</Text>
            <Text style={[styles.earnAmount, f(800)]}>{formatRupees(earn)}</Text>
            <Text style={[styles.earnHint, f(600)]}>{tr("commissionHint", { fare: formatRupees(tripFare) })}</Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 13, marginTop: 16 }}>
            <Avatar letter="R" size={50} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.personName, f(800)]}>{tr("farmerName")}</Text>
              <Text style={[styles.personSub, f(600)]}>{tr("farmerMeta", { place: request.pickup.name })}</Text>
            </View>
          </View>
        </View>
      </ScrollView>
      <View style={[styles.footer, { flexDirection: "row", gap: 12 }]}>
        <GhostButton label={tr("reject")} style={{ flex: 1 }}
          onPress={() => { toast(tr("rejectToast")); onReject(); }} />
        <PrimaryButton label={tr("accept")} style={{ flex: 1.6 }}
          onPress={() => { toast(tr("acceptToast")); onAccept(); }} />
      </View>
    </View>
  );
}
function Meta({ label, value }: { label: string; value: string }) {
  const f = useF();
  return (
    <View style={styles.metaCard}>
      <Text style={[styles.metaLabel, f(700)]}>{label}</Text>
      <Text style={[styles.metaValue, f(800)]}>{value}</Text>
    </View>
  );
}

// ---------------- Pickup ----------------
export function PickupScreen({ request, onStartTrip }: { request: Booking; onStartTrip: () => void }) {
  const tr = useT(); const f = useF(); const toast = useToast();
  const [arrived, setArrived] = useState(false);
  return (
    <View style={{ flex: 1, backgroundColor: colors.scrollBg }}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <MockMap pickupLabel={request.pickup.name} dropLabel={request.drop.name} height={176} progress={0.1} />
        <View style={styles.trackSheet}>
          <View style={styles.grip} />
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.trackEta, f(800)]}>12 {tr("min")}</Text>
              <Text style={[styles.trackSub, f(600)]}>{tr("toPickup", { place: request.pickup.name })}</Text>
            </View>
            <Pressable style={styles.navigateBtn} onPress={() => toast(tr("navigateToast"))}>
              <Icon name="navigation" size={18} color="#fff" />
              <Text style={[styles.navigateText, f(800)]}>{tr("navigate")}</Text>
            </Pressable>
          </View>
          <View style={{ marginTop: 16 }}>
            <RouteSummary pickup={request.pickup} drop={request.drop} distanceKm={request.fare.distanceKm} />
          </View>
          {request.loadingHelp ? (
            <Text style={[styles.helpersNote, f(700)]}>{tr("loadingHelpersArranged")}</Text>
          ) : null}
          <Card style={{ borderRadius: 18, marginTop: 14 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 13 }}>
              <Avatar letter="R" size={50} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.personName, f(800)]}>{tr("farmerName")}</Text>
                <Text style={[styles.personSub, f(600)]}>{tr("farmerMeta", { place: request.pickup.name })}</Text>
              </View>
            </View>
            <View style={{ flexDirection: "row", gap: 10, marginTop: 14 }}>
              <Pressable style={styles.callBtn} onPress={() => toast(tr("callFarmerToast"))}>
                <Icon name="phone" size={18} color="#fff" /><Text style={[styles.callText, f(800)]}>{tr("callFarmer")}</Text>
              </Pressable>
              <Pressable style={styles.msgBtn} onPress={() => toast(tr("chat"))}>
                <Icon name="chat" size={18} color={colors.ink} /><Text style={[styles.msgText, f(800)]}>{tr("chat")}</Text>
              </Pressable>
            </View>
          </Card>
          {arrived ? (
            <>
              <View style={styles.otpBanner}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.otpBannerTitle, f(800)]}>{tr("askOtp")}</Text>
                  <Text style={[styles.otpBannerSub, f(600)]}>{tr("askOtpSub")}</Text>
                </View>
                <Text style={[styles.otpCode, f(800)]}>{TRIP_OTP}</Text>
              </View>
              <View style={{ marginTop: 14 }}>
                <PrimaryButton label={tr("confirmOtpStart")} onPress={onStartTrip} />
              </View>
            </>
          ) : (
            <View style={{ marginTop: 16 }}>
              <PrimaryButton label={tr("arrivedPickup")}
                onPress={() => { setArrived(true); toast(tr("arrivedToast")); }} />
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

// ---------------- Active trip (driver) ----------------
export function DriverTripScreen({ request, onComplete }: { request: Booking; onComplete: () => void }) {
  const tr = useT(); const f = useF(); const toast = useToast();
  const [progress, setProgress] = useState(8);
  const doneRef = useRef(false);
  useEffect(() => {
    const id = setInterval(() => setProgress(p => Math.min(100, p + 1.1)), 320);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (progress >= 100 && !doneRef.current) {
      doneRef.current = true;
      const id = setTimeout(onComplete, 700);
      return () => clearTimeout(id);
    }
  }, [progress, onComplete]);
  const eta = Math.max(1, Math.round(42 * (1 - progress / 100)));
  const steps = [tr("stepPicked"), tr("stepOnWay"), tr("stepNear")];
  const activeStep = progress < 15 ? 0 : progress < 80 ? 1 : 2;
  return (
    <View style={{ flex: 1, backgroundColor: colors.scrollBg }}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <MockMap pickupLabel={request.pickup.name} dropLabel={request.drop.name} height={252} progress={progress / 100} />
        <View style={styles.trackSheet}>
          <View style={styles.grip} />
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
            <View>
              <Text style={[styles.trackEta, f(800)]}>{eta} {tr("min")}</Text>
              <Text style={[styles.trackSub, f(600)]}>{tr("toReach", { place: request.drop.name })}</Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={[styles.trackPct, f(800)]}>{Math.round(progress)}%</Text>
              <Text style={[styles.trackSub, f(600)]}>{tr("tripCompletePct")}</Text>
            </View>
          </View>
          <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${progress}%` }]} /></View>
          <View style={styles.stepsRow}>
            {steps.map((s, i) => (
              <View key={s} style={styles.stepCol}>
                <View style={[styles.stepCircle,
                  i < activeStep && { backgroundColor: colors.green, borderColor: colors.green },
                  i === activeStep && { backgroundColor: "#fff", borderColor: colors.legacyBlue, borderWidth: 3 }]}>
                  {i < activeStep ? <Icon name="check" size={14} color="#fff" strokeWidth={3} />
                    : <View style={[styles.stepDot, i === activeStep && { backgroundColor: colors.legacyBlue }]} />}
                </View>
                <Text style={[styles.stepLabel, f(700), i === activeStep && { color: colors.legacyBlue }]}>{s}</Text>
              </View>
            ))}
          </View>
          <View style={{ flexDirection: "row", gap: 10, marginTop: 18 }}>
            <Pressable style={styles.callBtn} onPress={() => toast(tr("callFarmerToast"))}>
              <Icon name="phone" size={18} color="#fff" /><Text style={[styles.callText, f(800)]}>{tr("callFarmer")}</Text>
            </Pressable>
            <Pressable style={styles.msgBtn} onPress={() => setProgress(100)}>
              <Icon name="ff" size={18} color={colors.ink} /><Text style={[styles.msgText, f(800)]}>{tr("fastForward")}</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

// ---------------- Complete (driver) ----------------
export function DriverCompleteScreen({ request, go }: { request: Booking; go: (s: any) => void }) {
  const tr = useT(); const f = useF(); const toast = useToast(); const { lang } = useLang();
  const [stars, setStars] = useState(5);
  const tripFare = request.fare.total;
  const earn = driverEarnings(tripFare);
  return (
    <View style={{ flex: 1, backgroundColor: colors.scrollBg }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.pad}>
        <View style={{ alignItems: "center", paddingTop: 14 }}>
          <View style={styles.successRing}><Icon name="check" size={40} color={colors.green} strokeWidth={3} /></View>
          <Text style={[styles.completeTitle, f(800)]}>{tr("completeTitle")}</Text>
          <Text style={[styles.completeSub, f(600)]}>
            {request.pickup.name} → {request.drop.name} · {tr("deliveredLine", { crop: tr(`goods_${request.goodsType}` as StringKey), weight: weightLabel(lang, request.weightKg) })}
          </Text>
        </View>
        <Card style={{ borderRadius: 18, marginTop: 20 }}>
          <BillRow label={tr("tripFare")} value={formatRupees(tripFare)} />
          <BillRow label={tr("appCommission")} value={`−${formatRupees(tripFare - earn)}`} />
          <BillRow label={tr("yourEarnings")} value={formatRupees(earn)} bold />
        </Card>
        <Text style={[styles.rateLabel, f(800)]}>{tr("farmerRating")}</Text>
        <Stars rating={stars} onRate={n => { setStars(n); toast(tr("starsGiven", { n })); }} />
        <Text style={[styles.rateHint, f(600)]}>{request.paymentMethod === "upi" ? tr("paidUpiWallet") : tr("paidCash")}</Text>
      </ScrollView>
      <View style={styles.footer}>
        <GhostButton label={tr("viewEarnings")} onPress={() => go("earnings")} />
        <View style={{ height: 10 }} />
        <PrimaryButton label={tr("readyNext")} onPress={() => { toast(tr("readyNextToast")); go("home"); }} />
      </View>
    </View>
  );
}

// ---------------- Earnings ----------------
export function EarningsScreen() {
  const tr = useT(); const f = useF(); const toast = useToast(); const { lang } = useLang();
  const bars = [62, 78, 55, 88, 96, 70, 100];
  const amounts = ["₹1.8k", "₹2.3k", "₹1.6k", "₹2.6k", "₹2.8k", "₹2.1k", "₹2,840"];
  const days = lang === "te"
    ? ["సోమ", "మంగళ", "బుధ", "గురు", "శుక్ర", "శని", "ఆది"]
    : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const recent = [
    { route: "Kaikalur → Gudivada", amount: "₹720" },
    { route: "Pedana → Machilipatnam", amount: "₹540" },
    { route: "Bantumilli → Gudivada", amount: "₹610" },
    { route: "Pamarru → Vijayawada Outskirts", amount: "₹970" },
  ];
  return (
    <View style={{ flex: 1, backgroundColor: colors.scrollBg }}>
      <AppHead title={tr("earnings")} sub={tr("earningsSub")} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.pad}>
        <View style={styles.earnHero}>
          <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
            <Defs><LinearGradient id="eh" x1="0" y1="0" x2="1" y2="0.4">
              <Stop offset="0" stopColor={colors.greenDark}/><Stop offset="1" stopColor={colors.green}/>
            </LinearGradient></Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#eh)"/>
          </Svg>
          <Text style={[styles.earnHeroLabel, f(700)]}>{tr("todayEarnings")}</Text>
          <Text style={[styles.earnHeroAmount, f(800)]}>₹2,840</Text>
          <Text style={[styles.earnHeroSub, f(600)]}>{tr("earningsHeroSub")}</Text>
        </View>
        <Text style={[styles.sectionLabel, f(800)]}>{tr("thisWeek")}</Text>
        <Card style={{ borderRadius: 18 }}>
          <View style={styles.chart}>
            {bars.map((h, i) => (
              <View key={i} style={styles.barCol}>
                <Text style={[styles.barAmount, f(700)]}>{amounts[i]}</Text>
                <View style={[styles.bar, { height: h * 1.1 }, i === 6 && { backgroundColor: colors.primary }]} />
                <Text style={[styles.barDay, f(700)]}>{days[i]}</Text>
              </View>
            ))}
          </View>
        </Card>
        <Text style={[styles.sectionLabel, f(800)]}>{tr("recentTrips")}</Text>
        <MenuList items={recent.map(r => ({
          icon: "truck" as const, title: r.route, sub: tr("completedCheck"),
          right: r.amount, onPress: () => toast(r.route),
        }))} />
        <View style={{ marginTop: 18 }}>
          <PrimaryButton label={tr("transferBank")} onPress={() => toast(tr("transferToast"))} />
        </View>
      </ScrollView>
    </View>
  );
}

// ---------------- Driver account ----------------
export function DriverAccountScreen({ onLogout }: { onLogout: () => void }) {
  const tr = useT(); const f = useF(); const toast = useToast(); const { lang, setLang } = useLang();
  const soon = (title: string) => () => toast(tr("comingSoon", { item: title }));
  return (
    <View style={{ flex: 1, backgroundColor: colors.scrollBg }}>
      <AppHead title={tr("driverProfile")} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.pad}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <Avatar letter="S" size={62} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.profileName, f(800)]}>{tr("driverName")}</Text>
            <Text style={[styles.profileSub, f(600)]}>{tr("driverProfileSub")}</Text>
            <Text style={[styles.profileSub, f(600)]}>{tr("driverRole")}</Text>
            <Plate />
          </View>
        </View>
        <View style={styles.statGrid}>
          <Stat value="320" label={tr("statTrips")} />
          <Stat value="4.8 ★" label={tr("statRating")} />
          <Stat value="₹48k" label={tr("thisMonth")} />
        </View>
        <Text style={[styles.sectionLabel, f(800), { marginTop: 2 }]}>{tr("settings")}</Text>
        <MenuList items={[
          { icon: "globe", title: tr("language"), sub: lang === "te" ? tr("telugu") : tr("english"), onPress: () => setLang(lang === "te" ? "en" : "te") },
          { icon: "truck", title: tr("vehicleDetails"), sub: `${tr("vehicle_mini_truck")} · AP 39 TX 4821`, onPress: soon(tr("vehicleDetails")) },
          { icon: "doc", title: tr("documents"), sub: tr("documentsSub"), onPress: soon(tr("documents")) },
          { icon: "wallet", title: tr("walletBank"), sub: tr("walletBankSub"), onPress: soon(tr("walletBank")) },
          { icon: "help", title: tr("driverSupport"), sub: tr("driverSupportSub"), onPress: soon(tr("driverSupport")) },
          { icon: "shield", title: tr("safety"), sub: tr("safetyDriverSub"), onPress: soon(tr("safety")) },
        ]} />
        <View style={{ marginTop: 18 }}><GhostButton label={tr("logout")} onPress={onLogout} /></View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 18, paddingTop: 16, paddingBottom: 20 },
  footer: { backgroundColor: "#fff", paddingHorizontal: 18, paddingTop: 14, paddingBottom: 16, shadowColor: "#101828", shadowOpacity: 0.07, shadowRadius: 24, shadowOffset: { width: 0, height: -6 }, elevation: 8 },
  grip: { width: 42, height: 5, borderRadius: 99, backgroundColor: colors.borderStrong, alignSelf: "center", marginBottom: 14 },
  input: { backgroundColor: "#fff", borderWidth: 1.5, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 16, minHeight: 56, fontSize: 16, color: colors.ink },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  docRow: { flexDirection: "row", alignItems: "center", gap: 13, backgroundColor: "#fff", borderWidth: 1.5, borderStyle: "dashed", borderColor: colors.dashed, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 15, marginBottom: 10 },
  docRowDone: { borderStyle: "solid", borderColor: colors.greenBorder, backgroundColor: colors.greenTint2 },
  docTitle: { fontSize: 15, color: colors.ink },
  docSub: { fontSize: 12.5, color: colors.muted2, marginTop: 1 },
  docAction: { fontSize: 13.5, color: colors.primary },
  hint: { fontSize: 13, lineHeight: 19, color: colors.muted2, marginTop: 8 },
  homeHead: { position: "absolute", top: 0, left: 0, right: 0, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingTop: 14 },
  hello: { fontSize: 17, color: colors.ink },
  helloSub: { fontSize: 12.5, color: colors.body2, marginTop: 1 },
  bell: { width: 42, height: 42, borderRadius: 21, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", ...shadows.cardShadow },
  homeSheet: { backgroundColor: colors.scrollBg, borderTopLeftRadius: 18, borderTopRightRadius: 18, marginTop: -18, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 20 },
  onlineCard: { flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 20, paddingHorizontal: 20, paddingVertical: 19, overflow: "hidden" },
  onlineTitle: { color: "#fff", fontSize: 19 },
  onlineSub: { color: "rgba(255,255,255,0.88)", fontSize: 13, marginTop: 2 },
  statGrid: { flexDirection: "row", gap: 10, marginVertical: 16 },
  statCard: { flex: 1, backgroundColor: "#fff", borderRadius: 16, paddingVertical: 15, alignItems: "center", ...shadows.cardShadow },
  statValue: { fontSize: 19, color: colors.ink },
  statLabel: { fontSize: 11.5, color: colors.muted2, marginTop: 2, textAlign: "center" },
  offlineHint: { fontSize: 13.5, lineHeight: 20, color: colors.muted2, textAlign: "center", paddingHorizontal: 12 },
  peakBanner: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: colors.navy, borderRadius: 20, paddingHorizontal: 20, paddingVertical: 18, marginTop: 18 },
  peakIcon: { width: 46, height: 46, borderRadius: 13, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" },
  peakTitle: { color: "#fff", fontSize: 16 },
  peakSub: { color: "#BCD2F7", fontSize: 12.5, marginTop: 2 },
  requestCard: { backgroundColor: "#fff", borderWidth: 2, borderColor: colors.amber, borderRadius: 14, padding: 16, ...shadows.cardShadow },
  pulseDot: { width: 11, height: 11, borderRadius: 6, backgroundColor: colors.orange },
  requestTitle: { fontSize: 16, color: colors.ink },
  timerPill: { backgroundColor: "#FFF3D6", borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5 },
  timerText: { fontSize: 13, color: "#9A6A00" },
  metaGrid: { flexDirection: "row", gap: 10, marginTop: 14 },
  metaCard: { flex: 1, backgroundColor: colors.scrollBg, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 12 },
  metaLabel: { fontSize: 11.5, color: colors.faint },
  metaValue: { fontSize: 15, color: colors.ink, marginTop: 2 },
  earnBox: { backgroundColor: colors.tint, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 15, marginTop: 14 },
  earnLabel: { fontSize: 13, color: colors.body2 },
  earnAmount: { fontSize: 24, color: colors.navy, marginTop: 2 },
  earnHint: { fontSize: 12.5, color: colors.muted, marginTop: 2 },
  personName: { fontSize: 16, color: colors.ink },
  personSub: { fontSize: 13, color: colors.muted, marginTop: 1 },
  trackSheet: { backgroundColor: colors.scrollBg, borderTopLeftRadius: 18, borderTopRightRadius: 18, marginTop: -18, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 20 },
  trackEta: { fontSize: 29, lineHeight: 32, color: colors.navy, letterSpacing: -0.3 },
  trackSub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  trackPct: { fontSize: 17, color: colors.ink },
  navigateBtn: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.primary, borderRadius: 12, paddingHorizontal: 18, paddingVertical: 13 },
  navigateText: { color: "#fff", fontSize: 15 },
  helpersNote: { fontSize: 13.5, color: colors.greenDark, marginTop: 12 },
  callBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: colors.green, borderRadius: 12, paddingVertical: 13 },
  callText: { color: "#fff", fontSize: 15 },
  msgBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: "#fff", borderWidth: 1.5, borderColor: colors.borderStrong, borderRadius: 12, paddingVertical: 13 },
  msgText: { color: colors.ink, fontSize: 15 },
  otpBanner: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: colors.navy, borderRadius: 18, paddingHorizontal: 18, paddingVertical: 16, marginTop: 14 },
  otpBannerTitle: { color: "#fff", fontSize: 15.5 },
  otpBannerSub: { color: "#BCD2F7", fontSize: 12.5, marginTop: 1 },
  otpCode: { color: colors.amber, fontSize: 27, letterSpacing: 3 },
  progressTrack: { height: 8, borderRadius: 4, backgroundColor: colors.border, marginTop: 16, overflow: "hidden" },
  progressFill: { height: 8, borderRadius: 4, backgroundColor: colors.legacyBlue },
  stepsRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 16, paddingHorizontal: 4 },
  stepCol: { alignItems: "center", gap: 7, flex: 1 },
  stepCircle: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: colors.borderStrong, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  stepDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.borderStrong },
  stepLabel: { fontSize: 12, color: colors.muted, textAlign: "center" },
  successRing: { width: 84, height: 84, borderRadius: 42, backgroundColor: colors.greenTint, borderWidth: 3, borderColor: colors.green, alignItems: "center", justifyContent: "center" },
  completeTitle: { fontSize: 24, color: colors.ink, marginTop: 16, textAlign: "center" },
  completeSub: { fontSize: 14, lineHeight: 20, color: colors.muted, marginTop: 6, textAlign: "center" },
  rateLabel: { fontSize: 15, color: colors.ink, marginTop: 22, marginBottom: 4, textAlign: "center" },
  rateHint: { fontSize: 13, color: colors.muted2, marginTop: 6, textAlign: "center" },
  earnHero: { borderRadius: 22, padding: 22, overflow: "hidden" },
  earnHeroLabel: { color: "#C9F2D8", fontSize: 13.5 },
  earnHeroAmount: { color: "#fff", fontSize: 38, lineHeight: 42, marginTop: 4 },
  earnHeroSub: { color: "rgba(255,255,255,0.9)", fontSize: 13.5, marginTop: 4 },
  sectionLabel: { fontSize: 15, color: colors.muted, marginTop: 22, marginHorizontal: 2, marginBottom: 12 },
  chart: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  barCol: { flex: 1, alignItems: "center", gap: 7 },
  barAmount: { fontSize: 10.5, color: colors.muted2 },
  bar: { width: "100%", maxWidth: 34, borderRadius: 7, backgroundColor: colors.sky },
  barDay: { fontSize: 11.5, color: colors.muted },
  profileName: { fontSize: 20, color: colors.ink },
  profileSub: { fontSize: 13.5, color: colors.muted, marginTop: 1 },
});
