import { useCallback, useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { formatDuration, formatPhone, type CallRecord } from "@voiceaura/shared";
import { useAuth } from "@/context/AuthContext";
import { COLORS } from "@/theme";

export default function CallDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api } = useAuth();
  const [call, setCall] = useState<CallRecord | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const data = await api.getCall(Number(id));
      setCall(data);
    } catch {
      // ignore
    }
  }, [api, id]);

  useEffect(() => {
    load();
  }, [load]);

  if (!call) {
    return (
      <View style={styles.center}>
        <Text style={{ color: COLORS.muted }}>Loading call details...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}
    >
      <View style={styles.card}>
        <Text style={styles.title}>{call.caller_name || formatPhone(call.caller_phone_e164)}</Text>
        <Text style={styles.meta}>
          {formatPhone(call.caller_phone_e164)} · {call.language_detected.toUpperCase()} ·{" "}
          {formatDuration(call.duration_seconds)}
        </Text>
        <Text style={styles.summary}>{call.summary}</Text>

        <View style={styles.actions}>
          <Pressable
            style={styles.callBtn}
            onPress={() => Linking.openURL(`tel:${call.caller_phone_e164}`)}
          >
            <Ionicons name="call" size={16} color="#FFF" />
            <Text style={styles.callBtnText}>Call Back</Text>
          </Pressable>
          {!call.followed_up && (
            <Pressable
              style={styles.followBtn}
              onPress={async () => {
                await api.markCallFollowedUp(call.id);
                load();
              }}
            >
              <Text style={styles.followBtnText}>Mark Followed Up</Text>
            </Pressable>
          )}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Transcript</Text>
        {(call.transcripts || []).map((t) => (
          <View
            key={t.id}
            style={[
              styles.bubble,
              t.speaker === "caller" ? styles.callerBubble : styles.agentBubble,
            ]}
          >
            <Text
              style={[
                styles.bubbleText,
                t.speaker === "caller" && { color: "#FFF" },
              ]}
            >
              {t.text}
            </Text>
          </View>
        ))}
      </View>

      {(call.tool_invocations || []).length > 0 && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>AI Tool Calls</Text>
          {(call.tool_invocations || []).map((inv) => (
            <View key={inv.id} style={styles.toolRow}>
              <Text style={styles.toolName}>⚡ {inv.tool_name}()</Text>
              <Text style={styles.toolDur}>{inv.duration_ms}ms</Text>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: COLORS.bg },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  title: { fontSize: 18, fontWeight: "800", color: COLORS.ink },
  meta: { fontSize: 12, color: COLORS.muted, marginTop: 4 },
  summary: { fontSize: 13, color: "#334155", marginTop: 10, lineHeight: 19 },
  actions: { flexDirection: "row", gap: 10, marginTop: 14 },
  callBtn: {
    flex: 1,
    backgroundColor: COLORS.ink,
    borderRadius: 12,
    paddingVertical: 11,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  callBtnText: { color: "#FFF", fontWeight: "700", fontSize: 13 },
  followBtn: {
    flex: 1,
    backgroundColor: COLORS.emeraldSoft,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  followBtnText: { color: COLORS.emerald, fontWeight: "700", fontSize: 13 },
  sectionTitle: { fontSize: 14, fontWeight: "700", color: COLORS.ink, marginBottom: 10 },
  bubble: { borderRadius: 14, padding: 11, marginBottom: 8, maxWidth: "88%" },
  callerBubble: { backgroundColor: COLORS.primary, alignSelf: "flex-end" },
  agentBubble: { backgroundColor: "#F1F5F9", alignSelf: "flex-start" },
  bubbleText: { fontSize: 13, color: COLORS.ink, lineHeight: 18 },
  toolRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 8,
    paddingHorizontal: 10,
    backgroundColor: COLORS.cyanSoft,
    borderRadius: 10,
    marginBottom: 6,
  },
  toolName: { fontSize: 12, fontWeight: "700", color: "#0E7490" },
  toolDur: { fontSize: 11, color: "#0E7490" },
});
