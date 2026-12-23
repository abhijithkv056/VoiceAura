import { useCallback, useEffect, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import {
  formatCurrency,
  formatDuration,
  formatPhone,
  type DashboardSummary,
} from "@voiceaura/shared";
import { useAuth } from "@/context/AuthContext";
import { COLORS } from "@/theme";

export default function HomeScreen() {
  const router = useRouter();
  const { api, business, wsConnected, activeCallBanner, lastEvent, refreshProfile } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api.getDashboardSummary();
      setSummary(data);
    } catch {
      // keep previous state on transient network error
    }
  }, [api]);

  useEffect(() => {
    load();
  }, [load, lastEvent]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([load(), refreshProfile()]);
    setRefreshing(false);
  };

  async function toggleAi(val: boolean) {
    try {
      await api.updateBusiness({ ai_enabled: val });
      await refreshProfile();
    } catch {
      // ignore
    }
  }

  async function toggleAfterHours(val: boolean) {
    try {
      await api.updateBusiness({ after_hours_only: val });
      await refreshProfile();
    } catch {
      // ignore
    }
  }

  const currency = summary?.currency || business?.currency || "INR";

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {/* Header status */}
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.bizName}>{business?.name || "VoiceAura Clinic"}</Text>
          <Text style={styles.bizMeta}>
            {business?.city || "Bengaluru"} · {business?.region || "IN"} ·{" "}
            {summary?.runtime_mode?.llm_mode?.toUpperCase() || "SIMULATOR"}
          </Text>
        </View>
        <View
          style={[
            styles.wsPill,
            { backgroundColor: wsConnected ? COLORS.emeraldSoft : "#F1F5F9" },
          ]}
        >
          <View
            style={[
              styles.wsDot,
              { backgroundColor: wsConnected ? COLORS.emerald : COLORS.muted },
            ]}
          />
          <Text
            style={[
              styles.wsText,
              { color: wsConnected ? COLORS.emerald : COLORS.muted },
            ]}
          >
            {wsConnected ? "Live" : "Offline"}
          </Text>
        </View>
      </View>

      {/* Live Active Call Banner */}
      {activeCallBanner && (
        <Pressable
          style={styles.liveBanner}
          onPress={() => router.push(`/call/${activeCallBanner.id}`)}
        >
          <Ionicons name="radio" size={20} color="#67E8F9" />
          <View style={{ flex: 1 }}>
            <Text style={styles.liveBannerTitle}>Active Inbound Call</Text>
            <Text style={styles.liveBannerSub}>
              {activeCallBanner.caller} · {activeCallBanner.lang.toUpperCase()}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#CBD5E1" />
        </Pressable>
      )}

      {/* Primary Action */}
      <Pressable
        style={styles.testBtn}
        onPress={() => router.push("/test-call")}
      >
        <Ionicons name="mic" size={18} color="#FFF" />
        <Text style={styles.testBtnText}>Test-Drive AI Receptionist</Text>
      </Pressable>

      {/* KPI Grid */}
      <View style={styles.grid}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Total Calls</Text>
          <Text style={styles.kpiValue}>{summary?.total_calls ?? 0}</Text>
          <Text style={styles.kpiSub}>{summary?.today_calls ?? 0} today</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Bookings</Text>
          <Text style={[styles.kpiValue, { color: COLORS.emerald }]}>
            {summary?.total_confirmed_bookings ?? 0}
          </Text>
          <Text style={styles.kpiSub}>{summary?.today_bookings ?? 0} created today</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Revenue Captured</Text>
          <Text style={[styles.kpiValue, { color: COLORS.primary }]}>
            {formatCurrency(summary?.revenue_captured ?? 0, currency)}
          </Text>
          <Text style={styles.kpiSub}>Avg {summary?.avg_latency_ms ?? 0}ms</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Escalations</Text>
          <Text style={[styles.kpiValue, { color: COLORS.rose }]}>
            {summary?.escalated_calls ?? 0}
          </Text>
          <Text style={styles.kpiSub}>Needs callback</Text>
        </View>
      </View>

      {/* Quick Receptionist Controls */}
      <View style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Receptionist Controls</Text>
        <View style={styles.toggleRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.toggleLabel}>AI Receptionist Active</Text>
            <Text style={styles.toggleSub}>Answer inbound Plivo calls automatically</Text>
          </View>
          <Switch
            value={business?.ai_enabled ?? true}
            onValueChange={toggleAi}
            trackColor={{ true: COLORS.emerald }}
          />
        </View>
        <View style={[styles.toggleRow, { borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 12, marginTop: 12 }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.toggleLabel}>After-Hours Only</Text>
            <Text style={styles.toggleSub}>Only intercept calls outside business hours</Text>
          </View>
          <Switch
            value={business?.after_hours_only ?? false}
            onValueChange={toggleAfterHours}
            trackColor={{ true: COLORS.primary }}
          />
        </View>
      </View>

      {/* Recent Activity */}
      <View style={styles.sectionCard}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>Recent Calls</Text>
          <Pressable onPress={() => router.push("/(tabs)/calls")}>
            <Text style={styles.linkText}>See all</Text>
          </Pressable>
        </View>
        {(summary?.recent_calls || []).slice(0, 4).map((c) => (
          <Pressable
            key={c.id}
            style={styles.callRow}
            onPress={() => router.push(`/call/${c.id}`)}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.callName}>
                {c.caller_name || formatPhone(c.caller_phone_e164)}
              </Text>
              <Text style={styles.callSub} numberOfLines={1}>
                {c.summary || "Inbound call"}
              </Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text
                style={[
                  styles.badge,
                  c.outcome === "booked"
                    ? { backgroundColor: COLORS.emeraldSoft, color: COLORS.emerald }
                    : c.outcome === "escalated"
                    ? { backgroundColor: COLORS.roseSoft, color: COLORS.rose }
                    : { backgroundColor: "#F1F5F9", color: COLORS.muted },
                ]}
              >
                {c.outcome}
              </Text>
              <Text style={styles.durText}>{formatDuration(c.duration_seconds)}</Text>
            </View>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: "row", alignItems: "center", marginBottom: 14, gap: 10 },
  bizName: { fontSize: 20, fontWeight: "800", color: COLORS.ink },
  bizMeta: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  wsPill: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99 },
  wsDot: { width: 7, height: 7, borderRadius: 99 },
  wsText: { fontSize: 11, fontWeight: "700" },
  liveBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.ink,
    padding: 14,
    borderRadius: 16,
    marginBottom: 12,
  },
  liveBannerTitle: { color: "#67E8F9", fontSize: 11, fontWeight: "700", textTransform: "uppercase" },
  liveBannerSub: { color: "#FFF", fontSize: 14, fontWeight: "600", marginTop: 2 },
  testBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 14,
  },
  testBtnText: { color: "#FFF", fontSize: 14, fontWeight: "700" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 14 },
  kpiCard: {
    width: "48.3%",
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  kpiLabel: { fontSize: 11, fontWeight: "600", color: COLORS.muted },
  kpiValue: { fontSize: 22, fontWeight: "800", color: COLORS.ink, marginTop: 6 },
  kpiSub: { fontSize: 11, color: COLORS.muted, marginTop: 2 },
  sectionCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  sectionTitle: { fontSize: 15, fontWeight: "700", color: COLORS.ink, marginBottom: 8 },
  linkText: { fontSize: 12, fontWeight: "600", color: COLORS.primary },
  toggleRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  toggleLabel: { fontSize: 14, fontWeight: "600", color: COLORS.ink },
  toggleSub: { fontSize: 11, color: COLORS.muted, marginTop: 2 },
  callRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 11,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },
  callName: { fontSize: 14, fontWeight: "600", color: COLORS.ink },
  callSub: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  badge: {
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
    overflow: "hidden",
  },
  durText: { fontSize: 11, color: COLORS.muted, marginTop: 3 },
});
