import { useCallback, useEffect, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import {
  formatCurrency,
  formatDateTime,
  formatPhone,
  type Appointment,
} from "@voiceaura/shared";
import { useAuth } from "@/context/AuthContext";
import { COLORS } from "@/theme";

export default function CalendarScreen() {
  const router = useRouter();
  const { api, business, lastEvent } = useAuth();
  const [bookings, setBookings] = useState<Appointment[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api.listBookings();
      setBookings(data);
    } catch {
      // ignore
    }
  }, [api]);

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
      <FlatList
        data={bookings}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ padding: 16, gap: 10 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          <Text style={styles.empty}>No appointments yet. Run a live test call to book one!</Text>
        }
        renderItem={({ item }) => (
          <Pressable
            style={styles.card}
            onPress={() => router.push(`/booking/${item.id}`)}
          >
            <View style={styles.rowBetween}>
              <Text style={styles.code}>{item.booking_code}</Text>
              <Text
                style={[
                  styles.badge,
                  item.status === "cancelled"
                    ? { backgroundColor: COLORS.roseSoft, color: COLORS.rose }
                    : { backgroundColor: COLORS.emeraldSoft, color: COLORS.emerald },
                ]}
              >
                {item.status}
              </Text>
            </View>
            <Text style={styles.customer}>{item.customer_name}</Text>
            <Text style={styles.service}>
              {item.service_name} · {formatCurrency(item.price_amount, item.currency)}
            </Text>
            <View style={styles.footerRow}>
              <Text style={styles.time}>
                {formatDateTime(item.start_time, business?.timezone || "Asia/Kolkata")}
              </Text>
              <Text style={styles.phone}>{formatPhone(item.customer_phone_e164)}</Text>
            </View>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  code: { fontSize: 12, fontWeight: "800", color: COLORS.primary },
  badge: {
    fontSize: 10,
    fontWeight: "700",
    textTransform: "uppercase",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
    overflow: "hidden",
  },
  customer: { fontSize: 16, fontWeight: "700", color: COLORS.ink, marginTop: 6 },
  service: { fontSize: 13, color: "#334155", marginTop: 2 },
  footerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },
  time: { fontSize: 12, fontWeight: "600", color: COLORS.ink },
  phone: { fontSize: 12, color: COLORS.muted },
  empty: { textAlign: "center", color: COLORS.muted, marginTop: 40, fontSize: 14 },
});
