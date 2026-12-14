import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { db, enqueue } from './db.js'
import { emptyFields, makeRecord, uploadPacket } from './record.js'
import { drainQueue, retryDelay, saveLocalPacket } from './sync-engine.js'

after(async () => { await db.delete() })

test('v1 migration strips legacy free text and removes invalid rows atomically', async () => {
  const legacy = new Dexie('niramaya-v1')
  legacy.version(1).stores({ queue: 'id,nextAttemptAt', demoPatients: 'id,synced_at' })
  const row = makeRecord(emptyFields(), {})
  row.payload.intake.transcript = 'IDENTITY_SENTINEL'
  delete row.payload.synthetic
  await legacy.demoPatients.put(row)
  await legacy.demoPatients.put({ id: crypto.randomUUID(), payload: {} })
  await legacy.queue.put({ id: row.id, record: row, attempts: 2, nextAttemptAt: 5000 })
  legacy.close(); await db.open()
  assert.equal(await db.demoPatients.count(), 1)
  assert.ok(!JSON.stringify(await db.demoPatients.toArray()).includes('SENTINEL'))
  assert.ok(!JSON.stringify(await db.queue.toArray()).includes('SENTINEL'))
  const [migrated] = await db.demoPatients.toArray()
  assert.ok(migrated.patient_id)
  assert.equal(migrated.patient_ref.household_code, 'UNL-INK')
  assert.equal((await db.households.get(migrated.household_id)).village, 'Unlinked')
  assert.equal((await db.patients.get(migrated.patient_id)).label, 'Unlinked')
})

test('household, patient and case packets drain in reference order', async () => {
  await db.queue.clear()
  const householdId = crypto.randomUUID(), patientId = crypto.randomUUID(), caseId = crypto.randomUUID()
  await db.queue.bulkAdd([
    { id: caseId, record: { id: caseId }, kind: 'case', priority: 2, destination: 'local', attempts: 0, nextAttemptAt: 0 },
    { id: patientId, record: { id: patientId }, kind: 'patient', priority: 1, destination: 'local', attempts: 0, nextAttemptAt: 0 },
    { id: householdId, record: { id: householdId }, kind: 'household', priority: 0, destination: 'local', attempts: 0, nextAttemptAt: 0 }
  ])
  const order = []
  await drainQueue({ database: db, isOnline: () => true, send: async (record, item) => { order.push(item.kind) } })
  assert.deepEqual(order, ['household', 'patient', 'case'])
})

test('Dexie commit precedes send; failed response persists, retries once per ID, and preserves original sync time', async () => {
  await db.queue.clear(); await db.demoPatients.clear()
  const record = makeRecord(emptyFields(), { source: 'sample' })
  await enqueue(record)
  let clock = 1000, requests = 0, fail = true
  const options = {
    database: db, now: () => clock, isOnline: () => true,
    send: async row => {
      requests++
      assert.equal((await db.queue.get(row.id)).id, row.id)
      await saveLocalPacket(db, uploadPacket(row), () => '2026-01-01T00:00:00.000Z')
      if (fail) throw new Error('response lost after server insert')
    }
  }
  await drainQueue(options)
  assert.equal(await db.demoPatients.count(), 1)
  assert.equal((await db.queue.get(record.id)).nextAttemptAt, 3000)
  db.close(); await db.open()
  assert.equal(await db.queue.count(), 1)
  clock = 2999; await drainQueue(options); assert.equal(requests, 1)
  clock = 3000; fail = false; await drainQueue(options)
  assert.equal(requests, 2); assert.equal(await db.queue.count(), 0)
  assert.equal(await db.demoPatients.count(), 1)
  assert.equal((await db.demoPatients.get(record.id)).synced_at, '2026-01-01T00:00:00.000Z')
})

test('backoff is 2, 4, 8, 16, 32, 60 seconds, capped; paused queue remains durable', async () => {
  await db.queue.clear()
  const record = makeRecord(emptyFields(), { source: 'sample' }); await enqueue(record)
  let clock = 0, calls = 0, online = false
  const options = { database: db, now: () => clock, isOnline: () => online, send: async () => { calls++; throw new Error('unreachable') } }
  await drainQueue(options); assert.equal(calls, 0); online = true
  for (const delay of [2000, 4000, 8000, 16000, 32000, 60000, 60000]) {
    await drainQueue(options)
    const pending = await db.queue.get(record.id)
    assert.equal(pending.nextAttemptAt - clock, delay); clock = pending.nextAttemptAt
  }
  assert.equal(retryDelay(1000), 60000)
  await drainQueue({ ...options, send: async () => {} })
  assert.equal(await db.queue.count(), 0)
})

test('pausing during a drain stops before sending the next committed packet', async () => {
  await db.queue.clear()
  await enqueue(makeRecord(emptyFields(), {})); await enqueue(makeRecord(emptyFields(), {}))
  let online = true, calls = 0
  await drainQueue({ database: db, isOnline: () => online, send: async () => { calls++; online = false } })
  assert.equal(calls, 1); assert.equal(await db.queue.count(), 1)
})

test('local rehearsals cannot drain a cloud packet or send local packets to the cloud', async () => {
  await db.queue.clear()
  await enqueue(makeRecord(emptyFields(), {}), 'https://synthetic-project.invalid')
  await enqueue(makeRecord(emptyFields(), {}), 'local')
  let calls = 0
  await drainQueue({ database: db, destination: 'local', isOnline: () => true, send: async () => calls++ })
  assert.equal(calls, 1)
  assert.equal(await db.queue.count(), 1)
  assert.equal((await db.queue.toArray())[0].destination, 'https://synthetic-project.invalid')
})
