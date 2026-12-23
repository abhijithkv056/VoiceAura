import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/context/AuthContext";
import { COLORS } from "@/theme";

export default function LoginScreen() {
  const { apiUrl, setApiUrl, demoLogin, otpLogin, api } = useAuth();
  const [phone, setPhone] = useState("+919845099887");
  const [otp, setOtp] = useState("123456");
  const [otpSent, setOtpSent] = useState(false);
  const [showServer, setShowServer] = useState(false);
  const [serverDraft, setServerDraft] = useState(apiUrl);
  const [loading, setLoading] = useState(false);

  async function saveServer() {
    await setApiUrl(serverDraft);
    Alert.alert("Saved", `API URL set to ${serverDraft}`);
  }

  async function handleDemo() {
    setLoading(true);
    try {
      await setApiUrl(serverDraft);
      await demoLogin();
    } catch (e: any) {
      Alert.alert(
        "Connection Failed",
        e?.message ||
          `Could not reach ${serverDraft}. For physical phones via Expo Go, use your computer's LAN IP (e.g. http://192.168.1.10:8000).`
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleRequestOtp() {
    setLoading(true);
    try {
      const res = await api.requestOtp(phone);
      setOtpSent(true);
      Alert.alert("Demo OTP Sent", `Use verification code: ${res.demo_otp}`);
    } catch (e: any) {
      Alert.alert("Error", e?.message || "Failed to send OTP");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp() {
    setLoading(true);
    try {
      await otpLogin(phone, otp);
    } catch (e: any) {
      Alert.alert("Verification Failed", e?.message || "Invalid OTP");
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.logoWrap}>
          <Ionicons name="radio" size={28} color="#67E8F9" />
        </View>
        <Text style={styles.title}>VoiceAura</Text>
        <Text style={styles.subtitle}>
          AI Voice Receptionist & Booking Dashboard for India & US small businesses
        </Text>

        <View style={styles.card}>
          <Pressable
            style={[styles.primaryBtn, loading && { opacity: 0.65 }]}
            onPress={handleDemo}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <>
                <Ionicons name="flash" size={18} color="#FFF" />
                <Text style={styles.primaryBtnText}>Try Demo Clinic (1-Tap Login)</Text>
              </>
            )}
          </Pressable>

          <View style={styles.dividerRow}>
            <View style={styles.divider} />
            <Text style={styles.dividerText}>OR PHONE OTP (IN / US)</Text>
            <View style={styles.divider} />
          </View>

          <Text style={styles.label}>Business Owner Phone</Text>
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="+91 98450 99887 or +1 512 555 0199"
          />

          {otpSent && (
            <>
              <Text style={[styles.label, { marginTop: 12 }]}>6-Digit OTP (Demo: 123456)</Text>
              <TextInput
                style={styles.input}
                value={otp}
                onChangeText={setOtp}
                keyboardType="number-pad"
                maxLength={6}
              />
            </>
          )}

          <Pressable
            style={styles.secondaryBtn}
            onPress={otpSent ? handleVerifyOtp : handleRequestOtp}
            disabled={loading}
          >
            <Text style={styles.secondaryBtnText}>
              {otpSent ? "Verify OTP & Sign In" : "Send Verification Code"}
            </Text>
          </Pressable>
        </View>

        <Pressable
          style={styles.serverToggle}
          onPress={() => setShowServer((v) => !v)}
        >
          <Ionicons name="settings-outline" size={14} color={COLORS.muted} />
          <Text style={styles.serverToggleText}>
            {showServer ? "Hide Server URL" : `Server URL: ${apiUrl}`}
          </Text>
        </Pressable>

        {showServer && (
          <View style={styles.serverBox}>
            <Text style={styles.label}>FastAPI Backend URL (use Mac LAN IP for phone)</Text>
            <TextInput
              style={styles.input}
              value={serverDraft}
              onChangeText={setServerDraft}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="http://192.168.1.10:8000"
            />
            <Pressable style={[styles.secondaryBtn, { marginTop: 10 }]} onPress={saveServer}>
              <Text style={styles.secondaryBtnText}>Save Server URL</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: "center", padding: 22 },
  logoWrap: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: COLORS.ink,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: 14,
  },
  title: { fontSize: 28, fontWeight: "800", color: COLORS.ink, textAlign: "center" },
  subtitle: {
    fontSize: 13,
    color: COLORS.muted,
    textAlign: "center",
    marginTop: 6,
    marginBottom: 24,
    lineHeight: 19,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  primaryBtn: {
    backgroundColor: COLORS.ink,
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryBtnText: { color: "#FFF", fontWeight: "700", fontSize: 15 },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 18,
    gap: 8,
  },
  divider: { flex: 1, height: 1, backgroundColor: COLORS.border },
  dividerText: { fontSize: 10, fontWeight: "700", color: COLORS.muted },
  label: { fontSize: 12, fontWeight: "600", color: COLORS.ink, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    color: COLORS.ink,
    backgroundColor: "#FAFCFF",
  },
  secondaryBtn: {
    marginTop: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    backgroundColor: "#F8FAFC",
  },
  secondaryBtnText: { fontSize: 14, fontWeight: "600", color: COLORS.ink },
  serverToggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 18,
  },
  serverToggleText: { fontSize: 12, color: COLORS.muted },
  serverBox: {
    marginTop: 12,
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
});
