import { createClient } from '@supabase/supabase-js'
import { liveQuery } from 'dexie'
import { db } from './db.js'
import { seedRecords } from './seed-data.js'
import { assertPacketSize, readRecord, uploadPacket } from './record.js'
import { readReviewEvent } from './review-model.js'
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
    let seenRows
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
          if (seenRows) for (const row of valid) if (!seenRows.has(row.id)) onInsert(row)
          seenRows = new Set(valid.map(row => row.id))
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
  let seenRows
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
        if (!Array.isArray(data)) throw new Error('Invalid case response.')
        if (!data.length) break
        const nextCursor = data.at(-1)?.id
        if (typeof nextCursor !== 'string' || nextCursor === cursor) throw new Error('Invalid pagination cursor.')
        rows.push(...data)
        cursor = nextCursor
      }
      if (closed) return
      const valid = rows.map(readRecord).filter(Boolean)
      if (seenRows) for (const row of valid) if (!seenRows.has(row.id)) onInsert(row)
      seenRows = new Set(valid.map(row => row.id))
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
        seenRows?.add(valid.id)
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

export async function uploadReview(event) {
  const clean = readReviewEvent(event)
  if (!clean) throw new Error('Invalid review action.')
  if (invalidConfig) throw new Error('Check the Supabase environment variables.')
  if (!client) return
  const { error } = await client.from('case_reviews').upsert(clean, { onConflict: 'id', ignoreDuplicates: true })
    .abortSignal(AbortSignal.timeout(12000))
  if (error) throw error
}

export function startReviewUpdates() {
  if (!client) return () => {}
  let closed = false, loading = false
  const store = rows => db.reviewEvents.bulkPut(rows.map(readReviewEvent).filter(Boolean).map(event => ({ ...event, destination: queueDestination })))
  async function refresh() {
    if (closed || loading) return
    loading = true
    try {
      const rows = []
      let cursor
      while (!closed) {
        let query = client.from('case_reviews').select('*').order('id').limit(200)
        if (cursor) query = query.gt('id', cursor)
        const { data, error } = await query.abortSignal(AbortSignal.timeout(12000))
        if (error || !Array.isArray(data)) return
        if (!data.length) break
        const next = data.at(-1)?.id
        if (typeof next !== 'string' || next === cursor) return
        rows.push(...data); cursor = next
      }
      if (!closed) await store(rows)
    } catch { /* Local review actions remain durable until the connection returns. */ }
    finally { loading = false }
  }
  const channel = client.channel(`reviews-${crypto.randomUUID()}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'case_reviews' }, ({ new: event }) => {
      if (!closed && readReviewEvent(event)) void store([event]).catch(() => {})
    }).subscribe(status => { if (!closed && ['SUBSCRIBED', 'CHANNEL_ERROR', 'TIMED_OUT'].includes(status)) void refresh() })
  void refresh()
  const timer = setInterval(refresh, 15000)
  window.addEventListener('online', refresh)
  return () => { closed = true; clearInterval(timer); window.removeEventListener('online', refresh); void client.removeChannel(channel) }
}
