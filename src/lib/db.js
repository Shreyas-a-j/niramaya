import Dexie, { liveQuery } from 'dexie'
import { unlinkedForCase } from './household-model.js'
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

db.version(5).stores({ reviewEvents: '[destination+id],destination,case_id', submitted: '[destination+id],destination' }).upgrade(async tx => {
  const queued = await tx.table('queue').toArray()
  await tx.table('submitted').bulkPut(queued.filter(item => item.kind !== 'review').map(({ record, destination }) => ({
    id: record.id, destination, created_at: record.created_at, level: record.level
  })))
})

db.version(6).stores({
  queue: 'id,nextAttemptAt,destination',
  demoPatients: 'id,synced_at,patient_id',
  households: 'id,code',
  patients: 'id,household_id,member_code',
  meta: 'key'
}).upgrade(async tx => {
  const households = tx.table('households'), patients = tx.table('patients')
  async function unlink(row) {
    if (!row || row.patient_id) return row
    const ids = unlinkedForCase(row)
    if (!(await households.get(ids.household.id))) await households.add(ids.household)
    if (!(await patients.get(ids.patient.id))) await patients.add(ids.patient)
    return {
      ...row, patient_id: ids.patient.id, household_id: ids.household.id, patient_ref: ids.ref,
      follow_up_of: row.follow_up_of ?? null, status: row.status ?? 'open'
    }
  }
  const cases = await tx.table('demoPatients').toArray()
  for (const row of cases) {
    const next = await unlink(row)
    if (next !== row) await tx.table('demoPatients').put(next)
  }
  const queued = await tx.table('queue').toArray()
  for (const item of queued) {
    if (item.kind === 'review' || !item.record || item.record.patient_id) continue
    await tx.table('queue').put({ ...item, record: await unlink(item.record) })
  }
})

db.version(7).stores({
  patients: 'id,householdId,memberCode'
})

export const watchQueue = (callback, destination = 'local') => liveQuery(() => db.queue.where('destination').equals(destination)
  .filter(item => (item.kind ?? 'case') === 'case').toArray()).subscribe(callback)

export function enqueue(record, destination = 'local') {
  assertPacketSize(record)
  return db.transaction('rw', db.queue, db.submitted, async () => {
    await db.queue.add({ id: record.id, record, kind: 'case', priority: 2, destination, attempts: 0, nextAttemptAt: 0 })
    await db.submitted.put({ id: record.id, destination, created_at: record.created_at, level: record.level, patient_id: record.patient_id })
  })
}
