import React from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { POLICY_TEXT, colors, type PolicyKind } from "@vahanax/shared";
import { GhostButton, useF, useLang, useT } from "./ui";

/** Privacy / Terms / Refund page (shared text, app language). */
export function PolicyModal({ kind, onClose }: { kind: PolicyKind | null; onClose: () => void }) {
  const tr = useT(); const f = useF(); const { lang } = useLang();
  const policy = kind ? POLICY_TEXT[lang][kind] : null;
  return (
    <Modal visible={Boolean(kind)} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.grip} />
          <Text style={[styles.title, f(800)]}>{policy?.title}</Text>
          <ScrollView style={{ maxHeight: 460 }} showsVerticalScrollIndicator={false}>
            <Text style={[styles.body, f(600)]}>{policy?.body}</Text>
          </ScrollView>
          <View style={{ marginTop: 14 }}>
            <GhostButton label={tr("done")} onPress={onClose} />
          </View>
        </Pressable>
      </Pressable>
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
  title: { fontSize: 18.5, color: colors.ink, marginBottom: 10 },
  body: { fontSize: 14.5, lineHeight: 22, color: colors.body },
});
