# Niramaya QR demo — exact 3-minute runbook

Synthetic data only. Scores are illustrative. GREEN is not clinical clearance. The QR carries no names and no medical data; the ASHA label stays on the device.

## Before the room fills (2 minutes)

1. Laptop: run `npm run build` once, then `npm run preview -- --host 0.0.0.0`.
2. Laptop: open `http://localhost:4173/demo?check=1` and confirm service worker, seed and camera are green.
3. Laptop: open `http://localhost:4173/cards/` and leave the four-card sheet on screen. Print the same page as a backup.
4. Phone: connect to the same network. If you use the local preview, QR 1 only works when the phone can reach the laptop. For a real phone demo, regenerate QR 1 with the deployed URL:
   ```bash
   VITE_PUBLIC_URL=https://your-demo.vercel.app npm run qr
   ```
   then reprint.
5. Phone: close the app, keep the camera app ready. Do **not** open `/asha` yet.
6. Laptop: open `/doctor` in a second tab so the incoming case has somewhere to land.
7. If using Supabase, confirm `/doctor` shows **Live · Supabase**. If it shows **Local demo**, that is fine; the case will appear in the same browser.

## The exact script

### 0:00 — Set the scene (15 seconds)

> “This is Niramaya. An ASHA worker is in a village with no reliable network. Her phone has one job: let her identify the family, see what happened before, and save the new visit offline.”

Point at the four cards.

> “There are four QR codes. One opens the app. Two are members of the same household. One is a different household.”

### 0:15 — QR 1: load and cache while online (20 seconds)

**Action:** phone camera app → scan **QR 1** (top-left). Wait for `/asha` to open. Watch the **Ready offline** badge.

> “She scans the app card once while she still has a signal. Niramaya loads and caches itself. The green badge says it is ready offline.”

If the badge is amber, say:

> “It is still preparing. One reload while online finishes caching.”

**Action:** wait for **Ready offline** green. Then switch the phone to **airplane mode** (or use Chrome DevTools → Network → Offline).

> “Now the network is gone. Watch what still works.”

**Action:** pull down to reload once. The app must still open.

### 0:35 — QR 2: the returning adult (20 seconds)

**Action:** in `/asha`, tap **Scan family card**. Allow camera. Scan **QR 2**.

The screen shows household **K7-4F2**, member chips **M1** and **M2**, and M1’s past case: **AMBER fever, 2 days ago**.

> “This is household K7-4F2. M1 is a 34-year-old woman. Her last visit was two days ago: an amber fever. The label and the history are on this phone, not in the cloud.”

### 0:55 — QR 3: same household, different member (20 seconds)

**Action:** tap **Scan family card** again (or **Change patient** if the scan panel is collapsed) and scan **QR 3**.

The same household remains, now with **M2** selected: a 4-year-old boy with a **GREEN cold** one day ago.

> “QR 3 is the same household. Same code, different member. M2 is her four-year-old son. His last visit was a green cold. Because the household is already local, the app links both members without any network.”

### 1:15 — QR 4: a different household (15 seconds)

**Action:** scan **QR 4**.

The screen switches to household **R2-9QD**, member **M1**, a 27-year-old pregnant woman with an **AMBER** follow-up from three days ago.

> “QR 4 is a different household. New code, new member, new history. The app does not mix families.”

### 1:30 — Start the visit and link the follow-up (20 seconds)

**Action:** scan **QR 2** again so M1 of K7-4F2 is selected → tap **Start visit**.

The patient chip appears. The follow-up prompt asks **“Follow-up to this case?”** with the previous AMBER level and date.

**Action:** tap **Yes, follow-up**. Show the previous level and vitals line.

> “M1 has an open case from two days ago. Niramaya asks whether this is a follow-up. She says yes, so the new case is linked to the old one. The previous level and measurements stay visible beside the new visit.”

### 1:50 — Save a new case offline (25 seconds)

**Action:** tap the **Fever** chip. Set **Temperature** to **39.2**. Tap **Save case**.

The app shows **Saved on this device**. The **Queued packets** counter increases; **Sent cases** shows the new case as **Awaiting review**.

> “She records fever and 39.2. Save writes locally first. The packet is queued. Nothing is lost because the network is still off.”

### 2:15 — Reconnect and sync (20 seconds)

**Action:** turn airplane mode **off**. Wait for **Online** and for the queue to drain.

> “Back online, the queue drains in order: household, then patient, then the case. The worker view can show the doctor’s review when it arrives.”

### 2:35 — The doctor sees the visit (20 seconds)

**Action:** laptop → `/doctor` (or the open tab). The new case appears at the top of the RED/AMBER queue, tied to **K7-4F2 · M1 · 34 · female**. Select it.

> “The doctor sees the same synthetic case, with the household and member code but no name. This is the full offline-to-cloud loop: identity on the phone, structured measurements in the record, no free text and no patient name.”

### 2:55 — Close (5 seconds)

> “Synthetic data only. Scores are illustrative. GREEN is not clinical clearance. The QR contains no medical details, and the ASHA’s label never leaves her device.”

## Short version (60 seconds)

1. Scan QR 1 online → wait for **Ready offline** → airplane mode.
2. Scan QR 2, then QR 3 → same household, two members.
3. Scan QR 4 → different household.
4. Scan QR 2 → **Start visit** → **Yes, follow-up**.
5. Fever + 39.2 → **Save case**.
6. Airplane mode off → `/doctor` shows the new case for K7-4F2 M1.

## If something fails

| Failure | Recovery |
| --- | --- |
| Camera will not start | Tap **Simulate scan → Demo card 2/3/4**. It runs the real decode path. |
| Camera permission denied | Allow camera in the browser prompt, or type `K7-4F2 M1` in **Paste or type code**. |
| QR will not scan | Increase screen brightness, clean the lens, hold about 15–20 cm away, keep the white border visible. Use the printout or the manual code. |
| **Ready offline** stays amber | Reload once while online and wait. If it is still amber, avoid airplane mode and present the offline save with the app already loaded; the queue still works locally. |
| Airplane mode also kills the local preview | The preview is on `localhost`; use a deployed HTTPS URL for a phone demo, or keep USB port forwarding for Android. |
| Speech fails offline | Use **Use sample voice**, or type the symptom and temperature. |
| No Supabase configured | Continue in **Local demo**; the doctor tab in the same browser receives the case. |
| Wrong household appears | Tap **Change patient**, then rescan. The app never auto-selects a member. |
| Queue does not drain | Confirm **Online** is shown and the upload switch is off. Wait one retry cycle; the queue survives reloads. |

## Print and scan checklist

- [ ] Print `public/cards/index.html` at A4, 100% scale, black on white.
- [ ] Keep the white quiet zone on all four cards.
- [ ] Test QR 1 with the phone camera while online.
- [ ] Confirm **Ready offline** turns green, then test airplane mode.
- [ ] Scan QR 2 and QR 3 from the printout; both must show `K7-4F2` with two members.
- [ ] Scan QR 4; it must show `R2-9QD`.
- [ ] Scan in low light and from a laptop screen.
- [ ] Save offline, reconnect, confirm the case on `/doctor`.
- [ ] Test camera denied → manual code fallback.
- [ ] Test 360px width.
- [ ] Repeat QR 1 on a fresh Android Chrome profile and a fresh iPhone Safari profile.
