import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import Svg, { Circle, Path, Polyline, Rect } from "react-native-svg";
import { colors } from "@vahanax/shared";
import { Icon, IndiaFlag, LanguageToggleButton, PrimaryButton, Wordmark, useF, useT, useToast } from "../components/ui";
import { mockApi } from "../services/mockApi";

function useKeyboardOpen(scrollRef: React.RefObject<React.ElementRef<typeof ScrollView> | null>) {
  const [open, setOpen] = useState(false); const [kbHeight, setKbHeight] = useState(0);
  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const show = Keyboard.addListener(showEvent, (e) => {
      setOpen(true); setKbHeight(e.endCoordinates?.height ?? 0);
    });
    const hide = Keyboard.addListener(hideEvent, () => { setOpen(false); setKbHeight(0); });
    return () => { show.remove(); hide.remove(); };
  }, [scrollRef]);
  return { open, kbHeight };
}
function AuthShell({ children, bg }: { children: (keyboardOpen: boolean) => React.ReactNode; bg: string }) {
  const scrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const { open: keyboardOpen, kbHeight } = useKeyboardOpen(scrollRef);
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: bg }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
        showsVerticalScrollIndicator={false} bounces={false}>
        <Pressable style={{ flex: 1 }} onPress={Keyboard.dismiss}>{children(keyboardOpen)}</Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ---------- Splash / flash (animated: pin drops, vehicles pop around, letters rise) ----------
const SPLASH_MS = 2600;
function SplashBubble({ anim, style, icon, color }: { anim: Animated.Value; style: object; icon: "truck" | "package" | "wheat" | "fish"; color: string }) {
  return (
    <Animated.View style={[styles.splashBubble, style, {
      opacity: anim,
      transform: [
        { scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) },
        { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [26, 0] }) },
      ],
    }]}>
      <Icon name={icon} size={30} color={color} strokeWidth={2.1} />
    </Animated.View>
  );
}
export function SplashScreen({ onDone }: { onDone: () => void; appLabel?: string }) {
  const tr = useT(); const f = useF();
  const bar = useRef(new Animated.Value(0)).current;
  const pin = useRef(new Animated.Value(0)).current;
  const ring = useRef(new Animated.Value(0)).current;
  const bubbles = useRef([0, 1, 2, 3].map(() => new Animated.Value(0))).current;
  const letters = useRef("VAHANAX".split("").map(() => new Animated.Value(0))).current;
  const tag = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const anims: Animated.CompositeAnimation[] = [
      Animated.timing(bar, { toValue: 1, duration: SPLASH_MS, easing: Easing.linear, useNativeDriver: false }),
      Animated.spring(pin, { toValue: 1, friction: 5.5, tension: 90, useNativeDriver: true }),
      Animated.loop(Animated.sequence([
        Animated.timing(ring, { toValue: 1, duration: 900, delay: 450, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(ring, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])),
      ...bubbles.map((b, i) => Animated.spring(b, { toValue: 1, delay: 380 + i * 130, friction: 6, tension: 110, useNativeDriver: true })),
      ...letters.map((l, i) => Animated.timing(l, { toValue: 1, duration: 420, delay: 820 + i * 65, easing: Easing.bezier(0.2, 1.4, 0.4, 1), useNativeDriver: true })),
      Animated.timing(tag, { toValue: 1, duration: 500, delay: 1450, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ];
    anims.forEach(a => a.start());
    const id = setTimeout(onDone, SPLASH_MS);
    return () => { clearTimeout(id); anims.forEach(a => a.stop()); };
  }, [onDone, bar, pin, ring, bubbles, letters, tag]);
  return (
    <Pressable style={styles.splash} onPress={onDone}>
      <Svg width="100%" height="100%" viewBox="0 0 360 720" preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
        <Path d="M0 120 H360M0 300 H360M0 480 H360M0 640 H360M70 0 V720M180 0 V720M290 0 V720" stroke="#FFFFFF" strokeWidth="10" opacity="0.06"/>
        <Path d="M0 210 H360M0 390 H360M125 0 V720M235 0 V720" stroke="#FFFFFF" strokeWidth="4" opacity="0.05"/>
      </Svg>
      <View style={styles.splashStage}>
        <Animated.View style={[styles.splashRing, {
          opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] }),
          transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1.5] }) }],
        }]} />
        <SplashBubble anim={bubbles[0]} icon="truck" color="#FFFFFF" style={{ left: 6, top: 26 }} />
        <SplashBubble anim={bubbles[1]} icon="package" color={colors.amber} style={{ right: 2, top: 58 }} />
        <SplashBubble anim={bubbles[2]} icon="wheat" color={colors.amber} style={{ left: 16, bottom: 34 }} />
        <SplashBubble anim={bubbles[3]} icon="fish" color={colors.sky} style={{ right: 14, bottom: 18 }} />
        <Animated.View style={{
          opacity: pin,
          transform: [
            { translateY: pin.interpolate({ inputRange: [0, 1], outputRange: [-110, 0] }) },
            { scale: pin.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }) },
          ],
        }}>
          <Svg width={104} height={132} viewBox="0 0 104 132">
            <Path d="M52 128C52 128 8 82 8 46a44 44 0 1 1 88 0c0 36-44 82-44 82Z" fill="#FFFFFF"/>
            <Circle cx="52" cy="46" r="21" fill={colors.deepNavy}/>
            <Circle cx="52" cy="46" r="10" fill={colors.orange}/>
          </Svg>
        </Animated.View>
      </View>
      <View style={styles.splashWord}>
        {"VAHANAX".split("").map((ch, i) => (
          <Animated.Text key={i} style={[styles.splashLetter, f(800), ch === "X" && { color: colors.orange }, {
            opacity: letters[i],
            transform: [{ translateY: letters[i].interpolate({ inputRange: [0, 1], outputRange: [26, 0] }) }],
          }]}>{ch}</Animated.Text>
        ))}
      </View>
      <Animated.Text style={[styles.splashTag, f(700), {
        opacity: tag,
        transform: [{ translateY: tag.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }],
      }]}>{tr("tagline")}</Animated.Text>
      <View style={styles.splashBottom}>
        <View style={styles.loadTrack}>
          <Animated.View style={[styles.loadBar, { width: bar.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }) }]} />
        </View>
        <Text style={[styles.splashPlace, f(700)]}>{tr("splashPlace")}</Text>
      </View>
    </Pressable>
  );
}

// ---------- Login ----------
function LoginMapPattern() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 380 520" preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
      <Rect x="0" y="0" width="380" height="520" fill={colors.loginBg}/>
      <Path d="M0 90 H380M0 200 H380M0 320 H380M0 440 H380M75 0 V520M170 0 V520M268 0 V520M340 0 V520" stroke="#FFFFFF" strokeWidth="9" opacity="0.75"/>
      <Path d="M0 145 H380M0 260 H380M122 0 V520M220 0 V520" stroke="#FFFFFF" strokeWidth="4" opacity="0.6"/>
      <Polyline points="52,430 52,330 150,330 150,250 248,250 248,160 296,160" fill="none" stroke={colors.sky} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/>
      <Circle cx="52" cy="436" r="15" fill={colors.sky}/><Circle cx="52" cy="436" r="6.5" fill="#fff"/>
      <Circle cx="302" cy="160" r="15" fill={colors.sky}/><Circle cx="302" cy="160" r="6.5" fill="#fff"/>
    </Svg>
  );
}
export function LoginScreen({ onOtpSent, driver }: { onOtpSent: (phone: string) => void; driver?: boolean }) {
  const tr = useT(); const f = useF(); const toast = useToast();
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (busy) return;
    const digits = phone.replace(/\D/g, "");
    if (!/^[6-9]\d{9}$/.test(digits)) { setError(tr("invalidPhone")); return; }
    setBusy(true); setError("");
    try {
      await mockApi.sendOtp(digits);
    } catch (e) {
      // Real (Supabase) mode only: SMS send failed. Mock mode never throws.
      setError(e instanceof Error ? e.message : tr("invalidPhone"));
      return;
    } finally {
      setBusy(false);
    }
    if (mockApi.mode === "mock") toast(`OTP: 123456`);
    onOtpSent(digits);
  };
  return (
    <AuthShell bg="#fff">
      {(keyboardOpen) => (
        <View style={{ flex: 1 }}>
          <View style={[styles.loginBrand, keyboardOpen && { paddingTop: 10, opacity: 0, height: 0, overflow: "hidden" }]}>
            <Wordmark size={34} />
            <Text style={[styles.loginTag, f(700)]}>{tr("tagline")}</Text>
          </View>
          <View style={{ flex: 1, minHeight: keyboardOpen ? 8 : 24 }} />
          <View style={styles.sheet}>
            <View style={styles.sheetHead}>
              <Text style={[styles.h2, f(800)]}>{tr("letsStart")}</Text>
              <LanguageToggleButton />
            </View>
            <Text style={[styles.loginSub, f(600)]}>{driver ? tr("loginSubDriver") : tr("loginSub")}</Text>
            <View style={styles.phoneRow}>
              <View style={styles.cc}><IndiaFlag /><Text style={[styles.ccText, f(800)]}>+91</Text></View>
              <TextInput style={[styles.phoneInput, f(700)]} keyboardType="phone-pad" maxLength={11} value={phone}
                returnKeyType="done" onSubmitEditing={submit} autoComplete="tel" textContentType="telephoneNumber"
                onChangeText={v => { const d = v.replace(/\D/g, "").slice(0, 10); setPhone(d.length > 5 ? `${d.slice(0, 5)} ${d.slice(5)}` : d); }}
                placeholder={tr("phonePlaceholder")} placeholderTextColor={colors.placeholder} />
            </View>
            {error ? <Text style={[styles.error, f(600)]}>{error}</Text> : null}
            <View style={{ marginTop: 18 }}><PrimaryButton label={tr("sendOtp")} onPress={submit} disabled={busy} /></View>
            {mockApi.mode === "mock" ? <Text style={[styles.demoHint, f(600)]}>{tr("protoDemo")}</Text> : null}
          </View>
        </View>
      )}
    </AuthShell>
  );
}

// ---------- OTP ----------
export function OtpScreen({ phone, onVerified, onBack }: { phone: string; onVerified: () => void; onBack: () => void }) {
  const tr = useT(); const f = useF(); const toast = useToast();
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  // Resend cooldown so repeated taps cannot burn SMS/OTP attempts.
  const [cooldown, setCooldown] = useState(30);
  const refs = useRef<(React.ElementRef<typeof TextInput> | null)[]>([]);
  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown(c => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);
  const resend = async () => {
    if (busy || resending || cooldown > 0) return;
    setResending(true); setError("");
    try {
      await mockApi.sendOtp(phone);
      setCooldown(30);
      toast(tr("otpResent"));
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("actionFailedToast"));
    } finally {
      setResending(false);
    }
  };
  const setDigit = (i: number, v: string) => {
    const clean = v.replace(/\D/g, "");
    if (clean.length > 1) { // paste / autofill
      const next = Array(6).fill("").map((_, j) => clean[j] ?? "");
      setDigits(next);
      refs.current[Math.min(5, clean.length)]?.focus();
      return;
    }
    const next = [...digits]; next[i] = clean; setDigits(next);
    if (clean && i < 5) refs.current[i + 1]?.focus();
  };
  const verify = async () => {
    if (busy) return;
    if (digits.join("").length !== 6) { setError(tr("invalidOtp")); return; }
    setBusy(true); setError("");
    try {
      await mockApi.verifyOtp(phone, digits.join(""));
    } catch (e) {
      // Real (Supabase) mode only: wrong/expired OTP. Mock mode never throws.
      setError(e instanceof Error ? e.message : tr("invalidOtp"));
      return;
    } finally {
      setBusy(false);
    }
    onVerified();
  };
  const pretty = phone.length === 10 ? `${phone.slice(0, 5)} ${phone.slice(5)}` : phone;
  return (
    <AuthShell bg="#fff">
      {() => (
        <View style={styles.otpPage}>
          <Text style={[styles.otpTitle, f(800)]}>{tr("otpTitle")}</Text>
          <View style={styles.sentRow}>
            <Text style={[styles.sentText, f(600)]}>{tr("otpSentTo")}</Text>
            <IndiaFlag />
            <Text style={[styles.sentNumber, f(700)]}>{pretty}</Text>
            <Text style={[styles.changeLink, f(800)]} onPress={onBack}>{tr("change")}</Text>
          </View>
          <View style={styles.otpRow}>
            {digits.map((d, i) => (
              <TextInput key={i} ref={r => { refs.current[i] = r; }}
                style={[styles.otpBox, i === 0 && styles.otpFirst, f(800)]} value={d}
                onChangeText={v => setDigit(i, v)} keyboardType="number-pad" maxLength={6}
                textContentType="oneTimeCode" autoComplete="sms-otp" placeholder="0" placeholderTextColor={colors.placeholder} />
            ))}
          </View>
          <Text style={[styles.otpHint, f(600)]}>{tr("otpEnterHint")}</Text>
          {mockApi.mode === "mock" ? <Text style={[styles.otpHint, f(600)]}>{tr("demoOtpHint")}</Text> : null}
          {error ? <Text style={[styles.error, f(600)]}>{error}</Text> : null}
          <Text style={[styles.resendLabel, f(800)]}>{tr("resendOtp")}</Text>
          <View style={styles.resendRow}>
            <Pressable disabled={busy || resending || cooldown > 0}
              style={[styles.resend, { borderColor: colors.primary }, (busy || resending || cooldown > 0) && { opacity: 0.45 }]}
              onPress={resend}>
              <Icon name="chat" size={18} color={colors.primary} />
              <Text style={[styles.resendText, f(800), { color: colors.primary }]}>
                {cooldown > 0 ? tr("otpResendIn", { s: cooldown }) : "SMS"}
              </Text>
            </Pressable>
          </View>
          <View style={{ flex: 1, minHeight: 26 }} />
          <PrimaryButton label={tr("verify")} onPress={verify} disabled={busy} />
        </View>
      )}
    </AuthShell>
  );
}

// ---------- Profile setup (first login, name missing) / edit ----------
export function ProfileSetupScreen({ phone, initialName, onDone, onBack }:
  { phone?: string; initialName?: string; onDone: () => void; onBack?: () => void }) {
  const tr = useT(); const f = useF(); const toast = useToast();
  const [name, setName] = useState(initialName ?? "");
  const [phoneText, setPhoneText] = useState((phone ?? "").replace(/^\+91/, ""));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (initialName) return;
    mockApi.profile().then(p => {
      if (p.name) setName(p.name);
      if (p.phone) setPhoneText(p.phone.replace(/^\+91/, ""));
    }).catch(() => undefined);
  }, [initialName]);
  const save = async () => {
    if (busy) return;
    if (!name.trim()) { setError(tr("nameRequired")); return; }
    const digits = phoneText.replace(/\D/g, "");
    if (digits && !/^[6-9]\d{9}$/.test(digits)) { setError(tr("invalidPhone")); return; }
    setBusy(true); setError("");
    try {
      await mockApi.saveProfile({ name: name.trim(), phone: digits || undefined });
      toast(tr("profileSavedToast"));
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("actionFailedToast"));
    } finally { setBusy(false); }
  };
  return (
    <AuthShell bg="#fff">
      {() => (
        <View style={styles.otpPage}>
          {onBack ? <Text style={[styles.changeLink, f(800), { marginBottom: 14 }]} onPress={onBack}>‹ {tr("profile")}</Text> : null}
          <Text style={[styles.otpTitle, f(800)]}>{tr("profileSetupTitle")}</Text>
          <Text style={[styles.loginSub, f(600)]}>{tr("profileSetupSub")}</Text>
          <Text style={[styles.fieldLabel, f(800)]}>{tr("yourName")}</Text>
          <TextInput style={[styles.fieldInput, f(700)]} value={name} onChangeText={setName}
            placeholder={tr("yourName")} placeholderTextColor={colors.placeholder}
            autoCapitalize="words" returnKeyType="next" />
          <Text style={[styles.fieldLabel, f(800)]}>{tr("phoneNumber")}</Text>
          <View style={styles.phoneRow}>
            <View style={styles.cc}><IndiaFlag /><Text style={[styles.ccText, f(800)]}>+91</Text></View>
            <TextInput style={[styles.phoneInput, f(700)]} keyboardType="phone-pad" maxLength={11} value={phoneText}
              returnKeyType="done" onSubmitEditing={save}
              onChangeText={v => { const d = v.replace(/\D/g, "").slice(0, 10); setPhoneText(d.length > 5 ? `${d.slice(0, 5)} ${d.slice(5)}` : d); }}
              placeholder={tr("phonePlaceholder")} placeholderTextColor={colors.placeholder} />
          </View>
          {error ? <Text style={[styles.error, f(600)]}>{error}</Text> : null}
          <View style={{ flex: 1, minHeight: 26 }} />
          <PrimaryButton label={tr("saveAndContinue")} onPress={save} disabled={busy} />
        </View>
      )}
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  splash: { flex: 1, backgroundColor: colors.deepNavy, alignItems: "center", paddingHorizontal: 28, paddingTop: 36, paddingBottom: 30 },
  splashStage: { width: 280, height: 280, marginTop: 64, alignItems: "center", justifyContent: "center" },
  splashBubble: { position: "absolute", width: 62, height: 62, borderRadius: 31, backgroundColor: "rgba(255,255,255,0.13)", borderWidth: 1.5, borderColor: "rgba(255,255,255,0.28)", alignItems: "center", justifyContent: "center" },
  splashRing: { position: "absolute", bottom: 52, width: 92, height: 26, borderRadius: 46, borderWidth: 3, borderColor: colors.orange },
  splashWord: { flexDirection: "row", marginTop: 30 },
  splashLetter: { fontSize: 40, letterSpacing: 5, color: "#FFFFFF", lineHeight: 44 },
  splashTag: { color: "#BCD2F7", fontSize: 15.5, marginTop: 13 },
  splashBottom: { marginTop: "auto", paddingTop: 44, alignItems: "center", gap: 15 },
  loadTrack: { width: 136, height: 4, borderRadius: 99, backgroundColor: "rgba(255,255,255,0.22)", overflow: "hidden" },
  loadBar: { height: 4, borderRadius: 99, backgroundColor: colors.orange },
  splashPlace: { color: "#8FB0E3", fontSize: 12.5, letterSpacing: 1, textTransform: "uppercase" },
  loginBrand: { alignItems: "center", paddingTop: 26 },
  loginTag: { color: colors.body, fontSize: 15, marginTop: 8 },
  sheet: { backgroundColor: "#fff", borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 22, paddingTop: 24, paddingBottom: 22, shadowColor: colors.navy, shadowOpacity: 0.14, shadowRadius: 34, shadowOffset: { width: 0, height: -10 }, elevation: 10 },
  sheetHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  h2: { fontSize: 26, color: colors.ink, letterSpacing: -0.5 },
  loginSub: { color: colors.muted, fontSize: 14.5, lineHeight: 22, marginTop: 8, marginBottom: 18 },
  phoneRow: { flexDirection: "row", gap: 10 },
  cc: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.inputFill, borderRadius: 14, paddingHorizontal: 14, minHeight: 56 },
  ccText: { fontSize: 16, color: colors.ink },
  phoneInput: { flex: 1, minWidth: 0, backgroundColor: colors.inputFill, borderRadius: 14, paddingHorizontal: 16, minHeight: 56, fontSize: 18, letterSpacing: 1, color: colors.ink },
  error: { color: colors.red, marginTop: 10, fontSize: 13.5 },
  demoHint: { textAlign: "center", color: colors.muted2, fontSize: 13, marginTop: 14 },
  otpPage: { flex: 1, backgroundColor: "#fff", paddingHorizontal: 18, paddingTop: 30, paddingBottom: 24 },
  otpTitle: { fontSize: 27, color: colors.ink, letterSpacing: -0.5 },
  sentRow: { flexDirection: "row", alignItems: "center", gap: 7, flexWrap: "wrap", marginTop: 10, marginBottom: 22 },
  sentText: { color: colors.muted, fontSize: 15 },
  sentNumber: { color: colors.body, fontSize: 15 },
  changeLink: { color: colors.primary, fontSize: 15 },
  otpRow: { flexDirection: "row", gap: 8 },
  otpBox: { flex: 1, minWidth: 0, height: 58, backgroundColor: colors.inputFill, borderRadius: 14, borderWidth: 1.5, borderColor: "transparent", textAlign: "center", fontSize: 24, color: colors.ink, padding: 0 },
  otpFirst: { borderColor: colors.primary, backgroundColor: "#fff" },
  waitRow: { flexDirection: "row", alignItems: "center", gap: 9, marginTop: 16 },
  spinner: { width: 16, height: 16, borderRadius: 8, borderWidth: 2.5, borderColor: "#C9D9F8", borderTopColor: colors.primary },
  otpHint: { color: colors.muted2, fontSize: 13.5, marginTop: 12 },
  resendLabel: { color: colors.muted, fontSize: 12, letterSpacing: 1, marginTop: 34, marginBottom: 12 },
  resendRow: { flexDirection: "row", gap: 12, flexWrap: "wrap" },
  resend: { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 22, paddingVertical: 13, backgroundColor: "#fff" },
  resendText: { fontSize: 15 },
  fieldLabel: { fontSize: 13, color: colors.muted, marginTop: 16, marginBottom: 8 },
  fieldInput: { backgroundColor: colors.inputFill, borderRadius: 14, paddingHorizontal: 16, minHeight: 56, fontSize: 17, color: colors.ink },
});
