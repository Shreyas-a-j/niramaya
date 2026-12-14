import { createClient } from '@supabase/supabase-js'
import { seedRecords } from '../src/lib/seed-data.js'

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
  const records = seedRecords()
  const packets = records.map(({ synced_at, ...record }) => record)
  const { error } = await client.from('patients').upsert(packets, { onConflict: 'id', ignoreDuplicates: true })
  if (error) {
    console.error(error.message)
    process.exitCode = 1
  } else {
    console.log(`Submitted ${packets.length} synthetic cases. Existing seed IDs were preserved.`)
  }
}
