import React, { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { DEFAULT_RATE_CONFIG, DEMO_PLACES, GOODS_TYPES, SAMPLE_MANDI_RATES, SEAFOOD_SUBTYPES, VEHICLES, colors, estimateFare, fetchKrishnaMandiRates, formatRupees, parseArrivalDate, isInKrishnaDistrict, placeDistanceKm, recommendVehicle, travelMins, weightLabel, SCHEDULE_HOURS, defaultScheduledAt, formatScheduledAt, scheduleDays, slotLabel,
  type Booking, type GoodsType, type RateConfig, type SeafoodSubtype, type MandiRate, type Place, type StringKey, type VehicleType, type WhenType } from "@vahanax/shared";
import { AppHead, BillRow, Card, Chip, GradientFill, Icon, Label, MockMap, PrimaryButton, RouteSummary, Toggle, VehicleArt, shadows, useF, useLang, useT, useToast, type IconName } from "../components/ui";
import type { BookingDraft } from "../types";
import { MapPicker, currentPlace } from "../components/MapPicker";
import * as Location from "expo-location";
import { api } from "../services/mockApi";

/** Live admin rates; approved defaults until rate_config loads. */
function useRateConfig(): RateConfig {
  const [rates, setRates] = useState<RateConfig>(DEFAULT_RATE_CONFIG);
  useEffect(() => { let live = true;
    api.rateConfig().then(r => { if (live) setRates(r); }).catch(() => undefined);
    return () => { live = false; }; }, []);
  return rates;
}
const GOODS_ICON: Record<GoodsType, IconName> = {
  paddy: "wheat", maize: "leaf", banana: "banana", coconut: "circle", chilli: "flame",
  vegetables: "carrot", cotton: "cloud", turmeric: "sun", seafood: "fish", other: "package",
  household: "home", shop_goods: "tag", construction: "truck", furniture: "box",
};
export const goodsIcon = (g: GoodsType) => GOODS_ICON[g];

// Set once the farmer picks a pickup by hand; Home remounts must not
// overwrite it with the GPS default.
let pickupManuallyChanged = false;

// ---------------- Home ----------------
export function HomeScreen({ draft, setDraft, go }: { draft: BookingDraft; setDraft: (d: BookingDraft) => void; go: (s: any) => void }) {
  const { width } = useWindowDimensions();
  const tr = useT(); const f = useF(); const { lang } = useLang();
  const REAL = api.mode === "supabase";
  const [latest, setLatest] = useState<Booking | null>(null);
  useEffect(() => {
    if (!REAL) return;
    let live = true;
    api.listBookings()
      .then(list => { if (live && list.length) setLatest([...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]); })
      .catch(() => undefined);
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [picker, setPicker] = useState<null | "pickup">(null);
  const [outsideArea, setOutsideArea] = useState(
    () => !isInKrishnaDistrict(draft.pickup.latitude ?? 0, draft.pickup.longitude ?? 0));
  useEffect(() => {
    // Pickup defaults to the mobile's current location (like Porter) —
    // only while it is still the untouched prototype default. A manually
    // changed (or rebooked) pickup survives Home remounts.
    if (pickupManuallyChanged || draft.pickup.id !== DEMO_PLACES[0].id) return;
    let live = true;
    (async () => {
      try {
        const p = await currentPlace("pickup");
        if (!live || pickupManuallyChanged) return;
        setDraft({ ...draft, pickup: p });
        setOutsideArea(!isInKrishnaDistrict(p.latitude ?? 0, p.longitude ?? 0));
      } catch { /* permission denied -> keep default pickup */ }
    })();
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const pick = (serviceType: BookingDraft["serviceType"]) => { setDraft({ ...draft, serviceType }); go("route"); };
  return (
    <View style={{ flex: 1, backgroundColor: colors.homeBg }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 36 }}>
        <View style={styles.promo}>
          <Text style={[styles.promoTitle, f(800)]}>
            {tr("promoTitleA")}<Text style={styles.promoItalic}>{tr("promoTitleB")}</Text>{tr("promoTitleC")}
          </Text>
          <Pressable disabled={outsideArea} style={[styles.promoBtn, outsideArea && { opacity: 0.45 }]} onPress={() => go("route")}>
            <Text style={[styles.promoBtnText, f(800)]}>{tr("knowMore")}</Text>
          </Pressable>
          {/* Small phones: shrink the truck so it never covers the button. */}
          <View style={styles.promoArt}><VehicleArt type="medium_truck" width={width < 360 ? 128 : 190} /></View>
        </View>
        <Pressable onPress={() => setPicker("pickup")} style={styles.pickupCard}>
          <Icon name="pin" size={30} color={colors.green} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.pickupLabel, f(800)]}>{tr("pickUpFrom")}</Text>
            <Text style={[styles.pickupAddr, f(600)]} numberOfLines={1}>{draft.pickup.noteEn || draft.pickup.name}</Text>
          </View>
          <Icon name="chevronDown" size={20} color={colors.body} />
        </Pressable>
        <View style={styles.homePad}>
          {outsideArea ? (
            <View style={styles.notThere}>
              <View style={styles.notThereArt}><Icon name="pin" size={54} color={colors.primary} /></View>
              <Text style={[styles.notThereTitle, f(800)]}>{tr("notThereYet")}</Text>
              <Text style={[styles.notThereSub, f(600)]}>{tr("notThereSub")}</Text>
              <PrimaryButton label={tr("changeLocation")} onPress={() => setPicker("pickup")} style={{ alignSelf: "stretch" }} />
            </View>
          ) : (<>
          <View style={styles.tiles}>
            <Pressable style={styles.tile} onPress={() => pick("within_district")}>
              <View style={styles.tileArt}><VehicleArt type="mini_truck" width={92} /></View>
              <Text style={[styles.tileTitle, f(800)]}>{tr("withinDistrict")}</Text>
              <Text style={[styles.tileSub, f(600)]}>{tr("withinDistrictSub")}</Text>
            </Pressable>
            <Pressable style={styles.tile} onPress={() => pick("outstation")}>
              <View style={styles.tileArt}><VehicleArt type="large_truck" width={92} /></View>
              <Text style={[styles.tileTitle, f(800)]}>{tr("outstation")}</Text>
              <Text style={[styles.tileSub, f(600)]}>{tr("outstationSub")}</Text>
            </Pressable>
          </View>
          <MandiSection real={REAL} />
          {!REAL && <Pressable onPress={() => go("wallet")} style={styles.rewards}>
            <GradientFill from={colors.rewardsFrom} to={colors.rewardsTo} />
            <View style={styles.coin}><Text style={[styles.coinText, f(800)]}>X</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rewardsTitle, f(800)]}>{tr("rewardsTitle")}</Text>
              <Text style={[styles.rewardsSub, f(600)]}>{tr("rewardsSub")}</Text>
            </View>
            <Text style={[styles.rewardsArrow, f(800)]}>→</Text>
          </Pressable>}
          {!REAL && <>
          <Text style={[styles.announceLabel, f(800)]}>{tr("announcements")}</Text>
          <View style={styles.announceCard}>
            <View style={styles.megaBox}>
              <Icon name="mega" size={23} color={colors.warningIcon} />
              <View style={styles.megaBadge}><Text style={[styles.megaBadgeText, f(800)]}>2</Text></View>
            </View>
            <Text style={[styles.announceText, f(700)]}>{tr("announce1")}{"\n"}{tr("announce2")}</Text>
            <Pressable style={styles.viewAllBtn} onPress={() => go("bookings")}>
              <Text style={[styles.viewAllText, f(800)]}>{tr("viewAll")}</Text>
            </Pressable>
          </View>
          <View style={styles.dotsRow}>
            <View style={[styles.annDot, { backgroundColor: colors.muted }]} />
            <View style={styles.annDot} />
          </View>
          </>}
          {(!REAL || latest) && <>
          <Text style={[styles.bookAgainLabel, f(800)]}>{tr("bookAgain")}</Text>
          <View style={styles.bookAgainCard}>
            <Icon name={REAL && latest ? goodsIcon(latest.goodsType) : "wheat"} size={24} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.bookAgainTitle, f(800)]}>{REAL && latest ? `${latest.pickup.name} → ${latest.drop.name}` : tr("bookAgainRoute")}</Text>
              <Text style={[styles.bookAgainSub, f(600)]}>{REAL && latest
                ? `${tr(`goods_${latest.goodsType}` as StringKey)} · ${weightLabel(lang, latest.weightKg)} · ${tr(`vehicle_${latest.vehicleType}` as StringKey)}`
                : tr("bookAgainSub")}</Text>
            </View>
            <Pressable style={styles.rebookBtn} onPress={() => {
              if (REAL && latest) setDraft({ ...draft, serviceType: latest.serviceType, pickup: latest.pickup, drop: latest.drop,
                goodsType: latest.goodsType, goodsDetail: latest.goodsDetail, weightKg: latest.weightKg, vehicleType: latest.vehicleType,
                loadingHelp: latest.loadingHelp, paymentMethod: latest.paymentMethod });
              go("route");
            }}>
              <Text style={[styles.rebookText, f(800)]}>{tr("rebook")}</Text>
            </Pressable>
          </View>
          </>}
          </>)}
        </View>
      </ScrollView>
      <MapPicker visible={picker !== null} kind="pickup" initial={draft.pickup} onClose={() => setPicker(null)}
        onConfirm={(p) => { pickupManuallyChanged = true; setDraft({ ...draft, pickup: p }); setOutsideArea(!isInKrishnaDistrict(p.latitude ?? 0, p.longitude ?? 0)); setPicker(null); }} />
    </View>
  );
}

// ---------------- Mandi prices (home) ----------------
function MandiSection({ real }: { real: boolean }) {
  const tr = useT(); const f = useF();
  const [rates, setRates] = useState<MandiRate[] | null>(real ? null : SAMPLE_MANDI_RATES);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState("");
  useEffect(() => {
    if (!real) return;
    let live = true;
    // Literal env access required for Expo inlining.
    fetchKrishnaMandiRates(process.env.EXPO_PUBLIC_DATA_GOV_API_KEY)
      .then(r => { if (live) { setRates(r.status === "ok" ? r.rates : []); setStatus(r.status === "empty" ? `empty:${(r as any).count ?? "?"}` : r.status); } })
      .catch(() => { if (live) setRates([]); });
    return () => { live = false; };
  }, [real]);
  const name = (r: MandiRate) => (r.commodity in GOODS_ICON ? tr(`goods_${r.commodity}` as StringKey) : r.commodity);
  return (
    <View style={{ marginBottom: 18 }}>
      <View style={styles.mandiHead}>
        <Text style={[styles.bookAgainLabel, f(800), { marginBottom: 0 }]}>{tr("mandiTitle")}</Text>
        {!real && <View style={styles.mandiSampleBadge}><Text style={[styles.mandiSampleText, f(800)]}>{tr("mandiSample")}</Text></View>}
      </View>
      <Text style={[styles.mandiSub, f(600)]}>{tr("mandiSub")}</Text>
      {real && rates === null ? (
        <View style={styles.mandiEmpty}>
          <Icon name="wheat" size={24} color={colors.greenDark} />
          <Text style={[styles.mandiEmptyTitle, f(800)]}>{tr("loadingRates")}</Text>
        </View>
      ) : rates && rates.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 4 }}>
          {rates.map(r => (
            <Pressable key={r.commodity} style={styles.mandiCard} onPress={() => setOpen(true)}>
              <Icon name={goodsIcon((r.commodity in GOODS_ICON ? r.commodity : "other") as GoodsType)} size={22} color={colors.greenDark} />
              <Text style={[styles.mandiName, f(800)]}>{name(r)}</Text>
              <Text style={[styles.mandiPrice, f(800)]}>{formatRupees(r.modalPrice)}<Text style={[styles.mandiPer, f(600)]}>{tr("mandiPerQuintal")}</Text></Text>
              <Text style={[styles.mandiMarket, f(600)]} numberOfLines={1}>{r.market}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : (
        <View style={styles.mandiEmpty}>
          <Icon name="wheat" size={24} color={colors.greenDark} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.mandiEmptyTitle, f(800)]}>{tr("mandiEmpty")}</Text>
            <Text style={[styles.mandiEmptySub, f(600)]}>{tr("mandiEmptySub")}</Text>
          </View>
        </View>
      )}
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.scrim} onPress={() => setOpen(false)}>
          <Pressable style={styles.pickerSheet} onPress={() => {}}>
            <View style={styles.grip} />
            <Text style={[styles.pickerTitle, f(800)]}>{tr("mandiTitle")}</Text>
            <Text style={[styles.mandiSub, f(600)]}>{tr("mandiSub")}{!real ? ` · ${tr("mandiSample")}` : ""}</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              {(rates ?? []).map(r => (
                <View key={r.commodity} style={styles.mandiRow}>
                  <Icon name={goodsIcon((r.commodity in GOODS_ICON ? r.commodity : "other") as GoodsType)} size={22} color={colors.greenDark} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.mandiName, f(800)]}>{name(r)}</Text>
                    <Text style={[styles.mandiMarket, f(600)]}>{r.market}{(() => { const d = parseArrivalDate(r.arrivalDate); return d ? ` · ${d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}` : ""; })()}</Text>
                  </View>
                  <Text style={[styles.mandiPrice, f(800)]}>{formatRupees(r.modalPrice)}<Text style={[styles.mandiPer, f(600)]}>{tr("mandiPerQuintal")}</Text></Text>
                </View>
              ))}
              <Text style={[styles.mandiSource, f(600)]}>{tr("mandiSource")}</Text>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

// ---------------- Place picker overlay ----------------
export function PlacePicker({ visible, kind, draft, setDraft, onClose }:
  { visible: boolean; kind: "pickup" | "drop"; draft: BookingDraft; setDraft: (d: BookingDraft) => void; onClose: () => void }) {
  const tr = useT(); const f = useF(); const toast = useToast(); const { lang } = useLang();
  const other = kind === "pickup" ? draft.drop : draft.pickup;
  const selected = kind === "pickup" ? draft.pickup : draft.drop;
  const [mapOpen, setMapOpen] = useState(false);
  const applyPlace = (p: Place) => {
    if (p.id === other.id
      || (Math.abs(p.latitude - other.latitude) < 0.0001 && Math.abs(p.longitude - other.longitude) < 0.0001)) {
      toast(tr("samePlaceToast")); return;
    }
    if (kind === "pickup") pickupManuallyChanged = true;
    setDraft(kind === "pickup" ? { ...draft, pickup: p } : { ...draft, drop: p }); onClose();
  };
  const useCurrent = async () => {
    try {
      const place = await currentPlace(kind);
      // Pickup must be inside Krishna District; drop may be outside.
      if (kind === "pickup" && !isInKrishnaDistrict(place.latitude, place.longitude)) {
        toast(tr("noServiceHere")); return;
      }
      applyPlace(place);
    } catch { toast(tr("locationDenied")); }
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose}>
        <Pressable style={styles.pickerSheet} onPress={() => {}}>
          <View style={styles.grip} />
          <Text style={[styles.pickerTitle, f(800)]}>{kind === "pickup" ? tr("selectPickup") : tr("selectDrop")}</Text>
          <View style={{ flexDirection: "row", gap: 10, marginBottom: 14 }}>
            <Pressable style={[styles.placeRow, { flex: 1, marginBottom: 0 }]} onPress={useCurrent}>
              <Icon name="locate" size={20} color={colors.primary} />
              <Text style={[styles.placeName, f(800)]}>{tr("useCurrentLocation")}</Text>
            </Pressable>
            <Pressable style={[styles.placeRow, { flex: 1, marginBottom: 0 }]} onPress={() => setMapOpen(true)}>
              <Icon name="pin" size={20} color={colors.primary} />
              <Text style={[styles.placeName, f(800)]}>{tr("pickOnMap")}</Text>
            </Pressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 36 }}>
            {DEMO_PLACES.map(p => {
              const isOther = p.id === other.id;
              const isSel = p.id === selected.id;
              return (
                <Pressable key={p.id} style={[styles.placeRow, isSel && styles.placeRowSel]}
                  onPress={() => {
                    if (isOther) { toast(tr("samePlaceToast")); return; }
                    setDraft(kind === "pickup" ? { ...draft, pickup: p } : { ...draft, drop: p });
                    onClose();
                  }}>
                  <Icon name="pin" size={20} color={colors.legacyBlue} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.placeName, f(800)]}>{p.name}</Text>
                    <Text style={[styles.placeNote, f(600)]}>{lang === "te" ? p.noteTe : p.noteEn}</Text>
                  </View>
                  <Text style={[styles.placeDist, f(800)]}>
                    {isOther ? tr("samePlace") : `${placeDistanceKm(other, p)} ${tr("km")}`}
                  </Text>
                </Pressable>
              );
            })}
            <Text style={[styles.pickerHint, f(600)]}>{tr("pickerHint")}</Text>
          </ScrollView>
        </Pressable>
      </Pressable>
      <MapPicker visible={mapOpen} kind={kind} initial={selected} onClose={() => setMapOpen(false)}
        onConfirm={(p) => { setMapOpen(false); applyPlace(p); }} />
    </Modal>
  );
}

// ---------------- Route ----------------
export function RouteScreen({ draft, setDraft, go, back }: any) {
  const tr = useT(); const f = useF(); const toast = useToast(); const { lang } = useLang();
  const [picker, setPicker] = useState<null | "pickup" | "drop">(null);
  const stopRow = (place: Place, kind: "pickup" | "drop") => (
    <View style={styles.stopRow}>
      <View style={[styles.arrowCircle, { backgroundColor: kind === "pickup" ? colors.pickupGreen : colors.red }]}>
        <Icon name={kind === "pickup" ? "arrowUp" : "arrowDown"} size={18} color="#fff" />
      </View>
      <Pressable style={[styles.stopBox, kind === "drop" && styles.stopBoxDrop]} onPress={() => setPicker(kind)}>
        <Text style={[styles.stopName, f(800)]} numberOfLines={1}>{place.name}</Text>
        <Text style={[styles.stopAddr, f(600)]} numberOfLines={1}>
          {place.noteEn && place.id.includes("-") ? place.noteEn : `${place.name}, ${tr("krishnaDistrict")}`}
        </Text>
      </Pressable>
    </View>
  );
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <AppHead title={draft.serviceType === "outstation" ? tr("outstation") : tr("withinDistrict")} onBack={back} step={0} steps={4} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
        <View style={styles.routeCard}>
          {stopRow(draft.pickup, "pickup")}
          <View style={styles.rail} />
          {stopRow(draft.drop, "drop")}
        </View>
        <View style={styles.mapCard}>
          <MockMap pickup={draft.pickup} drop={draft.drop} pickupLabel={draft.pickup.name} dropLabel={draft.drop.name} height={260} showVehicle={false} />
          <Pressable style={[styles.mapBtn, { bottom: 76 }]} onPress={async () => {
            try {
              const place = await currentPlace("pickup");
              if (!isInKrishnaDistrict(place.latitude, place.longitude)) { toast(tr("noServiceHere")); return; }
              setDraft({ ...draft, pickup: place });
            } catch { toast(tr("locationDenied")); }
          }}>
            <Icon name="locate" size={22} color={colors.ink} />
          </Pressable>
          <Pressable style={[styles.mapBtn, { bottom: 16 }]} onPress={() => setPicker("pickup")}>
            <Icon name="expand" size={20} color={colors.ink} />
          </Pressable>
        </View>
      </ScrollView>
      <View style={styles.footer}><PrimaryButton label={tr("continue")} onPress={() => {
        if (draft.pickup.id === draft.drop.id
          || (Math.abs(draft.pickup.latitude - draft.drop.latitude) < 0.0001
            && Math.abs(draft.pickup.longitude - draft.drop.longitude) < 0.0001)) {
          toast(tr("samePlaceToast")); return;
        }
        go("load");
      }} /></View>
      <MapPicker visible={picker !== null} kind={picker ?? "pickup"}
        initial={picker === "drop" ? draft.drop : draft.pickup} onClose={() => setPicker(null)}
        onConfirm={(p) => {
          const other = picker === "drop" ? draft.pickup : draft.drop;
          if (Math.abs(p.latitude - other.latitude) < 0.0001 && Math.abs(p.longitude - other.longitude) < 0.0001) {
            toast(tr("samePlaceToast")); return;
          }
          if (picker !== "drop") pickupManuallyChanged = true;
          setDraft(picker === "drop" ? { ...draft, drop: p } : { ...draft, pickup: p }); setPicker(null);
        }} />
    </View>
  );
}

// ---------------- Load details ----------------
const WEIGHT_CHIPS = [250, 500, 1000, 2000, 5000, 10000];
export function LoadScreen({ draft, setDraft, go, back }: any) {
  const tr = useT(); const f = useF(); const toast = useToast(); const { lang } = useLang();
  const distanceKm = placeDistanceKm(draft.pickup, draft.drop);
  const setWeight = (weightKg: number) => setDraft({ ...draft, weightKg });
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <AppHead title={tr("loadDetails")} sub={tr("loadSub")} onBack={back} step={1} steps={4} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.pad}>
        <RouteSummary pickup={draft.pickup} drop={draft.drop} distanceKm={distanceKm} />
        <Label>{tr("cropType")}</Label>
        <View style={styles.cropGrid}>
          {GOODS_TYPES.map((g: GoodsType) => {
            const on = draft.goodsType === g;
            return (
              <Pressable key={g} onPress={() => setDraft({ ...draft, goodsType: g, goodsDetail: g === "seafood" ? (draft.goodsDetail ?? "fish") : undefined })} style={[styles.cropTile, on && styles.cropTileOn]}>
                <View style={styles.cropIcon}><Icon name={GOODS_ICON[g]} size={20} color={colors.legacyBlue} /></View>
                <Text style={[styles.cropLabel, f(800), on && { color: colors.navy }]}>{tr(`goods_${g}` as StringKey)}</Text>
              </Pressable>
            );
          })}
        </View>
        {draft.goodsType === "seafood" ? (
          <>
            <Label>{tr("seafoodType")}</Label>
            <View style={styles.chips}>
              {SEAFOOD_SUBTYPES.map((s: SeafoodSubtype) => (
                <Chip key={s} label={tr(`seafood_${s}` as StringKey)} selected={(draft.goodsDetail ?? "fish") === s}
                  onPress={() => setDraft({ ...draft, goodsDetail: s })} />
              ))}
            </View>
          </>
        ) : null}
        <View style={styles.restricted}>
          <Icon name="shield" size={24} color={colors.warningIcon} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.restrictedTitle, f(800)]}>{tr("restrictedTitle")}</Text>
            <Text style={[styles.restrictedSub, f(600)]}>{tr("restrictedSub")}</Text>
          </View>
        </View>
        <Label>{tr("howMuchWeight")}</Label>
        <Card>
          <Text style={[styles.weightValue, f(800)]}>
            {weightLabel(lang, draft.weightKg)} <Text style={[styles.weightCrop, f(700)]}>{tr(`goods_${draft.goodsType}` as StringKey)}</Text>
          </Text>
          <WeightSlider value={draft.weightKg} onChange={setWeight} />
          <View style={styles.chips}>
            {WEIGHT_CHIPS.map(w => (
              <Chip key={w} label={weightLabel(lang, w)} selected={draft.weightKg === w} onPress={() => setWeight(w)} />
            ))}
          </View>
        </Card>
        <Label>{tr("whenNeeded")}</Label>
        <View style={styles.chips}>
          <Chip label={tr("bookNow")} sub={tr("bookNowSub")} selected={draft.when === "now"}
            onPress={() => setDraft({ ...draft, when: "now" as WhenType })} />
          <Chip label={tr("scheduleLater")} sub={tr("scheduleLaterSub")} selected={draft.when === "scheduled"}
            onPress={() => setDraft({ ...draft, when: "scheduled" as WhenType, scheduledAt: draft.scheduledAt ?? defaultScheduledAt() })} />
        </View>
        {draft.when === "scheduled" ? (() => {
          const sel = draft.scheduledAt ? new Date(draft.scheduledAt) : new Date(defaultScheduledAt());
          const slotTime = (day: Date, hour: number) =>
            new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, 0, 0, 0).getTime();
          const setSlot = (day: Date, hour: number) => {
            const d = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, 0, 0, 0);
            setDraft({ ...draft, when: "scheduled" as WhenType, scheduledAt: d.toISOString() });
          };
          // Picking a day whose selected hour already passed moves to the
          // next future slot (next day 6 AM if today is done).
          const setDay = (day: Date) => {
            let hour = sel.getHours();
            if (slotTime(day, hour) <= Date.now()) {
              hour = SCHEDULE_HOURS.find(h => slotTime(day, h) > Date.now()) ?? -1;
              if (hour === -1) {
                const next = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
                setSlot(next, SCHEDULE_HOURS[0]); return;
              }
            }
            setSlot(day, hour);
          };
          const days = scheduleDays();
          return (
            <>
              <Label>{tr("pickDate")}</Label>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 4 }}>
                {days.map((day, i) => (
                  <Chip key={day.toISOString()}
                    label={i === 0 ? tr("todayWord") : i === 1 ? tr("tomorrowWord")
                      : day.toLocaleDateString(lang === "te" ? "te-IN" : "en-IN", { weekday: "short", day: "numeric", month: "short" })}
                    selected={sel.toDateString() === day.toDateString()}
                    onPress={() => setDay(day)} />
                ))}
              </ScrollView>
              <Label>{tr("pickTime")}</Label>
              <View style={styles.chips}>
                {SCHEDULE_HOURS.map(h => (
                  <Chip key={h} label={slotLabel(h)} selected={sel.getHours() === h}
                    disabled={slotTime(sel, h) <= Date.now()}
                    onPress={() => setSlot(sel, h)} />
                ))}
              </View>
            </>
          );
        })() : null}
        <Label>{tr("extraHelp")}</Label>
        <View style={styles.toggleRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.toggleTitle, f(800)]}>{tr("loadingHelpTitle")}</Text>
            <Text style={[styles.toggleSub, f(600)]}>{tr("loadingHelpSub")}</Text>
          </View>
          <Toggle value={draft.loadingHelp} onChange={v => setDraft({ ...draft, loadingHelp: v })} />
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <PrimaryButton label={tr("seeVehicles")} onPress={() => {
          if (draft.when === "scheduled"
            && (!draft.scheduledAt || new Date(draft.scheduledAt).getTime() <= Date.now())) {
            toast(tr("scheduledPastToast")); return;
          }
          const rec = recommendVehicle(draft.weightKg, distanceKm, draft.goodsType);
          const current = VEHICLES.find(v => v.type === draft.vehicleType);
          if (!current || current.capacityKg < draft.weightKg) setDraft({ ...draft, vehicleType: rec });
          go("vehicle");
        }} />
      </View>
    </View>
  );
}
function WeightSlider({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [width, setWidth] = useState(300);
  const min = 100, max = 16000;
  const frac = (value - min) / (max - min);
  const setFromX = (x: number) => {
    const raw = min + Math.min(1, Math.max(0, x / width)) * (max - min);
    onChange(Math.round(raw / 100) * 100);
  };
  return (
    <View style={styles.slider} onLayout={e => setWidth(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true}
      onResponderGrant={e => setFromX(e.nativeEvent.locationX)}
      onResponderMove={e => setFromX(e.nativeEvent.locationX)}>
      <View style={styles.sliderTrack} />
      <View style={[styles.sliderFill, { width: `${frac * 100}%` }]} />
      <View style={[styles.sliderThumb, { left: `${frac * 100}%` }]} />
    </View>
  );
}

// ---------------- Vehicle select ----------------
export function VehicleScreen({ draft, setDraft, go, back }: any) {
  const tr = useT(); const f = useF(); const toast = useToast(); const { lang } = useLang();
  const distanceKm = placeDistanceKm(draft.pickup, draft.drop);
  const recommended = recommendVehicle(draft.weightKg, distanceKm, draft.goodsType);
  const recVehicle = VEHICLES.find(v => v.type === recommended)!;
  const others = VEHICLES.filter(v => v.type !== recommended);
  const rates = useRateConfig();
  const fareOf = (type: VehicleType) => estimateFare(type, distanceKm, { loadingHelp: draft.loadingHelp, config: rates });
  const pickVehicle = (type: VehicleType, capacityKg: number) => {
    if (capacityKg < draft.weightKg) {
      toast(tr("capacityToast", { veh: tr(`vehicle_${type}` as StringKey), weight: weightLabel(lang, draft.weightKg) }));
      return;
    }
    setDraft({ ...draft, vehicleType: type });
  };
  const priceText = (type: VehicleType) => type === "tractor_trolley"
    ? `${formatRupees(fareOf(type).baseFare)}` : formatRupees(fareOf(type).baseFare + fareOf(type).distanceFare);
  return (
    <View style={{ flex: 1, backgroundColor: colors.homeBg }}>
      <AppHead title={tr("vehicleSelect")} sub={`${tr(`goods_${draft.goodsType}` as StringKey)} · ${weightLabel(lang, draft.weightKg)}`}
        onBack={back} step={2} steps={4} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 36 }}>
        <MockMap pickup={draft.pickup} drop={draft.drop} pickupLabel={draft.pickup.name} dropLabel={draft.drop.name} height={150} showVehicle={false} />
        <View style={styles.vehicleSheet}>
          <View style={styles.grip} />
          <Text style={[styles.vehSection, f(800)]}>{tr("recommended")}</Text>
          <Pressable onPress={() => pickVehicle(recVehicle.type, recVehicle.capacityKg)} style={styles.recCard}>
            <GradientFill from="#E3EFFF" to="#F7FAFF" y2={0} />
            <Text style={[styles.dimLabel, f(800)]}>{recVehicle.dimensionsFt} ft</Text>
            <View style={styles.recArt}><VehicleArt type={recVehicle.type} width={149} /></View>
            <View style={styles.recRow}>
              <View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
                  <Text style={[styles.recName, f(800)]}>{tr(`vehicle_${recVehicle.type}` as StringKey)}</Text>
                  {draft.vehicleType === recVehicle.type ? <View style={styles.selBadge}><Text style={[styles.selBadgeText, f(800)]}>{tr("selected")}</Text></View> : null}
                </View>
                <Text style={[styles.vehSub, f(600)]}>{tr(`cap_${recVehicle.type}` as StringKey)} · {travelMins(distanceKm)} {tr("mins")} · {distanceKm} {tr("km")}</Text>
              </View>
              <Text style={[styles.recPrice, f(800)]}>{priceText(recVehicle.type)}</Text>
            </View>
          </Pressable>
          <Text style={[styles.vehSection, f(800), { marginTop: 18 }]}>{tr("otherVehicles")}</Text>
          {others.map(v => {
            const tooSmall = v.capacityKg < draft.weightKg;
            return (
              <Pressable key={v.type} onPress={() => pickVehicle(v.type, v.capacityKg)}
                style={[styles.vehRow, tooSmall && { opacity: 0.45 }]}>
                <View style={styles.vehArt}><VehicleArt type={v.type} width={84} /></View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
                    <Text style={[styles.vehName, f(800)]}>{tr(`vehicle_${v.type}` as StringKey)}</Text>
                    {draft.vehicleType === v.type ? <View style={styles.selBadge}><Text style={[styles.selBadgeText, f(800)]}>{tr("selected")}</Text></View> : null}
                    {tooSmall ? <View style={styles.lowBadge}><Text style={[styles.lowBadgeText, f(800)]}>{tr("capacityTooLow")}</Text></View> : null}
                  </View>
                  <Text style={[styles.vehSub, f(600)]}>{tr(`cap_${v.type}` as StringKey)} · {travelMins(distanceKm)} {tr("mins")}</Text>
                </View>
                <Text style={[styles.vehPrice, f(800)]}>{priceText(v.type)}</Text>
              </Pressable>
            );
          })}
          <Text style={[styles.tollHint, f(600)]}>{tr("tollHint")}</Text>
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <PrimaryButton label={tr("proceedWith", { veh: tr(`vehicle_${draft.vehicleType}` as StringKey) }) === "Proceed with"
          ? `${tr("proceedWith")} ${tr(`vehicle_${draft.vehicleType}` as StringKey)}`
          : tr("proceedWith", { veh: tr(`vehicle_${draft.vehicleType}` as StringKey) })}
          onPress={() => go("review")} />
      </View>
    </View>
  );
}

// ---------------- Review ----------------
export function ReviewScreen({ draft, setDraft, go, back, onBook }: any) {
  const tr = useT(); const f = useF(); const toast = useToast(); const { lang } = useLang();
  const distanceKm = placeDistanceKm(draft.pickup, draft.drop);
  const rates = useRateConfig();
  const fare = estimateFare(draft.vehicleType, distanceKm, { loadingHelp: draft.loadingHelp, discount: rates.launchDiscount, config: rates });
  const vehicle = VEHICLES.find(v => v.type === draft.vehicleType)!;
  const rate = rates.vehicles[draft.vehicleType as VehicleType];
  const whenLabel = draft.when === "scheduled" && draft.scheduledAt
    ? `${tr("scheduledFor")} · ${formatScheduledAt(draft.scheduledAt, lang)}`
    : draft.when === "now" ? tr("whenNowLabel") : draft.when === "today" ? tr("whenTodayLabel") : tr("whenTomorrowLabel");
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <AppHead title={tr("reviewBooking")} onBack={back} step={3} steps={4} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.pad, { paddingTop: 6 }]}>
        <View>
          <View style={styles.reviewCard}>
            <View style={styles.reviewArt}><VehicleArt type={draft.vehicleType} width={72} /></View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.reviewVehName, f(800)]}>{tr(`vehicle_${draft.vehicleType}` as StringKey)}</Text>
              <View style={styles.reviewLinks}>
                <Text style={[styles.reviewLink, f(800)]} onPress={() => go("route")}>{tr("viewAddress")}</Text>
                <Text style={[styles.reviewLink, f(800)]} onPress={() => go("vehicle")}>{tr("changeVehicle")}</Text>
              </View>
              <Text style={[styles.reviewRoute, f(600)]}>{draft.pickup.name} → {draft.drop.name} · {distanceKm} {tr("km")}</Text>
            </View>
            <View style={styles.etaBox}>
              <Text style={[styles.etaNum, f(800)]}>{travelMins(distanceKm)}</Text>
              <Text style={[styles.etaUnit, f(700)]}>{tr("mins")}</Text>
            </View>
          </View>
          <View style={styles.freeNote}>
            <Icon name="clock" size={20} color={colors.body2} />
            <Text style={[styles.freeText, f(700)]}>{tr("freeLoading")}</Text>
          </View>
        </View>
        <View style={styles.goodsRow}>
          <Icon name={GOODS_ICON[draft.goodsType as GoodsType]} size={22} color={colors.body2} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.goodsTitle, f(700)]}>{tr("cropType")}</Text>
            <Text style={[styles.goodsSub, f(600)]}>{tr(`goods_${draft.goodsType}` as StringKey)}{draft.goodsType === "seafood" && draft.goodsDetail ? ` · ${tr(`seafood_${draft.goodsDetail}` as StringKey)}` : ""} · {weightLabel(lang, draft.weightKg)} · {whenLabel}</Text>
          </View>
          <Text style={[styles.changeGoods, f(800)]} onPress={() => go("load")}>{tr("changeGoods")}</Text>
        </View>
        {api.mode !== "supabase" && <View style={styles.offersCard}>
          <Text style={[styles.offersTitle, f(800)]}>{tr("offers")}</Text>
          <Pressable style={styles.couponBtn} onPress={() => toast(tr("couponToast"))}>
            <View style={styles.couponIcon}><Icon name="tag" size={22} color={colors.whatsapp} /></View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.couponTitle, f(800)]}>{tr("applyCoupon")}</Text>
              <Text style={[styles.couponSub, f(700)]}>{tr("couponSub")}</Text>
            </View>
            <Icon name="chevronRight" size={19} color="#98A6BA" />
          </Pressable>
          <Text style={[styles.earnCoins, f(700)]}>{tr("earnCoins")}</Text>
        </View>}
        <Label>{tr("fareSummary")}</Label>
        <Card>
          {rate.perHour ? (
            <BillRow label={tr("tractorFare", { hrs: fare.hours ?? 1 })} value={formatRupees(fare.baseFare)} />
          ) : (
            <>
              <BillRow label={tr("baseFare")} value={formatRupees(fare.baseFare)} />
              <BillRow label={tr("distanceFare", { perKm: rate.perKm, d: distanceKm })} value={formatRupees(fare.distanceFare)} />
            </>
          )}
          {fare.loadingHelpFee ? <BillRow label={tr("loadingHelp")} value={formatRupees(fare.loadingHelpFee)} /> : null}
          <BillRow label={tr("launchOffer")} value={`−${formatRupees(fare.discount)}`} green />
          <BillRow label={tr("totalEstimate")} value={formatRupees(fare.total)} bold />
        </Card>
      </ScrollView>
      <View style={styles.payFooter}>
        <View style={styles.payLine}>
          <View style={styles.payIcon}>
            <Icon name={draft.paymentMethod === "upi" ? "upi" : "cash"} size={24} color={draft.paymentMethod === "upi" ? colors.primary : colors.whatsapp} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.paySmall, f(700)]}>{tr("paymentMethod")}</Text>
            <Pressable style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
              onPress={() => setDraft({ ...draft, paymentMethod: draft.paymentMethod === "upi" ? "cash" : "upi" })}>
              <Text style={[styles.payMethod, f(800)]}>{draft.paymentMethod === "upi" ? tr("upi") : tr("cash")}</Text>
              <Icon name="chevronDown" size={16} color={colors.ink} />
            </Pressable>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={[styles.payAmount, f(800)]}>{formatRupees(fare.total)}</Text>
            <Text style={[styles.viewBreakup, f(800)]}>{tr("viewBreakup")}</Text>
          </View>
        </View>
        <PrimaryButton label={tr("book", { veh: tr(`vehicle_${draft.vehicleType}` as StringKey) }) === "Book"
          ? `${tr("book")} ${tr(`vehicle_${draft.vehicleType}` as StringKey)}`
          : tr("book", { veh: tr(`vehicle_${draft.vehicleType}` as StringKey) })}
          onPress={onBook} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 18, paddingTop: 16, paddingBottom: 44 },
  footer: { backgroundColor: "#fff", paddingHorizontal: 18, paddingTop: 14, paddingBottom: 16, shadowColor: "#101828", shadowOpacity: 0.07, shadowRadius: 24, shadowOffset: { width: 0, height: -6 }, elevation: 8 },
  // Home
  promo: { backgroundColor: colors.promo, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 52, overflow: "hidden", position: "relative" },
  promoTitle: { fontSize: 24, lineHeight: 30, color: colors.navy, maxWidth: "62%", letterSpacing: -0.2 },
  promoItalic: { fontStyle: "italic", textDecorationLine: "underline", textDecorationColor: colors.orange },
  promoBtn: { backgroundColor: colors.primary, alignSelf: "flex-start", borderRadius: 10, paddingHorizontal: 18, paddingVertical: 11, marginTop: 16 },
  promoBtnText: { color: "#fff", fontSize: 14.5 },
  promoArt: { position: "absolute", right: -8, bottom: 6, width: "46%", maxWidth: 190, alignItems: "flex-end" },
  pickupCard: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: "#fff", borderRadius: 18, paddingHorizontal: 18, paddingVertical: 17, marginTop: -38, marginHorizontal: 16, shadowColor: "#101828", shadowOpacity: 0.12, shadowRadius: 28, shadowOffset: { width: 0, height: 10 }, elevation: 6, zIndex: 2 },
  pickupLabel: { fontSize: 15, color: colors.ink },
  pickupAddr: { fontSize: 13.5, color: colors.muted, marginTop: 2 },
  homePad: { paddingHorizontal: 16, paddingTop: 18, paddingBottom: 44 },
  tiles: { flexDirection: "row", gap: 12 },
  noServiceBanner: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.roseTint, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 14 },
  noServiceText: { flex: 1, fontSize: 13.5, lineHeight: 19, color: colors.redText },
  notThere: { alignItems: "center", paddingTop: 36, paddingHorizontal: 8 },
  notThereArt: { width: 150, height: 150, borderRadius: 75, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", marginBottom: 26 },
  notThereTitle: { fontSize: 24, color: colors.ink, textAlign: "center", marginBottom: 12 },
  notThereSub: { fontSize: 15, lineHeight: 22, color: colors.body, textAlign: "center", marginBottom: 28 },
  mandiHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  mandiSub: { fontSize: 12.5, color: colors.muted, marginTop: 2, marginBottom: 10 },
  mandiSampleBadge: { backgroundColor: colors.greenTint, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  mandiSampleText: { fontSize: 11, color: colors.greenDark },
  mandiCard: { width: 132, backgroundColor: "#fff", borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, gap: 3 },
  mandiName: { fontSize: 14.5, color: colors.ink },
  mandiPrice: { fontSize: 16, color: colors.greenDark },
  mandiPer: { fontSize: 11.5, color: colors.muted },
  mandiMarket: { fontSize: 12, color: colors.muted },
  mandiEmpty: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.greenTint2, borderWidth: 1, borderColor: colors.greenBorder, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14 },
  mandiEmptyTitle: { fontSize: 14.5, color: colors.ink },
  mandiEmptySub: { fontSize: 12.5, color: colors.body2, marginTop: 2 },
  mandiRow: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "#fff", borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 10 },
  mandiSource: { fontSize: 12, color: colors.muted, textAlign: "center", marginVertical: 10 },
  tile: { flex: 1, backgroundColor: "#fff", borderRadius: 20, paddingHorizontal: 6, paddingTop: 16, paddingBottom: 15, alignItems: "center", shadowColor: "#101828", shadowOpacity: 0.07, shadowRadius: 18, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  tileArt: { height: 64, justifyContent: "center" },
  tileTitle: { fontSize: 14.5, lineHeight: 19, color: colors.ink, textAlign: "center" },
  tileSub: { fontSize: 12, lineHeight: 17, color: colors.muted, marginTop: 4, paddingHorizontal: 8, textAlign: "center" },
  rewards: { backgroundColor: colors.rewardsTo, flexDirection: "row", alignItems: "center", gap: 15, borderRadius: 20, paddingHorizontal: 20, paddingVertical: 19, marginTop: 18, overflow: "hidden", shadowColor: "#2B1D8F", shadowOpacity: 0.28, shadowRadius: 26, shadowOffset: { width: 0, height: 12 }, elevation: 6 },
  coin: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.amber, borderWidth: 3, borderColor: "#FFD166", alignItems: "center", justifyContent: "center" },
  coinText: { color: "#7A4A00", fontSize: 21 },
  rewardsTitle: { color: "#fff", fontSize: 17.5 },
  rewardsSub: { color: "rgba(255,255,255,0.88)", fontSize: 13, marginTop: 2 },
  rewardsArrow: { color: "#fff", fontSize: 22 },
  announceLabel: { fontSize: 16, color: colors.muted, marginTop: 24, marginHorizontal: 2, marginBottom: 12 },
  announceCard: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "#fff", borderRadius: 18, paddingHorizontal: 14, paddingVertical: 16, shadowColor: "#101828", shadowOpacity: 0.07, shadowRadius: 18, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  megaBox: { width: 44, height: 44, borderRadius: 13, backgroundColor: "#FFF3D6", alignItems: "center", justifyContent: "center" },
  megaBadge: { position: "absolute", top: -6, right: -6, width: 19, height: 19, borderRadius: 10, backgroundColor: colors.rose, alignItems: "center", justifyContent: "center" },
  megaBadgeText: { color: "#fff", fontSize: 10.5 },
  announceText: { flex: 1, minWidth: 0, fontSize: 14, lineHeight: 20, color: colors.body },
  viewAllBtn: { flexShrink: 0, backgroundColor: colors.tint, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 9 },
  viewAllText: { color: colors.primary, fontSize: 13.5 },
  dotsRow: { flexDirection: "row", justifyContent: "center", gap: 6, marginTop: 13 },
  annDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#C3CEDE" },
  bookAgainLabel: { fontSize: 15, color: colors.ink, marginTop: 22, marginHorizontal: 2, marginBottom: 10 },
  bookAgainCard: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "#fff", borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14 },
  bookAgainTitle: { fontSize: 15, color: colors.ink },
  bookAgainSub: { fontSize: 12.5, lineHeight: 18, color: colors.muted2 },
  rebookBtn: { backgroundColor: colors.tint, borderRadius: 9, paddingHorizontal: 16, paddingVertical: 10 },
  rebookText: { color: colors.legacyBlue, fontSize: 13.5 },
  // Picker
  scrim: { flex: 1, backgroundColor: "rgba(10,26,54,0.5)", justifyContent: "flex-end" },
  pickerSheet: { backgroundColor: colors.scrollBg, borderTopLeftRadius: 18, borderTopRightRadius: 18, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 18, maxHeight: "82%" },
  grip: { width: 42, height: 5, borderRadius: 99, backgroundColor: colors.borderStrong, alignSelf: "center", marginBottom: 14 },
  pickerTitle: { fontSize: 18.5, color: colors.ink, marginBottom: 12 },
  placeRow: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "#fff", borderWidth: 1.5, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14, marginBottom: 9 },
  placeRowSel: { borderColor: colors.legacyBlue, backgroundColor: colors.selectedTint },
  placeName: { fontSize: 15.5, color: colors.ink },
  placeNote: { fontSize: 12.5, color: colors.muted2, marginTop: 1 },
  placeDist: { fontSize: 12.5, color: colors.legacyBlue },
  pickerHint: { fontSize: 13, color: colors.muted2, marginTop: 12 },
  // Route
  routeCard: { backgroundColor: "#fff", borderRadius: 22, padding: 16, marginTop: 6, marginHorizontal: 16, shadowColor: "#101828", shadowOpacity: 0.09, shadowRadius: 26, shadowOffset: { width: 0, height: 8 }, elevation: 4 },
  stopRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  arrowCircle: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  stopBox: { flex: 1, backgroundColor: colors.inputFill2, borderRadius: 14, paddingHorizontal: 15, paddingVertical: 12 },
  stopBoxDrop: { backgroundColor: "#fff", borderWidth: 1.5, borderColor: colors.borderStrong, paddingVertical: 16 },
  stopName: { fontSize: 15, color: colors.ink },
  stopAddr: { fontSize: 13, color: colors.muted, marginTop: 1 },
  plusBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.tint, alignItems: "center", justifyContent: "center" },
  rail: { width: 2, height: 22, marginLeft: 17, borderLeftWidth: 2, borderStyle: "dashed", borderColor: "#B9C8DE", marginVertical: 2 },
  mapCard: { margin: 16, borderRadius: 22, overflow: "hidden", shadowColor: "#101828", shadowOpacity: 0.12, shadowRadius: 26, shadowOffset: { width: 0, height: 8 }, elevation: 4 },
  mapBtn: { position: "absolute", right: 14, width: 48, height: 48, borderRadius: 24, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", shadowColor: "#101828", shadowOpacity: 0.18, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 5 },
  // Load
  cropGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  cropTile: { width: "31%", backgroundColor: "#fff", borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, paddingHorizontal: 6, paddingVertical: 13, alignItems: "center" },
  cropTileOn: { borderColor: colors.legacyBlue, backgroundColor: colors.selectedTint },
  cropIcon: { width: 38, height: 38, borderRadius: 10, backgroundColor: colors.tint, alignItems: "center", justifyContent: "center", marginBottom: 7 },
  cropLabel: { fontSize: 13, color: colors.body, textAlign: "center" },
  restricted: { flexDirection: "row", alignItems: "center", gap: 13, backgroundColor: colors.warningBg, borderRadius: 18, paddingHorizontal: 18, paddingVertical: 16, marginTop: 14 },
  restrictedTitle: { fontSize: 15.5, color: colors.ink },
  restrictedSub: { fontSize: 13, color: colors.muted, marginTop: 1 },
  weightValue: { fontSize: 29, lineHeight: 32, color: colors.ink, letterSpacing: -0.3 },
  weightCrop: { fontSize: 14, color: colors.muted2 },
  slider: { height: 36, justifyContent: "center", marginTop: 6, marginBottom: 2 },
  sliderTrack: { height: 6, borderRadius: 3, backgroundColor: colors.border },
  sliderFill: { position: "absolute", height: 6, borderRadius: 3, backgroundColor: colors.legacyBlue },
  sliderThumb: { position: "absolute", width: 26, height: 26, borderRadius: 13, backgroundColor: "#fff", borderWidth: 3, borderColor: colors.legacyBlue, marginLeft: -13, shadowColor: "#101828", shadowOpacity: 0.18, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  toggleRow: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "#fff", borderRadius: 16, paddingHorizontal: 16, paddingVertical: 15, shadowColor: "#101828", shadowOpacity: 0.05, shadowRadius: 12, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  toggleTitle: { fontSize: 15, color: colors.ink },
  toggleSub: { fontSize: 12.5, color: colors.muted2, marginTop: 1 },
  // Vehicle
  vehicleSheet: { backgroundColor: "#fff", borderTopLeftRadius: 24, borderTopRightRadius: 24, marginTop: -20, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 36, shadowColor: "#101828", shadowOpacity: 0.09, shadowRadius: 28, shadowOffset: { width: 0, height: -8 }, elevation: 6 },
  vehSection: { fontSize: 15, color: colors.muted, marginHorizontal: 2, marginTop: 8, marginBottom: 14 },
  recCard: { backgroundColor: "#EFF5FF", borderWidth: 2, borderColor: colors.primary, borderRadius: 20, padding: 18, marginBottom: 8, overflow: "hidden" },
  dimLabel: { position: "absolute", top: 8, alignSelf: "center", fontSize: 12, color: colors.primary, zIndex: 2 },
  recArt: { alignItems: "center", paddingTop: 16, paddingBottom: 8 },
  recRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginTop: 8 },
  recName: { fontSize: 19, color: colors.ink },
  recPrice: { fontSize: 19, color: colors.ink },
  vehSub: { fontSize: 13.5, color: colors.muted, marginTop: 3 },
  selBadge: { backgroundColor: colors.greenTint, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  selBadgeText: { color: colors.greenDark, fontSize: 10.5 },
  lowBadge: { backgroundColor: colors.roseTint, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  lowBadgeText: { color: colors.redText, fontSize: 10.5 },
  vehRow: { flexDirection: "row", alignItems: "center", gap: 15, paddingVertical: 15, paddingHorizontal: 2, borderBottomWidth: 1, borderBottomColor: colors.divider },
  vehArt: { width: 86, alignItems: "center" },
  vehName: { fontSize: 16.5, color: colors.ink },
  vehPrice: { fontSize: 17, color: colors.ink },
  tollHint: { fontSize: 13, color: colors.muted2, marginTop: 12 },
  // Review
  reviewCard: { flexDirection: "row", gap: 15, backgroundColor: "#fff", borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 18, shadowColor: "#101828", shadowOpacity: 0.06, shadowRadius: 18, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  reviewArt: { width: 78, height: 58, borderRadius: 10, backgroundColor: colors.tint, alignItems: "center", justifyContent: "center" },
  reviewVehName: { fontSize: 18, color: colors.ink },
  reviewLinks: { flexDirection: "row", gap: 14, flexWrap: "wrap", marginTop: 2 },
  reviewLink: { color: colors.primary, fontSize: 14, paddingVertical: 3 },
  reviewRoute: { fontSize: 13, color: colors.muted, marginTop: 2 },
  etaBox: { backgroundColor: colors.background, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10, alignItems: "center", alignSelf: "flex-start" },
  etaNum: { fontSize: 24, lineHeight: 25, color: colors.ink },
  etaUnit: { fontSize: 12.5, color: colors.muted },
  freeNote: { flexDirection: "row", alignItems: "center", gap: 11, backgroundColor: "#E3EFFF", borderBottomLeftRadius: 20, borderBottomRightRadius: 20, paddingHorizontal: 18, paddingVertical: 15 },
  freeText: { flex: 1, fontSize: 14.5, lineHeight: 22, color: colors.ink2 },
  goodsRow: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: "#fff", borderWidth: 1.5, borderColor: colors.borderSoft, borderRadius: 16, paddingHorizontal: 18, paddingVertical: 16, marginTop: 16 },
  goodsTitle: { fontSize: 15.5, color: colors.ink2 },
  goodsSub: { fontSize: 12.5, color: colors.muted, marginTop: 1 },
  changeGoods: { color: colors.primary, fontSize: 13.5 },
  offersCard: { backgroundColor: "#fff", borderRadius: 20, paddingHorizontal: 18, paddingVertical: 19, marginTop: 16, ...shadows.cardShadow },
  offersTitle: { fontSize: 17, color: colors.ink, marginBottom: 15 },
  couponBtn: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: colors.scrollBg, borderRadius: 16, paddingHorizontal: 15, paddingVertical: 13 },
  couponIcon: { width: 46, height: 46, borderRadius: 13, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", shadowColor: "#101828", shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  couponTitle: { fontSize: 15.5, color: colors.ink },
  couponSub: { fontSize: 12.5, color: colors.whatsapp, marginTop: 1 },
  earnCoins: { textAlign: "center", fontSize: 13.5, color: colors.muted, marginTop: 15 },
  payFooter: { backgroundColor: "#fff", borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 16, shadowColor: "#101828", shadowOpacity: 0.09, shadowRadius: 28, shadowOffset: { width: 0, height: -8 }, elevation: 8 },
  payLine: { flexDirection: "row", alignItems: "center", gap: 13, marginBottom: 14 },
  payIcon: { width: 46, height: 46, borderRadius: 13, backgroundColor: colors.background, alignItems: "center", justifyContent: "center" },
  paySmall: { fontSize: 13, color: colors.muted },
  payMethod: { fontSize: 16, color: colors.ink },
  payAmount: { fontSize: 20, color: colors.ink },
  viewBreakup: { fontSize: 13.5, color: colors.primary },
});
