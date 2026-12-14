import Dexie, { liveQuery } from 'dexie'
import { assertPacketSize, readRecord } from './record.js'

export const db = new Dexie('niramaya-v1')
db.version(1).stores({ queue: 'id,nextAttemptAt', demoPatients: 'id,synced_at' })
db.version(2).stores({ queue: 'id,nextAttemptAt', demoPatients: 'id,synced_at' }).upgrade(async tx => {
  await tx.table('queue').toCollection().modify(function (item) {
    const record = readRecord(item.record)
    if (record) item.record = record
    else delete this.value
  })
  await tx.table('demoPatients').toCollection().modify(function (row) {
    const record = readRecord(row)
    if (record) this.value = record
    else delete this.value
  })
})
db.version(3).stores({ cloudPatients: '[project+id],project' })
db.version(4).stores({ queue: 'id,nextAttemptAt,destination' }).upgrade(tx => tx.table('queue').toCollection().modify(item => { item.destination ??= 'local' }))

export const watchQueue = (callback, destination = 'local') => liveQuery(() => db.queue.where('destination').equals(destination).toArray()).subscribe(callback)

export function enqueue(record, destination = 'local') {
  assertPacketSize(record)
  return db.queue.add({ id: record.id, record, destination, attempts: 0, nextAttemptAt: 0 })
}
