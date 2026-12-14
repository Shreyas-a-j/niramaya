import seed from '../data/demoSeed.json' with { type: 'json' }
import { extract } from './extract.js'
import { casePatient, makeHousehold, makePatient, stableUuid } from './household-model.js'
import { makeRecord } from './record.js'
import { seedRecords } from './seed-data.js'

export const seedVersion = 1
const DAY = 24 * 60 * 60 * 1000

export const demoHouseholds = seed.households.map(makeHousehold)
export const demoPatients = seed.patients.map(makePatient)
const history = seed.history

const otherHouseholds = [
  makeHousehold({ id: '33333333-3333-4333-8333-333333333333', code: 'T1-234', village: 'Tumakuru' }),
  makeHousehold({ id: '44444444-4444-4444-8444-444444444444', code: 'U2-567', village: 'Mandya' }),
  makeHousehold({ id: '55555555-5555-4555-8555-555555555555', code: 'V3-890', village: 'Hassan' })
]
const otherPatients = [
  ['61111111-1111-4111-8111-111111111111', 0, 'M1', 41, 'female'],
  ['62222222-2222-4222-8222-222222222222', 0, 'M2', 19, 'male'],
  ['63333333-3333-4333-8333-333333333333', 1, 'M1', 58, 'male'],
  ['64444444-4444-4444-8444-444444444444', 1, 'M2', 2, 'female'],
  ['65555555-5555-4555-8555-555555555555', 2, 'M1', 29, 'female'],
  ['66666666-6666-4666-8666-666666666666', 2, 'M2', 8, 'male']
].map(([id, householdIndex, memberCode, ageYears, sex], index) => makePatient({
  id, householdId: otherHouseholds[householdIndex].id, memberCode, ageYears, sex, label: `Demo ${index + 1}`
}))

export function demoSeed(now = Date.now()) {
  const households = [...demoHouseholds, ...otherHouseholds]
  const patients = [...demoPatients, ...otherPatients]
  const byId = new Map(patients.map(patient => [patient.id, patient]))
  const householdById = new Map(households.map(household => [household.id, household]))
  const historyCases = history.map((entry, index) => {
    const patient = byId.get(entry.patientId)
    return makeRecord(extract(entry.transcript), { source: 'sample', locale: 'en-IN', transcript: entry.transcript }, {
      id: stableUuid(`niramaya-demo-history:${index}:${entry.patientId}`),
      createdAt: new Date(now - entry.daysAgo * DAY).toISOString(),
      patient: casePatient(patient, householdById.get(patient.householdId))
    })
  })
  const otherCases = seedRecords(now).map((row, index) => {
    const patient = otherPatients[index % otherPatients.length]
    return makeRecord(row.payload, row.payload.intake, {
      id: row.id, createdAt: row.created_at,
      patient: casePatient(patient, householdById.get(patient.householdId))
    })
  })
  return { households, patients, cases: [...historyCases, ...otherCases] }
}

export async function ensureDemoSeed(database, now = Date.now()) {
  return database.transaction('rw', database.households, database.patients, database.demoPatients, database.meta, async () => {
    const marker = await database.meta.get('demo-seed')
    const seededAt = Number(marker?.seededAt) || now
    const bundle = demoSeed(seededAt)
    await database.households.bulkPut(bundle.households)
    await database.patients.bulkPut(bundle.patients)
    await database.demoPatients.bulkPut(bundle.cases.map(row => ({ ...row, synced_at: row.created_at })))
    await database.meta.put({ key: 'demo-seed', version: seedVersion, seededAt, at: new Date(now).toISOString() })
    return { ...bundle, seeded: !marker }
  })
}
