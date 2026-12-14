# Niramaya in three minutes

For the exact spoken lines, multilingual speech examples, judge questions and the phone-install checklist, use the [demo talk track](demo-talk-track.md).

Use synthetic cases only. Scores are illustrative, and GREEN is not clinical clearance. Open `/demo?local=1` at 1440px or wider. The six-second intro plays once per tab; use **Skip intro**, Escape or **Replay intro** as needed. Choose an intake language before the run. Press **S** or **Start stage** to begin; press S again or **Stop stage** to cancel. S is ignored inside form inputs. Starting a stage run restores 30 local cases and clears unsent local rehearsal packets.

Stage mode uses local IndexedDB rehearsal so its timing does not depend on a cloud service. It never deletes or sends local rehearsal packets to Supabase. A cloud-view launch opens this explicit rehearsal first. Use the separate cross-device check below when showing Supabase.

| Time | Automatic action | Presenter narration |
| --- | --- | --- |
| 0:00 | Reset local data; pause uploads | “The connection drops, but the field worker can keep capturing a case.” |
| 0:08 | Fill a maternal RED sample | “Her notes become symptoms and measurements. Every suggested value can be corrected.” |
| 0:20 | Focus live risk ring and reasons | “RED comes with an explanation: raised BP, bleeding and reduced fetal movement in this synthetic example. These are illustrative rules.” |
| 0:38 | Save first packet while paused | “The record is committed on this device before any network call.” |
| 0:48 | Fill pediatric AMBER sample | “A second, synthetic child has fast breathing. The same editable form handles it.” |
| 1:00 | Save second packet while paused | “Two packets are waiting. Their sizes are actual UTF-8 bytes, not a fixed comparison number.” |
| 1:10 | Focus queued stack | “We kept structured fields and generated notes. No audio files or patient identity were stored.” |
| 1:22 | Resume uploads; packets burst into constellation | “A few kilobytes travel across the connection. Watch RED pull into the center and the queue reorder.” |
| 1:36 | Focus doctor dashboard and counters | “These counters measure packets and total KB, compared with an illustrative 20 MB video call.” |
| 1:55 | Select the new RED arrival | “The doctor sees why this case surfaced: the rules and measurements sit together.” |
| 2:05 | Accept the case | “Accepting the case starts the review, and the worker can see that it is being handled.” |
| 2:12 | Add a preset follow-up note | “A short preset note requests follow-up without typing any patient identity.” |
| 2:25 | Complete with a follow-up outcome | “The review is recorded. The case moves to Completed, and the summary stays available.” |
| 2:35 | Focus the worker’s Sent cases card | “ASHA now sees Accepted, the follow-up note and the outcome. The loop is closed.” |
| 2:40 | Hold closing caption | “Every voice finds its way. This is synthetic data and illustrative scoring; GREEN is not clinical clearance.” |
| 3:00 | Finish and keep result visible | Pause for questions. **Reset demo data** restores the initial local view; S replays the full run. |

## Manual version

Enable **Uploads paused**. Speak a synthetic example or use **Use sample voice**. The microphone waveform reads audio amplitude; sample input uses an illustrative waveform. On stop/apply, recognized values travel toward their matching fields; reduced-motion users get a short review fade. Change a value to show that autofill is editable. Save the maternal sample, use the next pediatric sample and save again. Re-enable uploads and watch both packets. Select a RED node or list entry, then press **Accept case**, choose a review note and **Add note**, choose the outcome and **Complete review**. Finally, scroll the worker phone to **Sent cases** to show the accepted status, note and outcome.

The list and constellation use RED, AMBER, GREEN ordering, then score descending, newest first and ID as a stable tie-breaker. The canvas shows up to 300 priority nodes; every case remains in the list. **Pause motion** stops ambient motion. The safety wording remains beside the level and evidence displays. Review completion is not clinical clearance, and preset notes contain no free text or patient identity.

## Cross-device Supabase check

Apply `supabase/schema.sql` to the configured demo project; run `npm run check:cloud` and `npm run seed` twice. Rebuild after changing environment variables. Open normal `/asha` and `/doctor` routes in separate browser profiles or devices; do not use `?local=1` for this test. Wait for **Live · Supabase**, pause uploads, save a sample and reconnect. Compare its full synthetic case ID in both views. The same ID should appear once after reload/retry. Keep a local rehearsal tab ready for the presentation.

## Pre-demo checklist

- Run `npm ci`, `npm test`, `npm run build` and `npm run preview` on Node 22.12+ or 24. Use the production build for offline tests.
- Open the demo online once and wait for the service worker to install. Test direct reloads of `/asha`, `/doctor` and `/demo` with browser network disabled. Return online afterward.
- Press **Reset demo data** in local rehearsal. Check 30 cases, zero waiting packets and zero transfer counters. Keep zoom at 100% on a wide laptop screen.
- Rehearse S from beginning to end. Confirm two offline saves, two measured transfers, RED selection, accept, note, complete and the worker’s Sent cases update. Keep the tab visible during stage mode.
- Try one real microphone capture with permission on the presentation device, then demonstrate typed/sample fallback. Do not rely on offline speech packs being installed. Confirm English, Hindi and Kannada text displays legibly.
- If presenting cloud sync, verify schema, public keys, realtime subscription and a separate-browser arrival. Confirm local rehearsal is still available independently.
- For a Vercel deployment, verify HTTPS direct links, route reloads, SW installation and cross-device delivery on that actual deployment. Deployment is deferred until the application work is complete.
- **Record a full three-minute backup video** of the production local stage run on the presentation laptop. Include the intro, queued sizes, reconnect burst, RED explanation, accept, note, complete and the worker’s Sent cases update. Save an MP4/WebM locally, play it once with networking disabled, and keep it ready beside the live demo.
- Keep the visible safety wording intact. Enter synthetic cases only; never paste real patient names, phone numbers, notes or images.
