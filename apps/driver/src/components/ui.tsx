import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, radius, spacing, t, type Language, type StringKey } from "@vahanax/shared";

export const LangContext = React.createContext<{ lang: Language; setLang: (l: Language) => void }>({ lang: "te", setLang: () => {} });
export function useLang() { return React.useContext(LangContext); }
export function useT() { const { lang } = useLang(); return (k: StringKey, v?: Record<string,string|number>) => t(lang, k, v); }

export function Logo({ size = 72 }: { size?: number }) {
  // Navy rounded square, road-shaped white V, orange X, green leaf (drawn, no image asset needed)
  return (
    <View style={[styles.logo, { width: size, height: size, borderRadius: size * 0.24 }]}>
      <Text style={{ color: "#fff", fontSize: size * 0.52, fontWeight: "800" }}>V<Text style={{ color: colors.orange }}>X</Text></Text>
      <View style={[styles.leaf, { width: size*0.2, height: size*0.12, top: size*0.1, right: size*0.12 }]} />
    </View>
  );
}
export function PrimaryButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable disabled={disabled} onPress={onPress} style={[styles.primary, disabled && styles.disabled]}><Text style={styles.primaryText}>{label}</Text></Pressable>;
}
export function Card({ children, style }: any) { return <View style={[styles.card, style]}>{children}</View>; }
export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  return <Pressable onPress={onPress} style={[styles.chip, selected && styles.chipOn]}><Text style={[styles.chipText, selected && styles.chipTextOn]}>{label}</Text></Pressable>;
}
export function LanguageToggle() {
  const { lang, setLang } = useLang(); const tr = useT();
  return (
    <View style={styles.langRow}>
      {(["te","en"] as Language[]).map(l => (
        <Pressable key={l} onPress={() => setLang(l)} style={[styles.langBtn, lang===l && styles.langOn]}>
          <Text style={[styles.langText, lang===l && styles.langTextOn]}>{l==="te" ? tr("telugu") : tr("english")}</Text>
        </Pressable>
      ))}
    </View>
  );
}
export function ScreenTitle({ title, onBack }: { title: string; onBack?: () => void }) {
  return <View style={styles.titleRow}>{onBack ? <Pressable onPress={onBack}><Text style={styles.back}>←</Text></Pressable> : null}<Text style={styles.title}>{title}</Text></View>;
}
export function VehicleGlyph({ type, size = 54 }: { type: string; size?: number }) {
  const glyph = type === "tractor_trolley" ? "🚜" : type === "goods_auto" ? "🛺" : "🚚";
  return <View style={[styles.glyph, { width: size, height: size }]}><Text style={{ fontSize: size*0.55 }}>{glyph}</Text></View>;
}
const styles = StyleSheet.create({
  logo:{backgroundColor:colors.navy,alignItems:"center",justifyContent:"center"},
  leaf:{position:"absolute",backgroundColor:"#22C55E",borderTopLeftRadius:999,borderBottomRightRadius:999,transform:[{rotate:"-25deg"}]},
  primary:{backgroundColor:colors.primary,borderRadius:radius.md,paddingVertical:16,alignItems:"center"},
  disabled:{opacity:0.45}, primaryText:{color:"#fff",fontSize:17,fontWeight:"700"},
  card:{backgroundColor:colors.surface,borderRadius:radius.lg,padding:spacing.md,borderWidth:1,borderColor:colors.border},
  chip:{borderWidth:1,borderColor:colors.border,borderRadius:radius.pill,paddingHorizontal:14,paddingVertical:9,backgroundColor:"#fff"},
  chipOn:{backgroundColor:colors.sky,borderColor:colors.primary}, chipText:{color:colors.ink,fontSize:15}, chipTextOn:{color:colors.primaryDark,fontWeight:"700"},
  langRow:{flexDirection:"row",gap:8}, langBtn:{paddingHorizontal:12,paddingVertical:7,borderRadius:radius.pill,borderWidth:1,borderColor:colors.border},
  langOn:{backgroundColor:colors.primary,borderColor:colors.primary}, langText:{color:colors.primary,fontWeight:"600"}, langTextOn:{color:"#fff"},
  titleRow:{flexDirection:"row",alignItems:"center",gap:12,paddingVertical:8}, back:{fontSize:24,color:colors.ink}, title:{fontSize:22,fontWeight:"800",color:colors.ink},
  glyph:{backgroundColor:colors.sky,borderRadius:radius.md,alignItems:"center",justifyContent:"center"},
});
