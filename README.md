# Niramaya

Offline voice intake for ASHA workers, with an explainable RED-first doctor dashboard. This hackathon prototype uses **synthetic data only**. Scores are illustrative, are not clinically validated, and **GREEN is not clinical clearance**. The same wording remains visible beside level displays.

## Run

Use Node.js 22.12+ or 24 and npm. From this repository:

```bash
npm ci
npm test
npm run build
npm run preview -- --host 0.0.0.0
```

Open [the demo](http://localhost:4173/demo?local=1), [ASHA intake](http://localhost:4173/asha), or [doctor review](http://localhost:4173/doctor). For development, use `npm run dev` on port 5173. Offline testing requires the production build and preview, or HTTPS deployment.

`/asha` is the worker-focused screen and the installed PWA start page. It shows intake, queued packets and doctor updates only; navigation to Doctor and Split demo is hidden there. Doctor and demo remain reachable by direct URL for the presentation laptop. That is presentation focus, not authorization: all demo routes still share one public, synthetic dataset.

Without environment variables, the app uses IndexedDB and seeds three demo patients with history plus 30 background synthetic cases when the app starts. Cases sync between tabs on the same browser origin. With Supabase configured, normal routes share cases between browsers and devices. `/demo?local=1` explicitly selects an independent local rehearsal even when Supabase is configured; navigation keeps that rehearsal mode until you choose **Use Supabase**.

## Demo

1. Open `/demo?local=1` at 1440px or wider. The six-second introduction connects the ASHA phone to the doctor constellation. Skip it or press Escape; **Replay intro** opens it again. Reduced-motion users get a static reveal with short fades.
2. Press **S** or **Start stage** for the full three-minute, hands-free presentation. Start resets local synthetic data to 33 cases. S also stops the run. The shortcut is ignored while typing in form controls.
3. The script pauses uploads, fills a maternal RED case, saves it, fills and saves a pediatric AMBER case, reconnects, highlights the new RED arrival and shows its rules and measurements. The doctor then accepts the case, adds a preset follow-up note and completes the review. The worker’s **Sent cases** card shows the status, note and outcome. Captions and a clock guide the presenter.
4. **Reset demo data** restores the 33 local synthetic cases and clears local rehearsal packets, counters and selection. It never deletes cloud rows. Starting stage/reset from a cloud view opens local rehearsal first. Local and cloud queues have separate destinations.

For a manual run, enable **Uploads paused**, click **Use sample voice** (cycles RED, AMBER, GREEN), edit any suggestion, and save twice. Re-enable uploads. Two measured packets become streaks; RED pulls toward the center with a shockwave; the priority list moves into order. Counters show packets sent, total UTF-8 KB and `20,000,000 / bytes sent` compared with an illustrative 20 MB video call.

Choose English, Hindi or Kannada before starting a local stage run to use that language's examples. The [presenter script](docs/demo-script.md) includes timing and a backup recording checklist. The [talk track](docs/demo-talk-track.md) has the exact spoken lines, English/Hindi/Kannada speech examples, judge questions and the phone-install checklist.

## Intake, storage and safety

Speech recognition is optional. If it is absent, denied or unavailable offline, use typed notes or samples. Offline recognition requires browser support and an installed language pack; online recognition may use the browser vendor's speech service. A microphone analyser drives the waveform without recording or uploading audio buffers. Stop/unmount releases its stream. Confirm every suggested field; all numeric values, pregnancy and symptoms remain editable.

Raw typed/recognized text stays in memory and is **never written to IndexedDB or Supabase**. Saved records contain only allowlisted synthetic structured fields, a generated summary, triage reasons and a FHIR R4 collection. The optional photo check reads brightness transiently; it stores no image. “Possibly blurry” is a brightness warning, not a blur detector. Do not enter real names, phone numbers or patient information.

## Households, family cards and the offline demo

A **household** has a code such as `K7-4F2`, a village and one or more **patients** (`M1`, `M2`, … with age and sex). A case links to `patient_id` and can link to an earlier case through `follow_up_of`. The ASHA’s short **label** (“Lakshmi”) and any past-case detail live only in the ASHA device’s IndexedDB. Supabase receives the household code, member code, age, sex and village — never the label and never a patient name. FHIR `Patient.identifier` is `householdCode-memberCode`, with age and gender and no name.

`npm run qr` writes four printable cards to `public/cards/` and a print sheet at `public/cards/index.html`: one URL card for `/asha` and three family cards (two members of household A, one member of household B). The payload is `niramaya:v1|<householdCode>|<memberCode>:<age>:<sex>|<CRC16>`. QR 2 and QR 3 share a household; QR 4 is a different household. Card payloads carry no names or medical data. The checksum detects damage, not forgery. Set `VITE_PUBLIC_URL=https://your-deployed-app` before `npm run qr` if QR 1 must open a phone; Vercel builds use `VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL` automatically. See [the QR format](docs/qr-format.md) and the [3-minute demo runbook](docs/demo-script.md).

The **Ready offline** badge turns green only when the service worker is active and the bundled demo seed is loaded. Otherwise it stays amber with the blocking reason. Open `/demo?check=1` before a demo to check the service worker, seed, camera permission, Supabase reachability and pending queue.

The 22 illustrative rules have positive, negative/boundary and RED-override tests. Missing values always yield a defined level; they do not imply clinical clearance. Invalid incoming records are rejected, and valid records are rebuilt from the allowed shape. The doctor view leads with one row per patient, ranked by their worst open case, with a case-count badge and received time. Its map uses a calm presentation with no idle pulsing; demo transfer counters stay on `/demo`. Selecting a patient shows their case timeline, household members and latest FHIR bundle, then the selected case with triggered rules, evidence, measurements and doctor review actions together. Accept, add a preset note, complete or reopen are recorded as durable review events. Completed cases move to the **Completed** tab with their saved summary. GREEN, AMBER and RED share one priority order across the list and constellation. The canvas displays the first 300 priority-sorted nodes; the list retains all patients. **Pause motion** in the split demo freezes ambient motion. Reduced-motion preferences remove flights/pulsing and keep short fades.

## Offline and sync

The service worker precaches the shell, icons and every JS/CSS route chunk. Visit any route online once, let installation finish, then use browser offline controls and directly reload `/asha`, `/doctor` and `/demo`. Normal route links also work offline. The upload switch pauses application uploads; use browser offline controls or airplane mode to test real network loss.

Each intake gets one immutable UUID and is committed to Dexie before sending. Retries survive reloads and back off at 2, 4, 8, 16, 32 and 60 seconds, capped at 60 seconds. Browser locks coordinate tabs; conflict-ignore inserts preserve one row and its original sync timestamp even when a successful response is lost. Broadcast events and database reconciliation update other views. Supabase realtime inserts are backed by periodic reads; sanitized cloud snapshots are cached per project for offline review. Connection/configuration/empty states remain visible.

Doctor review events use the same commit-then-send path with their own UUIDs and the `case_reviews` table. Accept, note, complete and reopen are ordered by time, so a retried or duplicated response cannot repeat an action. Local and cloud review queues stay isolated. The worker view reads those events to show **Awaiting review**, **Accepted**, **Review completed**, the latest note and the follow-up outcome. Review notes are safe preset codes, not free text, and “Review completed” records completion of the doctor’s review, not that the patient is cured.

`TextEncoder` measures the exact serialized upload object. Packets must be **fewer than 120,000 UTF-8 bytes**; retry and server sync metadata are excluded. SQL enforces the same compact representation. The [example packet](docs/patient-record.example.json) matches the upload shape. The 20 MB comparison is illustrative; packet sizes and cumulative totals are measured. A FHIR R4 collection remains inside each saved record for interoperability, but the review screen now prioritises the explanation and the doctor’s action rather than a JSON panel.

## Supabase setup

1. In a disposable demo project, run [supabase/schema.sql](supabase/schema.sql) in the SQL editor. This creates `households`, `patients` and `cases` (renaming the old `patients` case table once), size/synthetic constraints, indexes, read/insert policies and realtime publication entries. Re-running the file is supported.
2. Copy `.env.example` to `.env.local`. Set `VITE_SUPABASE_URL` to the project's API URL and `VITE_SUPABASE_ANON_KEY` to its public publishable (`sb_publishable_…`) or legacy anon key. Leave both blank for local mode. `.env.local` is ignored by Git; the example must stay blank. Secret/service-role keys are rejected by the build and CLI helpers.
3. Run:

   ```bash
   npm run check:cloud
   npm run seed
   npm run seed
   npm run build
   npm run preview
   ```

   The second seed retains existing IDs. Vite reads public configuration at build time, so rebuild/restart after edits.
4. Open `/doctor` in a **separate browser profile** and wait for **Live · Supabase**. In `/asha`, pause uploads, load a sample and save it. Re-enable uploads and verify the same case ID on the other browser. Reload the doctor view offline to verify its cached snapshot.

The public project key intentionally enters the browser bundle. Never use a secret/service-role key. **Open read/insert policies are demo-only**, and anyone with the public key can read and insert synthetic rows. They are unsuitable for real patient data or clinical use. Cloud deletion is reserved for the project owner; local reset does not grant delete privileges. Do not enable this prototype for real users.

## Vercel deployment

Deployment is a separate step. Import this Git repository as a Vite project, use Node.js 22.12+ or 24, install with `npm ci`, build with `npm run build`, and publish `dist`. Add both public Supabase variables in Vercel before building if cross-device sync is needed.

`vercel.json` rewrites `/`, `/asha`, `/doctor` and `/demo` to the shell, normalizes trailing slashes, and avoids caching the HTML and service worker indefinitely. After deployment, verify direct HTTPS links and reloads on all three routes, microphone permission/fallback, one-visit offline loading and cross-device sync. These edge checks require the deployed URL; local preview alone does not verify Vercel.

## Verification

See [docs/verification.md](docs/verification.md) for the original ranked audit and regression evidence. Project tests cover all rules, parsing, byte boundaries, identity stripping, legacy migration, stable FHIR IDs, durable sync/lost responses, destination isolation, review-event ordering and stage cancellation. The only added dependency is `fake-indexeddb`, development-only, to exercise real Dexie transactions without adding browser bundle weight.

Measured on Chromium headless: `/asha` mobile Lighthouse performance **100**, accessibility **100**, CLS **0**. All routes were inspected at 360px and 1440px; 210 rendered nodes measured approximately 16.7 ms median/p95 frame intervals on this machine. Recheck on the actual presentation laptop and phone; microphone recognition and Vercel edge behavior require the corresponding devices/deployment.
