import React, { useEffect, useRef } from "react";
import { Animated, Image, Pressable, StyleSheet, Text, View, type TextStyle, type ViewStyle } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Polygon, Polyline, Rect, Stop, Text as SvgText } from "react-native-svg";
import { colors, DEMO_PLACES, fonts, t, type Language, type Place, type StringKey } from "@vahanax/shared";
import { RealMap } from "./RealMap";

export const LangContext = React.createContext<{ lang: Language; setLang: (l: Language) => void }>({ lang: "te", setLang: () => {} });
export function useLang() { return React.useContext(LangContext); }
export function useT() { const { lang } = useLang(); return (k: StringKey, v?: Record<string, string | number>) => t(lang, k, v); }
/** Prototype font stack: Manrope / Noto Sans Telugu by weight. */
export function useF() {
  const { lang } = useLang();
  return (w: 500 | 600 | 700 | 800 = 600): TextStyle => ({
    fontFamily: lang === "te"
      ? (w === 500 ? fonts.teRegular : w === 600 ? fonts.teSemibold : w === 700 ? fonts.teBold : fonts.teExtrabold)
      : (w === 500 ? fonts.regular : w === 600 ? fonts.semibold : w === 700 ? fonts.bold : fonts.extrabold),
  });
}

// ---------- Toast (prototype: navy pill, bottom 104, 2.6s) ----------
const ToastContext = React.createContext<(msg: string) => void>(() => {});
export const useToast = () => React.useContext(ToastContext);
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [msg, setMsg] = React.useState("");
  const opacity = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = React.useCallback((m: string) => {
    setMsg(m);
    Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => Animated.timing(opacity, { toValue: 0, duration: 250, useNativeDriver: true }).start(), 2600);
  }, [opacity]);
  const f = useF();
  return (
    <ToastContext.Provider value={show}>
      <View style={{ flex: 1 }}>
        {children}
        {msg ? (
          <Animated.View pointerEvents="none" style={[styles.toast, { opacity }]}>
            <Text style={[styles.toastText, f(700)]}>{msg}</Text>
          </Animated.View>
        ) : null}
      </View>
    </ToastContext.Provider>
  );
}

// ---------- Gradient fill (fills parent card; needs viewBox + preserveAspectRatio none,
// otherwise react-native-svg sizes the rect to its intrinsic box and clips) ----------
let gradSeq = 0;
export function GradientFill({ from, to, x2 = 1, y2 = 0.3 }: { from: string; to: string; x2?: number; y2?: number }) {
  const id = React.useMemo(() => `gf${++gradSeq}`, []);
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs><LinearGradient id={id} x1="0" y1="0" x2={x2} y2={y2}>
        <Stop offset="0" stopColor={from}/><Stop offset="1" stopColor={to}/>
      </LinearGradient></Defs>
      <Rect x="0" y="0" width="100" height="100" fill={`url(#${id})`}/>
    </Svg>
  );
}

// ---------- Icons (Lucide-style, stroke 2, round caps) ----------
export type IconName = "home"|"box"|"pin"|"wallet"|"user"|"chevronLeft"|"chevronRight"|"chevronDown"|"bell"|"phone"|"chat"|"share"|"navigation"|"star"|"check"|"clock"|"tag"|"shield"|"wheat"|"leaf"|"banana"|"circle"|"flame"|"carrot"|"cloud"|"sun"|"fish"|"package"|"truck"|"doc"|"help"|"upload"|"locate"|"plus"|"arrowUp"|"arrowDown"|"mega"|"cash"|"upi"|"coin"|"globe"|"gift"|"ff";
export function Icon({ name, size = 24, color = colors.primary, strokeWidth = 2 }: { name: IconName; size?: number; color?: string; strokeWidth?: number }) {
  const s = { fill: "none", stroke: color, strokeWidth, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === "home" && <><Path d="m3 10.5 9-7.5 9 7.5" {...s}/><Path d="M5 9.5V21h14V9.5" {...s}/><Path d="M9.5 21v-6h5v6" {...s}/></>}
      {name === "box" && <><Path d="m12 2.7 9 4.6v9.4l-9 4.6-9-4.6V7.3l9-4.6Z" {...s}/><Path d="M3 7.3l9 4.6 9-4.6M12 11.9v9.4" {...s}/><Path d="m7.5 5 9 4.6" {...s}/></>}
      {name === "pin" && <><Path d="M12 21.5s-7.5-5.8-7.5-11.5a7.5 7.5 0 0 1 15 0C19.5 15.7 12 21.5 12 21.5Z" {...s}/><Circle cx="12" cy="10" r="2.8" {...s}/></>}
      {name === "wallet" && <><Path d="M3 7a2 2 0 0 1 2-2h13a1 1 0 0 1 1 1v2" {...s}/><Path d="M3 7v10a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1H5a2 2 0 0 1-2-2Z" {...s}/><Circle cx="16.5" cy="14" r="1.3" fill={color}/></>}
      {name === "user" && <><Circle cx="12" cy="8" r="4" {...s}/><Path d="M4.5 21c1.4-3.8 4.4-5.5 7.5-5.5s6.1 1.7 7.5 5.5" {...s}/></>}
      {name === "chevronLeft" && <Path d="m14.5 5.5-6.5 6.5 6.5 6.5" {...s}/>}
      {name === "chevronRight" && <Path d="m9.5 5.5 6.5 6.5-6.5 6.5" {...s}/>}
      {name === "chevronDown" && <Path d="m5.5 9.5 6.5 6.5 6.5-6.5" {...s}/>}
      {name === "bell" && <><Path d="M6 16.5v-5a6 6 0 0 1 12 0v5l1.6 3.2H4.4L6 16.5Z" {...s}/><Path d="M10.2 21.5a2 2 0 0 0 3.6 0" {...s}/></>}
      {name === "phone" && <Path d="M5.5 3.5h3.6l1.4 4.3-2.3 1.8a13.5 13.5 0 0 0 6.2 6.2l1.8-2.3 4.3 1.4v3.6a2 2 0 0 1-2.1 2A17.5 17.5 0 0 1 3.5 5.6a2 2 0 0 1 2-2.1Z" {...s}/>}
      {name === "chat" && <Path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5c-1.5 0-3-.4-4.2-1.1L3 20l1.2-5A8.5 8.5 0 1 1 21 11.5Z" {...s}/>}
      {name === "share" && <><Circle cx="6" cy="12" r="2.8" {...s}/><Circle cx="18" cy="5.5" r="2.8" {...s}/><Circle cx="18" cy="18.5" r="2.8" {...s}/><Path d="m8.5 10.8 7-3.9M8.5 13.2l7 3.9" {...s}/></>}
      {name === "navigation" && <Path d="m21.5 2.5-6.7 19-3.9-8.4-8.4-3.9 19-6.7Z" {...s}/>}
      {name === "star" && <Path d="m12 3.2 2.7 5.5 6 .9-4.4 4.2 1.1 6L12 17l-5.4 2.8 1.1-6L3.3 9.6l6-.9L12 3.2Z" fill={color} stroke={color} strokeLinejoin="round"/>}
      {name === "check" && <Path d="m4.5 12.5 5 5L19.5 7" {...s} strokeWidth={2.8}/>}
      {name === "clock" && <><Circle cx="12" cy="12" r="9" {...s}/><Path d="M12 7v5l3.5 2" {...s}/></>}
      {name === "tag" && <><Path d="M12.6 2.8H4.5a1.7 1.7 0 0 0-1.7 1.7v8.1a2 2 0 0 0 .6 1.4l8.2 8.2a2 2 0 0 0 2.8 0l7-7a2 2 0 0 0 0-2.8l-8.2-8.2a2 2 0 0 0-1.4-.6Z" {...s}/><Circle cx="8" cy="8" r="1.6" fill={color}/></>}
      {name === "shield" && <><Path d="M12 2.8 4.5 5.5v5.7c0 4.8 3.2 8.3 7.5 10 4.3-1.7 7.5-5.2 7.5-10V5.5L12 2.8Z" {...s}/><Path d="m9 11.8 2.2 2.2 4-4.2" {...s}/></>}
      {name === "wheat" && <><Path d="M12 22V10" {...s}/><Path d="M12 10C12 6.5 9.5 4 6 4c0 3.5 2.5 6 6 6ZM12 10c0-3.5 2.5-6 6-6 0 3.5-2.5 6-6 6ZM12 15c0-3.5-2.5-6-6-6 0 3.5 2.5 6 6 6ZM12 15c0-3.5 2.5-6 6-6 0 3.5-2.5 6-6 6Z" {...s}/></>}
      {name === "leaf" && <><Path d="M5 19.5C5 10.5 11 4.5 20 4.5c0 9-6 15-15 15Z" {...s}/><Path d="M5 19.5c3-6.5 7-10.5 12-12.5" {...s}/></>}
      {name === "banana" && <Path d="M4 5c.5 8 5.5 13.5 14 14.5-1.5 1.8-4 2.5-6.5 2C6 20.5 3 13.5 4 5Z" {...s}/>}
      {name === "circle" && <><Circle cx="12" cy="13" r="8" {...s}/><Path d="M9 9.5h.01M15 9.5h.01M12 12.5h.01" {...s} strokeWidth={3.2}/></>}
      {name === "flame" && <Path d="M12 3s5.5 4.6 5.5 10a5.5 5.5 0 0 1-11 0c0-2.2 1-4 2.3-5.5.4 1.2 1.1 2 2.2 2.5C10.7 7.2 11 4.8 12 3Z" {...s}/>}
      {name === "carrot" && <><Path d="M15.5 8.5c2.5-2.5 5-3 5-3s-.5 2.5-3 5" {...s}/><Path d="M14 6c1.8.6 3 2 3.4 3.8L8 20.2a2.1 2.1 0 0 1-3-3L14 6Z" {...s}/><Path d="m9.5 13.5 2.5 1M12.5 10.5l2 1.5" {...s}/></>}
      {name === "cloud" && <Path d="M7 18.5a4.5 4.5 0 0 1-.4-9A6 6 0 0 1 18.3 11 3.8 3.8 0 0 1 17.5 18.5H7Z" {...s}/>}
      {name === "sun" && <><Circle cx="12" cy="12" r="4.2" {...s}/><Path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5 5l1.7 1.7M17.3 17.3 19 19M19 5l-1.7 1.7M6.7 17.3 5 19" {...s}/></>}
      {name === "fish" && <><Path d="M2.5 12c2.8-3.8 6.5-6 10.5-6 3.2 0 6 1.4 8.5 4-1 1.2-2.2 2.2-3.5 3 1.3.8 2.5 1.8 3.5 3-2.5 2.6-5.3 4-8.5 4-4 0-7.7-2.2-10.5-6Z" {...s}/><Circle cx="7.5" cy="10.5" r="1.1" fill={color}/><Path d="M15.5 7.5c1.2 1.4 1.8 3 1.8 4.5s-.6 3.1-1.8 4.5" {...s}/></>}
      {name === "package" && <><Path d="m12 2.7 9 4.6v9.4l-9 4.6-9-4.6V7.3l9-4.6Z" {...s}/><Path d="M3 7.3l9 4.6 9-4.6M12 11.9v9.4" {...s}/></>}
      {name === "truck" && <><Path d="M2.5 6h12v11h-12zM14.5 10h4l3 3.5V17h-7" {...s}/><Circle cx="6.5" cy="18" r="1.9" {...s}/><Circle cx="17.5" cy="18" r="1.9" {...s}/></>}
      {name === "doc" && <><Path d="M6 2.8h8L19 8v13.2H6z" {...s}/><Path d="M14 2.8V8h5M9 13h6M9 17h6" {...s}/></>}
      {name === "help" && <><Circle cx="12" cy="12" r="9.2" {...s}/><Path d="M9.5 9.3A2.6 2.6 0 0 1 12 7.6c1.4 0 2.6 1 2.6 2.3 0 1.8-2.6 2.1-2.6 3.9" {...s}/><Path d="M12 17.4h.01" {...s} strokeWidth={3}/></>}
      {name === "upload" && <><Path d="M12 16V4m0 0L7 9m5-5 5 5" {...s}/><Path d="M4 19.5h16" {...s}/></>}
      {name === "locate" && <><Circle cx="12" cy="12" r="7" {...s}/><Circle cx="12" cy="12" r="2.4" fill={color}/><Path d="M12 2v3M12 19v3M2 12h3M19 12h3" {...s}/></>}
      {name === "plus" && <Path d="M12 5v14M5 12h14" {...s} strokeWidth={2.4}/>}
      {name === "arrowUp" && <Path d="M12 19.5v-15m-6 6 6-6 6 6" {...s} stroke="#fff" strokeWidth={2.6}/>}
      {name === "arrowDown" && <Path d="M12 4.5v15m6-6-6 6-6-6" {...s} stroke="#fff" strokeWidth={2.6}/>}
      {name === "mega" && <><Path d="m3.5 10.5 14-6v13l-14-4v-3Z" {...s}/><Path d="M7 14.2V19a2 2 0 0 0 4 0v-3.4M20.5 9.5a4.2 4.2 0 0 1 0 6" {...s}/></>}
      {name === "cash" && <><Rect x="2.5" y="6" width="19" height="12" rx="2" {...s}/><Circle cx="12" cy="12" r="3" {...s}/><Path d="M6 9.8h.01M18 14.2h.01" {...s} strokeWidth={3}/></>}
      {name === "upi" && <><Rect x="7" y="2.5" width="10" height="19" rx="2.5" {...s}/><Path d="m10 7.5 2 2.6 2-2.6M10 12l2 2.6 2-2.6" {...s}/></>}
      {name === "globe" && <><Circle cx="12" cy="12" r="9.2" {...s}/><Path d="M2.8 12h18.4M12 2.8c2.6 2.6 3.9 5.7 3.9 9.2s-1.3 6.6-3.9 9.2c-2.6-2.6-3.9-5.7-3.9-9.2S9.4 5.4 12 2.8Z" {...s}/></>}
      {name === "gift" && <><Rect x="3.5" y="8" width="17" height="4" {...s}/><Path d="M5.5 12v9h13v-9M12 8v13M12 8s-4.5.3-4.5-2.3C7.5 3.2 12 3.8 12 8Zm0 0s4.5.3 4.5-2.3C16.5 3.2 12 3.8 12 8Z" {...s}/></>}
      {name === "ff" && <><Path d="m5 5.5 7 6.5-7 6.5v-13Zm7 0 7 6.5-7 6.5v-13Z" {...s}/></>}
      {name === "coin" && <><Circle cx="12" cy="12" r="9" fill="#FFB020"/><Circle cx="12" cy="12" r="6.4" fill="none" stroke="#FFD166" strokeWidth="2.4"/><Path d="m9.5 8.5 5 7M14.5 8.5l-5 7" stroke="#7A4A00" strokeWidth="2.2" strokeLinecap="round"/></>}
    </Svg>
  );
}

// ---------- Vehicle illustrations (prototype vehArt, viewBox 80x56) ----------
export function VehicleArt({ type, width = 76 }: { type: string; width?: number }) {
  const h = width * 0.7;
  const wheel = (cx: number, cy: number, r: number) => (
    <G><Circle cx={cx} cy={cy} r={r} fill="#16233A"/><Circle cx={cx} cy={cy} r={r * 0.52} fill="#E8EEF7"/><Circle cx={cx} cy={cy} r={r * 0.2} fill="#8FA3BD"/></G>
  );
  const shadow = <Ellipse cx="40" cy="52" rx="34" ry="3.2" fill={colors.navy} opacity="0.14"/>;
  if (type === "tractor_trolley") return (
    <Svg width={width} height={h} viewBox="0 0 80 56">{shadow}
      <Rect x="7" y="17" width="28" height="9" rx="4" fill="#FBBF24"/>
      <Path d="M11 21.5h20M14 18.5v6M21 18.5v6M28 18.5v6" stroke="#D97706" strokeWidth="1.6"/>
      <Rect x="4" y="24" width="34" height="17" rx="3" fill="#F97316"/>
      <Path d="M4 30h34M4 36h34M12 24v17M21 24v17M30 24v17" stroke="#D95F06" strokeWidth="1.8"/>
      <Path d="M38 38h8" stroke="#16233A" strokeWidth="3.4"/>
      <Rect x="48" y="10" width="15" height="19" rx="3" fill={colors.primary}/>
      <Rect x="51" y="13" width="9" height="10" rx="2" fill="#BFE0F5"/>
      <Path d="M44 29h22l7 9H46Z" fill={colors.primary}/>
      <Rect x="66" y="18" width="3.6" height="14" rx="1.6" fill="#16233A"/>
      <Circle cx="72" cy="35" r="2.2" fill="#FFB020"/>
      {wheel(16, 45, 8)}{wheel(57, 43, 11)}
    </Svg>
  );
  if (type === "goods_auto") return (
    <Svg width={width} height={h} viewBox="0 0 80 56">{shadow}
      <Rect x="6" y="12" width="32" height="27" rx="3" fill="#E8EEF7" stroke="#C9D9F8" strokeWidth="2"/>
      <Path d="M38 39V21a9 9 0 0 1 9-9h6a11 11 0 0 1 10 7.5L67 29a7 7 0 0 1-6.4 10H38Z" fill="#F5B301"/>
      <Path d="M47 16h5.5a7.5 7.5 0 0 1 6.6 5L61 26H47Z" fill="#CDEAF7"/>
      <Path d="M60 39a9 9 0 0 1 12-6l-1 6Z" fill="#16A34A"/>
      <Circle cx="65" cy="32" r="2.4" fill="#FFF3CF"/>
      {wheel(25, 47, 7)}{wheel(55, 47, 7)}
    </Svg>
  );
  const box = type === "medium_truck" ? { x: 3, y: 10, w: 47, h: 32, fill: colors.primary, rib: "#0A49AD", band: colors.navy }
    : type === "large_truck" ? { x: 1, y: 7, w: 53, h: 35, fill: colors.navy, rib: "#123A7D", band: colors.orange }
    : { x: 4, y: 13, w: 42, h: 29, fill: "#FFFFFF", rib: "#DBE7FD", band: colors.primary };
  const cabX = box.x + box.w;
  return (
    <Svg width={width} height={h} viewBox="0 0 80 56">{shadow}
      <Rect x={box.x} y={box.y} width={box.w} height={box.h} rx="4" fill={box.fill} stroke="#C9D9F8" strokeWidth={type === "mini_truck" || type === "pickup" ? 2 : 0}/>
      <Rect x={box.x} y={box.y} width={box.w} height={type === "large_truck" || type === "medium_truck" ? 7 : 9} rx="3.5" fill={box.band}/>
      {[0.22, 0.45, 0.68].map((f, i) => (
        <Line key={i} x1={box.x + box.w * f} y1={box.y + 11} x2={box.x + box.w * f} y2={box.y + box.h - 3} stroke={box.rib} strokeWidth="2.4"/>
      ))}
      {type === "pickup" && <><Rect x={box.x + 3} y={box.y + 12} width={box.w - 6} height={box.h - 15} rx="2" fill={colors.primary}/><Path d={`M${box.x + 8} ${box.y + 18}h${box.w - 16}M${box.x + 8} ${box.y + 25}h${box.w - 16}`} stroke="#5B8FE8" strokeWidth="2.2"/></>}
      <Path d={`M${cabX} 42V20a4 4 0 0 1 4-4h7l9.5 11A6.5 6.5 0 0 1 72 31v11Z`} fill="#FFFFFF" stroke="#C9D9F8" strokeWidth="2"/>
      <Path d={`M${cabX + 4.5} 20h6l7 8.5H${cabX + 4.5}Z`} fill={type === "mini_truck" || type === "pickup" ? "#16233A" : "#BFE0F5"}/>
      <Rect x={cabX} y="35" width="72" height="0" fill="none"/>
      <Path d={`M${cabX} 36h${72 - cabX}`} stroke={colors.navy} strokeWidth="4"/>
      <Circle cx="69.5" cy="32.5" r="2.2" fill={colors.orange}/>
      {type === "large_truck" ? <>{wheel(13, 46, 8)}{wheel(29, 46, 8)}{wheel(65, 46, 8)}</> : <>{wheel(18, 46, 8)}{wheel(57, 46, 8)}</>}
    </Svg>
  );
}

export function Logo({ size = 72, scale = 1.3 }: { size?: number; scale?: number }) {
  return (
    <View style={[styles.logo, { width: size, height: size, borderRadius: size * 0.25 }]}>
      <Image source={require("../../assets/vahanax-logo.webp")} style={{ width: size * scale, height: size * scale }} resizeMode="cover" />
    </View>
  );
}
export function Wordmark({ size = 34, color = colors.primary, light }: { size?: number; color?: string; light?: boolean }) {
  const f = useF();
  return <Text style={[{ fontSize: size, letterSpacing: size * 0.14, color: light ? "#fff" : color, lineHeight: size * 1.05 }, f(800)]}>VAHANA<Text style={{ color: colors.orange }}>X</Text></Text>;
}

// ---------- Buttons / cards / chips ----------
export function PrimaryButton({ label, onPress, disabled, style }: { label: string; onPress: () => void; disabled?: boolean; style?: ViewStyle }) {
  const f = useF();
  return (
    <Pressable disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.cta, disabled && { opacity: 0.45 }, pressed && { transform: [{ scale: 0.99 }] }, style]}>
      <Text style={[styles.ctaText, f(800)]}>{label}</Text>
    </Pressable>
  );
}
export function GhostButton({ label, onPress, style, textColor }: { label: string; onPress: () => void; style?: ViewStyle; textColor?: string }) {
  const f = useF();
  return (
    <Pressable onPress={onPress} style={[styles.ghost, style]}>
      <Text style={[styles.ghostText, f(800), textColor ? { color: textColor } : null]}>{label}</Text>
    </Pressable>
  );
}
export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}
export function Label({ children, first }: { children: string; first?: boolean }) {
  const f = useF();
  return <Text style={[styles.label, first && { marginTop: 2 }, f(800)]}>{children}</Text>;
}
export function Chip({ label, sub, selected, onPress, disabled }: { label: string; sub?: string; selected?: boolean; onPress: () => void; disabled?: boolean }) {
  const f = useF();
  return (
    <Pressable disabled={disabled} onPress={onPress} style={[styles.chip, selected && styles.chipOn, disabled && { opacity: 0.4 }]}>
      <Text style={[styles.chipText, f(700), selected && { color: colors.navy }]}>{label}</Text>
      {sub ? <Text style={[styles.chipSub, f(600)]}>{sub}</Text> : null}
    </Pressable>
  );
}
export function Toggle({ value, onChange, big }: { value: boolean; onChange: (v: boolean) => void; big?: boolean }) {
  const w = big ? 64 : 52, h = big ? 36 : 30, knob = big ? 28 : 24;
  return (
    <Pressable onPress={() => onChange(!value)}
      style={{ width: w, height: h, borderRadius: 999, backgroundColor: big ? (value ? colors.amber : "rgba(255,255,255,0.28)") : (value ? colors.legacyBlue : colors.borderStrong), justifyContent: "center" }}>
      <View style={{ width: knob, height: knob, borderRadius: knob / 2, backgroundColor: "#fff", marginLeft: value ? w - knob - (big ? 4 : 3) : (big ? 4 : 3), shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 3 }} />
    </Pressable>
  );
}

// ---------- App head / bottom nav ----------
export function AppHead({ title, sub, onBack, step, steps }: { title?: string; sub?: string; onBack?: () => void; step?: number; steps?: number }) {
  const f = useF();
  return (
    <View style={styles.head}>
      {onBack ? <Pressable onPress={onBack} style={styles.backBtn} hitSlop={8}><Icon name="chevronLeft" size={20} color={colors.ink} /></Pressable> : null}
      <View style={{ flex: 1 }}>
        {title ? <Text style={[styles.headTitle, f(800)]}>{title}</Text> : null}
        {sub ? <Text style={[styles.headSub, f(600)]}>{sub}</Text> : null}
      </View>
      {steps ? (
        <View style={styles.dots}>
          {Array.from({ length: steps }).map((_, i) => (
            <View key={i} style={[styles.dotStep, i === (step ?? 0) && styles.dotStepOn]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}
export function BottomNav({ tabs, active, onSelect }: { tabs: { key: string; icon: IconName; label: string }[]; active: string; onSelect: (k: string) => void }) {
  const f = useF();
  return (
    <View style={styles.nav}>
      {tabs.map(tab => {
        const on = active === tab.key;
        return (
          <Pressable key={tab.key} style={styles.navItem} onPress={() => onSelect(tab.key)}>
            {on ? <View style={styles.navBar} /> : null}
            <Icon name={tab.icon} size={21} color={on ? colors.primary : colors.muted} />
            <Text style={[styles.navLabel, f(700), on && { color: colors.primary }]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------- Shared blocks ----------
export function Avatar({ letter, size = 56 }: { letter: string; size?: number }) {
  const f = useF();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.legacyBlue, alignItems: "center", justifyContent: "center" }}>
      <Text style={[{ color: "#fff", fontSize: 21 }, f(800)]}>{letter}</Text>
    </View>
  );
}
export function Plate({ number = "AP 39 TX 4821" }: { number?: string }) {
  const f = useF();
  return (
    <View style={styles.plate}><Text style={[styles.plateText, f(800)]}>{number}</Text></View>
  );
}
export function RouteSummary({ pickup, drop, distanceKm }: { pickup: Place; drop: Place; distanceKm: number }) {
  const tr = useT(); const f = useF();
  return (
    <Card style={{ flexDirection: "row", gap: 12 }}>
      <View style={{ alignItems: "center", paddingTop: 4 }}>
        <View style={styles.pinA} />
        <View style={styles.railDash} />
        <View style={styles.pinB} />
      </View>
      <View style={{ flex: 1, gap: 14 }}>
        <View><Text style={[styles.routeSmall, f(700)]}>{tr("pickup")}</Text><Text style={[styles.routeName, f(800)]}>{pickup.name}</Text></View>
        <View><Text style={[styles.routeSmall, f(700)]}>{tr("drop")} · {distanceKm} {tr("km")}</Text><Text style={[styles.routeName, f(800)]}>{drop.name}</Text></View>
      </View>
    </Card>
  );
}
export function BillRow({ label, value, bold, green, blue }: { label: string; value: string; bold?: boolean; green?: boolean; blue?: boolean }) {
  const f = useF();
  return (
    <View style={[styles.billRow, bold && styles.billTotal]}>
      <Text style={[bold ? styles.billLabelBold : styles.billLabel, f(bold ? 800 : 600)]}>{label}</Text>
      <Text style={[bold ? styles.billValueBold : styles.billValue, f(bold ? 800 : 700), green && { color: colors.whatsapp }, blue && { color: colors.legacyBlue }]}>{value}</Text>
    </View>
  );
}
export function Stars({ rating, onRate }: { rating: number; onRate: (n: number) => void }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "center", gap: 6, marginVertical: 6 }}>
      {[1, 2, 3, 4, 5].map(n => (
        <Pressable key={n} onPress={() => onRate(n)} style={{ padding: 6 }}>
          <Icon name="star" size={36} color={n <= rating ? colors.starOn : colors.starOff} />
        </Pressable>
      ))}
    </View>
  );
}
export interface MenuItem { icon: IconName; title: string; sub?: string; right?: string; rightColor?: string; onPress?: () => void }
export function MenuList({ items }: { items: MenuItem[] }) {
  const f = useF();
  return (
    <View style={styles.menu}>
      {items.map((it, i) => (
        <Pressable key={i} onPress={it.onPress} style={[styles.menuItem, i > 0 && styles.menuDivider]}>
          <View style={styles.menuIcon}><Icon name={it.icon} size={19} color={colors.legacyBlue} /></View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.menuTitle, f(700)]}>{it.title}</Text>
            {it.sub ? <Text style={[styles.menuSub, f(600)]}>{it.sub}</Text> : null}
          </View>
          {it.right ? <Text style={[styles.menuRight, f(800), it.rightColor ? { color: it.rightColor } : null]}>{it.right}</Text>
            : <Icon name="chevronRight" size={18} color="#B9C8DE" />}
        </Pressable>
      ))}
    </View>
  );
}
export function IndiaFlag({ width = 26 }: { width?: number }) {
  return (
    <Svg width={width} height={width * 18 / 26} viewBox="0 0 26 18">
      <Rect x="0" y="0" width="26" height="6" fill="#F4932A"/><Rect x="0" y="6" width="26" height="6" fill="#fff"/>
      <Rect x="0" y="12" width="26" height="6" fill="#1A8A3C"/>
      <Circle cx="13" cy="9" r="2.4" fill="none" stroke={colors.navy} strokeWidth="1.1"/>
    </Svg>
  );
}
export function LanguageToggleButton() {
  const { lang, setLang } = useLang(); const tr = useT(); const f = useF();
  return (
    <Pressable onPress={() => setLang(lang === "te" ? "en" : "te")} style={styles.langToggle} hitSlop={6}>
      <View style={styles.langBadge}><Text style={[styles.langBadgeText, f(800)]}>{lang === "te" ? "అ" : "A"}</Text></View>
      <Text style={[styles.langToggleText, f(800)]}>{lang === "te" ? tr("telugu") : tr("english")}</Text>
      <Icon name="chevronDown" size={16} color={colors.primary} />
    </Pressable>
  );
}

// ---------- Map: Porter-like real OSM map, illustrated prototype map as fallback ----------
const ROUTE: [number, number][] = [[70, 226], [112, 192], [142, 206], [186, 158], [232, 146], [288, 96]];
function routePoint(progress: number): [number, number] {
  const total = ROUTE.length - 1;
  const pos = Math.min(total - 0.001, Math.max(0, progress * total));
  const seg = Math.floor(pos), frac = pos - seg;
  return [ROUTE[seg][0] + (ROUTE[seg + 1][0] - ROUTE[seg][0]) * frac,
          ROUTE[seg][1] + (ROUTE[seg + 1][1] - ROUTE[seg][1]) * frac];
}
export function MockMap({ pickup, drop, pickupLabel, dropLabel, progress, height = 252, showVehicle = true, radiusTop = 0, vehicleLocation, centerOnly }:
  { pickup?: Place; drop?: Place; pickupLabel: string; dropLabel: string; progress?: number; height?: number; showVehicle?: boolean; radiusTop?: number;
    /** Live GPS; vehicle marker sits here instead of the route point. */
    vehicleLocation?: { latitude: number; longitude: number } | null;
    /** Plain real map centred on pickup (driver home): no route/pins. */
    centerOnly?: boolean }) {
  const from = pickup ?? DEMO_PLACES.find(pl => pl.name === pickupLabel);
  const to = drop ?? DEMO_PLACES.find(pl => pl.name === dropLabel);
  const illustrated = (
    <IllustratedMap pickupLabel={pickupLabel} dropLabel={dropLabel} progress={progress}
      height={height} showVehicle={showVehicle} radiusTop={radiusTop} />
  );
  if (!from || !to || (from.id === to.id && !centerOnly)) return illustrated;
  return (
    <RealMap pickup={from} drop={to} pickupLabel={pickupLabel} dropLabel={dropLabel}
      progress={progress} height={height} showVehicle={showVehicle} radiusTop={radiusTop}
      vehicleLocation={vehicleLocation} centerOnly={centerOnly}
      fallback={illustrated} />
  );
}

/** Original illustrated prototype map (viewBox 360x280) — fallback only. */
function IllustratedMap({ pickupLabel, dropLabel, progress, height = 252, showVehicle = true, radiusTop = 0 }:
  { pickupLabel: string; dropLabel: string; progress?: number; height?: number; showVehicle?: boolean; radiusTop?: number }) {
  const tr = useT();
  const points = ROUTE.map(p => p.join(",")).join(" ");
  const p = progress ?? 0;
  const [tx, ty] = routePoint(p);
  const donePoints = [...ROUTE.slice(0, Math.floor(p * (ROUTE.length - 1)) + 1), [tx, ty] as [number, number]].map(q => q.join(",")).join(" ");
  return (
    <View style={{ height, overflow: "hidden", borderTopLeftRadius: radiusTop, borderTopRightRadius: radiusTop, backgroundColor: "#F2F0E9" }}>
      <Svg width="100%" height="100%" viewBox="0 0 360 280" preserveAspectRatio="xMidYMid slice">
        <Rect x="0" y="0" width="360" height="280" fill="#F2F0E9"/>
        <Rect x="0" y="0" width="150" height="105" fill="#E6EFDB"/>
        <Rect x="205" y="0" width="155" height="85" fill="#F7F1DC"/>
        <Rect x="235" y="185" width="125" height="95" fill="#E9F1DE"/>
        <Rect x="0" y="195" width="105" height="85" fill="#F4ECD8"/>
        {[[18, 26], [52, 58], [96, 22], [250, 30], [300, 58], [262, 215], [312, 240], [30, 222]].map(([x, y], i) => (
          <Rect key={i} x={x} y={y} width="24" height="16" rx="3" fill="#E3E0D4"/>
        ))}
        <Path d="M-10 262 C80 228 150 268 225 232 S330 168 370 182" fill="none" stroke="#A9CFF2" strokeWidth="16" strokeLinecap="round"/>
        <Path d="M-10 262 C80 228 150 268 225 232 S330 168 370 182" fill="none" stroke="#CFE6FA" strokeWidth="8" strokeLinecap="round"/>
        <G transform="rotate(-4 250 205)"><SvgText x="212" y="208" fontSize="10.5" fontWeight="700" fill="#5B8DB8">{tr("mapRiver")}</SvgText></G>
        <Path d="M0 78 H360M0 152 H360M0 232 H360" stroke="#FFFFFF" strokeWidth="11"/>
        <Path d="M84 0 V280M188 0 V280M292 0 V280" stroke="#FFFFFF" strokeWidth="9"/>
        <Path d="M0 78 H360M0 152 H360M188 0 V280" stroke="#D9D4C4" strokeWidth="1.6" strokeDasharray="7 7"/>
        <Path d="M-8 280 L140 84 L238 0" stroke="#FFFFFF" strokeWidth="13" fill="none"/>
        <Path d="M-8 280 L140 84 L238 0" stroke="#D9D4C4" strokeWidth="1.6" strokeDasharray="7 7" fill="none"/>
        <Rect x="118" y="206" width="24" height="17" rx="4" fill="#F5B301" stroke="#fff" strokeWidth="2"/>
        <SvgText x="124" y="218" fontSize="10" fontWeight="800" fill="#4A3F00">65</SvgText>
        <G transform="rotate(6 248 134)"><SvgText x="248" y="134" textAnchor="middle" fontSize="11" fontWeight="700" fill={colors.faint} stroke="#F2F0E9" strokeWidth="2">{dropLabel} Road</SvgText></G>
        <SvgText x="42" y="104" fontSize="11" fontWeight="700" fill={colors.faint} stroke="#F2F0E9" strokeWidth="2">{tr("mapMarketYard")}</SvgText>
        {[[128, 118], [322, 130], [52, 168], [210, 248]].map(([x, y], i) => (
          <Circle key={i} cx={x} cy={y} r="9" fill="#B9D6A4"/>
        ))}
        <Polyline points={points} fill="none" stroke="#FFFFFF" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round"/>
        <Polyline points={points} fill="none" stroke={colors.primary} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" opacity={showVehicle ? 0.35 : 1}/>
        {showVehicle && p > 0 ? <Polyline points={donePoints} fill="none" stroke={colors.primary} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/> : null}
        {!showVehicle && [[150, 96], [258, 196], [96, 168]].map(([x, y], i) => (
          <Circle key={i} cx={x} cy={y} r="5.5" fill={colors.primary} stroke="#fff" strokeWidth="2.5"/>
        ))}
        <Circle cx="70" cy="226" r="14" fill={colors.pickupGreen} stroke="#fff" strokeWidth="2.5"/>
        <Path d="M70 232v-12m-4.5 4.5L70 220l4.5 4.5" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
        <SvgText x="70" y="203" textAnchor="middle" fontSize="12.5" fontWeight="800" fill={colors.ink2} stroke="#F2F0E9" strokeWidth="2.5">{pickupLabel}</SvgText>
        <Circle cx="288" cy="96" r="14" fill={colors.red} stroke="#fff" strokeWidth="2.5"/>
        <Path d="M288 90v12m4.5-4.5L288 102l-4.5-4.5" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
        <SvgText x="288" y="73" textAnchor="middle" fontSize="12.5" fontWeight="800" fill={colors.ink2} stroke="#F2F0E9" strokeWidth="2.5">{dropLabel}</SvgText>
        {showVehicle && (
          <G>
            <Circle cx={tx} cy={ty} r="19" fill="#fff" stroke={colors.primary} strokeWidth="2.5"/>
            <G transform={`translate(${tx - 13} ${ty - 10}) scale(0.33)`}>
              <Rect x="4" y="13" width="42" height="29" rx="4" fill="#fff" stroke="#C9D9F8" strokeWidth="2"/>
              <Rect x="4" y="13" width="42" height="9" fill={colors.primary}/>
              <Path d="M46 42V20a4 4 0 0 1 4-4h7l9.5 11A6.5 6.5 0 0 1 68 33v9Z" fill="#fff" stroke="#C9D9F8" strokeWidth="2"/>
              <Circle cx="18" cy="46" r="7" fill="#16233A"/><Circle cx="57" cy="46" r="7" fill="#16233A"/>
            </G>
          </G>
        )}
      </Svg>
    </View>
  );
}

const cardShadow = { shadowColor: "#101828", shadowOpacity: 0.06, shadowRadius: 14, shadowOffset: { width: 0, height: 2 }, elevation: 2 } as const;
export const shadows = { cardShadow };
const styles = StyleSheet.create({
  toast: { position: "absolute", bottom: 104, alignSelf: "center", backgroundColor: colors.navy, borderRadius: 10, paddingHorizontal: 18, paddingVertical: 12, maxWidth: "88%", shadowColor: colors.navy, shadowOpacity: 0.3, shadowRadius: 30, shadowOffset: { width: 0, height: 14 }, elevation: 8, zIndex: 50 },
  toastText: { color: "#fff", fontSize: 13.5, textAlign: "center" },
  logo: { backgroundColor: colors.deepNavy, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  cta: { backgroundColor: colors.primary, borderRadius: 14, padding: 16, alignItems: "center", shadowColor: colors.primary, shadowOpacity: 0.25, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 5 },
  ctaText: { color: "#fff", fontSize: 16.5 },
  ghost: { backgroundColor: "#fff", borderWidth: 1.5, borderColor: colors.borderStrong, borderRadius: 10, padding: 14, alignItems: "center" },
  ghostText: { color: colors.body, fontSize: 15 },
  card: { backgroundColor: "#fff", borderRadius: 18, padding: 16, ...cardShadow },
  label: { fontSize: 15, color: colors.ink, marginTop: 20, marginHorizontal: 2, marginBottom: 10 },
  chip: { backgroundColor: "#fff", borderWidth: 1.5, borderColor: colors.borderStrong, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 },
  chipOn: { borderColor: colors.legacyBlue, backgroundColor: colors.tint },
  chipText: { fontSize: 14, color: colors.body },
  chipSub: { fontSize: 11, color: colors.faint, marginTop: 1 },
  head: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "#fff", paddingHorizontal: 18, paddingTop: 12, paddingBottom: 14 },
  backBtn: { width: 34, height: 34, alignItems: "center", justifyContent: "center", marginLeft: -6 },
  headTitle: { fontSize: 20, color: colors.ink, letterSpacing: -0.2, lineHeight: 24 },
  headSub: { fontSize: 12.5, color: colors.muted2, marginTop: 1 },
  dots: { flexDirection: "row", gap: 5, alignItems: "center" },
  dotStep: { width: 7, height: 7, borderRadius: 99, backgroundColor: colors.borderStrong },
  dotStepOn: { width: 18, backgroundColor: colors.legacyBlue },
  nav: { flexDirection: "row", backgroundColor: "#fff", paddingHorizontal: 8, paddingTop: 8, paddingBottom: 10, shadowColor: "#101828", shadowOpacity: 0.06, shadowRadius: 20, shadowOffset: { width: 0, height: -4 }, elevation: 8 },
  navItem: { flex: 1, alignItems: "center", gap: 3, position: "relative" },
  navBar: { position: "absolute", top: -8, width: 34, height: 3, borderBottomLeftRadius: 4, borderBottomRightRadius: 4, backgroundColor: colors.primary },
  navLabel: { fontSize: 11, color: colors.muted },
  plate: { alignSelf: "flex-start", backgroundColor: colors.plateBg, borderWidth: 1.5, borderColor: colors.plateBorder, borderRadius: 7, paddingHorizontal: 9, paddingVertical: 3, marginTop: 5 },
  plateText: { fontSize: 13, letterSpacing: 1, color: colors.plateText },
  pinA: { width: 13, height: 13, borderRadius: 7, backgroundColor: colors.green, borderWidth: 4, borderColor: colors.greenTint },
  pinB: { width: 13, height: 13, borderRadius: 4, backgroundColor: colors.rose, borderWidth: 4, borderColor: colors.roseTint },
  railDash: { width: 2, flex: 1, minHeight: 22, borderLeftWidth: 2, borderStyle: "dashed", borderColor: "#B9C8DE", marginVertical: 4 },
  routeSmall: { fontSize: 11.5, color: colors.faint },
  routeName: { fontSize: 16, color: colors.ink, marginTop: 1 },
  billRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 7 },
  billTotal: { borderTopWidth: 1.5, borderStyle: "dashed", borderColor: colors.borderStrong, marginTop: 6, paddingTop: 12 },
  billLabel: { fontSize: 14, color: colors.body2 },
  billValue: { fontSize: 14, color: colors.body2 },
  billLabelBold: { fontSize: 16.5, color: colors.ink },
  billValueBold: { fontSize: 20, color: colors.navy },
  menu: { backgroundColor: "#fff", borderRadius: 18, overflow: "hidden", ...cardShadow },
  menuItem: { flexDirection: "row", alignItems: "center", gap: 13, paddingHorizontal: 16, paddingVertical: 15 },
  menuDivider: { borderTopWidth: 1, borderTopColor: colors.divider },
  menuIcon: { width: 38, height: 38, borderRadius: 10, backgroundColor: colors.tint, alignItems: "center", justifyContent: "center" },
  menuTitle: { fontSize: 15, color: colors.ink2 },
  menuSub: { fontSize: 12, color: colors.faint, marginTop: 1 },
  menuRight: { fontSize: 14, color: colors.ink },
  langToggle: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 2, paddingVertical: 6 },
  langBadge: { width: 24, height: 24, borderRadius: 7, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  langBadgeText: { color: "#fff", fontSize: 13 },
  langToggleText: { color: colors.primary, fontSize: 15 },
});
