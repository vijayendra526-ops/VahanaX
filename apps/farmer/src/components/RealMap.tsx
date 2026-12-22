import React, { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import MapView, { Marker, Polyline, UrlTile, type LatLng } from "react-native-maps";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { colors, type Place } from "@vahanax/shared";

/**
 * Porter-like real map: clean OpenStreetMap tiles (free start; Google Maps
 * later), pickup/drop pins in the approved prototype style, a real road
 * route line, and the vehicle marker moving along it by trip progress.
 * Same container size/position as the old illustrated map — screens,
 * bottom sheets, text and flows are unchanged. If the native map throws,
 * the caller-supplied illustrated fallback is shown instead.
 *
 * Road geometry comes from the public OSRM router (light dev use) and is
 * cached per pickup/drop pair; any failure falls back to a straight line,
 * so the map still renders offline-ish and mock behaviour is preserved.
 */

const OSM_TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const routeCache = new Map<string, LatLng[]>();

function coordOf(p: Place): LatLng {
  return { latitude: p.latitude, longitude: p.longitude };
}

async function fetchRoadRoute(from: LatLng, to: LatLng): Promise<LatLng[] | null> {
  const key = `${from.latitude},${from.longitude}->${to.latitude},${to.longitude}`;
  const cached = routeCache.get(key);
  if (cached) return cached;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6000);
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${from.longitude},${from.latitude};${to.longitude},${to.latitude}?overview=full&geometries=geojson`;
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) return null;
    const json: any = await res.json();
    const coords: [number, number][] | undefined = json?.routes?.[0]?.geometry?.coordinates;
    if (!coords || coords.length < 2) return null;
    const route = coords.map(([longitude, latitude]) => ({ latitude, longitude }));
    routeCache.set(key, route);
    return route;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Point at `progress` (0..1) along the route, by travelled distance. */
function pointAlong(route: LatLng[], progress: number): { point: LatLng; travelled: LatLng[] } {
  if (route.length < 2) return { point: route[0], travelled: route };
  const segLen: number[] = [];
  let total = 0;
  for (let i = 1; i < route.length; i++) {
    const d = Math.hypot(route[i].latitude - route[i - 1].latitude, route[i].longitude - route[i - 1].longitude);
    segLen.push(d); total += d;
  }
  const target = Math.min(1, Math.max(0, progress)) * total;
  let acc = 0;
  for (let i = 1; i < route.length; i++) {
    if (acc + segLen[i - 1] >= target) {
      const f = segLen[i - 1] === 0 ? 0 : (target - acc) / segLen[i - 1];
      const point = {
        latitude: route[i - 1].latitude + (route[i].latitude - route[i - 1].latitude) * f,
        longitude: route[i - 1].longitude + (route[i].longitude - route[i - 1].longitude) * f,
      };
      return { point, travelled: [...route.slice(0, i), point] };
    }
    acc += segLen[i - 1];
  }
  return { point: route[route.length - 1], travelled: route };
}

function Pin({ label, kind }: { label: string; kind: "pickup" | "drop" }) {
  const bg = kind === "pickup" ? colors.pickupGreen : colors.red;
  return (
    <View style={styles.pinWrap}>
      <View style={styles.pinLabel}><Text style={styles.pinLabelText} numberOfLines={1}>{label}</Text></View>
      <View style={[styles.pin, { backgroundColor: bg }]}>
        <Svg width={16} height={16} viewBox="0 0 16 16">
          {kind === "pickup"
            ? <Path d="M8 13V3.5M4.5 7 8 3.5 11.5 7" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            : <Path d="M8 3v9.5M11.5 9 8 12.5 4.5 9" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />}
        </Svg>
      </View>
    </View>
  );
}

function VehicleMarker() {
  return (
    <View style={styles.vehicle}>
      <Svg width={30} height={22} viewBox="0 0 80 56">
        <Rect x="4" y="13" width="42" height="29" rx="4" fill="#fff" stroke="#C9D9F8" strokeWidth="3" />
        <Rect x="4" y="13" width="42" height="10" fill={colors.primary} />
        <Path d="M46 42V20a4 4 0 0 1 4-4h7l9.5 11A6.5 6.5 0 0 1 68 33v9Z" fill="#fff" stroke="#C9D9F8" strokeWidth="3" />
        <Circle cx="18" cy="46" r="7" fill="#16233A" /><Circle cx="57" cy="46" r="7" fill="#16233A" />
      </Svg>
    </View>
  );
}

class MapBoundary extends React.Component<{ fallback: React.ReactNode; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

export function RealMap({ pickup, drop, pickupLabel, dropLabel, progress, height = 252, showVehicle = true, radiusTop = 0, fallback, vehicleLocation }:
  { pickup: Place; drop: Place; pickupLabel: string; dropLabel: string; progress?: number; height?: number;
    showVehicle?: boolean; radiusTop?: number; fallback: React.ReactNode;
    /** Live driver GPS; when set the vehicle marker sits here instead of
     *  the progress-interpolated point on the route. */
    vehicleLocation?: LatLng | null }) {
  const from = useMemo(() => coordOf(pickup), [pickup]);
  const to = useMemo(() => coordOf(drop), [drop]);
  const [route, setRoute] = useState<LatLng[]>([from, to]);
  const mapRef = useRef<MapView | null>(null);

  useEffect(() => {
    let live = true;
    setRoute([from, to]);
    fetchRoadRoute(from, to).then(r => { if (live && r) setRoute(r); });
    return () => { live = false; };
  }, [from, to]);

  const p = progress ?? 0;
  const { point: routePoint, travelled } = useMemo(() => pointAlong(route, p), [route, p]);
  const vehicleAt = vehicleLocation ?? routePoint;
  // First live fix: widen the view once so an off-route driver is visible;
  // later fixes just move the marker (never fight the user's zoom).
  const fittedLive = useRef(false);
  useEffect(() => {
    if (!vehicleLocation || fittedLive.current) return;
    fittedLive.current = true;
    mapRef.current?.fitToCoordinates([from, to, vehicleLocation], {
      edgePadding: { top: 64, right: 64, bottom: 44, left: 64 }, animated: true,
    });
  }, [vehicleLocation, from, to]);
  const initialRegion = useMemo(() => ({
    latitude: (from.latitude + to.latitude) / 2,
    longitude: (from.longitude + to.longitude) / 2,
    latitudeDelta: Math.max(Math.abs(from.latitude - to.latitude) * 1.9, 0.09),
    longitudeDelta: Math.max(Math.abs(from.longitude - to.longitude) * 1.5, 0.09),
  }), [from, to]);

  return (
    <MapBoundary fallback={fallback}>
      <View style={{ height, overflow: "hidden", borderTopLeftRadius: radiusTop, borderTopRightRadius: radiusTop, backgroundColor: "#F2F0E9" }}>
        <MapView
          ref={mapRef}
          style={StyleSheet.absoluteFill}
          mapType="none"
          initialRegion={initialRegion}
          onMapReady={() => mapRef.current?.fitToCoordinates([from, to], {
            edgePadding: { top: 64, right: 64, bottom: 44, left: 64 }, animated: false,
          })}
          scrollEnabled
          zoomEnabled
          rotateEnabled={false}
          pitchEnabled={false}
          showsCompass={false}
          showsScale={false}
          showsBuildings={false}
          showsTraffic={false}
          showsIndoors={false}
          toolbarEnabled={false}
          loadingEnabled
          loadingBackgroundColor="#F2F0E9"
          loadingIndicatorColor={colors.primary}
        >
          <UrlTile urlTemplate={OSM_TILES} maximumZ={19} flipY={false} shouldReplaceMapContent />
          {/* white casing under the route, like Porter/Google route lines */}
          <Polyline coordinates={route} strokeColor="#FFFFFF" strokeWidth={9} lineCap="round" lineJoin="round" />
          <Polyline coordinates={route} strokeColor={showVehicle ? "rgba(11,87,208,0.35)" : colors.primary}
            strokeWidth={5.5} lineCap="round" lineJoin="round" />
          {showVehicle && !vehicleLocation && p > 0 ? (
            <Polyline coordinates={travelled} strokeColor={colors.primary} strokeWidth={5.5} lineCap="round" lineJoin="round" />
          ) : null}
          <Marker coordinate={from} anchor={{ x: 0.5, y: 0.92 }} tracksViewChanges={false}>
            <Pin label={pickupLabel} kind="pickup" />
          </Marker>
          <Marker coordinate={to} anchor={{ x: 0.5, y: 0.92 }} tracksViewChanges={false}>
            <Pin label={dropLabel} kind="drop" />
          </Marker>
          {showVehicle ? (
            <Marker coordinate={vehicleAt} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={Boolean(vehicleLocation)} zIndex={3}>
              <VehicleMarker />
            </Marker>
          ) : null}
        </MapView>
        <Text style={styles.attribution}>© OpenStreetMap contributors</Text>
      </View>
    </MapBoundary>
  );
}

const styles = StyleSheet.create({
  attribution: {
    position: "absolute", left: 6, bottom: 4, fontSize: 9, color: "rgba(16,24,40,0.55)",
    backgroundColor: "rgba(255,255,255,0.65)", paddingHorizontal: 4, borderRadius: 3, overflow: "hidden",
  },
  pinWrap: { alignItems: "center", width: 120 },
  pinLabel: {
    backgroundColor: "rgba(255,255,255,0.94)", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3,
    marginBottom: 4, shadowColor: "#101828", shadowOpacity: 0.15, shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 }, elevation: 3, maxWidth: 120,
  },
  pinLabelText: { fontSize: 12.5, fontWeight: "800", color: colors.ink2 },
  pin: {
    width: 30, height: 30, borderRadius: 15, borderWidth: 2.5, borderColor: "#fff",
    alignItems: "center", justifyContent: "center",
    shadowColor: "#101828", shadowOpacity: 0.25, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 4,
  },
  vehicle: {
    width: 42, height: 42, borderRadius: 21, backgroundColor: "#fff",
    borderWidth: 2.5, borderColor: colors.primary, alignItems: "center", justifyContent: "center",
    shadowColor: "#101828", shadowOpacity: 0.22, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 5,
  },
});
