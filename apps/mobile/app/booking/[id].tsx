import { useCallback, useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import * as Calendar from "expo-calendar";
import {
  formatCurrency,
  formatDateTime,
  formatPhone,
  type Appointment,
} from "@voiceaura/shared";
import { useAuth } from "@/context/AuthContext";
import { COLORS } from "@/theme";

export default function BookingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { api, business } = useAuth();
  const [booking, setBooking] = useState<Appointment | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const data = await api.getBooking(Number(id));
      setBooking(data);
    } catch {
      // ignore
    }
  }, [api, id]);

  useEffect(() => {
    load();
  }, [load]);

  async function addToPhoneCalendar() {
    if (!booking) return;
    try {
      const { status } = await Calendar.requestCalendarPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission Needed", "Allow calendar access to save this appointment.");
        return;
      }
      const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
      const target = calendars.find((c) => c.allowsModifications) || calendars[0];
      if (!target) {
        Alert.alert("No Calendar", "No writable calendar found on this device.");
        return;
      }
      await Calendar.createEventAsync(target.id, {
        title: `${booking.service_name} — ${booking.customer_name} (${booking.booking_code})`,
        startDate: new Date(booking.start_time),
        endDate: new Date(booking.end_time),
        location: business?.address || "",
        notes: `Phone: ${booking.customer_phone_e164}\n${booking.notes || ""}`,
      });
      Alert.alert("Saved", "Appointment added to your phone calendar.");
    } catch (e: any) {
      Alert.alert("Error", e?.message || "Could not add event to calendar.");
    }
  }

  async function handleCancel() {
    if (!booking) return;
    Alert.alert("Cancel Booking", `Cancel ${booking.booking_code}?`, [
      { text: "Keep", style: "cancel" },
      {
        text: "Cancel Booking",
        style: "destructive",
        onPress: async () => {
          await api.cancelBooking(booking.id, "Cancelled from owner mobile app");
          load();
        },
      },
    ]);
  }

  if (!booking) {
    return (
      <View style={styles.center}>
        <Text style={{ color: COLORS.muted }}>Loading booking...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      contentContainerStyle={{ padding: 16, gap: 12 }}
    >
      <View style={styles.card}>
        <Text style={styles.code}>{booking.booking_code}</Text>
        <Text style={styles.customer}>{booking.customer_name}</Text>
        <Text style={styles.meta}>{formatPhone(booking.customer_phone_e164)}</Text>

        <View style={styles.row}>
          <Text style={styles.label}>Service</Text>
          <Text style={styles.value}>{booking.service_name}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Time</Text>
          <Text style={styles.value}>
            {formatDateTime(booking.start_time, business?.timezone || "Asia/Kolkata")}
          </Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Fee</Text>
          <Text style={styles.value}>{formatCurrency(booking.price_amount, booking.currency)}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Status</Text>
          <Text style={[styles.value, { textTransform: "capitalize" }]}>{booking.status}</Text>
        </View>
      </View>

      <Pressable style={styles.primaryBtn} onPress={addToPhoneCalendar}>
        <Text style={styles.primaryBtnText}>Add to Phone Calendar</Text>
      </Pressable>

      {booking.status !== "cancelled" && (
        <Pressable style={styles.cancelBtn} onPress={handleCancel}>
          <Text style={styles.cancelBtnText}>Cancel Appointment</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: COLORS.bg },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  code: { fontSize: 12, fontWeight: "800", color: COLORS.primary },
  customer: { fontSize: 22, fontWeight: "800", color: COLORS.ink, marginTop: 4 },
  meta: { fontSize: 13, color: COLORS.muted, marginBottom: 14 },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },
  label: { fontSize: 13, color: COLORS.muted },
  value: { fontSize: 13, fontWeight: "700", color: COLORS.ink, maxWidth: "65%", textAlign: "right" },
  primaryBtn: {
    backgroundColor: COLORS.ink,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
  },
  primaryBtnText: { color: "#FFF", fontWeight: "700", fontSize: 14 },
  cancelBtn: {
    backgroundColor: COLORS.roseSoft,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: "center",
  },
  cancelBtnText: { color: COLORS.rose, fontWeight: "700", fontSize: 14 },
});
