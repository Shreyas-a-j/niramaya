import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import QRCode from 'qrcode'
import { demoHouseholds, demoPatients } from '../src/lib/demo-seed.js'
import { encodeMember } from '../src/lib/qr.js'

const out = join(process.cwd(), 'public', 'cards')
await mkdir(out, { recursive: true })
const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL
const base = (process.env.VITE_PUBLIC_URL || (vercel ? `https://${vercel}` : '') || 'http://localhost:4173').replace(/\/+$/, '')
const appUrl = `${base}/asha`
const member = index => {
  const patient = demoPatients[index]
  const household = demoHouseholds.find(row => row.id === patient.householdId)
  return { patient, household, payload: encodeMember({
    householdCode: household.code, memberCode: patient.memberCode,
    age: patient.ageYears, sex: patient.sex
  }) }
}
const a1 = member(0), a2 = member(1), b1 = member(2)
const cards = [
  { file: 'qr1-open-app.png', title: 'QR 1 · Open the app', subtitle: `Scan with the phone camera while online · ${appUrl}`, data: appUrl },
  { file: 'qr2-householdA-m1.png', title: 'QR 2 · Patient 1 · Lakshmi', subtitle: `${a1.household.code} · ${a1.patient.memberCode} · age ${a1.patient.ageYears} · ${a1.patient.sex}`, data: a1.payload },
  { file: 'qr3-householdA-m2.png', title: 'QR 3 · Patient 2 · Arjun', subtitle: `${a2.household.code} · ${a2.patient.memberCode} · age ${a2.patient.ageYears} · ${a2.patient.sex}`, data: a2.payload },
  { file: 'qr4-householdB-m1.png', title: 'QR 4 · Patient 3 · Meena', subtitle: `${b1.household.code} · ${b1.patient.memberCode} · age ${b1.patient.ageYears} · ${b1.patient.sex}`, data: b1.payload }
]
for (const card of cards) {
  await QRCode.toFile(join(out, card.file), card.data, {
    width: 1200, margin: 4, errorCorrectionLevel: 'Q', color: { dark: '#000000', light: '#ffffff' }
  })
  console.log(`${card.file}\n  ${card.data}`)
}
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Niramaya demo cards</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 14mm; background: #fff; color: #111; font: 15px/1.4 system-ui, sans-serif; }
  header { margin-bottom: 8mm; }
  h1 { margin: 0 0 3mm; font-size: 24px; }
  .note { color: #444; max-width: 180mm; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8mm; }
  .card { border: 1px solid #ddd; border-radius: 4mm; padding: 6mm; break-inside: avoid; text-align: center; }
  .card h2 { margin: 0 0 2mm; font-size: 18px; }
  .card p { margin: 0 0 4mm; color: #444; font-size: 13px; }
  .card img { width: 100%; max-width: 82mm; height: auto; image-rendering: pixelated; }
  .code { margin-top: 3mm; font: 11px/1.35 ui-monospace, monospace; color: #333; overflow-wrap: anywhere; }
  @page { size: A4; margin: 10mm; }
  @media print { body { padding: 0; } .card { border-color: #bbb; } }
</style></head>
<body>
<header><h1>Niramaya · demo QR set</h1>
<p class="note">Synthetic data only. QR 1 is scanned with the phone camera while online. QR 2–4 are scanned inside <b>/asha → Scan family card</b>. The QR payload contains no names and no medical details. Labels shown below are demo-only and stay on the ASHA device.</p></header>
<div class="grid">${cards.map(card => `<section class="card"><h2>${card.title}</h2><p>${card.subtitle}</p><img src="${card.file}" alt="${card.title}"><div class="code">${card.data.replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</div></section>`).join('')}</div>
</body></html>`
await writeFile(join(out, 'index.html'), html)
console.log(`\nPrintable page: ${join(out, 'index.html')}`)
console.log(`QR 1 target: ${appUrl}`)
