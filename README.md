# Niramaya

Niramaya is a hackathon prototype for ASHA voice intake and RED-first doctor review. Run it with synthetic cases only. The demo policies allow anyone with the public project key to read and insert cases. The triage scores are illustrative, with no clinical validation or implied clearance when a case is GREEN.

## Run locally

Use Node.js 22 or 24 and npm.

```bash
npm ci
npm test
npm run dev
```

Open `http://localhost:5173/demo` for split view, `/asha` for phone intake, or `/doctor` for the dashboard. Without environment variables, the browser loads 30 fake cases into IndexedDB when the dashboard first opens. Intakes sync between tabs on the same origin in that browser. The same flow works with a separate browser or device when Supabase is configured.

To verify the offline app shell, use a production build:

```bash
npm run build
npm run preview
```

Visit `http://localhost:4173/demo` once while online and let the service worker finish installing. The demo switch pauses ASHA uploads and persists through a reload and applies across tabs on the same origin. For a network-loss test, use the browser's offline controls and reload. Use the typed input or sample if speech recognition is unavailable. On supported browsers with an installed language pack, offline recognition requests on-device processing. Online recognition can use your browser vendor's speech service. Niramaya stores the resulting text and never handles recorded audio files.

## Configure Supabase

1. Create a demo Supabase project. Run [schema.sql](supabase/schema.sql) in the SQL editor. It creates the table, packet-size check, lookup index, and public read/insert policies, then adds the table to `supabase_realtime`.
2. Copy `.env.example` to `.env.local`. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to the project URL and **publishable key** or legacy **anon key**. Vite sends these values to the browser.
3. Restart the dev server, then run `npm run seed`. The 30 synthetic rows use stable UUIDs. Reruns retain the existing rows.
4. Open `/doctor` in a separate browser profile and wait for **Live · Supabase**. In `/asha`, load a sample, save it, and confirm it reaches the dashboard.

Each saved intake owns one UUID and is immutable in the demo. The sync loop runs while the app is open, retries outstanding packets after reopening, and backs off from 2 seconds to a 60-second cap per packet. Supabase uses insert-on-conflict-ignore, so a retry after a lost response cannot duplicate a row or change its initial sync timestamp. The doctor view subscribes to inserts and reconciles missed rows with periodic reads. It displays up to 150 priority-sorted constellation nodes, with all cases available in the list.

## Deploy on Vercel

Import the project folder as a **Vite** application or use the Vercel CLI from the folder. Set Node.js 22 or 24, install with `npm ci`, build with `npm run build`, and use `dist` as the output directory. The included `vercel.json` handles direct visits to all three views. Add both Supabase environment variables in Vercel before building, since Vite reads them at build time.

After deployment, visit the HTTPS URL on both devices. Confirm that `/asha`, `/doctor`, and `/demo` load from direct links. Save a sample with ASHA uploads paused. Re-enable uploads and verify the same case appears on the doctor's device.

## Packets and rules

The [example record](docs/patient-record.example.json) contains the complete upload shape. Retry metadata stays in IndexedDB. The app counts UTF-8 bytes for the serialized packet and enforces fewer than 120,000 bytes. The dashboard shows actual packet size, the 118 KB demo comparison budget, and an illustrative 20 MB call. The photo check measures brightness only. Its “possibly blurry” message does not represent a separate blur detector.

The FHIR R4 collection includes a Patient, available vital measurements, and a reported-symptoms Observation when applicable. It includes no identity details. The parser recognizes bounded keyword and numeric patterns in Kannada, Hindi, and English. Confirm every suggested value in the editable form.

The 22 demo rules use RED overrides, with scores for ordering within each level. Maternal BP uses either the systolic or diastolic threshold. The adult or unknown-age tachycardia rule uses the requested pulse threshold. The demo SpO₂ and fever cutoffs and level mapping are project settings. Clinical background is available from [WHO IMCI](https://cdn.who.int/media/docs/default-source/mca-documents/child/imci-integrated-management-of-childhood-illness/imci-in-service-training/imci-chart-booklet.pdf), [WHO maternal care](https://iris.who.int/handle/10665/255760), and [CDC Hear Her](https://www.cdc.gov/hearher/maternal-warning-signs/index.html). Technical references are [FHIR R4 vital signs](https://hl7.org/fhir/R4/observation-vitalsigns.html), [MDN SpeechRecognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition), and [Supabase Postgres Changes](https://supabase.com/docs/guides/realtime/postgres-changes).

## Phase checks

| Phase | Check 1 | Check 2 | Check 3 |
| --- | --- | --- | --- |
| 1 · Scaffold | Run `npm ci`. | Build and check for `dist/sw.js`. | Apply the SQL in the demo project. |
| 2 · Rules and i18n | Run `npm test`. | Switch through the three ASHA languages. | Compare the risk previews for the three canned scenarios. |
| 3 · Queue and FHIR | Save with uploads paused. | Refresh and confirm the packet remains queued. | Upload and open the case's FHIR bundle. |
| 4 · Intake | Try voice with microphone permission. | Try typed or sample input and check autofill. | Select a dark image and check the brightness warning. |
| 5 · Dashboard | Open the doctor view separately. | Upload a RED packet and check ordering. | Select the node or list item and inspect its details. |
| 6 · Demo | Open `/demo` on a wide screen. | Save two cases offline and reconnect. | Check that the queue drains and the packet sizes update. |
| 7 · Delivery | Run the seed twice against a demo project. | Test direct links on Vercel. | Rehearse the [three-minute demo](docs/demo-script.md). |
