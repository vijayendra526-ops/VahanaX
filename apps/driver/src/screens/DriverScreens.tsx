import React, { useEffect, useRef, useState } from "react";
import { Alert, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import * as Location from "expo-location";
import * as ImagePicker from "expo-image-picker";
import { VEHICLES, colors, formatRupees, formatScheduledAt, hasExpiredDocument, weightLabel, type Booking, type DocumentStatus, type DriverDocumentState, type DriverDocumentType, type PartyProfile, type Place, type PolicyKind, type StringKey, type VehicleType } from "@vahanax/shared";
import { AppHead, Avatar, BillRow, Card, Chip, GhostButton, GradientFill, Icon, Label, Logo, MenuList, MockMap, Plate, PrimaryButton, RouteSummary, Stars, Toggle, shadows, useF, useLang, useT, useToast } from "../components/ui";
import { TRIP_OTP, api } from "../services/mockApi";
import { SupportTicketModal } from "../components/SupportTicketModal";
import { PolicyModal } from "../components/PolicyModal";

const REAL = api.mode === "supabase";
/** Farmer name/phone for an accepted booking (RLS booking-party read). */
const useFarmerProfile = (farmerId?: string) => {
  const [party, setParty] = useState<PartyProfile | null>(null);
  useEffect(() => {
    if (!REAL || !farmerId) { setParty(null); return; }
    let live = true;
    api.fetchPartyProfile(farmerId)
      .then(v => { if (live) setParty(v); })
      .catch(() => undefined);
    return () => { live = false; };
  }, [farmerId]);
  return party;
};
const useProfile = () => {
  const [profile, setProfile] = useState<{ name: string | null; phone: string | null } | null>(null);
  useEffect(() => { if (REAL) api.profile().then(setProfile).catch(() => undefined); }, []);
  return profile;
};

// Demo earnings split shown in the prototype (90% driver / 10% app).
// The real commission decision is still open: DEFAULT_RATE_CONFIG.commissionPercent = null.
const DEMO_DRIVER_SHARE = 0.9;
export const driverEarnings = (tripFare: number) => Math.round(tripFare * DEMO_DRIVER_SHARE);


// ---------------- Documents (RC / licence / insurance) ----------------
const DOC_TYPES: { id: DriverDocumentType; title: StringKey; sub: StringKey }[] = [
  { id: "rc", title: "docRc", sub: "docRcSub" },
  { id: "licence", title: "docLicense", sub: "docLicenseSub" },
  { id: "insurance", title: "docInsurance", sub: "docInsuranceSub" },
];
const DOC_STATUS_KEY: Record<DocumentStatus, StringKey> = {
  not_uploaded: "docStatusNotUploaded",
  pending: "docStatusPending",
  approved: "docStatusApproved",
  rejected: "docStatusRejected",
};

/** Real-mode document state; null = still loading or migration 0008 pending. */
const useDriverDocuments = () => {
  const [docs, setDocs] = useState<DriverDocumentState | null>(null);
  useEffect(() => {
    if (!REAL) return;
    let live = true;
    api.driverDocuments().then(v => { if (live) setDocs(v); }).catch(() => undefined);
    return () => { live = false; };
  }, []);
  return [docs, setDocs] as const;
};

/**
 * Upload rows + review status. Real mode only (mock keeps the approved
 * demo toggles in Registration). Until status is approved the driver
 * cannot go online — enforced in App.setOnline and in the database.
 */
export function DocumentsSection({ docs, onChange }: {
  docs: DriverDocumentState | null;
  onChange: (d: DriverDocumentState) => void;
}) {
  const tr = useT(); const f = useF(); const toast = useToast();
  const [uploading, setUploading] = useState<DriverDocumentType | null>(null);
  const [expiry, setExpiry] = useState<Partial<Record<DriverDocumentType, string>>>({});
  const pick = async (type: DriverDocumentType) => {
    if (uploading) return;
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) { toast(tr("docPhotoPermission")); return; }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"], quality: 0.7, allowsEditing: false,
      });
      const asset = result.canceled ? null : result.assets[0];
      if (!asset) return;
      setUploading(type);
      const exp = (expiry[type] ?? "").trim();
      const next = await api.uploadDriverDocument(type, {
        uri: asset.uri, mimeType: asset.mimeType,
        expiryDate: /^\d{4}-\d{2}-\d{2}$/.test(exp) ? exp : undefined,
      });
      onChange(next);
      toast(tr("docUploadedToast"));
    } catch {
      toast(tr("docUploadFailed"));
    } finally {
      setUploading(null);
    }
  };
  const expired = hasExpiredDocument(docs);
  const approved = docs?.status === "approved" && !expired;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return (
    <View>
      <View style={[styles.docGate, approved && styles.docGateApproved]}>
        <Icon name={approved ? "check" : "shield"} size={24} color={approved ? colors.greenDark : colors.primary} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.docGateTitle, f(800)]}>{tr(expired ? "docExpiredGateTitle" : approved ? "docApprovedTitle" : "docGateTitle")}</Text>
          <Text style={[styles.docGateBody, f(600)]}>{tr(expired ? "docExpiredGateBody" : approved ? "docApprovedBody" : "docGateBody")}</Text>
          {docs?.status === "rejected" && docs.rejectReason
            ? <Text style={[styles.docGateBody, f(700), { color: colors.red }]}>{tr("docRejectReason", { reason: docs.rejectReason })}</Text> : null}
        </View>
      </View>
      {DOC_TYPES.map(d => {
        const state = docs?.documents[d.id];
        const status: DocumentStatus = state?.status ?? "not_uploaded";
        const done = status === "approved";
        const busy = uploading === d.id;
        const expDate = state?.expiryDate ?? null;
        const isExpired = expDate ? new Date(expDate + "T00:00:00").getTime() < today.getTime() : false;
        return (
          <View key={d.id}>
          <Pressable disabled={busy} onPress={() => void pick(d.id)}
            style={[styles.docRow, done && styles.docRowDone]}>
            <Icon name={done ? "check" : status === "pending" ? "clock" : "upload"}
              size={22} color={done ? colors.green : colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.docTitle, f(800)]}>{tr(d.title)}</Text>
              <Text style={[styles.docSub, f(600)]}>{tr(d.sub)}</Text>
              <Text style={[styles.docStatus, f(700), done && { color: colors.greenDark },
                (status === "rejected" || isExpired) && { color: colors.red }]}>
                {isExpired ? tr("docExpired") : tr(DOC_STATUS_KEY[status])}
                {expDate && !isExpired ? ` · ${tr("docExpiresOn", { date: expDate })}` : ""}
              </Text>
            </View>
            <Text style={[styles.docAction, f(800)]}>
              {busy ? tr("docUploading") : state?.path ? tr("docChange") : tr("upload")}
            </Text>
          </Pressable>
          <TextInput
            style={[styles.docExpiryInput, f(600)]}
            value={expiry[d.id] ?? expDate ?? ""}
            onChangeText={v => setExpiry(e => ({ ...e, [d.id]: v }))}
            placeholder={tr("docExpiry")} placeholderTextColor={colors.placeholder}
            maxLength={10} keyboardType="numbers-and-punctuation" />
          </View>
        );
      })}
    </View>
  );
}

// ---------------- Registration ----------------
export function RegistrationScreen({ onDone }: { onDone: () => void }) {
  const tr = useT(); const f = useF(); const toast = useToast();
  const [name, setName] = useState(REAL ? "" : tr("driverName"));
  const [vehicleType, setVehicleType] = useState<VehicleType>("mini_truck");
  const [vehicleNumber, setVehicleNumber] = useState(REAL ? "" : "AP 39 TX 4821");
  const [docs, setDocs] = useState<Record<string, boolean>>({});
  const [realDocs, setRealDocs] = useDriverDocuments();
  const [busy, setBusy] = useState(false);
  // Prefill anything already saved (returning driver finishing registration).
  useEffect(() => {
    if (!REAL) return;
    let live = true;
    api.driverState().then(s => {
      if (!live) return;
      if (s.name) setName(s.name);
      if (s.vehicleType) setVehicleType(s.vehicleType);
      if (s.vehicleNumber) setVehicleNumber(s.vehicleNumber);
    }).catch(() => undefined);
    return () => { live = false; };
  }, []);
  const submit = async () => {
    if (busy) return;
    if (!name.trim() || !vehicleNumber.trim()) { toast(tr("regFillAll")); return; }
    if (REAL) {
      setBusy(true);
      try {
        await api.saveDriverRegistration({ name, vehicleType, vehicleNumber });
      } catch (e) {
        toast(e instanceof Error ? e.message : tr("actionFailedToast"));
        return;
      } finally {
        setBusy(false);
      }
    }
    toast(tr("regCompleteToast")); onDone();
  };
  const docRows = [
    { id: "rc", title: tr("docRc"), sub: tr("docRcSub") },
    { id: "license", title: tr("docLicense"), sub: tr("docLicenseSub") },
    { id: "insurance", title: tr("docInsurance"), sub: tr("docInsuranceSub") },
  ];
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.scrollBg }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}>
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
        {REAL ? (
          <DocumentsSection docs={realDocs} onChange={setRealDocs} />
        ) : docRows.map(d => {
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
        <Text style={[styles.hint, f(600)]}>{tr(REAL ? "docHintReal" : "docHint")}</Text>
      </ScrollView>
      <View style={styles.footer}>
        <PrimaryButton label={tr("completeRegistration")} disabled={busy} onPress={submit} />
      </View>
    </KeyboardAvoidingView>
  );
}

// ---------------- Driver home ----------------
export function DriverHomeScreen({ online, setOnline, onNewRequest }: { online: boolean; setOnline: (v: boolean) => Promise<boolean>; onNewRequest: () => void }) {
  const tr = useT(); const f = useF(); const toast = useToast();
  const profile = useProfile();
  const [docs, setDocs] = useDriverDocuments();
  const [earn, setEarn] = useState<{ today: number; tripsToday: number } | null>(null);
  const [myRating, setMyRating] = useState<number | null>(null);
  useEffect(() => { if (REAL) api.earnings().then(setEarn).catch(() => setEarn({ today: 0, tripsToday: 0 })); }, []);
  useEffect(() => { if (REAL) api.driverState().then(st => setMyRating(st.rating)).catch(() => undefined); }, []);
  // Real map centred on the driver (no fake route/pins in real mode).
  const [myPlace, setMyPlace] = useState<Place | null>(null);
  useEffect(() => {
    if (!REAL) return;
    let live = true;
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") return;
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        if (live) setMyPlace({
          id: "driver-current", name: "", noteEn: "", noteTe: "", x: 0, y: 0,
          latitude: pos.coords.latitude, longitude: pos.coords.longitude,
        });
      } catch { /* plain header background stays */ }
    })();
    return () => { live = false; };
  }, [online]);
  // Toasts live in App's setOnline (mock: online/offline toast as before;
  // supabase: only after the backend confirms, or "no requests yet").
  const toggle = (v: boolean) => { void setOnline(v); };
  return (
    <View style={{ flex: 1, backgroundColor: colors.scrollBg }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 36 }}>
        <View>
          {REAL ? (
            myPlace
              ? <MockMap pickup={myPlace} drop={myPlace} pickupLabel="" dropLabel="" height={205} centerOnly showVehicle />
              : <View style={{ height: 205, backgroundColor: colors.tint, alignItems: "center", justifyContent: "center" }}>
                  <Icon name="pin" size={40} color={colors.primary} />
                </View>
          ) : (
            <MockMap pickupLabel="Kaikalur" dropLabel="Gudivada" height={205} progress={0.12} showVehicle />
          )}
          <View style={styles.homeHead}>
            <Logo size={42} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.hello, f(800)]}>{REAL ? (profile?.name ? `${tr("helloDriverReal")}, ${profile.name}` : tr("helloDriverReal")) : tr("helloDriver")}</Text>
              <Text style={[styles.helloSub, f(600)]}>{REAL ? (profile?.phone || tr("driverPartner")) : `${tr("vehicle_mini_truck")} · AP 39 TX 4821`}</Text>
            </View>
            <Pressable style={styles.bell} onPress={() => toast(tr("noNotifications"))}>
              <Icon name="bell" size={21} color={colors.ink} />
            </Pressable>
          </View>
        </View>
        <View style={styles.homeSheet}>
          <View style={styles.grip} />
          <View style={styles.onlineCard}>
            <GradientFill from={online ? colors.greenDark : colors.body} to={online ? colors.green : colors.ink2} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.onlineTitle, f(800)]}>{online ? tr("youAreOnline") : tr("youAreOffline")}</Text>
              <Text style={[styles.onlineSub, f(600)]}>{online ? tr(REAL ? "onlineSubReal" : "onlineSub") : tr("offlineSub")}</Text>
            </View>
            <Toggle big value={online} onChange={toggle} />
          </View>
          {REAL && docs && (docs.status !== "approved" || hasExpiredDocument(docs)) ? (
            <View style={{ marginTop: 16 }}>
              <DocumentsSection docs={docs} onChange={setDocs} />
            </View>
          ) : null}
          <View style={styles.statGrid}>
            <Stat value={REAL ? formatRupees(earn?.today ?? 0) : "₹2,840"} label={tr(REAL ? "todayTripFares" : "todayEarnings")} />
            <Stat value={REAL ? String(earn?.tripsToday ?? 0) : "6"} label={tr("tripsToday")} />
            <Stat value={REAL ? (myRating ? `${myRating} ★` : "—") : "4.8 ★"} label={tr("statRating")} />
          </View>
          {online ? (
            <PrimaryButton label={tr(REAL ? "checkRequests" : "newRequestCta")} onPress={onNewRequest} />
          ) : (
            <Text style={[styles.offlineHint, f(600)]}>{tr("offlineHint")}</Text>
          )}
          {REAL ? null : (
          <View style={styles.peakBanner}>
            <View style={styles.peakIcon}><Icon name="wallet" size={24} color={colors.amber} /></View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.peakTitle, f(800)]}>{tr("peakTitle")}</Text>
              <Text style={[styles.peakSub, f(600)]}>{tr("peakSub")}</Text>
            </View>
          </View>
          )}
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
export function RequestScreen({ request, onAccept, onReject }: { request: Booking; onAccept: () => Promise<boolean>; onReject: () => Promise<boolean> }) {
  const tr = useT(); const f = useF(); const toast = useToast(); const { lang } = useLang();
  const farmer = useFarmerProfile(request.farmerId);
  const tripFare = request.fare.total;
  const earn = REAL ? tripFare : driverEarnings(tripFare);
  return (
    <View style={{ flex: 1, backgroundColor: colors.scrollBg }}>
      <AppHead title={tr("newBookingRequest")} sub={tr("farmerWaiting")} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.pad}>
        <View style={styles.requestCard}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
            <View style={styles.pulseDot} />
            <Text style={[styles.requestTitle, f(800)]}>{tr("bookingRequest")}</Text>
            <View style={{ flex: 1 }} />
            {REAL ? null : <View style={styles.timerPill}><Text style={[styles.timerText, f(800)]}>0:28</Text></View>}
          </View>
          <View style={{ marginTop: 14 }}>
            <RouteSummary pickup={request.pickup} drop={request.drop} distanceKm={request.fare.distanceKm} />
          </View>
          <View style={styles.metaGrid}>
            <Meta label={tr("distance")} value={`${request.fare.distanceKm} ${tr("km")}`} />
            <Meta label={tr(`goods_${request.goodsType}` as StringKey) + (request.goodsType === "seafood" && request.goodsDetail ? ` · ${tr(`seafood_${request.goodsDetail}` as StringKey)}` : "")} value={weightLabel(lang, request.weightKg)} />
            <Meta label={tr("loadingHelpShort")} value={request.loadingHelp ? (REAL ? "✓" : tr("helpers2")) : "—"} />
            {request.scheduledAt ? <Meta label={tr("scheduledFor")} value={formatScheduledAt(request.scheduledAt, lang)} /> : null}
          </View>
          <View style={styles.earnBox}>
            <Text style={[styles.earnLabel, f(700)]}>{tr(REAL ? "tripFareBeforeCommission" : "yourEarnings90")}</Text>
            <Text style={[styles.earnAmount, f(800)]}>{formatRupees(earn)}</Text>
            <Text style={[styles.earnHint, f(600)]}>{tr(REAL ? "tripFareHintReal" : "commissionHint", { fare: formatRupees(tripFare) })}</Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 13, marginTop: 16 }}>
            <Avatar letter={(REAL ? (farmer?.name || "F") : "R").trim().charAt(0).toUpperCase()} size={50} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.personName, f(800)]}>{REAL ? (farmer?.name || tr("farmerGeneric")) : tr("farmerName")}</Text>
              <Text style={[styles.personSub, f(600)]}>{tr(REAL ? "farmerMetaReal" : "farmerMeta", { place: request.pickup.name })}</Text>
            </View>
          </View>
        </View>
      </ScrollView>
      <View style={[styles.footer, { flexDirection: "row", gap: 12 }]}>
        <GhostButton label={tr("reject")} style={{ flex: 1 }}
          onPress={async () => { if (await onReject()) toast(tr("rejectToast")); }} />
        <PrimaryButton label={tr("accept")} style={{ flex: 1.6 }}
          onPress={async () => { if (await onAccept()) toast(tr("acceptToast")); }} />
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
export function PickupScreen({ request, onArrived, onStartTrip, onCancelTrip }: { request: Booking; onArrived: () => Promise<boolean>; onStartTrip: () => Promise<boolean>; onCancelTrip?: (reason?: string) => Promise<void> }) {
  const tr = useT(); const f = useF(); const toast = useToast();
  const farmer = useFarmerProfile(request.farmerId);
  const [arrived, setArrived] = useState(request.status === "loading");
  const [otp, setOtp] = useState("");
  const [otpError, setOtpError] = useState("");
  const [otpAttempts, setOtpAttempts] = useState(0);
  // Live own-GPS vehicle marker in real mode (never an invented position).
  const [myLoc, setMyLoc] = useState<{ latitude: number; longitude: number } | null>(null);
  useEffect(() => {
    if (!REAL) return;
    let sub: Location.LocationSubscription | null = null;
    let cancelled = false;
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") return;
        const watch = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.Balanced, timeInterval: 5000, distanceInterval: 25 },
          pos => setMyLoc({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
        );
        if (cancelled) watch.remove(); else sub = watch;
      } catch { /* marker stays hidden */ }
    })();
    return () => { cancelled = true; sub?.remove(); };
  }, []);
  const startTrip = () => {
    if (REAL) {
      if (!request.pickupOtp) { setOtpError(tr("otpMissing")); return; }
      if (otpAttempts >= 5) { setOtpError(tr("otpAttempts")); return; }
      if (otp !== request.pickupOtp) {
        const next = otpAttempts + 1;
        setOtpAttempts(next);
        setOtpError(next >= 5 ? tr("otpAttempts") : tr("wrongOtp"));
        return;
      }
    }
    setOtpError("");
    void onStartTrip();
  };
  const callFarmer = () => {
    if (REAL && farmer?.phone) {
      void Linking.openURL(`tel:${farmer.phone}`).catch(() => toast(tr("callFarmerUnavailable")));
    } else toast(tr(REAL ? "callFarmerUnavailable" : "callFarmerToast"));
  };
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.scrollBg }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 36 }} keyboardShouldPersistTaps="handled">
        <MockMap pickup={request.pickup} drop={request.drop} pickupLabel={request.pickup.name} dropLabel={request.drop.name} height={176}
          progress={REAL ? undefined : 0.1} showVehicle={REAL ? Boolean(myLoc) : true} vehicleLocation={myLoc} />
        <View style={styles.trackSheet}>
          <View style={styles.grip} />
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.trackEta, f(800)]}>{REAL ? `${request.fare.distanceKm} ${tr("km")}` : `12 ${tr("min")}`}</Text>
              <Text style={[styles.trackSub, f(600)]}>{tr("toPickup", { place: request.pickup.name })}</Text>
            </View>
            <Pressable style={styles.navigateBtn} onPress={() => {
              if (REAL && request.pickup.latitude && request.pickup.longitude) {
                void Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${request.pickup.latitude},${request.pickup.longitude}`).catch(() => toast(tr("actionFailedToast")));
              } else toast(tr("navigateToast"));
            }}>
              <Icon name="navigation" size={18} color="#fff" />
              <Text style={[styles.navigateText, f(800)]}>{tr("navigate")}</Text>
            </Pressable>
          </View>
          <View style={{ marginTop: 16 }}>
            <RouteSummary pickup={request.pickup} drop={request.drop} distanceKm={request.fare.distanceKm} />
          </View>
          {request.loadingHelp ? (
            <Text style={[styles.helpersNote, f(700)]}>{tr(REAL ? "loadingHelpShort" : "loadingHelpersArranged")}</Text>
          ) : null}
          <Card style={{ borderRadius: 18, marginTop: 14 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 13 }}>
              <Avatar letter={(REAL ? (farmer?.name || "F") : "R").trim().charAt(0).toUpperCase()} size={50} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.personName, f(800)]}>{REAL ? (farmer?.name || tr("farmerGeneric")) : tr("farmerName")}</Text>
                <Text style={[styles.personSub, f(600)]}>{tr(REAL ? "farmerMetaReal" : "farmerMeta", { place: request.pickup.name })}</Text>
              </View>
            </View>
            <View style={{ flexDirection: "row", gap: 10, marginTop: 14 }}>
              <Pressable style={styles.callBtn} onPress={callFarmer}>
                <Icon name="phone" size={18} color="#fff" /><Text style={[styles.callText, f(800)]}>{tr("callFarmer")}</Text>
              </Pressable>
              <Pressable style={styles.msgBtn} onPress={() => toast(tr(REAL ? "chatFarmerUnavailable" : "chat"))}>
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
                {REAL ? (
                  <TextInput style={[styles.otpInput, f(800)]} value={otp}
                    onChangeText={v => { setOtp(v.replace(/\D/g, "").slice(0, 4)); setOtpError(""); }}
                    keyboardType="number-pad" placeholder="0000" placeholderTextColor="#7FA6E8" maxLength={4} />
                ) : <Text style={[styles.otpCode, f(800)]}>{TRIP_OTP}</Text>}
              </View>
              {otpError ? <Text style={[styles.otpError, f(700)]}>{otpError}</Text> : null}
              <View style={{ marginTop: 14 }}>
                <PrimaryButton label={tr(REAL ? "startTripReal" : "confirmOtpStart")}
                  disabled={REAL && otpAttempts >= 5} onPress={startTrip} />
              </View>
            </>
          ) : (
            <View style={{ marginTop: 16 }}>
              <PrimaryButton label={tr("arrivedPickup")}
                onPress={async () => { if (await onArrived()) { setArrived(true); toast(tr("arrivedToast")); } }} />
            </View>
          )}
          {REAL && onCancelTrip ? (
            <View style={{ marginTop: 12 }}>
              <GhostButton label={tr("cancelTrip")} onPress={() => Alert.alert(
                tr("cancelConfirmTitle"), tr("driverCancelConfirmBody"),
                [
                  { text: tr("keepBooking"), style: "cancel" },
                  { text: tr("cancelReasonVehicle"), onPress: () => void onCancelTrip("vehicle_problem") },
                  { text: tr("cancelReasonCannotReach"), onPress: () => void onCancelTrip("cannot_reach") },
                  { text: tr("cancelReasonOther"), onPress: () => void onCancelTrip("other") },
                ],
              )} />
            </View>
          ) : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ---------------- Active trip (driver) ----------------
export function DriverTripScreen({ request, onComplete }: { request: Booking; onComplete: () => void }) {
  const tr = useT(); const f = useF(); const toast = useToast();
  const farmer = useFarmerProfile(request.farmerId);
  const [progress, setProgress] = useState(8);
  const doneRef = useRef(false);
  useEffect(() => {
    if (REAL) return; // real trip ends only when driver taps Complete
    const id = setInterval(() => setProgress(p => Math.min(100, p + 1.1)), 320);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (!REAL && progress >= 100 && !doneRef.current) {
      doneRef.current = true;
      const id = setTimeout(onComplete, 700);
      return () => clearTimeout(id);
    }
  }, [progress, onComplete]);
  const eta = Math.max(1, Math.round(42 * (1 - progress / 100)));
  const steps = [tr("stepPicked"), tr("stepOnWay"), tr("stepNear")];
  const activeStep = REAL ? 1 : progress < 15 ? 0 : progress < 80 ? 1 : 2;
  return (
    <View style={{ flex: 1, backgroundColor: colors.scrollBg }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 36 }}>
        <MockMap pickup={request.pickup} drop={request.drop} pickupLabel={request.pickup.name} dropLabel={request.drop.name} height={252} progress={REAL ? undefined : progress / 100} showVehicle={!REAL} />
        <View style={styles.trackSheet}>
          <View style={styles.grip} />
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
            <View>
              <Text style={[styles.trackEta, f(800)]}>{REAL ? `${request.fare.distanceKm} ${tr("km")}` : `${eta} ${tr("min")}`}</Text>
              <Text style={[styles.trackSub, f(600)]}>{tr("toReach", { place: request.drop.name })}</Text>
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
          <Pressable style={[styles.msgBtn, { marginTop: 18 }]} onPress={() => {
            if (REAL && request.drop.latitude && request.drop.longitude) {
              void Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${request.drop.latitude},${request.drop.longitude}`).catch(() => toast(tr("actionFailedToast")));
            } else toast(tr("navigateToast"));
          }}>
            <Icon name="navigation" size={18} color={colors.ink} /><Text style={[styles.msgText, f(800)]}>{tr("navigateToDrop")}</Text>
          </Pressable>
          <View style={{ flexDirection: "row", gap: 10, marginTop: 10 }}>
            <Pressable style={styles.callBtn} onPress={() => {
              if (REAL && farmer?.phone) {
                void Linking.openURL(`tel:${farmer.phone}`).catch(() => toast(tr("callFarmerUnavailable")));
              } else toast(tr(REAL ? "callFarmerUnavailable" : "callFarmerToast"));
            }}>
              <Icon name="phone" size={18} color="#fff" /><Text style={[styles.callText, f(800)]}>{tr("callFarmer")}</Text>
            </Pressable>
            {REAL ? (
            <Pressable style={styles.msgBtn} onPress={() => toast(tr("chatFarmerUnavailable"))}>
              <Icon name="chat" size={18} color={colors.ink} /><Text style={[styles.msgText, f(800)]}>{tr("chat")}</Text>
            </Pressable>
            ) : (
            <Pressable style={styles.msgBtn} onPress={() => setProgress(100)}>
              <Icon name="ff" size={18} color={colors.ink} /><Text style={[styles.msgText, f(800)]}>{tr("fastForward")}</Text>
            </Pressable>
            )}
          </View>
          {REAL ? (
            <View style={{ marginTop: 16 }}>
              <PrimaryButton label={tr("completeTripReal")} onPress={() => Alert.alert(
                tr("confirmCompleteTitle"),
                tr("confirmCompleteBody", { place: request.drop.name }),
                [
                  { text: tr("cancel"), style: "cancel" },
                  { text: tr("confirmComplete"), onPress: onComplete },
                ],
              )} />
            </View>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

// ---------------- Complete (driver) ----------------
export function DriverCompleteScreen({ request, go }: { request: Booking; go: (s: any) => void }) {
  const tr = useT(); const f = useF(); const toast = useToast(); const { lang } = useLang();
  const [stars, setStars] = useState(REAL ? 0 : 5);
  const [paid, setPaid] = useState(request.paymentStatus === "paid");
  const [payBusy, setPayBusy] = useState(false);
  const tripFare = request.fare.total;
  const earn = REAL ? tripFare : driverEarnings(tripFare);
  return (
    <View style={{ flex: 1, backgroundColor: colors.scrollBg }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.pad}>
        <View style={{ alignItems: "center", paddingTop: 14 }}>
          <View style={styles.successRing}><Icon name="check" size={40} color={colors.green} strokeWidth={3} /></View>
          <Text style={[styles.completeTitle, f(800)]}>{tr("completeTitle")}</Text>
          <Text style={[styles.completeSub, f(600)]}>
            {request.pickup.name} → {request.drop.name} · {tr("deliveredLine", { crop: tr(`goods_${request.goodsType}` as StringKey) + (request.goodsType === "seafood" && request.goodsDetail ? ` · ${tr(`seafood_${request.goodsDetail}` as StringKey)}` : ""), weight: weightLabel(lang, request.weightKg) })}
          </Text>
        </View>
        <Card style={{ borderRadius: 18, marginTop: 20 }}>
          <BillRow label={tr("tripFare")} value={formatRupees(tripFare)} />
          {REAL ? null : <BillRow label={tr("appCommission")} value={`−${formatRupees(tripFare - earn)}`} />}
          <BillRow label={tr(REAL ? "tripFareBeforeCommission" : "yourEarnings")} value={formatRupees(earn)} bold />
        </Card>
        <Text style={[styles.rateLabel, f(800)]}>{tr("farmerRating")}</Text>
        <Stars rating={stars} onRate={async n => {
          setStars(n);
          if (!REAL) { toast(tr("starsGiven", { n })); return; }
          try { await api.rateBooking(request.id, n); toast(tr("rateFarmerSaved")); }
          catch { toast(tr("actionFailedToast")); }
        }} />
        <Text style={[styles.rateHint, f(600)]}>{REAL
          ? tr(request.paymentMethod === "upi" ? "collectUpiReal" : "collectCashReal")
          : tr(request.paymentMethod === "upi" ? "paidUpiWallet" : "paidCash")}</Text>
      </ScrollView>
      <View style={styles.footer}>
        {REAL ? (<>
          <PrimaryButton
            label={paid ? tr("paymentAlreadyReceived") : tr(request.paymentMethod === "upi" ? "confirmUpiReceived" : "confirmCashReceived")}
            disabled={paid || payBusy}
            onPress={async () => {
              setPayBusy(true);
              try {
                await api.confirmPaymentReceived(request.id);
                setPaid(true);
                toast(tr("paymentConfirmedToast"));
              } catch {
                toast(tr("actionFailedToast"));
              } finally {
                setPayBusy(false);
              }
            }} />
          <View style={{ height: 10 }} />
        </>) : null}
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
  const [realTrips, setRealTrips] = useState<Booking[] | null>(null);
  const [realEarn, setRealEarn] = useState<{ today: number; tripsToday: number } | null>(null);
  useEffect(() => {
    if (!REAL) return;
    api.listBookings().then(bs => setRealTrips(bs.filter(b => b.status === "delivered"))).catch(() => setRealTrips([]));
    api.earnings().then(setRealEarn).catch(() => setRealEarn({ today: 0, tripsToday: 0 }));
  }, []);
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (6 - i));
    const total = (realTrips ?? []).filter(b => {
      const t = new Date(b.createdAt); t.setHours(0, 0, 0, 0);
      return t.getTime() === d.getTime();
    }).reduce((sum, b) => sum + b.fare.total, 0);
    return { total, day: d.getDay() };
  });
  const maxWeek = Math.max(1, ...weekDays.map(w => w.total));
  const bars = REAL ? weekDays.map(w => Math.max(4, Math.round((w.total / maxWeek) * 100))) : [62, 78, 55, 88, 96, 70, 100];
  const amounts = REAL ? weekDays.map(w => (w.total ? formatRupees(w.total) : "₹0")) : ["₹1.8k", "₹2.3k", "₹1.6k", "₹2.6k", "₹2.8k", "₹2.1k", "₹2,840"];
  const dayNames = lang === "te"
    ? ["ఆది", "సోమ", "మంగళ", "బుధ", "గురు", "శుక్ర", "శని"]
    : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const days = REAL ? weekDays.map(w => dayNames[w.day])
    : lang === "te" ? ["సోమ", "మంగళ", "బుధ", "గురు", "శుక్ర", "శని", "ఆది"]
    : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const recent = REAL
    ? (realTrips ?? []).slice(0, 10).map(b => ({
        route: `${b.pickup.name} → ${b.drop.name}`, amount: formatRupees(b.fare.total),
      }))
    : [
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
          <GradientFill from={colors.greenDark} to={colors.green} y2={0.4} />
          <Text style={[styles.earnHeroLabel, f(700)]}>{tr(REAL ? "todayTripFares" : "todayEarnings")}</Text>
          <Text style={[styles.earnHeroAmount, f(800)]}>{REAL ? formatRupees(realEarn?.today ?? 0) : "₹2,840"}</Text>
          <Text style={[styles.earnHeroSub, f(600)]}>{REAL ? tr("earningsTripsToday", { trips: realEarn?.tripsToday ?? 0 }) : tr("earningsHeroSub")}</Text>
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
        {REAL && realTrips === null ? (
          <Text style={[styles.hint, f(600)]}>{tr("loadingEarnings")}</Text>
        ) : REAL && recent.length === 0 ? (
          <Card style={{ borderRadius: 18 }}>
            <Text style={[styles.personName, f(800)]}>{tr("noTripsYet")}</Text>
            <Text style={[styles.personSub, f(600)]}>{tr("noTripsYetSub")}</Text>
          </Card>
        ) : (
          <MenuList items={recent.map(r => ({
            icon: "truck" as const, title: r.route, sub: tr("completedCheck"),
            right: r.amount, onPress: () => toast(r.route),
          }))} />
        )}
        {REAL ? (
          <Text style={[styles.hint, f(600), { marginTop: 18 }]}>{tr("collectPaymentNote")}</Text>
        ) : (
          <View style={{ marginTop: 18 }}>
            <PrimaryButton label={tr("transferBank")} onPress={() => toast(tr("transferToast"))} />
          </View>
        )}
      </ScrollView>
    </View>
  );
}

// ---------------- Driver account ----------------
export function DriverAccountScreen({ onLogout }: { onLogout: () => void }) {
  const tr = useT(); const f = useF(); const toast = useToast(); const { lang, setLang } = useLang();
  const soon = (title: string) => () => toast(tr("comingSoon", { item: title }));
  const profile = useProfile();
  const [docs, setDocs] = useDriverDocuments();
  const [realTrips, setRealTrips] = useState<Booking[]>([]);
  const [vehicleLabel, setVehicleLabel] = useState<string | null>(null);
  const [supportOpen, setSupportOpen] = useState(false);
  const [policy, setPolicy] = useState<PolicyKind | null>(null);
  const [myRating, setMyRating] = useState<number | null>(null);
  useEffect(() => {
    if (REAL) api.driverState().then(s => setMyRating(s.rating)).catch(() => undefined);
    if (REAL) api.listBookings()
      .then(bs => setRealTrips(bs.filter(b => b.status === "delivered")))
      .catch(() => setRealTrips([]));
    if (REAL) api.driverState()
      .then(s => setVehicleLabel(s.vehicleNumber
        ? `${s.vehicleType ? tr(`vehicle_${s.vehicleType}` as StringKey) : ""} · ${s.vehicleNumber}`
        : null))
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const monthTotal = realTrips.filter(b => {
    const t = new Date(b.createdAt), now = new Date();
    return t.getMonth() === now.getMonth() && t.getFullYear() === now.getFullYear();
  }).reduce((sum, b) => sum + b.fare.total, 0);
  const displayName = REAL ? (profile?.name || tr("vahanaXDriver")) : tr("driverName");
  return (
    <View style={{ flex: 1, backgroundColor: colors.scrollBg }}>
      <AppHead title={tr("driverProfile")} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.pad}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <Avatar letter={displayName.trim().charAt(0).toUpperCase() || "V"} size={62} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.profileName, f(800)]}>{displayName}</Text>
            <Text style={[styles.profileSub, f(600)]}>{REAL ? (profile?.phone || "") : tr("driverProfileSub")}</Text>
            <Text style={[styles.profileSub, f(600)]}>{tr(REAL ? "driverPartner" : "driverRole")}</Text>
            {REAL
              ? (vehicleLabel ? <Plate number={vehicleLabel.split(" · ").pop()} /> : null)
              : <Plate />}
          </View>
        </View>
        <View style={styles.statGrid}>
          <Stat value={REAL ? String(realTrips.length) : "320"} label={tr("statTrips")} />
          <Stat value={REAL ? (myRating ? `${myRating} ★` : "—") : "4.8 ★"} label={tr("statRating")} />
          <Stat value={REAL ? formatRupees(monthTotal) : "₹48k"} label={tr("thisMonth")} />
        </View>
        <Text style={[styles.sectionLabel, f(800), { marginTop: 2 }]}>{tr("settings")}</Text>
        <MenuList items={[
          { icon: "globe", title: tr("language"), sub: lang === "te" ? tr("telugu") : tr("english"), onPress: () => setLang(lang === "te" ? "en" : "te") },
          { icon: "truck", title: tr("vehicleDetails"), sub: REAL ? (vehicleLabel || tr("driverPartner")) : `${tr("vehicle_mini_truck")} · AP 39 TX 4821`,
            onPress: REAL ? () => toast(vehicleLabel || tr("vehicleDetailsRealToast")) : soon(tr("vehicleDetails")) },
          { icon: "doc", title: tr("documents"),
            sub: tr(!REAL ? "documentsSub"
              : docs?.status === "approved" ? "documentsApprovedSub"
              : docs?.status === "pending" ? "documentsPendingSub"
              : "documentsMissingSub"),
            onPress: REAL ? () => toast(tr(docs?.status === "approved" ? "docApprovedBody" : "documentsRealToast")) : soon(tr("documents")) },
          { icon: "wallet", title: tr("walletBank"), sub: REAL ? tr("walletBankRealSub") : tr("walletBankSub"),
            onPress: REAL ? () => toast(tr("collectPaymentNote")) : soon(tr("walletBank")) },
          { icon: "help", title: tr("driverSupport"), sub: tr("driverSupportSub"),
            onPress: () => setSupportOpen(true) },
          { icon: "shield", title: tr("safety"), sub: tr("safetyDriverSub"),
            onPress: REAL ? () => toast(tr("safetyToastReal")) : soon(tr("safety")) },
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
        {REAL ? (
          <>
            <Text style={[styles.sectionLabel, f(800)]}>{tr("uploadDocs")}</Text>
            <DocumentsSection docs={docs} onChange={setDocs} />
          </>
        ) : null}
        <View style={{ marginTop: 18 }}><GhostButton label={tr("logout")} onPress={onLogout} /></View>
      </ScrollView>
      <SupportTicketModal visible={supportOpen} title={tr("driverSupport")} onClose={() => setSupportOpen(false)} />
      <PolicyModal kind={policy} onClose={() => setPolicy(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 18, paddingTop: 16, paddingBottom: 44 },
  footer: { backgroundColor: "#fff", paddingHorizontal: 18, paddingTop: 14, paddingBottom: 16, shadowColor: "#101828", shadowOpacity: 0.07, shadowRadius: 24, shadowOffset: { width: 0, height: -6 }, elevation: 8 },
  grip: { width: 42, height: 5, borderRadius: 99, backgroundColor: colors.borderStrong, alignSelf: "center", marginBottom: 14 },
  input: { backgroundColor: "#fff", borderWidth: 1.5, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 16, minHeight: 56, fontSize: 16, color: colors.ink },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  docRow: { flexDirection: "row", alignItems: "center", gap: 13, backgroundColor: "#fff", borderWidth: 1.5, borderStyle: "dashed", borderColor: colors.dashed, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 15, marginBottom: 10 },
  docRowDone: { borderStyle: "solid", borderColor: colors.greenBorder, backgroundColor: colors.greenTint2 },
  docTitle: { fontSize: 15, color: colors.ink },
  docSub: { fontSize: 12.5, color: colors.muted2, marginTop: 1 },
  docAction: { fontSize: 13.5, color: colors.primary, flexShrink: 1, textAlign: "right" },
  docStatus: { fontSize: 12.5, color: colors.muted2, marginTop: 3 },
  docExpiryInput: { backgroundColor: "#fff", borderWidth: 1.5, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, minHeight: 44, fontSize: 14, color: colors.ink, marginTop: -4, marginBottom: 12 },
  docGate: { flexDirection: "row", alignItems: "flex-start", gap: 12, backgroundColor: colors.tint, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14, marginBottom: 12 },
  docGateApproved: { backgroundColor: colors.greenTint2, borderColor: colors.greenBorder },
  docGateTitle: { fontSize: 15, color: colors.ink },
  docGateBody: { fontSize: 13, lineHeight: 19, color: colors.body2, marginTop: 2 },
  hint: { fontSize: 13, lineHeight: 19, color: colors.muted2, marginTop: 8 },
  homeHead: { position: "absolute", top: 0, left: 0, right: 0, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingTop: 14 },
  hello: { fontSize: 17, color: colors.ink },
  helloSub: { fontSize: 12.5, color: colors.body2, marginTop: 1 },
  bell: { width: 42, height: 42, borderRadius: 21, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", ...shadows.cardShadow },
  homeSheet: { backgroundColor: colors.scrollBg, borderTopLeftRadius: 18, borderTopRightRadius: 18, marginTop: -18, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 36 },
  onlineCard: { backgroundColor: colors.body, flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 20, paddingHorizontal: 20, paddingVertical: 19, overflow: "hidden" },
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
  metaCard: { flex: 1, minWidth: 0, backgroundColor: colors.scrollBg, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 12 },
  metaLabel: { fontSize: 11.5, color: colors.faint },
  metaValue: { fontSize: 14, color: colors.ink, marginTop: 2 },
  earnBox: { backgroundColor: colors.tint, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 15, marginTop: 14 },
  earnLabel: { fontSize: 13, color: colors.body2 },
  earnAmount: { fontSize: 24, color: colors.navy, marginTop: 2 },
  earnHint: { fontSize: 12.5, color: colors.muted, marginTop: 2 },
  personName: { fontSize: 16, color: colors.ink },
  personSub: { fontSize: 13, color: colors.muted, marginTop: 1 },
  trackSheet: { backgroundColor: colors.scrollBg, borderTopLeftRadius: 18, borderTopRightRadius: 18, marginTop: -18, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 36 },
  trackEta: { fontSize: 29, lineHeight: 32, color: colors.navy, letterSpacing: -0.3 },
  trackSub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  trackPct: { fontSize: 17, color: colors.ink },
  navigateBtn: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.primary, borderRadius: 12, paddingHorizontal: 18, paddingVertical: 13 },
  navigateText: { color: "#fff", fontSize: 15 },
  helpersNote: { fontSize: 13.5, color: colors.greenDark, marginTop: 12 },
  callBtn: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: colors.green, borderRadius: 12, paddingVertical: 13, paddingHorizontal: 8 },
  callText: { color: "#fff", fontSize: 14.5, flexShrink: 1, textAlign: "center" },
  msgBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: "#fff", borderWidth: 1.5, borderColor: colors.borderStrong, borderRadius: 12, paddingVertical: 13 },
  msgText: { color: colors.ink, fontSize: 15 },
  otpBanner: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: colors.navy, borderRadius: 18, paddingHorizontal: 18, paddingVertical: 16, marginTop: 14 },
  otpBannerTitle: { color: "#fff", fontSize: 15.5 },
  otpBannerSub: { color: "#BCD2F7", fontSize: 12.5, marginTop: 1 },
  otpCode: { color: colors.amber, fontSize: 27, letterSpacing: 3 },
  otpError: { color: colors.red, fontSize: 13.5, marginTop: 10 },
  otpInput: { color: "#fff", fontSize: 24, letterSpacing: 4, backgroundColor: "rgba(255,255,255,0.14)", borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8, minWidth: 104, textAlign: "center" },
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
  earnHero: { backgroundColor: colors.greenDark, borderRadius: 22, padding: 22, overflow: "hidden" },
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
