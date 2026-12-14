import Dexie, { liveQuery } from 'dexie'
import { assertPacketSize } from './record.js'

export const db = new Dexie('niramaya-v1')
db.version(1).stores({ queue: 'id,nextAttemptAt', demoPatients: 'id,synced_at' })

export const watchQueue = callback => liveQuery(() => db.queue.toArray()).subscribe(callback)

export function enqueue(record) {
  assertPacketSize(record)
  return db.queue.add({ id: record.id, record, attempts: 0, nextAttemptAt: 0 })
}
