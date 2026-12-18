import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Line, Path, Polygon, Polyline, Rect } from "react-native-svg";
import { colors, radius, spacing, t, type Language, type StringKey } from "@vahanax/shared";

export const LangContext = React.createContext<{ lang: Language; setLang: (l: Language) => void }>({ lang: "te", setLang: () => {} });
export function useLang() { return React.useContext(LangContext); }
export function useT() { const { lang } = useLang(); return (k: StringKey, v?: Record<string,string|number>) => t(lang, k, v); }

export type IconName = "truck"|"tractor"|"auto"|"road"|"coin"|"megaphone"|"pin"|"cash"|"upi"|"tag"|"clock"|"bell"|"check"|"star"|"home"|"bookings"|"wallet"|"payments"|"account"|"support"|"locate"|"phone"|"message"|"navigation"|"rupee"|"chevron"|"plus"|"arrowUp"|"arrowDown"|"leaf"|"basket"|"fruit"|"coconut"|"bag"|"seeds"|"cotton"|"spice"|"box"|"repeat";

export function Icon({ name, size = 24, color = colors.primary }: { name: IconName; size?: number; color?: string }) {
  const s = { fill: "none", stroke: color, strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === "home" && <><Path d="M4 11 12 4l8 7" {...s}/><Path d="M6 10v9h12v-9" {...s}/><Path d="M10 19v-5h4v5" {...s}/></>}
      {name === "bookings" && <><Rect x="5" y="4" width="14" height="17" rx="2" {...s}/><Path d="M9 9h6M9 13h6M9 17h4" {...s}/></>}
      {name === "wallet" && <><Rect x="3" y="6" width="18" height="13" rx="3" {...s}/><Path d="M3 10h18" {...s}/><Circle cx="17" cy="15" r="1.4" fill={color}/></>}
      {name === "payments" && <><Rect x="3" y="5" width="18" height="14" rx="3" {...s}/><Path d="M3 10h18M7 15h4" {...s}/></>}
      {name === "account" && <><Circle cx="12" cy="8" r="4" {...s}/><Path d="M4 21c1.5-4 5-6 8-6s6.5 2 8 6" {...s}/></>}
      {name === "pin" && <><Path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11Z" {...s}/><Circle cx="12" cy="10" r="2.6" {...s}/></>}
      {name === "locate" && <><Circle cx="12" cy="12" r="7" {...s}/><Circle cx="12" cy="12" r="2.5" fill={color}/><Path d="M12 2v3M12 19v3M2 12h3M19 12h3" {...s}/></>}
      {name === "coin" && <><Circle cx="12" cy="12" r="9" fill="#FFB020" stroke="#D98A00" strokeWidth="1.6"/><Circle cx="12" cy="12" r="5.5" fill="none" stroke="#FFF3CF" strokeWidth="1.6"/><Path d="M12 8.5v7M9.8 10h4.4M9.8 12.2h4.4" stroke="#8A5A00" strokeWidth="1.5" strokeLinecap="round"/></>}
      {name === "megaphone" && <><Path d="M4 11v3l3 .5V10.5L4 11Z" fill={color}/><Path d="M7 10.5 18 5v14l-11-4.5" {...s}/><Path d="M9 15v4a2 2 0 0 0 4 0v-2.5" {...s}/></>}
      {name === "cash" && <><Rect x="2.5" y="6" width="19" height="12" rx="2" {...s}/><Circle cx="12" cy="12" r="3" {...s}/><Path d="M6 9.5h.01M18 14.5h.01" {...s}/></>}
      {name === "upi" && <><Rect x="7" y="2.5" width="10" height="19" rx="2.5" {...s}/><Path d="M10.5 18.5h3" {...s}/><Path d="M10 8l2 2.5L14 8M10 12l2 2.5 2-2.5" {...s}/></>}
      {name === "tag" && <><Path d="M4 4h7l9 9-7 7-9-9V4Z" {...s}/><Circle cx="8.5" cy="8.5" r="1.6" fill={color}/></>}
      {name === "clock" && <><Circle cx="12" cy="12" r="9" {...s}/><Path d="M12 7v5l3.5 2" {...s}/></>}
      {name === "bell" && <><Path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 3h-15L6 16Z" {...s}/><Path d="M10 21a2.2 2.2 0 0 0 4 0" {...s}/></>}
      {name === "check" && <Path d="m4.5 12.5 5 5L19.5 7" {...s} strokeWidth={2.6}/>}
      {name === "star" && <Path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9L12 3.5Z" fill={color} stroke={color} strokeLinejoin="round"/>}
      {name === "phone" && <Path d="M5 4h4l1.5 4.5L8 10a13 13 0 0 0 6 6l1.5-2.5L20 15v4a2 2 0 0 1-2.2 2A17 17 0 0 1 3 6.2 2 2 0 0 1 5 4Z" {...s}/>}
      {name === "message" && <Path d="M4 5h16v11H9l-5 4V5Z" {...s}/>}
      {name === "navigation" && <Path d="M21 3 10.5 13.5M21 3l-6.8 18-3.7-7.5L3 9.8 21 3Z" {...s}/>}
      {name === "support" && <><Path d="M4 13a8 8 0 0 1 16 0" {...s}/><Rect x="3" y="13" width="4" height="7" rx="2" {...s}/><Rect x="17" y="13" width="4" height="7" rx="2" {...s}/><Path d="M19 20a4 4 0 0 1-4 2h-2" {...s}/></>}
      {name === "rupee" && <Path d="M6 4h12M6 8h12M6 4c6 0 9 2 9 5s-3 5-9 5h6l5 6" {...s}/>}
      {name === "chevron" && <Path d="m6 9 6 6 6-6" {...s}/>}
      {name === "plus" && <Path d="M12 5v14M5 12h14" {...s}/>}
      {name === "arrowUp" && <Path d="M12 19V5m-6 6 6-6 6 6" {...s} stroke="#fff"/>}
      {name === "arrowDown" && <Path d="M12 5v14m6-6-6 6-6-6" {...s} stroke="#fff"/>}
      {name === "road" && <><Polygon points="9,21 11,6 13,6 15,21" fill="#334155"/><Path d="M12 8v2.5M12 13v2.5M12 18v2" stroke="#fff" strokeWidth="1.4" strokeLinecap="round"/><Path d="M4 21 9.5 6M20 21 14.5 6" stroke={colors.green} strokeWidth="2" strokeLinecap="round"/><Rect x="14" y="2.5" width="8" height="4.5" rx="1" fill={colors.green}/><Path d="M16 4.8h4" stroke="#fff" strokeWidth="1.3" strokeLinecap="round"/></>}
      {name === "leaf" && <><Path d="M5 19C5 10 11 4 20 4c0 9-6 15-15 15Z" {...s}/><Path d="M5 19c3-6 7-10 12-12" {...s}/></>}
      {name === "basket" && <><Path d="M4 10h16l-2 9H6L4 10Z" {...s}/><Path d="M8 10l4-6 4 6M8 14h8" {...s}/></>}
      {name === "fruit" && <><Circle cx="12" cy="14" r="7" {...s}/><Path d="M12 7c0-3 2-4 5-4 0 3-2 5-5 4Z" {...s}/></>}
      {name === "coconut" && <><Circle cx="12" cy="13" r="8" {...s}/><Path d="M9 8h.01M15 8h.01M12 11h.01" {...s} strokeWidth={3}/></>}
      {name === "bag" && <><Path d="M7 8h10l1.5 12h-13L7 8Z" {...s}/><Path d="M9 8a3 3 0 0 1 6 0M9.5 14h5" {...s}/></>}
      {name === "seeds" && <><Path d="M12 21V11M12 11C12 7 9 5 5 5c0 4 3 6 7 6ZM12 13c0-4 3-6 7-6 0 4-3 6-7 6Z" {...s}/></>}
      {name === "cotton" && <><Circle cx="9" cy="10" r="4.5" {...s}/><Circle cx="15" cy="10" r="4.5" {...s}/><Circle cx="12" cy="14" r="4.5" {...s}/><Path d="M12 18v3" {...s}/></>}
      {name === "spice" && <><Path d="M5 12h14a7 7 0 0 1-14 0Z" {...s}/><Path d="M8 9c1.5-2 6.5-2 8 0" {...s}/></>}
      {name === "box" && <><Path d="m12 3 9 5v8l-9 5-9-5V8l9-5Z" {...s}/><Path d="M3 8l9 5 9-5M12 13v8" {...s}/></>}
      {name === "repeat" && <><Path d="M20 12a8 8 0 1 1-2.3-5.6M20 3v4h-4" {...s}/></>}
      {(name === "truck" || name === "tractor" || name === "auto") && <VehicleArt type={name === "tractor" ? "tractor_trolley" : name === "auto" ? "goods_auto" : "pickup"} width={size * 1.5} />}
    </Svg>
  );
}

// Flat side-view vehicle illustrations in the prototype style (80x56 canvas).
export function VehicleArt({ type, width = 80 }: { type: string; width?: number }) {
  const h = width * 0.7;
  const wheel = (cx: number, cy: number, r: number) => (
    <><Circle cx={cx} cy={cy} r={r} fill="#16233A"/><Circle cx={cx} cy={cy} r={r*0.45} fill="#CBD5E1"/><Circle cx={cx} cy={cy} r={r*0.18} fill="#64748B"/></>
  );
  if (type === "tractor_trolley") return (
    <Svg width={width} height={h} viewBox="0 0 80 56">
      <Rect x="2" y="18" width="30" height="18" rx="2" fill="#F59E0B"/><Path d="M2 24h30M2 30h30" stroke="#D97706" strokeWidth="2"/>
      <Path d="M32 32h10" stroke="#475569" strokeWidth="3"/>
      <Rect x="46" y="8" width="16" height="20" rx="3" fill={colors.navy}/><Rect x="49" y="11" width="10" height="10" rx="2" fill="#BFE3F5"/>
      <Path d="M42 28h24l6 8H44Z" fill={colors.orange}/><Rect x="64" y="20" width="4" height="12" fill="#334155"/>
      {wheel(14,42,8)}{wheel(50,40,11)}{wheel(70,44,7)}
    </Svg>
  );
  if (type === "goods_auto") return (
    <Svg width={width} height={h} viewBox="0 0 80 56">
      <Rect x="4" y="10" width="34" height="28" rx="3" fill="#E8EEF7" stroke="#C4D2E8"/>
      <Path d="M38 38V20a8 8 0 0 1 8-8h8a10 10 0 0 1 9 7l4 10a6 6 0 0 1-5 9H38Z" fill="#FFC21C"/>
      <Path d="M46 16h7a7 7 0 0 1 6 5l2 5H46Z" fill="#BFE3F5"/>
      {wheel(16,42,7)}{wheel(58,42,7)}
    </Svg>
  );
  const cargo = type === "large_truck" ? colors.navy : type === "medium_truck" ? colors.primary : type === "mini_truck" ? "#FFFFFF" : colors.primary;
  const band = type === "large_truck" ? colors.orange : colors.primary;
  return (
    <Svg width={width} height={h} viewBox="0 0 80 56">
      <Rect x="3" y="8" width="42" height="30" rx="3" fill={cargo} stroke="#C4D2E8"/>
      {type === "mini_truck" && <Rect x="3" y="24" width="42" height="6" fill={band}/>}
      {type === "large_truck" && <Rect x="3" y="27" width="42" height="5" fill={band}/>}
      <Path d="M45 38V18a4 4 0 0 1 4-4h9l11 12a6 6 0 0 1 1.5 4v8Z" fill="#FFFFFF" stroke="#C4D2E8"/>
      <Path d="M50 18h7l8 9H50Z" fill="#BFE3F5"/>
      <Rect x="45" y="31" width="26" height="5" fill={colors.navy}/>
      {wheel(16,42,7)}{wheel(60,42,7)}
    </Svg>
  );
}

export function Logo({ size = 72 }: { size?: number }) {
  return (
    <View style={[styles.logo, { width: size, height: size, borderRadius: size * 0.25 }]}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Path d="M18 28 38 74 50 44" fill="none" stroke="#fff" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round"/>
        <Path d="M56 30 82 72M82 30 56 72" stroke={colors.orange} strokeWidth="11" strokeLinecap="round"/>
        <Path d="M72 12c8-2 14 2 15 10-8 2-14-2-15-10Z" fill="#22C55E"/>
      </Svg>
    </View>
  );
}
export function PrimaryButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable disabled={disabled} onPress={onPress} style={[styles.primary, disabled && styles.disabled]}><Text style={styles.primaryText}>{label}</Text></Pressable>;
}
export function Card({ children, style }: any) { return <View style={[styles.card, style]}>{children}</View>; }
export function Chip({ label, selected, onPress, icon }: { label: string; selected?: boolean; onPress: () => void; icon?: IconName }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, selected && styles.chipOn]}>
      {icon ? <Icon name={icon} size={19} color={selected ? colors.primary : colors.muted} /> : null}
      <Text style={[styles.chipText, selected && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}
export function LanguageToggle({ compact }: { compact?: boolean }) {
  const { lang, setLang } = useLang(); const tr = useT();
  return (
    <View style={styles.langRow}>
      {(["te","en"] as Language[]).map(l => (
        <Pressable key={l} onPress={() => setLang(l)} style={[styles.langBtn, compact && styles.langBtnCompact, lang===l && styles.langOn]}>
          <Text style={[styles.langText, compact && styles.langTextCompact, lang===l && styles.langTextOn]}>{l==="te" ? tr("telugu") : tr("english")}</Text>
        </Pressable>
      ))}
    </View>
  );
}
export function ScreenTitle({ title, sub, onBack, step, steps }: { title: string; sub?: string; onBack?: () => void; step?: number; steps?: number }) {
  return (
    <View style={styles.titleWrap}>
      <View style={styles.titleRow}>
        {onBack ? <Pressable onPress={onBack} style={styles.backBtn}><Text style={styles.back}>←</Text></Pressable> : null}
        <View style={{flex:1}}><Text style={styles.title}>{title}</Text>{sub ? <Text style={styles.titleSub}>{sub}</Text> : null}</View>
        {steps ? <View style={styles.dots}>{Array.from({length:steps}).map((_,i)=>(
          <View key={i} style={[styles.dotStep, i===(step??0) && styles.dotStepOn]} />))}</View> : null}
      </View>
    </View>
  );
}
export function VehicleGlyph({ type, size = 54 }: { type: string; size?: number }) {
  return <View style={[styles.glyph, { width: size, height: size }]}><VehicleArt type={type} width={size * 0.92} /></View>;
}

// Illustrated mock map in the prototype style: fields, river, roads, route,
// pickup/drop pins with labels and a moving vehicle marker. No Maps key yet.
const ROUTE: [number, number][] = [[58,214],[112,178],[150,196],[205,140],[252,150],[305,92],[344,64]];
export function MockMap({ pickupLabel, dropLabel, progress = 0.45, height = 252, vehicleType = "pickup" }:
  { pickupLabel: string; dropLabel: string; progress?: number; height?: number; vehicleType?: string }) {
  const seg = Math.min(ROUTE.length - 2, Math.floor(progress * (ROUTE.length - 1)));
  const frac = progress * (ROUTE.length - 1) - seg;
  const tx = ROUTE[seg][0] + (ROUTE[seg+1][0] - ROUTE[seg][0]) * frac;
  const ty = ROUTE[seg][1] + (ROUTE[seg+1][1] - ROUTE[seg][1]) * frac;
  const points = ROUTE.map(p => p.join(",")).join(" ");
  return (
    <View style={[styles.map, { height }]}>
      <Svg width="100%" height="100%" viewBox="0 0 400 280" preserveAspectRatio="xMidYMid slice">
        <Rect x="0" y="0" width="400" height="280" fill="#F2F0E9"/>
        <Rect x="0" y="0" width="150" height="110" fill="#E4F0DC"/><Rect x="250" y="170" width="150" height="110" fill="#E9F3DF"/>
        <Rect x="160" y="0" width="120" height="80" fill="#F7EFD8"/><Rect x="0" y="190" width="120" height="90" fill="#F7EFD8"/>
        <Path d="M-10 250 C90 210 150 260 230 225 S360 160 410 175" fill="none" stroke="#A8D4F0" strokeWidth="22" strokeLinecap="round"/>
        <Path d="M0 70 H400M0 150 H400M0 230 H400M80 0 V280M180 0 V280M290 0 V280" stroke="#FFFFFF" strokeWidth="9"/>
        <Path d="M0 70 H400M0 150 H400M80 0 V280M180 0 V280M290 0 V280" stroke="#E3DED2" strokeWidth="1.4"/>
        <Path d="M-10 280 L150 90 L250 0M60 280 L330 40" stroke="#FFFFFF" strokeWidth="11" fill="none"/>
        <Polyline points={points} fill="none" stroke="#FFFFFF" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round"/>
        <Polyline points={points} fill="none" stroke={colors.primary} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/>
        <Circle cx={ROUTE[0][0]} cy={ROUTE[0][1]} r="11" fill={colors.green} stroke="#fff" strokeWidth="3.5"/>
        <Path d={`M${ROUTE[6][0]} ${ROUTE[6][1]+16} c-13-14-13-30 0-30 c13 0 13 16 0 30Z`} fill={colors.red} stroke="#fff" strokeWidth="3"/>
        <Circle cx={ROUTE[6][0]} cy={ROUTE[6][1]-4} r="4.5" fill="#fff"/>
      </Svg>
      <View style={[styles.mapTruckBadge, { left: `${(tx/400)*100}%`, top: `${(ty/280)*100}%` }]}>
        <VehicleArt type={vehicleType} width={40} />
      </View>
      <View style={[styles.mapChip, { left: 12, top: 12 }]}><Text style={styles.mapChipText}>{pickupLabel} → {dropLabel}</Text></View>
    </View>
  );
}

const shadow = { shadowColor: "#0A2A6B", shadowOpacity: 0.08, shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, elevation: 3 } as const;
const styles = StyleSheet.create({
  logo:{backgroundColor:colors.navy,alignItems:"center",justifyContent:"center",overflow:"hidden"},
  primary:{backgroundColor:colors.primary,borderRadius:14,paddingVertical:16,alignItems:"center",shadowColor:colors.primary,shadowOpacity:0.28,shadowRadius:12,shadowOffset:{width:0,height:6},elevation:4},
  disabled:{opacity:0.45}, primaryText:{color:"#fff",fontSize:16.5,fontWeight:"700"},
  card:{backgroundColor:colors.surface,borderRadius:18,padding:spacing.md,...shadow},
  chip:{flexDirection:"row",alignItems:"center",gap:7,borderWidth:1,borderColor:colors.border,borderRadius:radius.pill,paddingHorizontal:14,paddingVertical:9,backgroundColor:"#fff"},
  chipOn:{backgroundColor:colors.sky,borderColor:colors.primary}, chipText:{color:colors.ink,fontSize:15}, chipTextOn:{color:colors.primaryDark,fontWeight:"700"},
  langRow:{flexDirection:"row",gap:8},
  langBtn:{paddingHorizontal:14,paddingVertical:8,borderRadius:radius.pill,borderWidth:1,borderColor:colors.border,backgroundColor:"#fff"},
  langBtnCompact:{paddingHorizontal:11,paddingVertical:6},
  langOn:{backgroundColor:colors.primary,borderColor:colors.primary},
  langText:{color:colors.primary,fontWeight:"600",fontSize:14}, langTextCompact:{fontSize:13}, langTextOn:{color:"#fff"},
  titleWrap:{paddingVertical:4}, titleRow:{flexDirection:"row",alignItems:"center",gap:12},
  backBtn:{width:38,height:38,borderRadius:19,backgroundColor:"#fff",alignItems:"center",justifyContent:"center",...shadow},
  back:{fontSize:20,color:colors.ink,fontWeight:"700"}, title:{fontSize:20,fontWeight:"800",color:colors.ink},
  titleSub:{fontSize:12.5,color:colors.muted,marginTop:2},
  dots:{flexDirection:"row",gap:5,alignItems:"center"}, dotStep:{width:7,height:7,borderRadius:4,backgroundColor:colors.border},
  dotStepOn:{width:18,backgroundColor:colors.primary},
  glyph:{backgroundColor:colors.sky,borderRadius:16,alignItems:"center",justifyContent:"center"},
  map:{borderRadius:18,overflow:"hidden",backgroundColor:"#F2F0E9",...shadow},
  mapTruckBadge:{position:"absolute",marginLeft:-27,marginTop:-21,width:54,height:42,borderRadius:21,backgroundColor:"#fff",alignItems:"center",justifyContent:"center",...shadow},
  mapChip:{position:"absolute",backgroundColor:"#fff",borderRadius:radius.pill,paddingHorizontal:12,paddingVertical:6,...shadow},
  mapChipText:{fontWeight:"700",color:colors.ink,fontSize:13},
});
