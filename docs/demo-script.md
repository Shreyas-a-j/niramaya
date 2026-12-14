# Niramaya in three minutes

Before the demo, open `/demo` in a wide browser and wait for the dashboard to load. Use a synthetic case. In a configured Supabase project, run `npm run seed` once and open `/doctor` separately if you want to show a second device.

**0:00–0:30 · The field worker starts a case**

“An ASHA worker can capture symptoms even when the connection drops. Here’s the field form on the left and the doctor’s queue on the right.” Turn on **Simulate offline**. Pick Kannada, Hindi, or English. If microphone recognition is available, speak an example or use **Use sample voice** to replay the maternal scenario.

**0:30–1:10 · The form fills and the risk updates**

“The transcript fills the measurements and symptoms. I can check the result against what I heard and correct a value immediately.” Show the blood pressure, bleeding and reduced fetal movement, then point to RED and the listed reasons. Save the case. Choose **Use sample voice** again and save the pediatric AMBER case. Point to both packets and their sizes.

**1:10–1:55 · Connectivity returns**

“Both packets are already saved on this device. When connectivity returns, the app sends each record under its original ID.” Turn off **Simulate offline**. Show the packets draining, the incoming streaks and the RED cases at the top. Point to the measured packet size and the separate illustrative comparison with a video call.

**1:55–2:35 · The doctor reviews the case**

Click the newest RED case in the queue or constellation. Show the rules that contributed to its score, the original transcript, and the vital measurements. Open **View FHIR JSON** and point out the Patient and the linked Observations.

**2:35–3:00 · Close**

“The worker can capture and save a case with the network down, and the doctor can see why a case moved up the queue as soon as it arrives. This demo uses synthetic patients and configurable triage rules.” If using two devices, show the same case ID in the split view and on the doctor’s device.
