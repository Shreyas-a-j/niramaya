# Niramaya: Technology Stack

Team NINFINIX. This lists the technology used or planned in Niramaya, grouped by layer. Items marked *(planned)* are in the demo scope but may not be built yet. Items marked *(optional)* are fallbacks or future options.

---

## 1. Frontend (ASHA app and doctor dashboard)

| Technology | Purpose |
|---|---|
| **React** | UI library for the ASHA app, doctor dashboard and demo view |
| **Vite** | Build tool and dev server |
| **Tailwind CSS** (with PostCSS) | Styling, mobile-first and single-thumb layout |
| **Framer Motion** | Animations: sync burst, layout reordering, voice-to-field effects |
| **d3-force** | Force-directed layout for the triage constellation |
| **HTML Canvas** | Rendering the constellation and voice waveform smoothly |
| **React Router** | Routes: `/asha`, `/doctor`, `/demo` |
| **i18n JSON dictionaries** | Kannada, Hindi and English interface strings |

## 2. Offline and PWA

| Technology | Purpose |
|---|---|
| **Progressive Web App (PWA)** | Installs from the browser, no app store needed |
| **Service Worker** (vite-plugin-pwa) | Caches the app shell so every route loads offline |
| **Web App Manifest** | Home-screen install, icons |
| **IndexedDB via Dexie.js** | Local-first storage of patients, cases and the sync queue |
| **BroadcastChannel / storage events** | Syncing demo state across tabs on the same origin |

## 3. Voice and input

| Technology | Purpose |
|---|---|
| **Web Speech API (SpeechRecognition)** | Voice intake in `kn-IN`, `hi-IN` and `en-IN`, with on-device recognition where supported |
| **Keyword and numeric parser** | Turns a transcript into structured fields (symptoms, duration, age, vitals) |
| **Bhashini / Groq ASR** *(optional)* | Server-side transcription of queued audio |
| **Camera input and Canvas** | Photo attachment with a brightness check |

## 4. QR cards *(planned for the demo)*

| Technology | Purpose |
|---|---|
| **QR generation library** | Generates household and member cards (error correction M or Q) |
| **BarcodeDetector API** | Native in-browser QR scanning |
| **JS QR decoder library** | Fallback for browsers without BarcodeDetector |
| **CRC checksum** | Detects tampered or malformed card payloads |
| **Printable `/cards` page** | Large, high-contrast QR display for the demo |

## 5. Triage and clinical data

| Technology | Purpose |
|---|---|
| **Rule engine (pure JavaScript)** | 22 rules for maternal, pediatric, fever and cardiac cases, producing GREEN, AMBER or RED with reasons |
| **HL7 FHIR R4** | Patient, Observation and reported-symptoms resources in each packet |
| **ABDM-ready data model** | Compatible with the Ayushman Bharat Digital Mission |
| **WHO IMCI and maternal care guidance** | Clinical background for rule design |

## 6. Backend and sync

| Technology | Purpose |
|---|---|
| **Supabase** | Backend as a service |
| **PostgreSQL** | Case and patient storage with a priority-indexed triage queue |
| **Supabase Realtime (Postgres Changes)** | Live inserts on the doctor dashboard |
| **Supabase JS client** | Browser access to the API |
| **HTTPS POST (idempotent upsert by UUID)** | Packet upload, under 120 KB, insert-on-conflict-ignore for cases |
| **Sync worker** | Background uploads with exponential backoff (2 s to 60 s cap) |
| **SQL schema** (`supabase/schema.sql`) | Tables, size check, indexes, demo policies, realtime publication |

## 7. Deployment and hosting

| Technology | Purpose |
|---|---|
| **Vercel** | Hosting for the PWA and dashboard, with `vercel.json` rewrites for direct links |
| **GitHub** | Source control: `github.com/Shreyas-a-j/niramaya` |
| **Node.js 22 or 24 and npm** | Runtime and package management |
| **Environment variables** (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) | Supabase configuration, read at build time |

## 8. Testing and tooling

| Technology | Purpose |
|---|---|
| **npm test suite** | Unit tests for rules, packet size, sync and parsing |
| **Seed script** (`npm run seed`) | Loads 30 synthetic cases with stable UUIDs |
| **Browser DevTools and Lighthouse** | Offline, performance and PWA checks |
| **AI coding tools (Antigravity, OpenCode, Claude Code)** | Used to build and iterate on the code |

---

## Architecture in one view

```
ASHA phone (PWA)                                   Cloud                        Doctor
┌──────────────────────────────────────┐          ┌──────────────────┐         ┌──────────────────────┐
│ Voice / QR scan -> parser            │          │ Supabase API     │         │ RED-first queue      │
│ Rule engine -> GREEN / AMBER / RED   │  HTTPS   │ PostgreSQL       │ realtime│ Triage constellation │
│ Dexie (IndexedDB) local write first  │ -------> │ (priority index) │ ------> │ FHIR view            │
│ FHIR R4 serializer (< 120 KB)        │  sync    │ Realtime         │         │ Case timeline        │
│ Sync worker with backoff             │          └──────────────────┘         └──────────────────────┘
└──────────────────────────────────────┘
        Works with zero signal; uploads when signal returns
```

---

## Notes

- All data in the prototype is synthetic. Triage scores are illustrative and GREEN is not clinical clearance.
- The demo database policies are open and must be replaced with authentication and row-level access control before any real use.
- Bhashini, Groq and hosted ASR are optional additions. The demo relies on the browser's Web Speech API and a typed or sample-voice fallback.
