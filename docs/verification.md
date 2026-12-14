# Audit and verification

Audit baseline: commit `409a178`, Node 24.21.0, Chromium headless, 360 × 900 and 1440 × 900. Tests use synthetic cases only.

## Phase 1 (before source changes)

`npm ci`: success, zero reported vulnerabilities. Local npm policy warned that esbuild's postinstall script was blocked; the build still succeeded. `npm test`: 12/12 passed. `npm run build`: success, 10 precache entries, 491.66 KiB. `npm run preview`: HTTP 200 on all routes.

All six route/width combinations: zero normal console warnings/errors, no horizontal overflow or text overlap. `/asha` mobile Lighthouse: performance 100, accessibility 100; LCP 0.9 s, TBT 0 ms, CLS 0. 150 constellation nodes: median and p95 requestAnimationFrame interval 16.7 ms on this machine (not a guarantee for all devices).

| Rank | Original finding | Original location |
| --- | --- | --- |
| P0 | Malformed row blanks the doctor view: missing `triage.reasons` | `src/components/CaseList.jsx:19`, `CaseDetail.jsx:19` |
| P0 | Raw intake text is saved/uploaded verbatim | `src/lib/record.js:29` |
| P1 | Applying replacement notes retains stale symptoms/vitals | `src/routes/Asha.jsx:52` |
| P1 | Level displays omit illustrative/GREEN clearance wording | `src/components/RiskRing.jsx:9`, `src/routes/Doctor.jsx:37` |
| P1 | Incomplete individual rule/boundary coverage; no durable queue tests | `src/lib/rules.test.js:6`, `sync.js:37` |
| P1 | Fixed 118 KB comparison; client/SQL size shapes differ | `src/components/SyncBurst.jsx:25`, `supabase/schema.sql:10` |
| P1 | Switch, chips, selector, disclosure targets below 44px | `src/styles.css:52,80,84` |
| P2 | Missing cinematic intro, full burst, real waveform, stage and copy controls | Phase 3 scope |

## Phase 2 regression evidence

- Browser: fill “chest pain; pulse 130”, replace with “runny nose; pulse 82”, apply again. Now GREEN, pulse 82, chest pain unchecked. Every populated numeric field, pregnancy and symptom remains editable.
- Browser: insert an incomplete synthetic IndexedDB row and reload `/doctor`. Valid rows remain, invalid-row notice appears, no page exception. Mock REST responses through the real Supabase client produce the same result.
- Unit: incoming records are allowlisted and rescored; free text/unknown fields do not survive storage. Dexie v1 migration sanitizes queued/saved legacy records and removes invalid ones in one upgrade transaction.
- Unit: all 22 rules each have a positive and negative/boundary check and a RED-override check. Includes BP 139/89 vs 140/90, SpO2 91/92, fever 38.9/39, age bands, pulse and duration. 2,048 symptom/age combinations plus missing/null shapes always return a defined level.
- Unit: all nine English/Hindi/Kannada samples assert their expected fields. Indic numerals, negation and bounds are checked. Browser: throwing recognition constructor falls back to typed input without page errors.
- Dexie integration: a send callback sees the already committed packet. Lost response after successful insert leaves one server-equivalent row on retry and retains its first sync timestamp. Close/reopen preserves the queue. Backoff is exactly 2/4/8/16/32/60 seconds, capped at 60 seconds. Pausing during a drain prevents the next send.
- Browser: pause on one tab, save, confirm queue 1 in that tab and pause enabled in the second; resume in the second, confirm first-tab pause clears and queue drains to 0.
- Browser: visit `/demo` online, wait for SW control, disable network, directly open and reload each route. All three views render. Every generated JS chunk is precached. Configured cloud snapshots are cached per project for offline viewing.
- Packet size: TextEncoder counts the actual JSON upload object, excluding local retry/sync metadata. 119,999 bytes passes; 120,000 fails; Indic multibyte data counts correctly. SQL tested with PostgreSQL in a temporary PGlite harness: schema applies, byte count matches the browser, missing synthetic marker and oversized packets are rejected.
- Browser: unreachable Supabase shows retry information; missing both variables uses local data. No deployment credentials were available, so actual remote RLS/realtime delivery and Vercel edge rewrites require the pre-demo deployment checks.
- Safety wording stays adjacent to risk, queue, doctor levels and case details in all supported intake languages. Small intake controls now use at least 44px target boxes.
- History/bundle scan: no credential patterns in the initial 47 Git blobs or production assets. Synthetic `sb_secret_` marker build is intentionally rejected before bundling. `.env.example` explains public keys only. Open read/insert SQL policies are explicitly demo-only.

## Tooling

The only added project dependency is `fake-indexeddb` (development only), for real Dexie transaction/retry tests; no runtime bundle weight. Playwright, Lighthouse and PGlite were temporary external audit tools, not application dependencies. Browser tests cannot validate live microphone recognition or a physical low-end phone; rehearse both fallback and real-device paths before presenting.

## Phase 3 delivery checks

Each feature was built in order and committed independently after `npm test` and `npm run build`:

1. Six-second intro: normal and reduced-motion screenshots, automatic end, Skip/Escape and replay passed. The beam uses a thin SVG transform; reduced motion uses short fades.
2. Burst: two offline packets drain to zero, two arrivals update both browser tabs exactly once, measured KB/ratio counters update, RED leads the list. Normal and reduced-motion paths pass; reduced motion has no cross-screen flight canvas. Polling recovery also emits each new arrival once and excludes the initial snapshot.
3. Voice: a synthetic audio stream drives a real Web Audio analyser in the browser harness. Duplicate final recognition events are deduplicated; stop releases tracks; all autofilled fields stay editable. Normal words and reduced-motion review fade pass. A physical microphone/language-pack rehearsal remains a device check.
4. Risk ring: editing SpO2 92, temperature 39 and SpO2 91 produces GREEN → AMBER → RED; evidence and reasons translate in all three languages.
5. Doctor evidence: selecting a node selects exactly one list row. Side-by-side rules and measurements render at 360/1440px. (The copyable FHIR panel from this pass was later replaced by the review workflow below; FHIR remains in the saved record and its ID stability tests still pass.)
6. Stage: a real-time 180-second run passed. RED saved at 0:38; second case at 1:00; both delivered at 1:22; RED selected at 1:55. The run now continues through accept, note, complete at 2:25 and the worker’s Sent cases update at 2:35. Reset restores 30 cases and clears counters/selection. Unit tests prove cancellation and storage failure prevent later stage sends. Local/cloud destination isolation is tested. The final mobile layout also passes S start/stop and intro skip. App navigation preserves the local rehearsal flag.
7. Visual/performance: all six route/width combinations pass without normal console warnings/errors, horizontal overflow or undersized tested targets. Hindi and Kannada sample views also fit both widths. Offline direct reloads of all routes pass. The canvas renders **210 actual nodes**, median and p95 frame interval approximately **16.7 ms** on this machine; capacity is 300. Cached backgrounds/glow sprites avoid repeated paint setup; offscreen/hidden and reduced/paused scenes stop ambient work. Final `/asha` mobile Lighthouse: **performance 100, accessibility 100, LCP 0.9 s, TBT 0 ms, CLS 0**. Final zero-environment production build saves and syncs a sample locally.

Final Node suite for that phase: **50 passing tests**. Both configured and zero-environment production builds pass. Temporary chunk-size warnings were resolved by splitting React/motion/Supabase chunks; a generic ARIA label and lazy-load footer shift found during the polish audit were fixed. A browser harness briefly overlapped an in-place rebuild and saw a transient SW MIME error; rerunning against the completed build passed, and dependent build/browser checks were then kept sequential.

## Cloud and deployment handoff

The supplied public Supabase configuration was found in `.env.example` and moved to ignored `.env.local`; the committed example remains blank. The endpoint responds, but the last readiness check returned `PGRST205` because `public.patients` was absent. The connected Supabase account could not access that project; the project owner elected to run `supabase/schema.sql` in its SQL editor. Run `npm run check:cloud`, seed twice and complete the separate-browser realtime test after that succeeds. Mock REST tests and a PostgreSQL/PGlite schema harness passed; those do not replace a live-project verification.

Vercel deployment was explicitly deferred. Its actual edge rewrites, HTTPS microphone behavior and deployed offline installation remain pre-demo deployment checks. The recorded backup video is an explicit runbook step, not an artifact recorded by this session.

## Doctor dashboard readability pass

The standalone doctor view now uses a queue-first table with case ID/score, primary reason, priority and received time. Mobile keeps the reason below the case ID and hides the timestamp column. Its map omits decorative stars/glow and stops repainting once settled; the split demo retains its cinematic map and transfer counters. Safety wording is retained.

Browser checks at 360px and 1440px: 30 ordered cases, no overflow or small tested controls, no page/console errors, keyboard selection and exact FHIR clipboard copy pass. The demo still saves, drains and animates a queued packet. Normal priority badges stay on one line.

Measured standalone doctor mobile Lighthouse after the readability pass: performance 98, accessibility 100, CLS 0.

## Doctor review and ASHA feedback pass

This pass replaced the copyable FHIR panel with a compact case summary and a durable review loop. FHIR remains inside the saved record; the screen now prioritises the explanation and the doctor’s next action.

- Review actions are append-only events with their own UUIDs: accept, preset note, complete with outcome, and reopen. Event time is monotonic per case, and duplicate or out-of-order delivery cannot repeat a transition.
- The active queue excludes **Review completed** cases. The **Completed** tab orders by completion time and keeps the saved summary available. Reopening returns a case to the active queue.
- Notes are preset codes only: reviewed, information requested, follow-up requested, referral recorded. No free-text note or patient identity can be entered.
- The worker’s **Sent cases** card reads the same events and shows Awaiting review, Accepted, Review completed, the latest note, the outcome and a pending-sync hint.
- Browser checks during this pass: accept, note, complete and reopen; completed cases leave the active queue and remain in history; ASHA shows the status, note and outcome; no visible JSON panel remains in the case summary; live Supabase events update separate browser profiles; and a lost-response retry produced no duplicate review event.
- Worker navigation: `/asha` hides links to Doctor and Split demo and shows an **ASHA workspace** label. Direct URLs remain available for the presentation laptop. This is presentation focus, not role-based authorization.
- Current automated suite: **55 passing tests**. `npm run build` passes with the PWA service worker and precache generated.
- Remaining physical checks: install from Chrome on the Moto g64, relaunch from the home-screen icon, load offline after unplugging USB, save and upload after reconnection, exercise microphone permission/typed fallback, and confirm Hindi/Kannada rendering. These require the phone and are not covered by desktop automation.
