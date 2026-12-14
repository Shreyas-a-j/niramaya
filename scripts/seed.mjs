import { createClient } from '@supabase/supabase-js'
import { demoSeed } from '../src/lib/demo-seed.js'
import { householdPacket, patientPacket } from '../src/lib/household-model.js'
import { uploadPacket } from '../src/lib/record.js'

const { VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY } = process.env
let keyRole
try { keyRole = JSON.parse(Buffer.from(VITE_SUPABASE_ANON_KEY?.split('.')[1] ?? '', 'base64url').toString()).role } catch { /* Publishable key. */ }
if (!VITE_SUPABASE_URL || !VITE_SUPABASE_ANON_KEY) {
  console.error('Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local first.')
  process.exitCode = 1
} else if (VITE_SUPABASE_ANON_KEY.startsWith('sb_secret_') || keyRole === 'service_role') {
  console.error('Use a public publishable/anon key, never a secret or service-role key in VITE_* variables.')
  process.exitCode = 1
} else {
  const client = createClient(VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false }
  })
  const { households, patients, cases } = demoSeed()
  const steps = [
    ['households', households.map(householdPacket)],
    ['patients', patients.map(patientPacket)],
    ['cases', cases.map(uploadPacket)]
  ]
  for (const [table, rows] of steps) {
    const { error } = await client.from(table).upsert(rows, { onConflict: 'id', ignoreDuplicates: true })
    if (error) {
      console.error(`${table}: ${error.message}`)
      process.exitCode = 1
      break
    }
  }
  if (!process.exitCode) {
    console.log(`Submitted ${households.length} households, ${patients.length} patients and ${cases.length} synthetic cases. Existing seed IDs were preserved.`)
  }
}
