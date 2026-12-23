"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from "lucide-react";
import type { DemoBusinessPublic } from "@voiceaura/shared";
import { API_URL, WS_URL } from "@/lib/config";

interface ChatMessage {
  id: string;
  speaker: "agent" | "caller" | "system";
  text: string;
  language?: string;
  latencyMs?: number;
}

interface ToolLog {
  id: string;
  tool_name: string;
  args: Record<string, unknown>;
  result: Record<string, unknown>;
  duration_ms: number;
  success: boolean;
}

const DEFAULT_SCENARIOS = [
  { id: "hinglish", label: "Hinglish booking", language: "hinglish", prompt: "Kal shaam 6 baje dental cleaning book karna hai" },
  { id: "fee", label: "Fee & UPI inquiry", language: "en-IN", prompt: "What are your consultation fees and do you accept UPI?" },
  { id: "resched", label: "Reschedule VA-1041", language: "en-IN", prompt: "Can I reschedule booking VA-1041 to tomorrow evening?" },
  { id: "emergency", label: "Emergency escalation", language: "en-IN", prompt: "I have severe tooth pain and bleeding, please connect me to a human doctor." },
];

export function LiveVoiceDemo() {
  const [business, setBusiness] = useState<DemoBusinessPublic | null>(null);
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [tools, setTools] = useState<ToolLog[]>([]);
  const [input, setInput] = useState("");
  const [speakReplies, setSpeakReplies] = useState(true);
  const [listening, setListening] = useState(false);
  const [bookingCode, setBookingCode] = useState<string | null>(null);
  const [lastLatency, setLastLatency] = useState<number | null>(null);
  const [llmMode, setLlmMode] = useState<string>("simulator");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    fetch(`${API_URL}/api/public/demo-business`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setBusiness(data);
      })
      .catch(() => {
        // Backend may not be running yet; UI degrades gracefully with clear hint
      });
    return () => {
      wsRef.current?.close();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function speakText(text: string, lang?: string) {
    if (!speakReplies || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === "hi-IN" ? "hi-IN" : business?.region === "US" ? "en-US" : "en-IN";
    utter.rate = 1.02;
    window.speechSynthesis.speak(utter);
  }

  function startCall() {
    if (connected || connecting) return;
    setErrorMsg(null);
    setBookingCode(null);
    setTools([]);
    setMessages([]);
    setConnecting(true);

    const ws = new WebSocket(`${WS_URL}/ws/demo-call?source=web_demo`);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      setConnecting(false);
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.event === "session.started") {
          setLlmMode(data.llm_mode || "simulator");
          setMessages([
            {
              id: `start-${Date.now()}`,
              speaker: "agent",
              text: data.greeting,
              language: business?.region === "US" ? "en-US" : "en-IN",
              latencyMs: data.turn?.latency_ms ?? 140,
            },
          ]);
          speakText(data.greeting, business?.region === "US" ? "en-US" : "en-IN");
        } else if (data.event === "assistant.reply") {
          setLastLatency(data.latency_ms);
          if (data.booking_code) setBookingCode(data.booking_code);
          setMessages((prev) => [
            ...prev,
            {
              id: `agent-${Date.now()}`,
              speaker: "agent",
              text: data.text,
              language: data.language,
              latencyMs: data.latency_ms,
            },
          ]);
          if (Array.isArray(data.tools) && data.tools.length > 0) {
            setTools((prev) => [
              ...data.tools.map((t: any, i: number) => ({
                id: `${Date.now()}-${i}`,
                ...t,
              })),
              ...prev,
            ]);
          }
          speakText(data.text, data.language);
        } else if (data.event === "session.ended") {
          setMessages((prev) => [
            ...prev,
            {
              id: `end-${Date.now()}`,
              speaker: "system",
              text: "Call ended & saved to Owner Console and Mobile Dashboard.",
            },
          ]);
          setConnected(false);
        }
      } catch {
        // ignore malformed frame
      }
    };

    ws.onerror = () => {
      setConnecting(false);
      setConnected(false);
      setErrorMsg(
        `Could not connect to VoiceAura API at ${API_URL}. Start the backend with \`npm run dev:api\` and retry.`
      );
    };

    ws.onclose = () => {
      setConnected(false);
      setConnecting(false);
      setListening(false);
    };
  }

  function endCall() {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "end_call" }));
    }
    recognitionRef.current?.stop();
    setListening(false);
  }

  function sendUtterance(raw: string) {
    const text = raw.trim();
    if (!text) return;
    if (!connected || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      setErrorMsg("Click 'Start Live Call' first to connect to the AI receptionist.");
      return;
    }
    setMessages((prev) => [
      ...prev,
      { id: `caller-${Date.now()}`, speaker: "caller", text },
    ]);
    wsRef.current.send(JSON.stringify({ type: "user_message", text }));
    setInput("");
  }

  function toggleMic() {
    if (typeof window === "undefined") return;
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setErrorMsg("Voice mic requires Chrome/Edge/Safari Web Speech API. You can type or tap a scenario chip below!");
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    if (!connected) {
      setErrorMsg("Start the live call first, then tap the mic to speak.");
      return;
    }
    const rec = new SpeechRec();
    rec.lang = business?.region === "US" ? "en-US" : "en-IN";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (evt: any) => {
      const transcript = evt.results?.[0]?.[0]?.transcript;
      if (transcript) sendUtterance(transcript);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }

  const scenarios = business?.sample_scenarios || DEFAULT_SCENARIOS;

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      {/* Left: Interactive Call Window */}
      <div className="lg:col-span-3 flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-900 px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <span className={`relative flex h-3 w-3`}>
              {connected && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              )}
              <span className={`relative inline-flex h-3 w-3 rounded-full ${connected ? "bg-emerald-400" : "bg-slate-500"}`} />
            </span>
            <div>
              <p className="text-sm font-semibold">
                {business?.name || "Aarav Dental & Skin Clinic"} — {business?.assistant_name || "Aria"} AI
              </p>
              <p className="text-xs text-slate-300">
                {connected ? "Connected via WebSocket" : "Ready to test"} · Mode:{" "}
                <span className="font-medium text-cyan-300 uppercase">{llmMode}</span>
                {lastLatency ? ` · Last turn ${lastLatency}ms` : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setSpeakReplies((v) => !v)}
              className="rounded-lg bg-white/10 p-2 text-slate-200 hover:bg-white/20"
              title={speakReplies ? "Mute AI voice" : "Unmute AI voice"}
            >
              {speakReplies ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
            {!connected ? (
              <button
                onClick={startCall}
                disabled={connecting}
                className="flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-600 disabled:opacity-60"
              >
                <Phone className="h-4 w-4" />
                {connecting ? "Connecting..." : "Start Live Call"}
              </button>
            ) : (
              <button
                onClick={endCall}
                className="flex items-center gap-2 rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-600"
              >
                <PhoneOff className="h-4 w-4" />
                End Call
              </button>
            )}
          </div>
        </div>

        {errorMsg && (
          <div className="border-b border-amber-200 bg-amber-50 px-5 py-2.5 text-xs text-amber-800">
            {errorMsg}
          </div>
        )}

        {bookingCode && (
          <div className="flex items-center justify-between border-b border-emerald-200 bg-emerald-50 px-5 py-2.5 text-sm text-emerald-900">
            <span className="flex items-center gap-2 font-medium">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Real booking created: <strong className="font-mono">{bookingCode}</strong>
            </span>
            <Link href="/dashboard" className="text-xs font-semibold underline hover:text-emerald-700">
              View in Owner Console →
            </Link>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 space-y-3 overflow-y-auto p-5 min-h-[300px] max-h-[420px] bg-slate-50/60">
          {messages.length === 0 ? (
            <div className="flex h-full min-h-[260px] flex-col items-center justify-center text-center">
              <div className="mb-4 flex h-14 items-center gap-1.5">
                {[0.5, 0.9, 0.6, 1, 0.7, 0.4, 0.85, 0.55].map((h, idx) => (
                  <span
                    key={idx}
                    className="waveform-bar w-1.5 rounded-full bg-blue-500/80"
                    style={{ height: `${Math.round(h * 44)}px`, animationDelay: `${idx * 0.12}s` }}
                  />
                ))}
              </div>
              <p className="text-sm font-semibold text-slate-900">
                Try a real inbound call right in your browser
              </p>
              <p className="mt-1 max-w-md text-xs text-slate-500">
                Speak via microphone or click a scenario chip. Every call writes real transcripts,
                executes live DB slot checks, creates bookings, and pushes instant updates to the mobile app.
              </p>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${
                  m.speaker === "caller"
                    ? "justify-end"
                    : m.speaker === "system"
                    ? "justify-center"
                    : "justify-start"
                }`}
              >
                {m.speaker === "system" ? (
                  <span className="rounded-full bg-slate-200/80 px-3 py-1 text-xs text-slate-600">
                    {m.text}
                  </span>
                ) : (
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                      m.speaker === "caller"
                        ? "bg-blue-600 text-white"
                        : "border border-slate-200 bg-white text-slate-800"
                    }`}
                  >
                    <p className="leading-relaxed">{m.text}</p>
                    <div
                      className={`mt-1 flex items-center gap-2 text-[10px] ${
                        m.speaker === "caller" ? "text-blue-100" : "text-slate-400"
                      }`}
                    >
                      <span>{m.speaker === "caller" ? "Caller" : business?.assistant_name || "Aria"}</span>
                      {m.language && <span className="uppercase">{m.language}</span>}
                      {m.latencyMs ? <span>{m.latencyMs}ms</span> : null}
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
          <div ref={endRef} />
        </div>

        {/* Scenario chips */}
        <div className="flex flex-wrap gap-2 border-t border-slate-100 bg-white px-4 pt-3">
          {scenarios.map((s) => (
            <button
              key={s.id}
              onClick={() => sendUtterance(s.prompt)}
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Input row */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendUtterance(input);
          }}
          className="flex items-center gap-2 bg-white p-4"
        >
          <button
            type="button"
            onClick={toggleMic}
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition ${
              listening
                ? "border-rose-300 bg-rose-50 text-rose-600 animate-pulse"
                : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
            }`}
            title="Speak with microphone"
          >
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              connected
                ? "Type in English, Hindi, or Hinglish (e.g., 'Mera naam Priya, 9845077788')..."
                : "Click 'Start Live Call' first..."
            }
            className="h-10 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm outline-none transition focus:border-blue-500 focus:bg-white"
          />
          <button
            type="submit"
            disabled={!connected || !input.trim()}
            className="flex h-10 items-center gap-1.5 rounded-xl bg-slate-900 px-4 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-40"
          >
            <Send className="h-3.5 w-3.5" />
            Send
          </button>
        </form>
      </div>

      {/* Right: Real-time Tool Call Inspector */}
      <div className="lg:col-span-2 flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <Wrench className="h-4 w-4 text-blue-600" />
            <h3 className="text-sm font-semibold text-slate-900">Live Tool-Call Inspector</h3>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-blue-700">
            <Zap className="h-3 w-3" /> Real DB
          </span>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4 max-h-[470px]">
          {tools.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-5 text-center">
              <Sparkles className="mx-auto h-6 w-6 text-slate-300" />
              <p className="mt-2 text-xs font-medium text-slate-600">
                Function calls appear here live
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Watch `check_availability`, `book_appointment`, `list_services`, `reschedule_appointment`,
                and `transfer_to_human` execute against the database.
              </p>
            </div>
          ) : (
            tools.map((t) => (
              <div
                key={t.id}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-slate-900">
                    {t.tool_name}()
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      t.success
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-rose-100 text-rose-700"
                    }`}
                  >
                    {t.success ? `${t.duration_ms}ms OK` : "ERROR"}
                  </span>
                </div>
                <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-900 p-2 text-[10px] leading-relaxed text-cyan-200">
                  {JSON.stringify(t.result, null, 2)}
                </pre>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
