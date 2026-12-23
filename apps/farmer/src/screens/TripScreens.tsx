import React, { useEffect, useRef, useState } from "react";
import { Alert, Animated, Easing, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { colors, estimateFare, formatRupees, formatScheduledAt, placeDistanceKm, weightLabel, DEFAULT_RATE_CONFIG, type Booking, type DriverIdentity, type PolicyKind, type RateConfig, type DriverLocation, type StringKey } from "@vahanax/shared";
import { AppHead, Avatar, BillRow, Card, GhostButton, GradientFill, Icon, MenuList, MockMap, Plate, PrimaryButton, Stars, shadows, useF, useLang, useT, useToast } from "../components/ui";
import { DEMO_DRIVER, TRIP_OTP, api } from "../services/mockApi";
import { SupportTicketModal } from "../components/SupportTicketModal";
import { PolicyModal } from "../components/PolicyModal";

// Real-mode data: bookings from Supabase. Mock mode never calls this
// (screens keep the exact approved demo rows).
const REAL = api.mode === "supabase";
function useRealBookings() {
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  useEffect(() => {
    if (!REAL) return;
    let live = true;
    api.listBookings()
      .then(list => { if (live) setBookings([...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt))); })
      .catch(() => { if (live) setBookings([]); });
    return () => { live = false; };
  }, []);
  return bookings;
}
/** Live GPS of the assigned driver (real mode only; mock stays demo). */
function useDriverLocation(driverId?: string) {
  const [loc, setLoc] = useState<DriverLocation | null>(null);
  useEffect(() => {
    if (!REAL || !driverId) { setLoc(null); return; }
    return api.subscribeDriverLocation(driverId, setLoc);
  }, [driverId]);
  return loc;
}
const kmBetween = (aLat: number, aLng: number, bLat: number, bLng: number) => {
  const R = 6371, rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(bLat - aLat), dLng = rad(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.asin(Math.sqrt(h));
};
/** Assigned driver name/plate/phone (real mode; RLS booking-party read). */
function useDriverIdentity(driverId?: string) {
  const [identity, setIdentity] = useState<DriverIdentity | null>(null);
  useEffect(() => {
    if (!REAL || !driverId) { setIdentity(null); return; }
    let live = true;
    api.fetchDriverIdentity(driverId)
      .then(v => { if (live) setIdentity(v); })
      .catch(() => undefined);
    return () => { live = false; };
  }, [driverId]);
  return identity;
}
function useRateConfig(): RateConfig {
  const [rates, setRates] = useState<RateConfig>(DEFAULT_RATE_CONFIG);
  useEffect(() => { let live = true;
    api.rateConfig().then(r => { if (live) setRates(r); }).catch(() => undefined);
    return () => { live = false; }; }, []);
  return rates;
}
const LIVE_STATUSES = ["requested", "accepted", "arriving_pickup", "loading", "on_the_way"];
const bookingKind = (b: Booking) => LIVE_STATUSES.includes(b.status) ? "live" : b.status === "delivered" ? "done" : "cancelled";
const bookingDate = (iso: string, lang: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(lang === "te" ? "te-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric" });
};
function EmptyCard({ title, sub }: { title: string; sub: string }) {
  const f = useF();
  return (
    <View style={styles.emptyCard}>
      <Text style={[styles.emptyTitle, f(800)]}>{title}</Text>
      <Text style={[styles.emptySub, f(600)]}>{sub}</Text>
    </View>
  );
}

// ---------------- Finding driver ----------------
// Mock mode: exact approved demo — driver "found" after 3.2s.
// Supabase mode: wait until a real driver accepts this booking (status
// leaves "requested": accepted/arriving_pickup/loading/on_the_way/
// delivered). Realtime subscription plus a slow poll as a safety net in
// case an update is missed; after 60s with no driver we say so and keep
// waiting — never fake-found. Cancel goes through api.cancelBooking in App.
export function FindingScreen({ draft, booking, onCancel, onFound, onRetry, onHome }: any) {
  const tr = useT(); const f = useF(); const toast = useToast();
  const pulse = useRef(new Animated.Value(0)).current;
  const foundRef = useRef(false);
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1800, easing: Easing.out(Easing.ease), useNativeDriver: true }));
    loop.start();
    const found = (b?: any) => {
      if (foundRef.current) return;
      foundRef.current = true;
      toast(REAL ? tr("driverAssignedGeneric") : tr("driverFoundToast"));
      onFound(b);
    };
    if (api.mode !== "supabase" || !booking) {
      const id = setTimeout(() => found(), 3200);
      return () => { loop.stop(); clearTimeout(id); };
    }
    const check = (b: any) => {
      if (!b || b.id !== booking.id || foundRef.current) return;
      if (b.status === "cancelled") {
        foundRef.current = true;
        toast(tr("bookingCancelledToast"));
        onHome?.();
      } else if (b.status === "expired") {
        foundRef.current = true;
        setExpired(true);
      } else if (b.status !== "requested") {
        found(b);
      }
    };
    check(booking); // already accepted before this screen mounted
    const unsubscribe = api.subscribeBooking(booking.id, check);
    const poll = setInterval(() => {
      api.listBookings()
        .then(list => check(list.find((b: any) => b.id === booking.id)))
        .catch(() => undefined); // transient poll failure: realtime still live
    }, 8000);
    const slow = setTimeout(() => {
      if (!foundRef.current) toast(tr("stillFindingDriver"));
    }, 60000);
    // No-driver timeout: expire the open request and tell the farmer.
    const expiresAt = booking.expiresAt ? new Date(booking.expiresAt).getTime() : 0;
    const expiry = expiresAt ? setTimeout(() => {
      if (foundRef.current) return;
      void api.expireBooking(booking.id)
        .then(r => { if (r.expired && !foundRef.current) { foundRef.current = true; setExpired(true); } })
        .catch(() => undefined);
    }, Math.max(0, expiresAt - Date.now())) : undefined;
    return () => { loop.stop(); unsubscribe(); clearInterval(poll); clearTimeout(slow); if (expiry) clearTimeout(expiry); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const ring = (delay: number) => (
    <Animated.View style={[styles.ring, {
      opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }),
      transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.5 + delay, 1 + delay] }) }],
    }]} />
  );
  if (expired) {
    return (
      <View style={styles.finding}>
        <View style={styles.successRing}><Icon name="clock" size={40} color={colors.amber} strokeWidth={2.4} /></View>
        <Text style={[styles.findTitle, f(800)]}>{tr("noDriverTitle")}</Text>
        <Text style={[styles.findSub, f(600)]}>{tr("noDriverSub")}</Text>
        <View style={{ width: "100%", maxWidth: 300, gap: 10, marginTop: 18 }}>
          <PrimaryButton label={tr("tryAgain")} onPress={onRetry} />
          <GhostButton label={tr("goHome")} onPress={onHome} />
        </View>
      </View>
    );
  }
  return (
    <View style={styles.finding}>
      <View style={styles.radar}>
        {ring(0)}{ring(0.15)}{ring(0.3)}
        <View style={styles.radarCore}><Icon name="truck" size={44} color="#fff" strokeWidth={1.8} /></View>
      </View>
      <Text style={[styles.findTitle, f(800)]}>{tr("findingTitle")}</Text>
      <Text style={[styles.findSub, f(600)]}>{tr("findingSub", { veh: tr(`vehicle_${draft.vehicleType}` as StringKey), place: draft.pickup.name })}</Text>
      <View style={styles.bounceRow}>{[0, 1, 2].map(i => <BounceDot key={i} delay={i * 160} />)}</View>
      <View style={{ width: "100%", maxWidth: 300 }}>
        <GhostButton label={tr("cancelBooking")} onPress={onCancel} />
      </View>
    </View>
  );
}
function BounceDot({ delay }: { delay: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.delay(delay),
      Animated.timing(v, { toValue: 1, duration: 320, useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: 320, useNativeDriver: true }),
      Animated.delay(320),
    ]));
    loop.start(); return () => loop.stop();
  }, [v, delay]);
  return <Animated.View style={[styles.bounceDot, { transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -7] }) }], opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }) }]} />;
}

// ---------------- Driver assigned (farmer) ----------------
export function AssignedScreen({ draft, booking, go, onCancelBooking, onDriverCancelled, onEnded }: any) {
  const endedRef = useRef(false);
  useEffect(() => {
    if (!REAL || !booking) return;
    const check = (b: Booking) => {
      if (b.id !== booking.id || endedRef.current) return;
      if (b.status === "requested") { endedRef.current = true; onDriverCancelled?.(b); }
      else if (b.status === "cancelled" || b.status === "expired") { endedRef.current = true; onEnded?.(b); }
      else if (b.status === "on_the_way") go("tracking");
      else if (b.status === "delivered") go("complete");
    };
    const unsubscribe = api.subscribeBooking(booking.id, check);
    const poll = setInterval(() => {
      api.listBookings().then(list => { const b = list.find(x => x.id === booking.id); if (b) check(b); }).catch(() => undefined);
    }, 8000);
    return () => { unsubscribe(); clearInterval(poll); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const tr = useT(); const f = useF(); const toast = useToast();
  const driverLoc = useDriverLocation(booking?.driverId);
  const identity = useDriverIdentity(booking?.driverId);
  const pickup = booking?.pickup ?? draft.pickup;
  const drop = booking?.drop ?? draft.drop;
  const vehicleType = booking?.vehicleType ?? draft.vehicleType;
  const distanceKm = placeDistanceKm(pickup, drop);
  const rates = useRateConfig();
  const fare = booking?.fare ?? estimateFare(vehicleType, distanceKm, { loadingHelp: draft.loadingHelp, discount: rates.launchDiscount, config: rates });
  const driverName = REAL ? (identity?.name || tr("driverAssignedGeneric")) : tr("driverName");
  return (
    <View style={{ flex: 1, backgroundColor: colors.scrollBg }}>
      <AppHead title={tr("driverFound")} sub={tr("bookingConfirmed")} step={3} steps={4} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 36 }}>
        <MockMap pickup={pickup} drop={drop} pickupLabel={pickup.name} dropLabel={drop.name} height={210}
          progress={REAL ? undefined : 0.12} showVehicle={REAL ? Boolean(driverLoc) : true} vehicleLocation={driverLoc} />
        <View style={styles.pad}>
          <Card style={{ borderRadius: 18 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
              <Avatar letter={driverName.trim().charAt(0).toUpperCase() || "D"} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.driverName, f(800)]}>{driverName}</Text>
                <Text style={[styles.driverSub, f(600)]}>{REAL
                  ? `${tr(`vehicle_${vehicleType}` as StringKey)}${identity?.rating ? ` · ★ ${identity.rating}` : ""}`
                  : `${tr(`vehicle_${vehicleType}` as StringKey)} · ★ ${DEMO_DRIVER.rating} · ${DEMO_DRIVER.trips} ${tr("trips")}`}</Text>
                {REAL
                  ? (identity?.vehicleNumber ? <Plate number={identity.vehicleNumber} /> : null)
                  : <Plate />}
              </View>
            </View>
            <View style={{ flexDirection: "row", gap: 10, marginTop: 16 }}>
              <Pressable style={styles.callBtn} onPress={() => {
                if (REAL && identity?.phone) {
                  void Linking.openURL(`tel:${identity.phone}`).catch(() => toast(tr("callDriverUnavailable")));
                } else toast(REAL ? tr("callDriverUnavailable") : tr("callDriverToast"));
              }}>
                <Icon name="phone" size={18} color="#fff" /><Text style={[styles.callText, f(800)]}>{tr("call")}</Text>
              </Pressable>
              <Pressable style={styles.msgBtn} onPress={() => toast(REAL ? tr("messageDriverUnavailable") : tr("chatDriverToast"))}>
                <Icon name="chat" size={18} color={colors.ink} /><Text style={[styles.msgText, f(800)]}>{tr("message")}</Text>
              </Pressable>
            </View>
          </Card>
          {(booking?.pickupOtp || !REAL) && <View style={styles.otpBanner}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.otpBannerTitle, f(800)]}>{tr("tripStartOtp")}</Text>
              <Text style={[styles.otpBannerSub, f(600)]}>{tr("tripOtpSub")}</Text>
            </View>
            <Text style={[styles.otpCode, f(800)]}>{booking?.pickupOtp ?? TRIP_OTP}</Text>
          </View>}
          <Card style={{ borderRadius: 18, marginTop: 12 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <View>
                <Text style={[styles.etaBig, f(800), REAL && { fontSize: 18 }]}>{REAL ? tr("driverOnWay") : tr("eta12")}</Text>
                <Text style={[styles.driverSub, f(600)]}>{REAL
                    ? (driverLoc
                        ? `${tr("driverLiveLocation")} · ${tr("driverKmAway", { km: kmBetween(driverLoc.latitude, driverLoc.longitude, pickup.latitude, pickup.longitude).toFixed(1) })}`
                        : tr("driverLocationWaiting"))
                    : tr("etaSub")}</Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={[styles.etaBig, f(800)]}>{formatRupees(fare.total)}</Text>
                <Text style={[styles.driverSub, f(600)]}>{(booking?.paymentMethod ?? draft.paymentMethod) === "upi" ? tr("upiPayment") : tr("cashPayment")}</Text>
              </View>
            </View>
          </Card>
        </View>
      </ScrollView>
      {REAL && onCancelBooking ? (
        <View style={{ paddingHorizontal: 18, paddingBottom: 8 }}>
          <GhostButton label={tr("cancelBooking")} onPress={() => Alert.alert(
            tr("cancelConfirmTitle"), tr("cancelConfirmBody"),
            [
              { text: tr("keepBooking"), style: "cancel" },
              { text: tr("cancelReasonChangedPlan"), onPress: () => void onCancelBooking("changed_plan") },
              { text: tr("cancelReasonOther"), onPress: () => void onCancelBooking("other") },
            ],
          )} />
        </View>
      ) : null}
      <View style={styles.footer}><PrimaryButton label={tr("viewTracking")} onPress={() => go("tracking")} /></View>
    </View>
  );
}

// ---------------- Live tracking (farmer) ----------------
export function TrackingScreen({ draft, booking, go, onCancelBooking, onDriverCancelled, onEnded }: any) {
  const tr = useT(); const f = useF(); const toast = useToast();
  const [progress, setProgress] = useState(8);
  const [realStatus, setRealStatus] = useState<string | null>(booking?.status ?? null);
  const [driverId, setDriverId] = useState<string | undefined>(booking?.driverId);
  const driverLoc = useDriverLocation(driverId);
  const identity = useDriverIdentity(driverId);
  const pickup = booking?.pickup ?? draft.pickup;
  const drop = booking?.drop ?? draft.drop;
  const vehicleType = booking?.vehicleType ?? draft.vehicleType;
  const driverName = REAL ? (identity?.name || tr("driverAssignedGeneric")) : tr("driverName");
  const doneRef = useRef(false);
  useEffect(() => {
    if (REAL) return; // real progress comes from booking status below
    const id = setInterval(() => setProgress(p => Math.min(100, p + 1.1)), 320);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (!REAL || !booking) return;
    const byStatus: Record<string, number> = { requested: 5, accepted: 15, arriving_pickup: 30, loading: 45, on_the_way: 70, delivered: 100, cancelled: 0 };
    const apply = (b: Booking) => {
      if (b.id !== booking.id) return;
      if (b.status === "requested") { onDriverCancelled?.(b); return; }
      if (b.status === "cancelled" || b.status === "expired") { onEnded?.(b); return; }
      setRealStatus(b.status); setDriverId(b.driverId); setProgress(byStatus[b.status] ?? 5);
    };
    apply(booking);
    const unsubscribe = api.subscribeBooking(booking.id, apply);
    const poll = setInterval(() => {
      api.listBookings().then(list => { const b = list.find(x => x.id === booking.id); if (b) apply(b); }).catch(() => undefined);
    }, 8000);
    return () => { unsubscribe(); clearInterval(poll); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (progress >= 100 && !doneRef.current) {
      doneRef.current = true;
      const id = setTimeout(() => go("complete"), 700);
      return () => clearTimeout(id);
    }
  }, [progress, go]);
  const eta = Math.max(1, Math.round(42 * (1 - progress / 100)));
  const steps = [tr("stepPicked"), tr("stepOnWay"), tr("stepNear")];
  // Real mode: step comes from booking status, never an invented %.
  const activeStep = REAL
    ? (realStatus === "delivered" ? 2 : realStatus === "on_the_way" ? 1 : 0)
    : progress < 15 ? 0 : progress < 80 ? 1 : 2;
  return (
    <View style={{ flex: 1, backgroundColor: colors.scrollBg }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 36 }}>
        <MockMap pickup={pickup} drop={drop} pickupLabel={pickup.name} dropLabel={drop.name} height={252}
          progress={REAL ? undefined : progress / 100} showVehicle={REAL ? Boolean(driverLoc) : true} vehicleLocation={driverLoc} />
        <View style={styles.trackSheet}>
          <View style={styles.grip} />
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
            <View>
              <Text style={[styles.trackEta, f(800), REAL && { fontSize: 22 }]}>{REAL && realStatus ? tr(`status_${realStatus}` as StringKey) : `${eta} ${tr("min")}`}</Text>
              <Text style={[styles.trackSub, f(600)]}>{tr("toReach", { place: drop.name })}</Text>
              {REAL ? (
                <Text style={[styles.liveLoc, f(700)]}>
                  {driverLoc
                    ? `${tr("driverLiveLocation")} · ${tr("driverKmAway", { km: kmBetween(driverLoc.latitude, driverLoc.longitude,
                        (realStatus === "on_the_way" ? drop : pickup).latitude,
                        (realStatus === "on_the_way" ? drop : pickup).longitude).toFixed(1) })}`
                    : tr("driverLocationWaiting")}
                </Text>
              ) : null}
            </View>
            {REAL ? null : (
            <View style={{ alignItems: "flex-end" }}>
              <Text style={[styles.trackPct, f(800)]}>{Math.round(progress)}%</Text>
              <Text style={[styles.trackSub, f(600)]}>{tr("tripCompletePct")}</Text>
            </View>
            )}
          </View>
          {REAL ? null : <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${progress}%` }]} /></View>}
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
          <Card style={{ borderRadius: 18, marginTop: 16 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 13 }}>
              <Avatar letter={driverName.trim().charAt(0).toUpperCase() || "D"} size={50} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.driverName, f(800)]}>{driverName}</Text>
                <Text style={[styles.driverSub, f(600)]}>{REAL
                  ? `${tr(`vehicle_${vehicleType}` as StringKey)}${identity?.rating ? ` · ★ ${identity.rating}` : ""}`
                  : `${tr(`vehicle_${vehicleType}` as StringKey)} · ★ ${DEMO_DRIVER.rating}`}</Text>
                {REAL
                  ? (identity?.vehicleNumber ? <Plate number={identity.vehicleNumber} /> : null)
                  : <Plate />}
              </View>
            </View>
          </Card>
          <View style={{ flexDirection: "row", gap: 10, marginTop: 14 }}>
            <Pressable style={[styles.msgBtn, { flex: 1 }]} onPress={() => toast(REAL ? tr("shareTripUnavailable") : tr("shareToast"))}>
              <Icon name="share" size={18} color={colors.ink} /><Text style={[styles.msgText, f(800)]}>{tr("shareTrip")}</Text>
            </Pressable>
            {!REAL && <Pressable style={[styles.msgBtn, { flex: 1 }]} onPress={() => setProgress(100)}>
              <Icon name="ff" size={18} color={colors.ink} /><Text style={[styles.msgText, f(800)]}>{tr("fastForward")}</Text>
            </Pressable>}
          </View>
          {REAL && onCancelBooking && realStatus !== "on_the_way" && realStatus !== "delivered" ? (
            <View style={{ marginTop: 12 }}>
              <GhostButton label={tr("cancelBooking")} onPress={() => Alert.alert(
                tr("cancelConfirmTitle"), tr("cancelConfirmBody"),
                [
                  { text: tr("keepBooking"), style: "cancel" },
                  { text: tr("yesCancel"), style: "destructive", onPress: () => void onCancelBooking("other") },
                ],
              )} />
            </View>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

// ---------------- Complete (farmer) ----------------
export function CompleteScreen({ draft, booking, go }: any) {
  const tr = useT(); const f = useF(); const toast = useToast(); const { lang } = useLang();
  const [stars, setStars] = useState(0);
  const [busy, setBusy] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<string | undefined>(booking?.paymentStatus);
  useEffect(() => {
    if (!REAL || !booking?.id) return;
    const apply = (b: Booking) => { if (b.id === booking.id) setPaymentStatus(b.paymentStatus); };
    const unsubscribe = api.subscribeBooking(booking.id, apply);
    const poll = setInterval(() => {
      api.listBookings().then(list => { const b = list.find(x => x.id === booking.id); if (b) apply(b); }).catch(() => undefined);
    }, 8000);
    return () => { unsubscribe(); clearInterval(poll); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const pickup = booking?.pickup ?? draft.pickup;
  const drop = booking?.drop ?? draft.drop;
  const goodsType = booking?.goodsType ?? draft.goodsType;
  const weightKg = booking?.weightKg ?? draft.weightKg;
  const paymentMethod = booking?.paymentMethod ?? draft.paymentMethod;
  const distanceKm = placeDistanceKm(pickup, drop);
  const rates = useRateConfig();
  const fare = booking?.fare ?? estimateFare(draft.vehicleType, distanceKm, { loadingHelp: draft.loadingHelp, discount: rates.launchDiscount, config: rates });
  const tripFare = fare.total + fare.discount;
  const finish = async () => {
    if (busy) return;
    if (stars > 0 && REAL && booking?.id && booking?.driverId) {
      setBusy(true);
      try {
        await api.rateBooking(booking.id, stars);
        toast(tr("starsGiven", { n: stars }));
      } catch {
        toast(tr("actionFailedToast")); // stay: tap Done to retry the rating
        return;
      } finally {
        setBusy(false);
      }
    } else if (stars > 0) {
      toast(tr("starsGiven", { n: stars }));
    }
    go("bookings");
  };
  return (
    <View style={{ flex: 1, backgroundColor: colors.scrollBg }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.pad}>
        <View style={{ alignItems: "center", paddingTop: 14 }}>
          <View style={styles.successRing}><Icon name="check" size={40} color={colors.green} strokeWidth={3} /></View>
          <Text style={[styles.completeTitle, f(800)]}>{tr("completeTitle")}</Text>
          <Text style={[styles.completeSub, f(600)]}>{pickup.name} → {drop.name} · {tr(`goods_${goodsType}` as StringKey)} {weightLabel(lang, weightKg)}</Text>
        </View>
        <Card style={{ borderRadius: 18, marginTop: 20 }}>
          <BillRow label={tr("tripFare")} value={formatRupees(tripFare)} />
          <BillRow label={tr("launchOfferShort")} value={`−${formatRupees(fare.discount)}`} green />
          <BillRow label={paymentMethod === "upi" ? tr("payByUpi") : tr("payCashDriver")} value={formatRupees(fare.total)} bold />
          {REAL ? <BillRow label={paymentStatus === "paid" ? tr("paymentReceived") : tr("paymentPending")} value={paymentStatus === "paid" ? "✓" : "…"} green={paymentStatus === "paid"} /> : null}
        </Card>
        <Text style={[styles.rateLabel, f(800)]}>{tr("howWasDriver")}</Text>
        <Stars rating={stars} onRate={setStars} />
        <Text style={[styles.rateHint, f(600)]}>{tr("tapStars")}</Text>
      </ScrollView>
      <View style={styles.footer}>
        <PrimaryButton label={tr("done")} disabled={busy} onPress={finish} />
      </View>
    </View>
  );
}

// ---------------- Bookings ----------------
export function BookingsScreen({ draft, go, onOpenBooking }: any) {
  const tr = useT(); const f = useF(); const toast = useToast(); const { lang } = useLang();
  const realBookings = useRealBookings();
  const distanceKm = placeDistanceKm(draft.pickup, draft.drop);
  const rates = useRateConfig();
  const fare = estimateFare(draft.vehicleType, distanceKm, { loadingHelp: draft.loadingHelp, discount: rates.launchDiscount, config: rates });
  const demoRows = [
    { status: "live", when: tr("today"), route: `${draft.pickup.name} → ${draft.drop.name}`, meta: `${tr(`goods_${draft.goodsType}` as StringKey)} ${weightLabel(lang, draft.weightKg)} · ${tr(`vehicle_${draft.vehicleType}` as StringKey)}`, fare: formatRupees(fare.total), link: tr("track") },
    { status: "done", when: tr("dec12"), route: "Bantumilli → Machilipatnam", meta: `${tr("goods_coconut")} ${weightLabel(lang, 2000)} · ${tr("vehicle_pickup")}`, fare: "₹1,180", link: "★ 5" },
    { status: "done", when: tr("dec5"), route: "Kaikalur → Gudivada", meta: `${tr("goods_paddy")} ${weightLabel(lang, 3000)} · ${tr("vehicle_tractor_trolley")}`, fare: "₹1,300", link: "★ 4" },
    { status: "cancelled", when: tr("nov28"), route: "Pamarru → Vijayawada Outskirts", meta: `${tr("goods_turmeric")} 800 ${tr("kg")} · ${tr("vehicle_mini_truck")}`, fare: "—", link: "" },
  ] as const;
  const rows = REAL
    ? (realBookings ?? []).map(b => {
        const farScheduled = b.status === "requested" && b.scheduledAt
          && new Date(b.scheduledAt).getTime() > Date.now() + 2 * 60 * 60 * 1000;
        return {
          status: bookingKind(b),
          when: b.scheduledAt ? formatScheduledAt(b.scheduledAt, lang) : bookingDate(b.createdAt, lang),
          route: `${b.pickup.name} → ${b.drop.name}`,
          meta: `${tr(`goods_${b.goodsType}` as StringKey)} ${weightLabel(lang, b.weightKg)} · ${tr(`vehicle_${b.vehicleType}` as StringKey)}`,
          fare: b.status === "cancelled" || b.status === "expired" ? "—" : formatRupees(b.fare.total),
          link: bookingKind(b) === "live" && !farScheduled ? tr("track") : "",
          label: farScheduled ? tr("scheduledFor") : tr(`status_${b.status}` as StringKey),
          booking: b as Booking | undefined,
        };
      })
    : demoRows.map(r => ({ ...r, label: "", booking: undefined as Booking | undefined }));
  const pill = (status: string, label: string) => status === "live"
    ? { bg: "#FFF3D6", fg: "#9A6A00", label: label || tr("liveTrip") }
    : status === "done" ? { bg: colors.greenTint, fg: colors.greenDark, label: label || tr("completed") }
    : { bg: colors.roseTint, fg: colors.redText, label: label || tr("cancelled") };
  return (
    <View style={{ flex: 1, backgroundColor: colors.scrollBg }}>
      <AppHead title={tr("myBookings")} sub={tr("bookingsSub")} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.pad}>
        {REAL && realBookings === null && <EmptyCard title={tr("loadingBookings")} sub="" />}
        {REAL && realBookings !== null && rows.length === 0 && <EmptyCard title={tr("noBookings")} sub={tr("noBookingsSub")} />}
        {rows.map((r, i) => {
          const p = pill(r.status, r.label);
          return (
            <Pressable key={i} style={styles.bookingCard}
              onPress={() => {
                if (REAL && r.booking && r.status === "live" && onOpenBooking) { onOpenBooking(r.booking); return; }
                if (r.status === "live") { go("tracking"); return; }
                toast(REAL ? tr("receiptToast", { route: r.route, fare: r.fare }) : tr("tripDetailsToast"));
              }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <View style={[styles.statusPill, { backgroundColor: p.bg }]}>
                  <Text style={[styles.statusText, f(800), { color: p.fg }]}>{p.label}</Text>
                </View>
                <Text style={[styles.bookingWhen, f(600)]}>{r.when}</Text>
              </View>
              <Text style={[styles.bookingRoute, f(800)]}>{r.route}</Text>
              <Text style={[styles.bookingMeta, f(600)]}>{r.meta}</Text>
              <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 10 }}>
                <Text style={[styles.bookingFare, f(800)]}>{r.fare}</Text>
                <Text style={[styles.bookingLink, f(800)]}>{r.link}</Text>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

// ---------------- Wallet ----------------
export function WalletScreen({ go }: any) {
  const tr = useT(); const f = useF(); const toast = useToast(); const { lang } = useLang();
  const realBookings = useRealBookings();
  const paidTrips = (realBookings ?? []).filter(b => b.status === "delivered");
  return (
    <View style={{ flex: 1, backgroundColor: colors.scrollBg }}>
      <AppHead title={tr("wallet")} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.pad}>
        <View style={styles.walletHero}>
          <GradientFill from={colors.navy} to={colors.primary} y2={0.4} />
          <Text style={[styles.walletLabel, f(700)]}>{tr("walletBalance")}</Text>
          <Text style={[styles.walletAmount, f(800)]}>{REAL ? "₹0" : "₹640"}</Text>
          <Text style={[styles.walletCoins, f(600)]}>{REAL ? tr("walletCoinsReal") : tr("walletCoins")}</Text>
        </View>
        <Text style={[styles.sectionLabel, f(800)]}>{tr("recentActivity")}</Text>
        {REAL ? (
          realBookings === null
            ? <EmptyCard title={tr("loadingWallet")} sub="" />
            : paidTrips.length === 0
            ? <EmptyCard title={tr("noPayments")} sub={tr("noPaymentsSub")} />
            : <MenuList items={paidTrips.map(b => ({
                icon: "truck" as const,
                title: `${b.pickup.name} → ${b.drop.name}`,
                sub: bookingDate(b.createdAt, lang),
                right: `−${formatRupees(b.fare.total)}`,
                onPress: () => toast(tr("receiptToast", { route: `${b.pickup.name} → ${b.drop.name}`, fare: formatRupees(b.fare.total) })),
              }))} />
        ) : (
          <MenuList items={[
            { icon: "gift", title: tr("cashbackFirst"), right: "+₹100", rightColor: colors.green, onPress: () => toast(tr("cashbackFirst")) },
            { icon: "truck", title: tr("tripPayment"), right: "−₹720", onPress: () => toast(tr("tripPayment")) },
          ]} />
        )}
        {!REAL && <Pressable onPress={() => go("home")} style={[styles.rewardsBanner, { marginTop: 18 }]}>
          <GradientFill from={colors.rewardsFrom} to={colors.rewardsTo} />
          <View style={styles.coin}><Text style={[styles.coinText, f(800)]}>X</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.rewardsTitle, f(800)]}>{tr("rewardsTitle")}</Text>
            <Text style={[styles.rewardsSub, f(600)]}>{tr("rewardsSub")}</Text>
          </View>
          <Text style={[styles.rewardsArrow, f(800)]}>→</Text>
        </Pressable>}
      </ScrollView>
    </View>
  );
}

// ---------------- Payments ----------------
export function PaymentsScreen({ draft, setDraft }: any) {
  const tr = useT(); const f = useF(); const toast = useToast(); const { lang } = useLang();
  const realBookings = useRealBookings();
  const paidTrips = (realBookings ?? []).filter(b => b.status === "delivered");
  const methods = [
    { id: "upi" as const, icon: "upi" as const, title: tr("upi"), sub: tr("upiSub") },
    { id: "cash" as const, icon: "cash" as const, title: tr("cash"), sub: tr("cashSub") },
  ];
  return (
    <View style={{ flex: 1, backgroundColor: colors.scrollBg }}>
      <AppHead title={tr("payments")} sub={tr("paymentMethods")} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.pad}>
        {methods.map(m => {
          const on = draft.paymentMethod === m.id;
          return (
            <Pressable key={m.id} onPress={() => setDraft({ ...draft, paymentMethod: m.id })}
              style={[styles.payCard, on && styles.payCardOn]}>
              <View style={styles.payIconBox}><Icon name={m.icon} size={24} color={m.id === "upi" ? colors.primary : colors.whatsapp} /></View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.payTitle, f(800)]}>{m.title}</Text>
                <Text style={[styles.paySub, f(600)]}>{m.sub}</Text>
              </View>
              <View style={[styles.radio, on && { borderColor: colors.legacyBlue }]}>
                {on ? <View style={styles.radioDot} /> : null}
              </View>
            </Pressable>
          );
        })}
        <View style={{ marginTop: 6 }}>
          <GhostButton label={tr("addPayment")} onPress={() => toast(REAL ? tr("paymentMethodsRealToast") : tr("comingSoon", { item: tr("addPayment") }))} />
        </View>
        <Text style={[styles.sectionLabel, f(800)]}>{tr("paymentHistory")}</Text>
        {REAL ? (
          realBookings === null
            ? <EmptyCard title={tr("loadingPayments")} sub="" />
            : paidTrips.length === 0
            ? <EmptyCard title={tr("noPayments")} sub={tr("noPaymentsSub")} />
            : <MenuList items={paidTrips.map(b => ({
                icon: b.paymentMethod,
                title: `${b.pickup.name} → ${b.drop.name}`,
                sub: `${b.paymentMethod === "upi" ? tr("upi") : tr("cash")} · ${b.paymentStatus === "paid" ? tr("paymentReceived") : tr("paymentPending")} · ${bookingDate(b.createdAt, lang)}`,
                right: formatRupees(b.fare.total),
                onPress: () => toast(tr("receiptToast", { route: `${b.pickup.name} → ${b.drop.name}`, fare: formatRupees(b.fare.total) })),
              }))} />
        ) : (
          <MenuList items={[
            { icon: "upi", title: "Kaikalur → Gudivada", sub: tr("upi"), right: "₹720", onPress: () => toast(tr("viewReceipt")) },
            { icon: "cash", title: "Bantumilli → Machilipatnam", sub: tr("cash"), right: "₹1,180", onPress: () => toast(tr("viewReceipt")) },
          ]} />
        )}
      </ScrollView>
    </View>
  );
}

// ---------------- Account ----------------
export function AccountScreen({ draft, go, onLogout }: any) {
  const tr = useT(); const f = useF(); const toast = useToast(); const { lang, setLang } = useLang();
  const [real, setReal] = useState<{ name: string | null; phone: string | null; rating?: number | null } | null>(null);
  const [supportOpen, setSupportOpen] = useState(false);
  const [policy, setPolicy] = useState<PolicyKind | null>(null);
  const realBookings = useRealBookings();
  const savedReal = formatRupees((realBookings ?? []).filter(b => b.status === "delivered").reduce((sum, b) => sum + (b.fare.discount || 0), 0));
  useEffect(() => { api.profile().then(setReal).catch(() => undefined); }, []);
  const displayName = real?.name || (api.mode === "supabase" ? "VahanaX Farmer" : tr("farmerName"));
  const displaySub = real?.phone || (api.mode === "supabase" ? "" : tr("farmerProfileSub"));
  const soon = (title: string) => () => toast(tr("comingSoon", { item: title }));
  return (
    <View style={{ flex: 1, backgroundColor: colors.scrollBg }}>
      <AppHead title={tr("profile")} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.pad}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <Avatar letter={displayName.charAt(0).toUpperCase()} size={62} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.profileName, f(800)]}>{displayName}</Text>
            <Text style={[styles.profileSub, f(600)]}>{displaySub}</Text>
            <Text style={[styles.profileSub, f(600)]}>{tr("farmerRole")}</Text>
          </View>
        </View>
        <View style={styles.statGrid}>
          <Stat value={REAL ? (realBookings === null ? "—" : String(realBookings.length)) : "14"} label={tr("statTrips")} />
          <Stat value={REAL ? (real?.rating ? `${real.rating} ★` : "—") : "4.9"} label={tr("statRating")} />
          <Stat value={REAL ? savedReal : "₹640"} label={tr("statSaved")} />
        </View>
        <Text style={[styles.sectionLabel, f(800), { marginTop: 2 }]}>{tr("settings")}</Text>
        <MenuList items={[
          { icon: "user", title: tr("editProfile"), sub: tr("editProfileSub"), onPress: () => go("editProfile") },
          { icon: "globe", title: tr("language"), sub: lang === "te" ? tr("telugu") : tr("english"), onPress: () => setLang(lang === "te" ? "en" : "te") },
          { icon: "pin", title: tr("savedLocations"), sub: REAL && draft ? `${draft.pickup.name} → ${draft.drop.name}` : tr("savedLocationsSub"),
            onPress: REAL ? () => toast(tr("savedLocationsToast", { pickup: draft?.pickup.name ?? "", drop: draft?.drop.name ?? "" })) : soon(tr("savedLocations")) },
          { icon: "wallet", title: tr("payments"), sub: tr("paymentsSub"), onPress: () => go("payments") },
          { icon: "doc", title: tr("invoices"), sub: tr("invoicesSub"), onPress: REAL ? () => go("bookings") : soon(tr("invoices")) },
          { icon: "help", title: tr("support"), sub: tr("supportSub"), onPress: () => setSupportOpen(true) },
          { icon: "shield", title: tr("safety"), sub: tr("safetySub"), onPress: REAL ? () => toast(tr("safetyToastReal")) : soon(tr("safety")) },
          { icon: "doc", title: tr("privacyPolicy"), sub: tr("policiesSub"), onPress: () => setPolicy("privacy") },
          { icon: "doc", title: tr("termsOfService"), onPress: () => setPolicy("terms") },
          { icon: "doc", title: tr("refundPolicy"), onPress: () => setPolicy("refund") },
          { icon: "user", title: tr("deleteAccount"), sub: tr("deleteAccountSub"),
            onPress: () => Alert.alert(tr("deleteAccountTitle"), tr("deleteAccountBody"), [
              { text: tr("cancel"), style: "cancel" },
              { text: tr("deleteAccountConfirm"), style: "destructive", onPress: async () => {
                try { await api.deleteAccount(); toast(tr("deleteAccountDone")); onLogout(); }
                catch { toast(tr("actionFailedToast")); }
              } },
            ]) },
        ]} />
        <View style={{ marginTop: 18 }}><GhostButton label={tr("logout")} onPress={onLogout} /></View>
      </ScrollView>
      <SupportTicketModal visible={supportOpen} title={tr("support")} onClose={() => setSupportOpen(false)} />
      <PolicyModal kind={policy} onClose={() => setPolicy(null)} />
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

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 18, paddingTop: 16, paddingBottom: 44 },
  footer: { backgroundColor: "#fff", paddingHorizontal: 18, paddingTop: 14, paddingBottom: 16, shadowColor: "#101828", shadowOpacity: 0.07, shadowRadius: 24, shadowOffset: { width: 0, height: -6 }, elevation: 8 },
  grip: { width: 42, height: 5, borderRadius: 99, backgroundColor: colors.borderStrong, alignSelf: "center", marginBottom: 14 },
  finding: { flex: 1, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", paddingHorizontal: 28, paddingVertical: 40 },
  radar: { width: 210, height: 210, alignItems: "center", justifyContent: "center" },
  ring: { position: "absolute", width: 200, height: 200, borderRadius: 100, borderWidth: 2, borderColor: colors.legacyBlue },
  radarCore: { width: 92, height: 92, borderRadius: 46, backgroundColor: colors.legacyBlue, alignItems: "center", justifyContent: "center", shadowColor: colors.legacyBlue, shadowOpacity: 0.4, shadowRadius: 30, shadowOffset: { width: 0, height: 14 }, elevation: 8 },
  findTitle: { fontSize: 23, color: colors.ink, textAlign: "center", marginTop: 26 },
  findSub: { fontSize: 14.5, lineHeight: 22, color: colors.muted, textAlign: "center", marginTop: 8 },
  bounceRow: { flexDirection: "row", gap: 7, marginVertical: 26 },
  bounceDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.legacyBlue },
  driverName: { fontSize: 17, color: colors.ink },
  driverSub: { fontSize: 13, color: colors.muted, marginTop: 1 },
  callBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: colors.green, borderRadius: 12, paddingVertical: 13 },
  callText: { color: "#fff", fontSize: 15 },
  msgBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: "#fff", borderWidth: 1.5, borderColor: colors.borderStrong, borderRadius: 12, paddingVertical: 13 },
  msgText: { color: colors.ink, fontSize: 15 },
  otpBanner: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: colors.navy, borderRadius: 18, paddingHorizontal: 18, paddingVertical: 16, marginTop: 12 },
  otpBannerTitle: { color: "#fff", fontSize: 15.5 },
  otpBannerSub: { color: "#BCD2F7", fontSize: 12.5, marginTop: 1 },
  otpCode: { color: colors.amber, fontSize: 27, letterSpacing: 3 },
  etaBig: { fontSize: 24, color: colors.ink },
  trackSheet: { backgroundColor: colors.scrollBg, borderTopLeftRadius: 18, borderTopRightRadius: 18, marginTop: -18, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 36 },
  trackEta: { fontSize: 29, lineHeight: 32, color: colors.navy, letterSpacing: -0.3 },
  trackSub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  trackPct: { fontSize: 17, color: colors.ink },
  liveLoc: { fontSize: 13, color: colors.greenDark, marginTop: 3 },
  progressTrack: { height: 8, borderRadius: 4, backgroundColor: colors.border, marginTop: 16, overflow: "hidden" },
  progressFill: { height: 8, borderRadius: 4, backgroundColor: colors.legacyBlue },
  stepsRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 16, paddingHorizontal: 4 },
  stepCol: { alignItems: "center", gap: 7, flex: 1 },
  stepCircle: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: colors.borderStrong, backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  stepDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.borderStrong },
  stepLabel: { fontSize: 12, color: colors.muted, textAlign: "center" },
  successRing: { width: 84, height: 84, borderRadius: 42, backgroundColor: colors.greenTint, borderWidth: 3, borderColor: colors.green, alignItems: "center", justifyContent: "center" },
  completeTitle: { fontSize: 24, color: colors.ink, marginTop: 16, textAlign: "center" },
  completeSub: { fontSize: 14, color: colors.muted, marginTop: 6, textAlign: "center" },
  rateLabel: { fontSize: 15, color: colors.ink, marginTop: 22, marginBottom: 4, textAlign: "center" },
  rateHint: { fontSize: 13, color: colors.muted2, marginTop: 4, textAlign: "center" },
  emptyCard: { backgroundColor: "#fff", borderRadius: 18, padding: 20, alignItems: "center", marginBottom: 12, ...shadows.cardShadow },
  emptyTitle: { fontSize: 16, color: colors.ink, textAlign: "center" },
  emptySub: { fontSize: 13.5, lineHeight: 20, color: colors.muted, textAlign: "center", marginTop: 5 },
  bookingCard: { backgroundColor: "#fff", borderRadius: 18, padding: 16, marginBottom: 12, ...shadows.cardShadow },
  statusPill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  statusText: { fontSize: 11.5 },
  bookingWhen: { fontSize: 12.5, color: colors.muted2 },
  bookingRoute: { fontSize: 15, color: colors.ink, marginTop: 10 },
  bookingMeta: { fontSize: 13, color: colors.muted, marginTop: 2 },
  bookingFare: { fontSize: 16, color: colors.ink },
  bookingLink: { fontSize: 13.5, color: colors.primary },
  walletHero: { backgroundColor: colors.navy, borderRadius: 22, padding: 22, overflow: "hidden" },
  walletLabel: { color: "#BCD2F7", fontSize: 13.5 },
  walletAmount: { color: "#fff", fontSize: 38, lineHeight: 42, marginTop: 4 },
  walletCoins: { color: "rgba(255,255,255,0.88)", fontSize: 13.5, marginTop: 4 },
  sectionLabel: { fontSize: 15, color: colors.muted, marginTop: 22, marginHorizontal: 2, marginBottom: 12 },
  rewardsBanner: { backgroundColor: colors.rewardsTo, flexDirection: "row", alignItems: "center", gap: 15, borderRadius: 20, paddingHorizontal: 20, paddingVertical: 19, overflow: "hidden" },
  coin: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.amber, borderWidth: 3, borderColor: "#FFD166", alignItems: "center", justifyContent: "center" },
  coinText: { color: "#7A4A00", fontSize: 21 },
  rewardsTitle: { color: "#fff", fontSize: 17.5 },
  rewardsSub: { color: "rgba(255,255,255,0.88)", fontSize: 13, marginTop: 2 },
  rewardsArrow: { color: "#fff", fontSize: 22 },
  payCard: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: "#fff", borderWidth: 1.5, borderColor: colors.border, borderRadius: 18, padding: 16, marginBottom: 12 },
  payCardOn: { borderColor: colors.legacyBlue, backgroundColor: colors.selectedTint },
  payIconBox: { width: 46, height: 46, borderRadius: 13, backgroundColor: colors.background, alignItems: "center", justifyContent: "center" },
  payTitle: { fontSize: 16, color: colors.ink },
  paySub: { fontSize: 13, color: colors.muted, marginTop: 1 },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.borderStrong, alignItems: "center", justifyContent: "center" },
  radioDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.legacyBlue },
  profileName: { fontSize: 20, color: colors.ink },
  profileSub: { fontSize: 13.5, color: colors.muted, marginTop: 1 },
  statGrid: { flexDirection: "row", gap: 10, marginVertical: 18 },
  statCard: { flex: 1, backgroundColor: "#fff", borderRadius: 16, paddingVertical: 15, alignItems: "center", ...shadows.cardShadow },
  statValue: { fontSize: 20, color: colors.ink },
  statLabel: { fontSize: 12, color: colors.muted2, marginTop: 2 },
});
