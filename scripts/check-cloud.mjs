import { createClient } from '@supabase/supabase-js'

const url = process.env.VITE_SUPABASE_URL?.trim()
const key = process.env.VITE_SUPABASE_ANON_KEY?.trim()
if (!url && !key) {
  console.log('Local IndexedDB mode: no Supabase configuration is required.')
} else if (!url || !key) {
  console.error('Set both VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, or leave both blank.')
  process.exitCode = 1
} else {
  let role
  try { role = JSON.parse(Buffer.from(key.split('.')[1] ?? '', 'base64url').toString()).role } catch { /* Modern publishable key. */ }
  if (key.startsWith('sb_secret_') || role === 'service_role') {
    console.error('Use the public publishable/anon key. Secret keys do not belong in VITE_* variables.')
    process.exitCode = 1
  } else {
    try {
      const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
      const { data, error } = await client.from('patients').select('id').limit(1).abortSignal(AbortSignal.timeout(10000))
      if (error) throw error
      if (!Array.isArray(data)) throw new Error('The configured URL did not return a Supabase row response.')
      console.log('Supabase public read check passed. Run npm run seed, then verify a cross-browser intake on /doctor.')
    } catch (error) {
      console.error(error.code === 'PGRST205'
        ? 'The patients table is missing. Run supabase/schema.sql in this project’s SQL editor, then retry npm run check:cloud.'
        : `Supabase check failed: ${error.message}`)
      process.exitCode = 1
    }
  }
}
