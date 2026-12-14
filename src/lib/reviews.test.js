import 'fake-indexeddb/auto'
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { db, enqueue } from './db.js'
import { emptyFields, makeRecord } from './record.js'
import { readReviewEvent, reviewState } from './review-model.js'
import { saveReviewAction } from './reviews.js'
import { drainQueue, saveLocalPacket } from './sync-engine.js'
after(async () => db.delete())
const caseId = crypto.randomUUID()

test('doctor accepts, adds a safe note, completes and reopens a persistent case', async () => {
  assert.equal(reviewState().state, 'awaiting')
  await assert.rejects(() => saveReviewAction(caseId, 'complete', { outcome: 'reviewed' }))
  await saveReviewAction(caseId, 'accept')
  await saveReviewAction(caseId, 'note', { note_code: 'information_requested', name: 'IDENTITY_SENTINEL' })
  await saveReviewAction(caseId, 'complete', { outcome: 'follow_up' })
  db.close(); await db.open()
  const events = await db.reviewEvents.toArray()
  assert.equal(reviewState(events).state, 'completed'); assert.equal(reviewState(events).outcome, 'follow_up')
  assert.ok(!JSON.stringify(events).includes('SENTINEL'))
  await assert.rejects(() => saveReviewAction(caseId, 'note', { note_code: 'reviewed' }))
  await saveReviewAction(caseId, 'reopen')
  assert.equal(reviewState(await db.reviewEvents.toArray()).state, 'awaiting')
})
test('arbitrary comments and invalid remote actions are rejected', async () => {
  const event = { id: crypto.randomUUID(), case_id: caseId, action: 'note', note_code: 'IDENTITY_SENTINEL', created_at: new Date().toISOString() }
  assert.equal(readReviewEvent(event), null)
  assert.equal(readReviewEvent({ ...event, action: 'complete', outcome: 'cured' }), null)
  assert.equal(reviewState([event, null, {}]).state, 'awaiting')
})
test('concurrent acceptance is atomic; a late acceptance cannot undo completion', async () => {
  const id = crypto.randomUUID()
  const attempts = await Promise.allSettled([saveReviewAction(id, 'accept'), saveReviewAction(id, 'accept')])
  assert.equal(attempts.filter(result => result.status === 'fulfilled').length, 1)
  const completion = await saveReviewAction(id, 'complete', { outcome: 'referred' })
  const late = { ...completion, id: crypto.randomUUID(), action: 'accept', outcome: null, created_at: new Date(Date.parse(completion.created_at) + 1).toISOString() }
  assert.equal(reviewState([completion, late]).state, 'completed')
})
test('review delivery retries the same event ID without duplicating history or packet counters', async () => {
  await db.queue.clear()
  const id = crypto.randomUUID(); await saveReviewAction(id, 'accept')
  const received = new Map(); let clock = 0, fail = true, packetEvents = 0
  const options = { database: db, isOnline: () => true, now: () => clock,
    send: async (event, item) => { assert.equal(item.kind, 'review'); received.set(event.id, event); if (fail) throw new Error('response lost') },
    onSynced: (_, item) => { if (item.kind !== 'review') packetEvents++ } }
  await drainQueue(options); assert.equal(await db.queue.count(), 1)
  clock = 2000; fail = false; await drainQueue(options)
  assert.equal(received.size, 1); assert.equal(await db.queue.count(), 0); assert.equal(packetEvents, 0)
})
test('submission tracking commits with intake and separates project histories', async () => {
  const row = makeRecord(emptyFields(), {})
  await enqueue(row, 'project-a')
  assert.equal((await db.submitted.get(['project-a', row.id])).level, row.level)
  assert.equal(await db.submitted.get(['project-b', row.id]), undefined)
  await saveLocalPacket(db, row)
  assert.equal(await db.demoPatients.count(), 1)
})
