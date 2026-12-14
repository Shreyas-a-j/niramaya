# Demo talk track and speech examples

Everything you say, click and type for the Niramaya demo. Use **synthetic cases only**. Scores are illustrative. GREEN is not clinical clearance. “Review completed” means the doctor finished the review; it does not mean the patient is cured.

Open `/demo?local=1` on the presentation laptop at 1440px or wider. Keep the ASHA phone panel and the doctor dashboard side by side. The full stage run is three minutes; the spoken lines below fit inside it.

---

## Before you start

1. Run `npm ci`, `npm test`, `npm run build`, then `npm run preview -- --host 0.0.0.0`.
2. Open `/demo?local=1` once online and wait for the service worker to finish installing.
3. Press **Reset demo data**. Confirm 30 cases, zero queued packets and zero transfer counters.
4. Choose the intake language before starting: English, हिन्दी or ಕನ್ನಡ.
5. Press **S** or **Start stage**. Press **S** again to stop.
6. Keep the tab visible. Do not resize or reload during stage mode.

If the stage breaks, stop it and use the manual path at the end of this file.

---

## The three-minute script

### 0:00 — Open with the problem (15 seconds)

> “In rural India, an ASHA worker often has no reliable connection. She still has to collect symptoms, decide who is urgent, and get that case to a doctor. Niramaya is a small offline-first prototype for that handoff.”

> “Everything you see is synthetic. The scores are illustrative, and GREEN is not clinical clearance.”

**On screen:** uploads pause. The worker phone stays usable.

### 0:15 — A voice becomes a structured case (25 seconds)

> “She speaks in the language she already uses. The app turns the note into editable symptoms and measurements. Nothing is sent yet.”

The maternal sample fills the form.

> “This synthetic patient is pregnant, with bleeding, reduced fetal movement and a blood pressure of 150 over 96. The app explains why it chooses RED: three rules fire, and the reason stays visible beside the measurements.”

**Point at:** the RED ring, the triggered reasons, the editable fields.

### 0:40 — Saved on the device before any network call (20 seconds)

> “She saves the case while uploads are still paused. It is committed to the device first. The packet is a few kilobytes of structured fields — no audio, no patient identity.”

**Point at:** the queued packet and its measured UTF-8 size.

### 1:00 — A second case, a different priority (20 seconds)

> “A second synthetic case: an 18-month-old with fast breathing. The same form produces an AMBER case. Every suggested value can still be corrected by the worker.”

> “Two cases are waiting. The connection is still down. The work is not blocked.”

### 1:20 — Reconnect (20 seconds)

> “Now the connection returns. The packets travel to the doctor’s view. Watch the RED case move to the front — the list and the map use the same priority order.”

**Point at:** the transfer counters. They measure actual bytes, not a made-up number.

### 1:35 — The doctor sees why (20 seconds)

> “The doctor does not get a wall of text. Each case arrives with its priority, its primary reason, and the evidence behind it. RED is first, then AMBER, then GREEN.”

**Point at:** the new RED arrival, then select it. The rules and measurements appear together.

### 1:55 — The doctor acts (35 seconds)

> “The doctor accepts the case. That is recorded, and the worker can see it is being handled.”

Click **Accept case**.

> “Instead of free text, this demo uses safe preset notes, so no patient identity can be typed in. The doctor requests follow-up.”

Choose **Follow-up requested.** and click **Add note**.

> “Then the doctor records the outcome and completes the review.”

Choose **Follow-up needed** and click **Complete review**.

> “The case leaves the active queue and stays in Completed with its saved summary. Completing the review is not the same as declaring the patient cured.”

### 2:30 — Close the loop for the worker (20 seconds)

> “Back on the worker’s phone, the same case now shows Accepted, the follow-up note and the recorded outcome. That feedback is the part that usually goes missing.”

**Point at:** **Sent cases**. If the update is still syncing, it says “saved on this device; waiting to sync.”

### 2:50 — Close (10 seconds)

> “Every voice finds its way. Offline capture, an explainable priority, and a recorded doctor response. Synthetic data, illustrative scoring, and GREEN is not clinical clearance.”

Pause for questions. Leave the completed case visible.

---

## Speech examples

Use **Use sample voice** for a reliable run. The built-in samples are the lines below. Real microphone input is optional; do not depend on an offline language pack being installed.

### English (en-IN)

| Case | Say this | Expected result |
| --- | --- | --- |
| Maternal | “Pregnant patient is 26 years old; vaginal bleeding; baby is moving less; BP 150/96; pulse 96; SpO2 98.” | RED — raised BP in pregnancy, bleeding in pregnancy, reduced fetal movement |
| Child | “Child is 18 months old; cough for 2 days; fast breathing; respiratory rate 46; temperature 38.2; SpO2 97.” | AMBER — fast breathing in a young child |
| Adult | “Patient is 26 years old; runny nose for 1 day; pulse 82; temperature 36.8.” | GREEN — no rule triggered |

### Hindi (hi-IN)

| Case | Say this | Expected result |
| --- | --- | --- |
| Maternal | “गर्भवती 26 साल; रक्तस्राव; बच्चे की हलचल कम; बीपी 150/96; नब्ज 96; ऑक्सीजन 98।” | RED |
| Child | “उम्र 18 महीने; खांसी 2 दिन से; तेज सांस; सांस की दर 46; तापमान 38.2।” | AMBER |
| Adult | “उम्र 26 साल; नाक बह रही है 1 दिन से; नब्ज 82; तापमान 36.8।” | GREEN |

### Kannada (kn-IN)

| Case | Say this | Expected result |
| --- | --- | --- |
| Maternal | “ಗರ್ಭಿಣಿ 26 ವರ್ಷ; ರಕ್ತಸ್ರಾವ; ಮಗುವಿನ ಚಲನೆ ಕಡಿಮೆ; ಬಿಪಿ 150/96; ನಾಡಿ 96; ಆಮ್ಲಜನಕ 98.” | RED |
| Child | “ವಯಸ್ಸು 18 ತಿಂಗಳು; ಕೆಮ್ಮು 2 ದಿನ; ವೇಗದ ಉಸಿರಾಟ; ಉಸಿರಾಟದ ದರ 46; ತಾಪಮಾನ 38.2.” | AMBER |
| Adult | “ವಯಸ್ಸು 26 ವರ್ಷ; ಮೂಗು ಸೋರಿಕೆ 1 ದಿನ; ನಾಡಿ 82; ತಾಪಮಾನ 36.8.” | GREEN |

### Typed fallback

Type any of the lines above into **Symptom notes** and press **Fill fields**. Typed input works offline and is the safest fallback if the microphone is denied, unavailable, or mis-recognises a word.

### Short spoken version (if time is tight)

> “Pregnant, 26 years, bleeding, baby moving less, BP 150 over 96.”

That alone produces a RED case with three reasons. Use it for a 60-second version; then show accept, note and complete.

---

## Click path for the doctor review

1. Select the new RED row (or its point on the map).
2. Read **Why this priority** and **Measurements**.
3. Click **Accept case**. The status becomes **Accepted**.
4. Choose a **Review note**, for example *Follow-up requested.*, then click **Add note**.
5. Choose a **Review outcome**, for example *Follow-up needed*.
6. Click **Complete review**. The case moves to the **Completed** tab.
7. On the worker view, scroll to **Sent cases** and point at the status, note and outcome.

To show the reverse action, open **Completed**, select the case and click **Reopen case**. It returns to the active queue.

---

## Questions judges may ask

**“Is this clinically validated?”**
> “No. It is a hackathon prototype. The 22 rules are illustrative and tested for behaviour, not clinical accuracy. GREEN is not clinical clearance, and a doctor still reviews every case.”

**“What happens if the network dies?”**
> “Every case is written to IndexedDB before any upload. Retries survive reloads with backoff. Doctor actions use the same durable queue. The demo shows exactly that by pausing uploads first.”

**“Does it store audio or patient identity?”**
> “No. Speech recognition produces text in memory. Only allowlisted structured fields, a generated summary and preset review codes are stored. Raw notes never enter the database.”

**“What about duplicate uploads?”**
> “Each case and review event has one immutable UUID. The server insert ignores conflicts, so a lost response and retry cannot create a second copy.”

**“Can ASHA and the doctor use different devices?”**
> “Yes, with Supabase configured. Realtime updates are backed by polling, and each device keeps an offline snapshot. The user is seeing the local rehearsal here so the stage timing never depends on the venue network.”

**“Is there authentication?”**
> “Not yet. This is an explicit prototype gap. Role-based access and named-doctor assignment are the next engineering steps; hiding navigation alone is not authorization.”

**“Why not an Android APK?”**
> “The PWA installs from the browser and updates instantly. A native wrapper adds build and distribution work without changing the offline or review flow.”

**“What is actually small about the packet?”**
> “The counters measure the real UTF-8 upload object. The 20 MB video-call comparison is illustrative; the case data itself is a few kilobytes.”

---

## Phone install and offline checks

The installed app must be served from `localhost` through USB forwarding or from HTTPS. Plain `http://<laptop-ip>:4173` on the phone is not a secure context, so Chrome will not install the PWA from it.

1. Connect the phone by USB and enable developer options/USB debugging.
2. On the laptop, run `npm run preview -- --host 0.0.0.0` (or `npm run dev`).
3. In desktop Chrome open `chrome://inspect/#devices`, find the phone, and add a port-forwarding rule from `5173` (dev) or `4173` (preview) to the same port.
4. On the phone, open `http://localhost:4173/asha` in Chrome.
5. Use Chrome’s **Install app** or **Add to Home screen**, then launch Niramaya from its icon.
6. Close Chrome and relaunch the app from the icon. It should open at the worker screen with no Doctor or Split demo links.
7. Unplug USB, enable airplane mode, and relaunch from the icon. The shell should load from the service-worker cache.
8. Save a synthetic case while offline. Reconnect and confirm it uploads.
9. Test the microphone permission prompt, then deny it and confirm typed input still works.
10. Switch English → हिन्दी → ಕನ್ನಡ and confirm the text and doctor updates render legibly.

If the installed app cannot load after unplugging USB, that is expected for a `localhost`-forwarded build unless the shell is already cached. A stable HTTPS deployment is the reliable long-term install path. Re-run these checks on the deployed URL before claiming phone installation is complete.

---

## Manual fallback (no stage mode)

1. Enable **Uploads paused**.
2. Click **Use sample voice** for the maternal case (or type a sample and press **Fill fields**).
3. Change one value to prove the form is editable.
4. Click **Save case**. Confirm the queued packet.
5. Click **Use sample voice** again for the child case and save.
6. Turn off **Uploads paused**. Watch the queue drain.
7. Select the RED case, then **Accept case → Follow-up requested. → Add note → Follow-up needed → Complete review**.
8. Scroll the phone panel to **Sent cases** and show the update.
9. To reset, press **Reset demo data**. It restores 30 local cases and never deletes cloud rows.

---

## Safety lines to keep

- “Synthetic cases only.”
- “Illustrative scores; not clinically validated.”
- “GREEN is not clinical clearance.”
- “Review completed means the doctor finished the review; it does not mean the patient is cured.”
- “No audio or patient identity is stored.”

Do not enter real names, phone numbers, notes or photos at any point.
