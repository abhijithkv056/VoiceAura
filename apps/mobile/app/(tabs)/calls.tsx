import { useCallback, useEffect, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { formatDuration, formatPhone, type CallRecord } from "@voiceaura/shared";
import { useAuth } from "@/context/AuthContext";
import { COLORS } from "@/theme";

const FILTERS = ["all", "booked", "inquiry", "escalated"] as const;

export default function CallsScreen() {
  const router = useRouter();
  const { api, lastEvent } = useAuth();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [search, setSearch] = useState("");
  const [calls, setCalls] = useState<CallRecord[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api.listCalls({ outcome: filter, search });
      setCalls(data);
    } catch {
      // ignore
    }
  }, [api, filter, search]);

  useEffect(() => {
    load();
  }, [load, lastEvent]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <View style={styles.controls}>
        <TextInput
          style={styles.search}
          value={search}
          onChangeText={setSearch}
          placeholder="Search caller name, phone, or summary..."
          placeholderTextColor={COLORS.muted}
        />
        <View style={styles.chips}>
          {FILTERS.map((f) => (
            <Pressable
              key={f}
              onPress={() => setFilter(f)}
              style={[styles.chip, filter === f && styles.chipActive]}
            >
              <Text style={[styles.chipText, filter === f && styles.chipTextActive]}>
                {f}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <FlatList
        data={calls}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ padding: 16, gap: 10 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          <Text style={styles.empty}>No calls match this filter yet.</Text>
        }
        renderItem={({ item }) => (
          <Pressable
            style={styles.card}
            onPress={() => router.push(`/call/${item.id}`)}
          >
            <View style={styles.rowBetween}>
              <Text style={styles.name}>
                {item.caller_name || formatPhone(item.caller_phone_e164)}
              </Text>
              <Text
                style={[
                  styles.badge,
                  item.outcome === "booked"
                    ? { backgroundColor: COLORS.emeraldSoft, color: COLORS.emerald }
                    : item.outcome === "escalated"
                    ? { backgroundColor: COLORS.roseSoft, color: COLORS.rose }
                    : { backgroundColor: "#F1F5F9", color: COLORS.muted },
                ]}
              >
                {item.outcome}
              </Text>
            </View>
            <Text style={styles.meta}>
              {item.language_detected.toUpperCase()} · {item.source} · {formatDuration(item.duration_seconds)}
              {item.avg_latency_ms ? ` · ${item.avg_latency_ms}ms` : ""}
            </Text>
            <Text style={styles.summary} numberOfLines={2}>
              {item.summary || "No summary yet."}
            </Text>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  controls: { backgroundColor: COLORS.card, padding: 14, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  search: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    backgroundColor: COLORS.bg,
    color: COLORS.ink,
  },
  chips: { flexDirection: "row", gap: 8, marginTop: 10 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: "#F1F5F9",
  },
  chipActive: { backgroundColor: COLORS.ink },
  chipText: { fontSize: 12, fontWeight: "600", color: COLORS.muted, textTransform: "capitalize" },
  chipTextActive: { color: "#FFF" },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  name: { fontSize: 15, fontWeight: "700", color: COLORS.ink },
  meta: { fontSize: 11, color: COLORS.muted, marginTop: 3 },
  summary: { fontSize: 13, color: "#334155", marginTop: 6, lineHeight: 18 },
  badge: {
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
    overflow: "hidden",
  },
  empty: { textAlign: "center", color: COLORS.muted, marginTop: 40, fontSize: 14 },
});
