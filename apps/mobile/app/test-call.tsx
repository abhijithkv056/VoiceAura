import { useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as Speech from "expo-speech";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/context/AuthContext";
import { COLORS } from "@/theme";

interface Msg {
  id: string;
  speaker: "agent" | "caller" | "system";
  text: string;
  meta?: string;
}

const CHIPS = [
  "Kal shaam 6 baje dental cleaning book karna hai",
  "Mera naam Priya, 9845077788",
  "What are your fees & UPI options?",
  "Severe pain, connect to human doctor",
];

export default function TestCallScreen() {
  const { api, business } = useAuth();
  const [connected, setConnected] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const wsRef = useRef<WebSocket | null>(null);
  const scrollRef = useRef<ScrollView | null>(null);

  useEffect(() => {
    const ws = new WebSocket(api.getWsUrl("/ws/demo-call?source=mobile_test"));
    wsRef.current = ws;

    ws.onopen = () => setConnected(true);
    ws.onclose = () => setConnected(false);
    ws.onmessage = (evt) => {
      try {
        const data = JSON.parse(evt.data);
        if (data.event === "session.started") {
          setMessages([{ id: `s-${Date.now()}`, speaker: "agent", text: data.greeting, meta: data.llm_mode }]);
          Speech.speak(data.greeting, {
            language: business?.region === "US" ? "en-US" : "en-IN",
          });
        } else if (data.event === "assistant.reply") {
          const toolNote =
            data.tools?.length > 0 ? ` · ${data.tools.map((t: any) => t.tool_name).join(", ")}` : "";
          setMessages((prev) => [
            ...prev,
            {
              id: `a-${Date.now()}`,
              speaker: "agent",
              text: data.text,
              meta: `${data.latency_ms}ms${toolNote}`,
            },
          ]);
          Speech.speak(data.text, {
            language: data.language === "hi-IN" ? "hi-IN" : business?.region === "US" ? "en-US" : "en-IN",
          });
        }
      } catch {
        // ignore
      }
    };

    return () => {
      Speech.stop();
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "end_call" }));
      }
      ws.close();
    };
  }, [api, business?.region]);

  function send(text: string) {
    const clean = text.trim();
    if (!clean || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    setMessages((prev) => [...prev, { id: `c-${Date.now()}`, speaker: "caller", text: clean }]);
    wsRef.current.send(JSON.stringify({ type: "user_message", text: clean }));
    setInput("");
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={90}
    >
      <View style={styles.statusBar}>
        <Text style={styles.statusText}>
          {connected ? "● Connected to live VoiceAura pipeline" : "○ Connecting..."}
        </Text>
      </View>

      <ScrollView
        ref={scrollRef}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        contentContainerStyle={{ padding: 14, gap: 8 }}
      >
        {messages.map((m) => (
          <View
            key={m.id}
            style={[
              styles.bubble,
              m.speaker === "caller" ? styles.callerBubble : styles.agentBubble,
            ]}
          >
            <Text style={[styles.msgText, m.speaker === "caller" && { color: "#FFF" }]}>
              {m.text}
            </Text>
            {m.meta && (
              <Text style={styles.metaText}>{m.meta}</Text>
            )}
          </View>
        ))}
      </ScrollView>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipBar}
        contentContainerStyle={{ gap: 8, paddingHorizontal: 14 }}
      >
        {CHIPS.map((c) => (
          <Pressable key={c} style={styles.chip} onPress={() => send(c)}>
            <Text style={styles.chipText}>{c}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          placeholder="Say or type something..."
          onSubmitEditing={() => send(input)}
        />
        <Pressable style={styles.sendBtn} onPress={() => send(input)}>
          <Ionicons name="send" size={18} color="#FFF" />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  statusBar: { backgroundColor: COLORS.ink, paddingVertical: 8, paddingHorizontal: 14 },
  statusText: { color: "#67E8F9", fontSize: 12, fontWeight: "600" },
  bubble: { maxWidth: "86%", borderRadius: 14, padding: 12 },
  callerBubble: { backgroundColor: COLORS.primary, alignSelf: "flex-end" },
  agentBubble: {
    backgroundColor: COLORS.card,
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  msgText: { fontSize: 14, color: COLORS.ink, lineHeight: 20 },
  metaText: { fontSize: 10, color: COLORS.muted, marginTop: 4 },
  chipBar: { maxHeight: 42, marginBottom: 6 },
  chip: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 99,
    paddingHorizontal: 12,
    paddingVertical: 7,
    justifyContent: "center",
  },
  chipText: { fontSize: 12, color: COLORS.ink, fontWeight: "500" },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    backgroundColor: COLORS.card,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    backgroundColor: COLORS.bg,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.ink,
    alignItems: "center",
    justifyContent: "center",
  },
});
