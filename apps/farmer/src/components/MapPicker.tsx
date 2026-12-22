import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Modal, Pressable, Keyboard, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import MapView, { UrlTile, type Region } from "react-native-maps";
import * as Location from "expo-location";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Svg, { Circle, Path } from "react-native-svg";
import { colors, isInKrishnaDistrict, type Place } from "@vahanax/shared";
import { Icon, PrimaryButton, useF, useT, useToast } from "./ui";

/**
 * Porter-style full-screen location picker: move/zoom the map under a
 * fixed centre pin, tap the target button for current GPS location, then
 * confirm. Reverse-geocodes the centre to a place name (native geocoder,
 * no API key). Tiles are OpenStreetMap (free) for now.
 */
export async function currentPlace(kind: "pickup" | "drop"): Promise<Place> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== "granted") throw new Error("denied");
  const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  return placeFromCoords(kind, pos.coords.latitude, pos.coords.longitude);
}

export async function placeFromCoords(kind: "pickup" | "drop", latitude: number, longitude: number): Promise<Place> {
  let name = "Selected location";
  let note = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
  try {
    const [addr] = await Location.reverseGeocodeAsync({ latitude, longitude });
    if (addr) {
      name = addr.city || addr.subregion || addr.district || addr.name || name;
      note = [addr.street, addr.city, addr.region, addr.postalCode].filter(Boolean).join(", ") || note;
    }
  } catch { /* keep coordinates as the note */ }
  return {
    id: `${kind}-${latitude.toFixed(5)}-${longitude.toFixed(5)}`,
    name, noteEn: note, noteTe: note, x: 0, y: 0, latitude, longitude,
  };
}

type SearchResult = { name: string; sub: string; lat: number; lon: number };
const RECENT_KEY = "vahanax-recent-places";
async function loadRecent(): Promise<SearchResult[]> {
  try {
    const raw = await AsyncStorage.getItem(RECENT_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter(r => r && r.name && isFinite(r.lat) && isFinite(r.lon)).slice(0, 8) : [];
  } catch { return []; }
}
async function saveRecent(r: SearchResult): Promise<SearchResult[]> {
  const prev = await loadRecent();
  const next = [r, ...prev.filter(x => !(Math.abs(x.lat - r.lat) < 0.0005 && Math.abs(x.lon - r.lon) < 0.0005))].slice(0, 8);
  await AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next)).catch(() => undefined);
  return next;
}

export function MapPicker({ visible, kind, initial, onClose, onConfirm }:
  { visible: boolean; kind: "pickup" | "drop"; initial: Place; onClose: () => void; onConfirm: (p: Place) => void }) {
  const tr = useT(); const f = useF(); const toast = useToast();
  const mapRef = useRef<MapView | null>(null);
  const [region, setRegion] = useState<Region>({
    latitude: initial.latitude, longitude: initial.longitude, latitudeDelta: 0.02, longitudeDelta: 0.02,
  });
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const searching = searchFocused || query.trim().length > 0;
  const [results, setResults] = useState<SearchResult[]>([]);
  const [recent, setRecent] = useState<SearchResult[]>([]);
  const searchTimer = useRef<any>(null);
  const onSearch = (q: string) => {
    setQuery(q);
    clearTimeout(searchTimer.current);
    if (q.trim().length < 3) { setResults([]); return; }
    searchTimer.current = setTimeout(async () => {
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&countrycodes=in&q=${encodeURIComponent(q)}`,
          { headers: { "Accept-Language": "en" } });
        const data = await res.json();
        setResults((data || []).map((d: any) => ({
          name: (d.display_name || "").split(",")[0],
          sub: d.display_name || "",
          lat: parseFloat(d.lat), lon: parseFloat(d.lon),
        })));
      } catch { setResults([]); }
    }, 500);
  };
  const goResult = (r: SearchResult) => {
    void saveRecent(r).then(setRecent);
    if (kind === "pickup" && !isInKrishnaDistrict(r.lat, r.lon)) { toast(tr("noServiceHere")); return; }
    const reg = { latitude: r.lat, longitude: r.lon, latitudeDelta: 0.01, longitudeDelta: 0.01 };
    setRegion(reg); setLabel(r.name); setSub(r.sub);
    mapRef.current?.animateToRegion(reg, 600);
    setResults([]); setQuery(""); setSearchFocused(false); Keyboard.dismiss();
  };
  const [label, setLabel] = useState(initial.name);
  const [sub, setSub] = useState(initial.noteEn);

  useEffect(() => {
    if (visible) {
      void loadRecent().then(setRecent);
      setRegion({ latitude: initial.latitude, longitude: initial.longitude, latitudeDelta: 0.02, longitudeDelta: 0.02 });
      setLabel(initial.name); setSub(initial.noteEn);
    }
  }, [visible, initial]);

  const goCurrent = async () => {
    setBusy(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") { toast(tr("locationDenied")); return; }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      // Pickup must be inside Krishna District; drop may be outside.
      if (kind === "pickup" && !isInKrishnaDistrict(pos.coords.latitude, pos.coords.longitude)) {
        toast(tr("noServiceHere")); return;
      }
      const r = { latitude: pos.coords.latitude, longitude: pos.coords.longitude, latitudeDelta: 0.01, longitudeDelta: 0.01 };
      setRegion(r);
      mapRef.current?.animateToRegion(r, 600);
    } catch { toast(tr("locationDenied")); } finally { setBusy(false); }
  };

  const confirm = async () => {
    // Pickup must be inside Krishna District; drop may be outside (outstation).
    if (kind === "pickup" && !isInKrishnaDistrict(region.latitude, region.longitude)) {
      toast(tr("noServiceHere")); return;
    }
    setBusy(true);
    try {
      const place = await placeFromCoords(kind, region.latitude, region.longitude);
      void saveRecent({ name: place.name, sub: place.noteEn, lat: place.latitude, lon: place.longitude }).then(setRecent);
      onConfirm(place);
    } finally { setBusy(false); }
  };

  const pinColor = kind === "pickup" ? colors.pickupGreen : colors.red;
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "#F2F0E9" }}>
        <MapView
          ref={mapRef}
          style={StyleSheet.absoluteFill}
          mapType="none"
          initialRegion={region}
          minZoomLevel={5}
          maxZoomLevel={19}
          onRegionChangeComplete={(r) => {
            setRegion(r);
            Location.reverseGeocodeAsync({ latitude: r.latitude, longitude: r.longitude })
              .then(([a]) => { if (a) { setLabel(a.city || a.subregion || a.district || a.name || label); setSub([a.street, a.city, a.region, a.postalCode].filter(Boolean).join(', ')); } })
              .catch(() => undefined);
          }}
          showsUserLocation
          showsMyLocationButton={false}
          showsCompass={false}
          toolbarEnabled={false}
        >
          <UrlTile urlTemplate="https://tile.openstreetmap.org/{z}/{x}/{y}.png" maximumZ={19} flipY={false} shouldReplaceMapContent />
        </MapView>

        {/* fixed centre pin + tooltip, Porter style */}
        <View pointerEvents="none" style={styles.pinWrap}>
          <View style={styles.tooltip}>
            <Text style={[styles.tooltipText, f(700)]}>{kind === "pickup" ? tr("goodsPickedHere") : tr("goodsDeliveredHere")}</Text>
          </View>
          <View style={styles.tooltipArrow} />
          <Svg width={52} height={64} viewBox="0 0 52 64">
            <Path d="M26 62C26 62 4 38 4 22a22 22 0 1 1 44 0C48 38 26 62 26 62Z" fill={pinColor} />
            <Circle cx="26" cy="22" r="13" fill="#fff" opacity="0.18" />
            {kind === "pickup"
              ? <Path d="M26 30V14M19 21l7-7 7 7" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
              : <Path d="M26 14v16M19 23l7 7 7-7" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />}
          </Svg>
          <View style={styles.pinShadow} />
        </View>

        <View style={styles.searchWrap}>
          <Pressable style={styles.searchBack} onPress={onClose}>
            <Icon name="chevronLeft" size={22} color={colors.ink} />
          </Pressable>
          <View style={styles.searchBar}>
            <View style={[styles.labelDot, { backgroundColor: pinColor }]}>
              <Icon name={kind === "pickup" ? "arrowUp" : "arrowDown"} size={14} color="#fff" />
            </View>
            <TextInput
              style={[styles.searchInput, f(600)]}
              value={query}
              onChangeText={onSearch}
              placeholder={kind === "pickup" ? tr("wherePickup") : tr("whereDrop")}
              placeholderTextColor={colors.muted}
              returnKeyType="search"
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              onSubmitEditing={() => { setSearchFocused(false); Keyboard.dismiss(); }}
              autoCorrect={false}
            />
          </View>
        </View>
        {searchFocused && query.trim().length === 0 && recent.length > 0 && (
          <ScrollView style={styles.results} keyboardShouldPersistTaps="handled">
            <Text style={[styles.recentHead, f(800)]}>{tr("recentPlaces")}</Text>
            {recent.map((r, i) => (
              <Pressable key={`recent-${i}`} style={styles.resultRow} onPress={() => goResult(r)}>
                <Icon name="clock" size={18} color={colors.muted} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.resultName, f(700)]} numberOfLines={1}>{r.name}</Text>
                  {r.sub ? <Text style={[styles.resultSub, f(600)]} numberOfLines={1}>{r.sub}</Text> : null}
                </View>
              </Pressable>
            ))}
          </ScrollView>
        )}
        {results.length > 0 && (
          <ScrollView style={styles.results} keyboardShouldPersistTaps="handled">
            {results.map((r, i) => (
              <Pressable key={i} style={styles.resultRow} onPress={() => goResult(r)}>
                <Icon name="pin" size={18} color={colors.muted} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.resultName, f(700)]} numberOfLines={1}>{r.name}</Text>
                  <Text style={[styles.resultSub, f(600)]} numberOfLines={1}>{r.sub}</Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        )}
        <Pressable style={[styles.backBtn, { display: "none" }]} onPress={onClose}>
          <Icon name="chevronLeft" size={22} color={colors.ink} />
        </Pressable>

        {!searching && <Pressable style={styles.targetBtn} onPress={goCurrent}>
          {busy ? <ActivityIndicator color={colors.primary} /> : (
            <Svg width={26} height={26} viewBox="0 0 24 24">
              <Circle cx="12" cy="12" r="6.5" stroke={colors.ink} strokeWidth="2" fill="none" />
              <Circle cx="12" cy="12" r="2.4" fill={colors.ink} />
              <Path d="M12 2v3M12 19v3M2 12h3M19 12h3" stroke={colors.ink} strokeWidth="2" strokeLinecap="round" />
            </Svg>
          )}
        </Pressable>}

        {!searching && <Pressable style={[styles.targetBtn, { bottom: 208 }]} onPress={() => {
          const r = { ...region, latitudeDelta: region.latitudeDelta > 0.03 ? 0.01 : 0.08, longitudeDelta: region.longitudeDelta > 0.03 ? 0.01 : 0.08 };
          setRegion(r); mapRef.current?.animateToRegion(r, 500);
        }}>
          <Svg width={24} height={24} viewBox="0 0 24 24">
            <Path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" stroke={colors.ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </Svg>
        </Pressable>}

        {!searching && <View style={styles.bottom}>
          <View style={styles.labelCard}>
            <View style={[styles.labelDot, { backgroundColor: pinColor }]}>
              <Icon name={kind === "pickup" ? "arrowUp" : "arrowDown"} size={14} color="#fff" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.labelText, f(800)]} numberOfLines={1}>{label}</Text>
              {sub ? <Text style={[styles.labelSub, f(600)]} numberOfLines={1}>{sub}</Text> : null}
            </View>
          </View>
          <PrimaryButton
            label={kind === "pickup" ? tr("confirmPickupLocation") : tr("confirmDropLocation")}
            onPress={confirm}
          />
        </View>}
        <Text style={styles.attribution}>© OpenStreetMap contributors</Text>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  pinWrap: { position: "absolute", top: "50%", left: "50%", marginLeft: -110, marginTop: -150, width: 220, alignItems: "center" },
  tooltip: { backgroundColor: "#1F2A37", borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 },
  tooltipText: { color: "#fff", fontSize: 13.5, textAlign: "center" },
  tooltipArrow: { width: 0, height: 0, borderLeftWidth: 8, borderRightWidth: 8, borderTopWidth: 10, borderLeftColor: "transparent", borderRightColor: "transparent", borderTopColor: "#1F2A37", marginBottom: 2 },
  pinShadow: { width: 26, height: 7, borderRadius: 4, backgroundColor: "rgba(11,87,208,0.35)", marginTop: -4 },
  backBtn: { position: "absolute", top: 56, left: 16, width: 48, height: 48, borderRadius: 24, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", shadowColor: "#101828", shadowOpacity: 0.18, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 5 },
  targetBtn: { position: "absolute", right: 16, bottom: 276, width: 56, height: 56, borderRadius: 28, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", shadowColor: "#101828", shadowOpacity: 0.18, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 5 },
  bottom: { position: "absolute", left: 16, right: 16, bottom: 28, gap: 12 },
  labelCard: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "#fff", borderRadius: 16, paddingHorizontal: 16, paddingVertical: 15, shadowColor: "#101828", shadowOpacity: 0.14, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 5 },
  labelDot: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  labelText: { fontSize: 15.5, color: colors.ink },
  labelSub: { fontSize: 12.5, color: colors.muted, marginTop: 2 },
  searchWrap: { position: "absolute", top: 52, left: 16, right: 16, flexDirection: "row", alignItems: "center", gap: 10 },
  searchBack: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#fff", alignItems: "center", justifyContent: "center", shadowColor: "#101828", shadowOpacity: 0.15, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  searchBar: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "#fff", borderRadius: 16, paddingHorizontal: 14, paddingVertical: 6, shadowColor: "#101828", shadowOpacity: 0.15, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
  searchInput: { flex: 1, fontSize: 15.5, color: colors.ink, paddingVertical: 10, minWidth: 0 },
  results: { position: "absolute", top: 116, left: 16, right: 16, maxHeight: 320, backgroundColor: "#fff", borderRadius: 16, shadowColor: "#101828", shadowOpacity: 0.16, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 6 },
  recentHead: { fontSize: 12, color: colors.muted, letterSpacing: 0.6, textTransform: "uppercase", paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
  resultRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: colors.border },
  resultName: { fontSize: 14.5, color: colors.ink },
  resultSub: { fontSize: 12, color: colors.muted, marginTop: 1 },
  attribution: { position: "absolute", left: 8, bottom: 6, fontSize: 9, color: "rgba(16,24,40,0.55)", backgroundColor: "rgba(255,255,255,0.65)", paddingHorizontal: 4, borderRadius: 3, overflow: "hidden" },
});
