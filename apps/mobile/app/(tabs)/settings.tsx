import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import type { AgentConfig, IntegrationsStatus } from "@voiceaura/shared";
import { useAuth } from "@/context/AuthContext";
import { COLORS } from "@/theme";

export default function SettingsScreen() {
  const { api, business, logout, refreshProfile } = useAuth();
  const [config, setConfig] = useState<AgentConfig | null>(null);
  const [status, setStatus] = useState<IntegrationsStatus | null>(null);

  const load = useCallback(async () => {
    try {
      const [details, intStatus] = await Promise.all([
        api.getBusinessDetails(),
        api.getIntegrationsStatus(),
      ]);
      setConfig(details.agent_config);
      setStatus(intStatus);
    } catch {
      // ignore
    }
  }, [api]);

  useEffect(() => {
    load();
  }, [load]);

  async function applyTemplate(tpl: "clinic" | "salon" | "auto_service") {
    try {
      await api.applyTemplate(tpl);
      await Promise.all([refreshProfile(), load()]);
      Alert.alert("Template Applied", `Switched demo business to ${tpl.replace("_", " ")}.`);
    } catch (e: any) {
      Alert.alert("Error", e?.message || "Failed to apply template");
    }
  }

  async function toggleDisclosure(val: boolean) {
    try {
      const updated = await api.updateAgentConfig({ recording_disclosure_enabled: val });
      setConfig(updated);
    } catch {
      // ignore
    }
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 36 }}
    >
      <View style={styles.card}>
        <Text style={styles.title}>Business Profile</Text>
        <Text style={styles.value}>{business?.name}</Text>
        <Text style={styles.sub}>{business?.address}</Text>
        <Text style={styles.sub}>
          Region: {business?.region} · Currency: {business?.currency} · {business?.timezone}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>Switch Vertical Template</Text>
        <Text style={styles.sub}>Showcase VoiceAura across India & US high-call-volume businesses</Text>
        <View style={styles.tplRow}>
          <Pressable style={styles.tplBtn} onPress={() => applyTemplate("clinic")}>
            <Text style={styles.tplText}>Clinic (IN)</Text>
          </Pressable>
          <Pressable style={styles.tplBtn} onPress={() => applyTemplate("salon")}>
            <Text style={styles.tplText}>Salon (IN)</Text>
          </Pressable>
          <Pressable style={styles.tplBtn} onPress={() => applyTemplate("auto_service")}>
            <Text style={styles.tplText}>Auto (US)</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>AI Voice & Compliance</Text>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Call Recording Disclosure</Text>
            <Text style={styles.sub}>DPDP Act 2023 & US consent prompt</Text>
          </View>
          <Switch
            value={config?.recording_disclosure_enabled ?? true}
            onValueChange={toggleDisclosure}
            trackColor={{ true: COLORS.emerald }}
          />
        </View>
        <Text style={[styles.sub, { marginTop: 10 }]}>
          Assistant: {config?.assistant_name || "Aria"} · Languages: {config?.supported_languages || "en-IN,hi-IN,hinglish"}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>Provider & Telephony Status</Text>
        <View style={styles.statusRow}>
          <Text style={styles.label}>LLM Engine</Text>
          <Text style={styles.statusVal}>{status?.llm_provider?.toUpperCase() || "SIMULATOR"}</Text>
        </View>
        <View style={styles.statusRow}>
          <Text style={styles.label}>Gemini API Key</Text>
          <Text style={styles.statusVal}>{status?.gemini_configured ? "Configured" : "Not set"}</Text>
        </View>
        <View style={styles.statusRow}>
          <Text style={styles.label}>Sarvam AI (IN Speech)</Text>
          <Text style={styles.statusVal}>{status?.sarvam_configured ? "Configured" : "Optional"}</Text>
        </View>
        <View style={styles.statusRow}>
          <Text style={styles.label}>Plivo Inbound Voice</Text>
          <Text style={styles.statusVal}>{status?.plivo_configured ? "Connected" : "Ready (Sandbox)"}</Text>
        </View>
        <View style={styles.statusRow}>
          <Text style={styles.label}>Calendar .ics Feed</Text>
          <Text style={styles.statusVal}>Active</Text>
        </View>
      </View>

      <Pressable style={styles.logoutBtn} onPress={logout}>
        <Text style={styles.logoutText}>Sign Out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  title: { fontSize: 15, fontWeight: "700", color: COLORS.ink, marginBottom: 8 },
  value: { fontSize: 15, fontWeight: "600", color: COLORS.ink },
  sub: { fontSize: 12, color: COLORS.muted, marginTop: 3 },
  label: { fontSize: 13, fontWeight: "600", color: COLORS.ink },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  tplRow: { flexDirection: "row", gap: 8, marginTop: 12 },
  tplBtn: {
    flex: 1,
    backgroundColor: COLORS.primarySoft,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  tplText: { fontSize: 12, fontWeight: "700", color: COLORS.primary },
  statusRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 7,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },
  statusVal: { fontSize: 12, fontWeight: "700", color: COLORS.emerald },
  logoutBtn: {
    backgroundColor: COLORS.roseSoft,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: "center",
  },
  logoutText: { fontSize: 14, fontWeight: "700", color: COLORS.rose },
});
