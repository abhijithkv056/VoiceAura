export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
export const WS_URL =
  process.env.NEXT_PUBLIC_WS_URL ||
  API_URL.replace(/^https:\/\//, "wss://").replace(/^http:\/\//, "ws://");
export const GITHUB_URL =
  process.env.NEXT_PUBLIC_GITHUB_URL || "https://github.com/YOUR_USERNAME/VoiceAura";
export const IOS_APP_URL =
  process.env.NEXT_PUBLIC_IOS_APP_URL || "https://apps.apple.com/app/voiceaura-placeholder";
export const ANDROID_APP_URL =
  process.env.NEXT_PUBLIC_ANDROID_APP_URL ||
  "https://play.google.com/store/apps/details?id=com.voiceaura.app";
