import 'fake-indexeddb/auto'
import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { db } from './db.js'
import { demoSeed, ensureDemoSeed } from './demo-seed.js'

after(async () => { await db.delete() })

test('bundled seed loads with no network and reruns without duplicates', async () => {
  const first = await ensureDemoSeed(db, 1_700_000_000_000)
  assert.ok(first.seeded)
  assert.ok(first.households.length >= 5)
  assert.ok(first.patients.length >= 9)
  assert.equal(first.cases.length, 33)
  const counts = [await db.households.count(), await db.patients.count(), await db.demoPatients.count()]
  await ensureDemoSeed(db, 1_700_000_100_000)
  assert.deepEqual([await db.households.count(), await db.patients.count(), await db.demoPatients.count()], counts)
  const sample = (await db.demoPatients.toArray()).find(row => row.patient_id && row.patient_ref?.household_code === 'K7-4F2')
  assert.ok(sample)
  assert.ok(!JSON.stringify(sample).includes('label'))
})

test('seed assigns history to the three demo patients and two households', () => {
  const { households, patients, cases } = demoSeed(1_700_000_000_000)
  const byCode = Object.fromEntries(households.map(row => [row.code, row]))
  assert.equal(byCode['K7-4F2'].id, patients.find(row => row.label === 'Lakshmi').householdId)
  assert.equal(byCode['K7-4F2'].id, patients.find(row => row.label === 'Arjun').householdId)
  assert.notEqual(byCode['K7-4F2'].id, byCode['R2-9QD'].id)
  const demoCases = cases.filter(row => ['K7-4F2', 'R2-9QD'].includes(row.patient_ref?.household_code))
  assert.equal(demoCases.length, 3)
  assert.deepEqual(demoCases.map(row => row.level).sort(), ['AMBER', 'AMBER', 'GREEN'])
})
