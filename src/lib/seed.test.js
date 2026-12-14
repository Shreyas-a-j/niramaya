import 'fake-indexeddb/auto'
import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { db } from './db.js'
import { demoSeed, ensureDemoSeed } from './demo-seed.js'
import { decodeHousehold, encodeMember } from './qr.js'
import { applyCardScan, lookupMember, patientCases } from './registry.js'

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

test('seed assigns history to the three independent demo patients', () => {
  const { households, patients, cases } = demoSeed(1_700_000_000_000)
  const byCode = Object.fromEntries(households.map(row => [row.code, row]))
  assert.equal(byCode['K7-4F2'].id, patients.find(row => row.label === 'Lakshmi').householdId)
  assert.equal(byCode['M4-8NP'].id, patients.find(row => row.label === 'Arjun').householdId)
  assert.equal(byCode['R2-9QD'].id, patients.find(row => row.label === 'Meena').householdId)
  assert.notEqual(byCode['K7-4F2'].id, byCode['M4-8NP'].id)
  assert.notEqual(byCode['K7-4F2'].id, byCode['R2-9QD'].id)
  const demoCases = cases.filter(row => ['K7-4F2', 'M4-8NP', 'R2-9QD'].includes(row.patient_ref?.household_code))
  assert.equal(demoCases.length, 3)
  assert.deepEqual(demoCases.map(row => row.level).sort(), ['AMBER', 'AMBER', 'GREEN'])
})

test('card scan and manual lookup fetch seeded patient and past cases', async () => {
  await ensureDemoSeed(db, 1_700_000_000_000)
  const payload = encodeMember({ householdCode: 'K7-4F2', memberCode: 'M1', age: 34, sex: 'female' })
  const scanned = await applyCardScan(db, decodeHousehold(payload))
  assert.equal(scanned.created, false)
  assert.equal(scanned.members.length, 1)
  assert.equal(scanned.scanned[0].label, 'Lakshmi')
  const cases = await patientCases(db, scanned.scanned[0].id)
  assert.equal(cases.length, 1)
  assert.equal(cases[0].level, 'AMBER')

  const found = await lookupMember(db, 'M4-8NP', 'M1')
  assert.ok(found)
  assert.equal(found.patient.label, 'Arjun')
  assert.equal(found.members.length, 1)
})
