import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { colors, radius, spacing } from "@vahanax/shared";
import { Icon, LanguageToggle, Logo, PrimaryButton, useT } from "../components/ui";
import { mockApi } from "../services/mockApi";

// Keeps the form above the keyboard: shrinks the header area and scrolls the
// sheet into view when the keyboard opens (iPhone numeric pad covered the
// whole bottom sheet before this).
function useKeyboardOpen(scrollRef: React.RefObject<React.ElementRef<typeof ScrollView> | null>) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const show = Keyboard.addListener(showEvent, () => {
      setOpen(true);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 60);
    });
    const hide = Keyboard.addListener(hideEvent, () => setOpen(false));
    return () => { show.remove(); hide.remove(); };
  }, [scrollRef]);
  return open;
}

function AuthShell({ children }: { children: (keyboardOpen: boolean) => React.ReactNode }) {
  const scrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const keyboardOpen = useKeyboardOpen(scrollRef);
  return (
    <KeyboardAvoidingView
      style={styles.page}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={0}
    >
      <ScrollView
        ref={scrollRef}
        style={styles.page}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <Pressable style={styles.fill} onPress={Keyboard.dismiss}>
          {children(keyboardOpen)}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function IndiaFlag() {
  return (
    <Svg width={26} height={18} viewBox="0 0 26 18">
      <Rect x="0" y="0" width="26" height="6" fill="#F97316"/><Rect x="0" y="6" width="26" height="6" fill="#fff"/>
      <Rect x="0" y="12" width="26" height="6" fill="#159947"/><Circle cx="13" cy="9" r="2.4" fill="none" stroke="#0B57D0" strokeWidth="1.1"/>
    </Svg>
  );
}
function MapPattern() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 400 420" preserveAspectRatio="xMidYMid slice" style={{position:"absolute",top:0,left:0,right:0,bottom:0}}>
      <Rect x="0" y="0" width="400" height="420" fill="#DCECFB"/>
      <Path d="M0 70 H400M0 150 H400M0 240 H400M0 330 H400M70 0 V420M160 0 V420M255 0 V420M340 0 V420" stroke="#FFFFFF" strokeWidth="10" opacity="0.65"/>
      <Path d="M-20 390 C90 300 150 350 235 255 S360 120 420 90" fill="none" stroke="#7CC4F5" strokeWidth="5" strokeLinecap="round"/>
      <Circle cx="62" cy="342" r="12" fill="#7CC4F5"/><Circle cx="62" cy="342" r="5" fill="#fff"/>
      <Circle cx="338" cy="112" r="12" fill="#7CC4F5"/><Circle cx="338" cy="112" r="5" fill="#fff"/>
    </Svg>
  );
}

export function SplashScreen({ onDone, appLabel }: { onDone: () => void; appLabel: string }) {
  const bar = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(bar, { toValue: 1, duration: 2600, useNativeDriver: false }).start();
    const id = setTimeout(onDone, 2800); return () => clearTimeout(id);
  }, [onDone, bar]);
  const tr = useT();
  return (
    <Pressable style={styles.splash} onPress={onDone}>
      <Logo size={122} />
      <Text style={styles.brand}>VAHANA<Text style={{ color: colors.orange }}>X</Text></Text>
      <Text style={styles.splashTag}>{tr("tagline")}</Text>
      <Text style={styles.splashApp}>{appLabel}</Text>
      <View style={styles.route}><View style={styles.dot} /><View style={styles.routeLine} /><View style={[styles.dot,{backgroundColor:colors.orange}]} /></View>
      <View style={styles.loadTrack}><Animated.View style={[styles.loadBar,{width:bar.interpolate({inputRange:[0,1],outputRange:["0%","100%"]})}]} /></View>
    </Pressable>
  );
}

export function LoginScreen({ onOtpSent }: { onOtpSent: (phone: string) => void }) {
  const tr = useT(); const [phone, setPhone] = useState(""); const [error, setError] = useState("");
  const submit = async () => {
    if (!/^[6-9]\d{9}$/.test(phone)) { setError(tr("invalidPhone")); return; }
    await mockApi.sendOtp(phone); onOtpSent(phone);
  };
  return (
    <AuthShell>
      {(keyboardOpen) => (
      <>
      <View style={[styles.loginTop, keyboardOpen && styles.loginTopCompact]}>
        <MapPattern />
        <Logo size={keyboardOpen ? 44 : 72} />
        <Text style={styles.loginBrand}>VAHANA<Text style={{color:colors.orange}}>X</Text></Text>
        <Text style={styles.muted}>{tr("tagline")}</Text>
      </View>
      <View style={styles.sheet}>
        <View style={styles.sheetHead}><Text style={styles.h1}>{tr("letsStart")}</Text><LanguageToggle compact /></View>
        <Text style={styles.muted}>{tr("loginSub")}</Text>
        <View style={styles.phoneRow}>
          <View style={styles.cc}><IndiaFlag /><Text style={styles.ccText}>+91</Text></View>
          <TextInput style={styles.phoneInput} keyboardType="phone-pad" maxLength={10} value={phone} returnKeyType="done" onSubmitEditing={submit} autoComplete="tel" textContentType="telephoneNumber"
            onChangeText={v => setPhone(v.replace(/\D/g,""))} placeholder={tr("phonePlaceholder")} placeholderTextColor={colors.muted} />
        </View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <PrimaryButton label={tr("sendOtp")} onPress={submit} />
      </View>
      </>
      )}
    </AuthShell>
  );
}

export function OtpScreen({ phone, onVerified, onBack }: { phone: string; onVerified: () => void; onBack: () => void }) {
  const tr = useT(); const [digits, setDigits] = useState<string[]>(Array(6).fill("")); const [error,setError]=useState("");
  const refs = useRef<(React.ElementRef<typeof TextInput>|null)[]>([]);
  const setDigit = (i:number, v:string) => {
    const d = v.replace(/\D/g,"").slice(-1); const next=[...digits]; next[i]=d; setDigits(next);
    if (d && i<5) refs.current[i+1]?.focus();
  };
  const verify = async () => {
    if (digits.join("").length !== 6) { setError(tr("invalidOtp")); return; }
    await mockApi.verifyOtp(phone, digits.join("")); onVerified();
  };
  return (
    <AuthShell>
      {(keyboardOpen) => (
      <View style={[styles.sheetTop, keyboardOpen && styles.sheetTopCompact]}>
        <Text style={styles.h1}>{tr("otpTitle")}</Text>
        <Text style={styles.muted}>{tr("otpSentTo")} +91 {phone}  <Text style={styles.link} onPress={onBack}>{tr("change")}</Text></Text>
        <View style={styles.otpRow}>
          {digits.map((d,i)=>(
            <TextInput key={i} ref={r=>{refs.current[i]=r;}} style={[styles.otpBox, i===0 && styles.otpActive]} value={d}
              onChangeText={v=>setDigit(i,v)} keyboardType="number-pad" maxLength={1} textContentType="oneTimeCode" autoComplete="sms-otp" placeholder="0" placeholderTextColor="#B6C2D9" />
          ))}
        </View>
        <View style={styles.waitRow}><ActivityIndicator size="small" color={colors.primary} /><Text style={styles.muted}>{tr("waitingOtp")}</Text></View>
        <Text style={styles.demo}>{tr("demoOtpHint")}</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Text style={styles.resendLabel}>{tr("resendOtp")}</Text>
        <View style={styles.row}>
          <Pressable style={[styles.resend,{borderColor:"#16A34A"}]} onPress={()=>mockApi.sendOtp(phone)}><Icon name="message" size={18} color="#15803D" /><Text style={{color:"#15803D",fontWeight:"700"}}>WhatsApp</Text></Pressable>
          <Pressable style={[styles.resend,{borderColor:colors.primary}]} onPress={()=>mockApi.sendOtp(phone)}><Icon name="message" size={18} color={colors.primary} /><Text style={{color:colors.primary,fontWeight:"700"}}>SMS</Text></Pressable>
        </View>
        <PrimaryButton label={tr("verify")} onPress={verify} />
      </View>
      )}
    </AuthShell>
  );
}
const styles = StyleSheet.create({
  splash:{flex:1,backgroundColor:colors.splash,alignItems:"center",justifyContent:"center",gap:14},
  brand:{color:"#fff",fontSize:37,fontWeight:"800",letterSpacing:2}, splashTag:{color:"#C7D8F5",fontSize:15.5}, splashApp:{color:"#8FB0E8",fontSize:14},
  route:{flexDirection:"row",alignItems:"center",marginTop:24}, dot:{width:12,height:12,borderRadius:6,backgroundColor:"#38BDF8"},
  routeLine:{width:150,height:3,backgroundColor:"#38BDF8",opacity:0.7},
  page:{flex:1,backgroundColor:"#DCECFB"},
  scrollContent:{flexGrow:1},
  fill:{flex:1},
  loginTop:{alignItems:"center",paddingTop:64,gap:8,paddingBottom:28,overflow:"hidden"},
  loginTopCompact:{paddingTop:20,gap:4},
  loginBrand:{fontSize:34,fontWeight:"800",color:colors.navy,letterSpacing:1},
  sheet:{marginTop:"auto",backgroundColor:"#fff",borderTopLeftRadius:26,borderTopRightRadius:26,padding:spacing.lg,gap:14,shadowColor:"#0A2A6B",shadowOpacity:0.10,shadowRadius:18,shadowOffset:{width:0,height:-4},elevation:6},
  sheetTop:{marginTop:56,backgroundColor:"#fff",borderRadius:26,marginHorizontal:0,padding:spacing.lg,gap:14,flex:1},
  sheetTopCompact:{marginTop:16},
  h1:{fontSize:26,fontWeight:"800",color:colors.ink}, muted:{color:colors.muted,fontSize:15}, link:{color:colors.primary,fontWeight:"700"},
  rowBetween:{flexDirection:"row",justifyContent:"space-between",alignItems:"center"}, row:{flexDirection:"row",gap:12},
  sheetHead:{gap:10}, waitRow:{flexDirection:"row",alignItems:"center",gap:8},
  loadTrack:{width:136,height:5,borderRadius:3,backgroundColor:"rgba(255,255,255,0.22)",overflow:"hidden",marginTop:10},
  loadBar:{height:5,borderRadius:3,backgroundColor:colors.orange},
  phoneRow:{flexDirection:"row",gap:10}, cc:{flexDirection:"row",alignItems:"center",gap:8,backgroundColor:colors.background,borderRadius:14,paddingHorizontal:14,height:56,justifyContent:"center"},
  ccText:{fontSize:17,fontWeight:"700",color:colors.ink},
  phoneInput:{flex:1,backgroundColor:colors.background,borderRadius:14,paddingHorizontal:16,height:56,fontSize:18,color:colors.ink},
  error:{color:colors.red}, otpRow:{flexDirection:"row",gap:8,width:"100%"},
  otpBox:{flex:1,minWidth:0,height:58,backgroundColor:colors.background,borderRadius:14,borderWidth:1,borderColor:colors.border,textAlign:"center",fontSize:24,fontWeight:"700",color:colors.ink,padding:0},
  otpActive:{borderColor:colors.primary,borderWidth:2}, demo:{color:colors.muted,fontSize:13},
  resendLabel:{color:colors.muted,fontWeight:"700",fontSize:13,marginTop:8},
  resend:{flexDirection:"row",alignItems:"center",gap:8,borderWidth:1.5,borderRadius:14,paddingHorizontal:18,paddingVertical:12,backgroundColor:"#fff"},
});
