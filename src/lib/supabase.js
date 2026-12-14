import { createClient } from '@supabase/supabase-js'
import { liveQuery } from 'dexie'
import { db } from './db.js'
import { seedRecords } from './seed-data.js'
import { assertPacketSize, readRecord, uploadPacket } from './record.js'
import { saveLocalPacket } from './sync-engine.js'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()
const cloud = url && key
export const configError = Boolean(url || key) && !cloud
export const localRehearsal = new URLSearchParams(window.location.search).get('local') === '1'
export const queueDestination = !localRehearsal && cloud ? url : 'local'
let client
if (cloud && !localRehearsal) {
  try {
    client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
    })
  } catch {
    client = undefined
  }
}
export const cloudMode = Boolean(client)
export const invalidConfig = !localRehearsal && (configError || Boolean(cloud && !client))

export async function upload(record) {
  assertPacketSize(record)
  if (invalidConfig) throw new Error('Check the Supabase environment variables.')
  const packet = uploadPacket(record)
  if (!client) {
    await saveLocalPacket(db, packet)
    return
  }
  const { error } = await client.from('patients').upsert(packet, {
    onConflict: 'id', ignoreDuplicates: true
  }).abortSignal(AbortSignal.timeout(12000))
  if (error) throw error
}

export function subscribeCases({ onSnapshot, onInsert, onStatus }) {
  if (invalidConfig) {
    onStatus('config')
    return () => {}
  }
  if (!client) {
    let closed = false
    let subscription
    const seed = db.transaction('rw', db.demoPatients, async () => {
      const seedId = '63a9c100-d838-4de5-8abb-000000000001'
      if (!(await db.demoPatients.get(seedId))) {
        await db.demoPatients.bulkAdd(seedRecords().map(row => ({ ...row, synced_at: row.created_at })))
      }
    })
    seed.then(() => {
      if (closed) return
      subscription = liveQuery(() => db.demoPatients.toArray()).subscribe({
        next(rows) {
          const valid = rows.map(readRecord).filter(Boolean)
          onSnapshot(valid); onStatus(valid.length < rows.length ? 'invalid' : 'local')
        },
        error() { onStatus('error') }
      })
    }).catch(() => { if (!closed) onStatus('error') })
    return () => { closed = true; subscription?.unsubscribe() }
  }

  let closed = false
  let loading = false
  let live = false
  let receivedSnapshot = false
  void db.cloudPatients.where('project').equals(url).toArray().then(rows => {
    if (!closed && !receivedSnapshot) onSnapshot(rows.map(readRecord).filter(Boolean))
  }).catch(() => {})
  async function refresh() {
    if (closed || loading) return
    loading = true
    try {
      // Page in a stable order so deployments with a low PostgREST row limit retain all cases.
      const rows = []
      let cursor
      while (!closed) {
        let query = client.from('patients').select('*').order('id').limit(200)
        if (cursor) query = query.gt('id', cursor)
        const { data, error } = await query.abortSignal(AbortSignal.timeout(12000))
        if (error) throw error
        if (!data.length) break
        rows.push(...data)
        cursor = data.at(-1).id
      }
      if (closed) return
      const valid = rows.map(readRecord).filter(Boolean)
      receivedSnapshot = true
      onSnapshot(valid)
      onStatus(valid.length < rows.length ? 'invalid' : live ? 'live' : 'refreshing')
      await db.transaction('rw', db.cloudPatients, async () => {
        await db.cloudPatients.where('project').equals(url).delete()
        await db.cloudPatients.bulkPut(valid.map(row => ({ ...row, project: url })))
      }).catch(() => {})
    } catch {
      if (!closed) onStatus('error')
    } finally {
      loading = false
    }
  }
  const channel = client.channel(`patients-${crypto.randomUUID()}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'patients' }, ({ new: row }) => {
      const valid = readRecord(row)
      if (!closed && valid) {
        onInsert(valid)
        void db.cloudPatients.put({ ...valid, project: url }).catch(() => {})
      }
      else if (!closed) onStatus('invalid')
    })
    .subscribe(status => {
      if (closed) return
      live = status === 'SUBSCRIBED'
      if (live || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') void refresh()
    })
  void refresh()
  const poll = setInterval(refresh, 15000)
  window.addEventListener('online', refresh)
  return () => {
    closed = true
    clearInterval(poll)
    window.removeEventListener('online', refresh)
    void client.removeChannel(channel)
  }
}
