import { db } from './db.js'
import { upload } from './supabase.js'

export const syncEvents = new EventTarget()
let running = false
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
  try {
    if (navigator.locks) {
      await navigator.locks.request('niramaya-upload', { ifAvailable: true }, lock => {
        if (lock) return drainQueue()
      })
    } else {
      await drainQueue()
    }
  } catch {
    syncEvents.dispatchEvent(new Event('storage-error'))
  } finally {
    running = false
  }
}

async function drainQueue() {
  const due = await db.queue.where('nextAttemptAt').belowOrEqual(Date.now()).sortBy('nextAttemptAt')
  for (const item of due) {
    if (!canSync()) break
    try {
      await upload(item.record)
      await db.queue.delete(item.id)
      syncEvents.dispatchEvent(new CustomEvent('synced', { detail: item.record }))
    } catch {
      const attempts = item.attempts + 1
      await db.queue.update(item.id, {
        attempts, nextAttemptAt: Date.now() + Math.min(60_000, 1000 * 2 ** Math.min(attempts, 6))
      })
    }
  }
}

export function startSync() {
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
    clearInterval(timer)
    window.removeEventListener('online', flushQueue)
    window.removeEventListener('storage', updateSimulatedConnection)
  }
}
