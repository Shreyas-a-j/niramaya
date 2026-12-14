import { db } from './db.js'
import { upload } from './supabase.js'
import { drainQueue } from './sync-engine.js'

export const syncEvents = new EventTarget()
let running = false
let channel
const offlineKey = 'niramaya-simulate-offline'
let simulatedOffline = false
try { simulatedOffline = localStorage.getItem(offlineKey) === 'true' } catch { /* Storage may be disabled. */ }
export const isSimulatedOffline = () => simulatedOffline
export const canSync = () => navigator.onLine && !simulatedOffline

export function setSimulatedOffline(value) {
  simulatedOffline = value
  try { localStorage.setItem(offlineKey, String(value)) } catch { /* Keep the in-memory toggle. */ }
  syncEvents.dispatchEvent(new Event('connection'))
  if (canSync()) void flushQueue()
}

export async function flushQueue() {
  if (running || !canSync()) return
  running = true
  const drain = () => drainQueue({ database: db, send: upload, isOnline: canSync,
    onSynced: record => {
      syncEvents.dispatchEvent(new CustomEvent('synced', { detail: record }))
      channel?.postMessage(record)
    } })
  try {
    if (navigator.locks) {
      await navigator.locks.request('niramaya-upload', { ifAvailable: true }, lock => {
        if (lock) return drain()
      })
    } else {
      await drain()
    }
  } catch {
    syncEvents.dispatchEvent(new Event('storage-error'))
  } finally {
    running = false
  }
}

export function startSync() {
  if ('BroadcastChannel' in window) {
    channel = new BroadcastChannel('niramaya-sync')
    channel.onmessage = event => syncEvents.dispatchEvent(new CustomEvent('synced', { detail: event.data }))
  }
  const updateSimulatedConnection = event => {
    if (event.key !== offlineKey && event.key !== null) return
    simulatedOffline = event.newValue === 'true'
    syncEvents.dispatchEvent(new Event('connection'))
    if (canSync()) void flushQueue()
  }
  window.addEventListener('online', flushQueue)
  window.addEventListener('storage', updateSimulatedConnection)
  const timer = setInterval(flushQueue, 1000)
  void flushQueue()
  return () => {
    channel?.close(); channel = undefined
    clearInterval(timer)
    window.removeEventListener('online', flushQueue)
    window.removeEventListener('storage', updateSimulatedConnection)
  }
}
