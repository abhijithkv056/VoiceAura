# VoiceAura — AI Voice Receptionist & Booking Assistant (India & US)

Real-time AI voice receptionist for high-call-volume small businesses (clinics, dental practices, salons, spas, auto repair, HVAC, restaurants, coaching centers) across **India (`₹ INR`, `+91`, `IST`)** and the **United States (`$ USD`, `+1`, `EST/CST/PST`)**.

## Monorepo Structure

| Path | Stack | Description |
| --- | --- | --- |
| `packages/shared` | TypeScript | Shared domain types, India & US pricing tiers, INR/USD/phone/date formatters, typed API client |
| `apps/api` | FastAPI, Python 3.12 (`uv`), SQLAlchemy | Real-time voice WebSocket gateway, zero-key simulator + **Gemini 2.5 Flash** tool calling + optional **Pipecat / Plivo / Sarvam AI** pipeline, conflict-checked bookings, `.ics` calendar feed, live dashboard WebSocket hub |
| `apps/web` | Next.js 15, Tailwind CSS, Recharts | Marketing website, interactive **Live Voice Demo**, latency benchmark chart, transcript walkthroughs, **IN/US Pricing** (Starter ₹5,999/mo · $149/mo) + ROI calculator, FAQ, mobile download guide, and Owner Console (`/dashboard`) |
| `apps/mobile` | Expo SDK 53, React Native, Expo Router | Unified **iOS & Android** owner dashboard with live call banner, transcripts, tool traces, bookings, native calendar export, template switcher, settings, and in-app AI test call (`expo-speech`) |

---

## Quick Start (Zero-Key Prototype Mode)

Everything runs locally with **zero external API keys** required.

### 1. Backend API (`apps/api`)
```bash
uv sync --directory apps/api --extra dev --python 3.12
npm run dev:api
```
- API Docs: `http://localhost:8000/docs`
- Health: `http://localhost:8000/health`
- Seeded demo business: **Aarav Dental & Skin Clinic, Bengaluru** (switchable to **Salon (IN)** or **Auto & Home Services (US)** from `/dashboard` or mobile **Settings**).

### 2. Website & Owner Console (`apps/web`)
```bash
npm install
npm run dev:web
```
- Marketing site & Live Demo: `http://localhost:3000`
- Pricing & Comparison Matrix: `http://localhost:3000/pricing`
- Owner Console (real-time synced): `http://localhost:3000/dashboard`

### 3. iOS & Android Mobile App (`apps/mobile`)
No local Xcode or Android Studio required to test on your physical phone!
```bash
npm run dev:mobile
```
1. Install **Expo Go** on your iPhone (App Store) or Android (Google Play).
2. Scan the QR code shown in the terminal.
3. On the login screen, tap **Server URL** and enter your computer's Wi-Fi LAN IP (e.g., `http://192.168.1.10:8000`).
4. Tap **Try Demo Clinic (1-Tap Login)**.

---

## Enabling Live Gemini, Sarvam AI & Plivo Telephony

Copy `.env.example` to `.env` and fill in the providers you want:

1. **Live Gemini Tool Calling**:
   ```env
   LLM_PROVIDER=gemini
   GEMINI_API_KEY=your_gemini_api_key
   GEMINI_MODEL=gemini-2.5-flash
   ```
   *(Automatically falls back to zero-key Simulator Mode if unset or offline.)*

2. **Live Plivo Inbound Calls (India & US)**:
   ```bash
   uv sync --directory apps/api --extra voice
   ```
   ```env
   PLIVO_AUTH_ID=your_plivo_auth_id
   PLIVO_AUTH_TOKEN=your_plivo_auth_token
   PLIVO_PHONE_NUMBER=+91...   # or +1...
   PLIVO_STREAM_WSS_URL=wss://your-public-domain/ws/telephony/plivo
   ```
   Point your Plivo number's Answer URL to `https://your-public-domain/api/telephony/plivo/answer` (use `ngrok` or `cloudflared` during local testing).

3. **Sarvam AI (Optional — Indian Streaming STT/TTS)**:
   ```env
   SARVAM_API_KEY=your_sarvam_api_key
   SARVAM_STT_MODEL=saarika:v2.5
   SARVAM_TTS_MODEL=bulbul:v2
   ```

---

## Building iOS & Android Store Binaries (EAS Build)

```bash
cd apps/mobile
npx eas-cli build --platform ios      # .ipa for TestFlight / App Store
npx eas-cli build --platform android  # .aab for Google Play (or preview APK)
```

---

## Running Tests & Checks

```bash
# Backend API & WebSocket tests
apps/api/.venv/bin/pytest apps/api/tests/test_voiceaura.py -v

# Typecheck shared + web + mobile
npm run typecheck

# Production Next.js build
npm run build:web
```

---

## Pricing (Prototype)

| Tier | India (Monthly / Annual -20%) | US (Monthly / Annual -20%) | Included Mins (IN / US) |
| --- | --- | --- | --- |
| **Starter** | ₹5,999 / ₹4,799 | $149 / $119 | 350 / 350 mins |
| **Growth** | ₹14,999 / ₹11,999 | $299 / $239 | 1,000 / 900 mins |
| **Scale** | ₹39,999 / ₹31,999 | $699 / $559 | 3,000 / 2,500 mins |

*India prices exclude 18% GST.*

## Compliance Notes
- **Inbound-first**: Purely customer-initiated inbound AI receptionists generally do not require outbound telemarketing DLT registration in India. Outbound automated campaigns require TRAI Principal Entity DLT registration, A2P declaration, and `140`/`160` series numbers (India) or TCPA prior express consent (US).
- **Recording disclosure**: Enabled by default in the AI greeting to align with DPDP Act 2023 and call-recording consent expectations.
