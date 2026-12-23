import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createApiClient,
  type Business,
  type RealtimeEvent,
  type UserProfile,
} from "@voiceaura/shared";

const TOKEN_KEY = "voiceaura_token";
const API_URL_KEY = "voiceaura_api_url";
const DEFAULT_API_URL = process.env.EXPO_PUBLIC_API_URL || "http://localhost:8000";

interface AuthContextValue {
  ready: boolean;
  token: string | null;
  apiUrl: string;
  user: UserProfile | null;
  business: Business | null;
  wsConnected: boolean;
  lastEvent: RealtimeEvent | null;
  activeCallBanner: { id: number; caller: string; lang: string } | null;
  api: ReturnType<typeof createApiClient>;
  setApiUrl: (url: string) => Promise<void>;
  demoLogin: () => Promise<void>;
  otpLogin: (phone: string, otp: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [apiUrl, setApiUrlState] = useState(DEFAULT_API_URL);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [business, setBusiness] = useState<Business | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [lastEvent, setLastEvent] = useState<RealtimeEvent | null>(null);
  const [activeCallBanner, setActiveCallBanner] = useState<{
    id: number;
    caller: string;
    lang: string;
  } | null>(null);

  const tokenRef = useRef<string | null>(null);
  tokenRef.current = token;

  const api = useMemo(
    () =>
      createApiClient({
        baseUrl: apiUrl,
        getToken: () => tokenRef.current,
      }),
    [apiUrl]
  );

  useEffect(() => {
    (async () => {
      try {
        const [savedUrl, savedToken] = await Promise.all([
          AsyncStorage.getItem(API_URL_KEY),
          AsyncStorage.getItem(TOKEN_KEY),
        ]);
        if (savedUrl) setApiUrlState(savedUrl);
        if (savedToken) {
          setToken(savedToken);
          tokenRef.current = savedToken;
        }
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!tokenRef.current) return;
    try {
      const data = await api.me();
      setUser(data.user);
      setBusiness(data.business);
    } catch {
      // Token may be expired or server offline
    }
  }, [api]);

  useEffect(() => {
    if (ready && token) {
      refreshProfile();
    }
  }, [ready, token, refreshProfile]);

  // Live WebSocket stream for instant inbound call banners & updates
  useEffect(() => {
    if (!token) {
      setWsConnected(false);
      return;
    }
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(api.getWsUrl(`/ws/dashboard?token=${encodeURIComponent(token)}`));
      ws.onopen = () => setWsConnected(true);
      ws.onclose = () => setWsConnected(false);
      ws.onmessage = (evt) => {
        try {
          const parsed = JSON.parse(evt.data) as RealtimeEvent;
          setLastEvent(parsed);
          if (parsed.type === "call.started") {
            setActiveCallBanner({
              id: parsed.payload.id,
              caller: parsed.payload.caller_name || parsed.payload.caller_phone_e164,
              lang: parsed.payload.language_detected,
            });
          } else if (parsed.type === "call.ended") {
            setActiveCallBanner((prev) =>
              prev && prev.id === parsed.payload.id ? null : prev
            );
          }
        } catch {
          // ignore
        }
      };
    } catch {
      setWsConnected(false);
    }
    return () => {
      ws?.close();
    };
  }, [token, api]);

  const setApiUrl = async (url: string) => {
    const clean = url.trim().replace(/\/+$/, "");
    setApiUrlState(clean);
    await AsyncStorage.setItem(API_URL_KEY, clean);
  };

  const demoLogin = async () => {
    const res = await api.demoLogin();
    setToken(res.access_token);
    tokenRef.current = res.access_token;
    setUser(res.user);
    setBusiness(res.business);
    await AsyncStorage.setItem(TOKEN_KEY, res.access_token);
  };

  const otpLogin = async (phone: string, otp: string) => {
    const res = await api.verifyOtp(phone, otp);
    setToken(res.access_token);
    tokenRef.current = res.access_token;
    setUser(res.user);
    setBusiness(res.business);
    await AsyncStorage.setItem(TOKEN_KEY, res.access_token);
  };

  const logout = async () => {
    setToken(null);
    tokenRef.current = null;
    setUser(null);
    setBusiness(null);
    setActiveCallBanner(null);
    await AsyncStorage.removeItem(TOKEN_KEY);
  };

  return (
    <AuthContext.Provider
      value={{
        ready,
        token,
        apiUrl,
        user,
        business,
        wsConnected,
        lastEvent,
        activeCallBanner,
        api,
        setApiUrl,
        demoLogin,
        otpLogin,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
