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
