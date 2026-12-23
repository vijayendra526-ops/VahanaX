import React, { useState } from "react";
import {
  Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable,
  StyleSheet, Text, TextInput, View,
} from "react-native";
import { colors } from "@vahanax/shared";
import { GhostButton, PrimaryButton, useF, useT, useToast } from "./ui";
import { api } from "../services/mockApi";

/**
 * Help/Support form (subject + message). Real mode inserts into
 * support_tickets, which the admin website lists; mock mode just shows
 * the sent toast so the demo flow stays intact.
 */
export function SupportTicketModal({ visible, title, onClose }:
  { visible: boolean; title: string; onClose: () => void }) {
  const tr = useT(); const f = useF(); const toast = useToast();
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  const close = () => { if (!sending) { Keyboard.dismiss(); onClose(); } };
  const send = async () => {
    if (!subject.trim() || !message.trim()) { toast(tr("supportRequired")); return; }
    setSending(true);
    try {
      await api.createSupportTicket({ subject, message });
      setSubject(""); setMessage("");
      Keyboard.dismiss(); onClose();
      toast(tr("supportSentToast"));
    } catch {
      toast(tr("supportFailed"));
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Pressable style={styles.scrim} onPress={close}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.grip} />
            <Text style={[styles.title, f(800)]}>{title}</Text>
            <Text style={[styles.sub, f(600)]}>{tr("supportFormSub")}</Text>
            <Text style={[styles.label, f(800)]}>{tr("supportSubject")}</Text>
            <TextInput
              style={[styles.input, f(700)]}
              value={subject} onChangeText={setSubject}
              placeholder={tr("supportSubjectPlaceholder")}
              placeholderTextColor={colors.placeholder}
              maxLength={120} returnKeyType="next" />
            <Text style={[styles.label, f(800)]}>{tr("supportMessage")}</Text>
            <TextInput
              style={[styles.input, styles.messageInput, f(600)]}
              value={message} onChangeText={setMessage}
              placeholder={tr("supportMessagePlaceholder")}
              placeholderTextColor={colors.placeholder}
              maxLength={1000} multiline textAlignVertical="top" />
            <View style={{ marginTop: 18 }}>
              <PrimaryButton
                label={sending ? tr("supportSending") : tr("supportSend")}
                disabled={sending} onPress={() => void send()} />
            </View>
            <View style={{ marginTop: 10 }}>
              <GhostButton label={tr("cancel")} onPress={close} />
            </View>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: "rgba(10,26,54,0.5)", justifyContent: "flex-end" },
  sheet: {
    backgroundColor: colors.scrollBg, borderTopLeftRadius: 18, borderTopRightRadius: 18,
    paddingHorizontal: 18, paddingTop: 12, paddingBottom: 24,
  },
  grip: {
    width: 42, height: 5, borderRadius: 99, backgroundColor: colors.borderStrong,
    alignSelf: "center", marginBottom: 14,
  },
  title: { fontSize: 18.5, color: colors.ink },
  sub: { fontSize: 13.5, lineHeight: 20, color: colors.muted, marginTop: 4, marginBottom: 6 },
  label: { fontSize: 13.5, color: colors.ink, marginTop: 12, marginBottom: 7 },
  input: {
    backgroundColor: "#fff", borderWidth: 1.5, borderColor: colors.border,
    borderRadius: 14, paddingHorizontal: 16, minHeight: 54, fontSize: 15.5, color: colors.ink,
  },
  messageInput: { minHeight: 110, paddingTop: 14, paddingBottom: 14, lineHeight: 22 },
});
