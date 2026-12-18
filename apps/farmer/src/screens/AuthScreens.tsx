import React, { useEffect, useRef, useState } from "react";
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { colors, radius, spacing } from "@vahanax/shared";
import { LanguageToggle, Logo, PrimaryButton, useT } from "../components/ui";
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

export function SplashScreen({ onDone, appLabel }: { onDone: () => void; appLabel: string }) {
  useEffect(() => { const id = setTimeout(onDone, 2800); return () => clearTimeout(id); }, [onDone]);
  const tr = useT();
  return (
    <Pressable style={styles.splash} onPress={onDone}>
      <Logo size={104} />
      <Text style={styles.brand}>VAHANA<Text style={{ color: colors.orange }}>X</Text></Text>
      <Text style={styles.splashTag}>{tr("tagline")}</Text>
      <Text style={styles.splashApp}>{appLabel}</Text>
      <View style={styles.route}><View style={styles.dot} /><View style={styles.routeLine} /><View style={[styles.dot,{backgroundColor:colors.orange}]} /></View>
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
        <Logo size={keyboardOpen ? 44 : 64} />
        <Text style={styles.loginBrand}>VAHANA<Text style={{color:colors.orange}}>X</Text></Text>
        <Text style={styles.muted}>{tr("tagline")}</Text>
      </View>
      <View style={styles.sheet}>
        <View style={styles.rowBetween}><Text style={styles.h1}>{tr("letsStart")}</Text><LanguageToggle /></View>
        <Text style={styles.muted}>{tr("loginSub")}</Text>
        <View style={styles.phoneRow}>
          <View style={styles.cc}><Text style={styles.ccText}>🇮🇳 +91</Text></View>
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
        <Text style={styles.muted}>{tr("otpSentTo")} 🇮🇳 {phone}  <Text style={styles.link} onPress={onBack}>{tr("change")}</Text></Text>
        <View style={styles.otpRow}>
          {digits.map((d,i)=>(
            <TextInput key={i} ref={r=>{refs.current[i]=r;}} style={[styles.otpBox, i===0 && styles.otpActive]} value={d}
              onChangeText={v=>setDigit(i,v)} keyboardType="number-pad" maxLength={1} textContentType="oneTimeCode" autoComplete="sms-otp" placeholder="0" placeholderTextColor="#B6C2D9" />
          ))}
        </View>
        <Text style={styles.muted}>◌ {tr("waitingOtp")}</Text>
        <Text style={styles.demo}>{tr("demoOtpHint")}</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Text style={styles.resendLabel}>{tr("resendOtp")}</Text>
        <View style={styles.row}>
          <Pressable style={[styles.resend,{borderColor:"#16A34A"}]} onPress={()=>mockApi.sendOtp(phone)}><Text style={{color:"#15803D",fontWeight:"700"}}>WhatsApp</Text></Pressable>
          <Pressable style={[styles.resend,{borderColor:colors.primary}]} onPress={()=>mockApi.sendOtp(phone)}><Text style={{color:colors.primary,fontWeight:"700"}}>SMS</Text></Pressable>
        </View>
        <PrimaryButton label={tr("verify")} onPress={verify} />
      </View>
      )}
    </AuthShell>
  );
}
const styles = StyleSheet.create({
  splash:{flex:1,backgroundColor:colors.navy,alignItems:"center",justifyContent:"center",gap:14},
  brand:{color:"#fff",fontSize:40,fontWeight:"800",letterSpacing:2}, splashTag:{color:"#C7D8F5",fontSize:17}, splashApp:{color:"#8FB0E8",fontSize:14},
  route:{flexDirection:"row",alignItems:"center",marginTop:24}, dot:{width:12,height:12,borderRadius:6,backgroundColor:"#38BDF8"},
  routeLine:{width:150,height:3,backgroundColor:"#38BDF8",opacity:0.7},
  page:{flex:1,backgroundColor:colors.sky},
  scrollContent:{flexGrow:1},
  fill:{flex:1},
  loginTop:{alignItems:"center",paddingTop:72,gap:8},
  loginTopCompact:{paddingTop:20,gap:4},
  loginBrand:{fontSize:32,fontWeight:"800",color:colors.navy,letterSpacing:1},
  sheet:{marginTop:"auto",backgroundColor:"#fff",borderTopLeftRadius:28,borderTopRightRadius:28,padding:spacing.lg,gap:14},
  sheetTop:{marginTop:64,backgroundColor:"#fff",borderRadius:28,marginHorizontal:0,padding:spacing.lg,gap:14,flex:1},
  sheetTopCompact:{marginTop:16},
  h1:{fontSize:27,fontWeight:"800",color:colors.ink}, muted:{color:colors.muted,fontSize:15}, link:{color:colors.primary,fontWeight:"700"},
  rowBetween:{flexDirection:"row",justifyContent:"space-between",alignItems:"center"}, row:{flexDirection:"row",gap:12},
  phoneRow:{flexDirection:"row",gap:10}, cc:{backgroundColor:colors.background,borderRadius:radius.md,paddingHorizontal:14,justifyContent:"center"},
  ccText:{fontSize:17,fontWeight:"700",color:colors.ink},
  phoneInput:{flex:1,backgroundColor:colors.background,borderRadius:radius.md,paddingHorizontal:16,paddingVertical:16,fontSize:19,color:colors.ink},
  error:{color:colors.red}, otpRow:{flexDirection:"row",gap:8,width:"100%"},
  otpBox:{flex:1,minWidth:0,aspectRatio:0.82,backgroundColor:colors.background,borderRadius:radius.md,borderWidth:1,borderColor:colors.border,textAlign:"center",fontSize:24,fontWeight:"700",color:colors.ink,padding:0},
  otpActive:{borderColor:colors.primary,borderWidth:2}, demo:{color:colors.muted,fontSize:13},
  resendLabel:{color:colors.muted,fontWeight:"700",fontSize:13,marginTop:8},
  resend:{borderWidth:1.5,borderRadius:radius.md,paddingHorizontal:18,paddingVertical:12},
});
