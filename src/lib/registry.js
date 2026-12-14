import { db } from './db.js'
import {
  casePatient, followUpCandidate, householdPacket, makeHousehold, makePatient, nextMemberCode,
  patientPacket, readHousehold, readPatient, uniqueHouseholdCode
} from './household-model.js'
import { makeRecord } from './record.js'

export async function saveVisit({ fields, intake, patient, household, followUpOf, locale = 'en-IN', destination = 'local' }) {
  const ref = casePatient(patient, household)
  const record = makeRecord(fields, { ...intake, locale }, { patient: ref, followUpOf })
  await db.transaction('rw', db.queue, db.submitted, db.households, db.patients, db.demoPatients, async () => {
    await db.households.put(household)
    await db.patients.put(patient)
    await db.demoPatients.put(record)
    for (const [kind, packet, priority] of [
      ['household', householdPacket(household), 0],
      ['patient', patientPacket(patient), 1]
    ]) {
      if (!(await db.queue.get(packet.id))) {
        await db.queue.add({ id: packet.id, record: packet, kind, priority, destination, attempts: 0, nextAttemptAt: 0 })
      }
    }
    await db.queue.add({ id: record.id, record, kind: 'case', priority: 2, destination, attempts: 0, nextAttemptAt: 0 })
    await db.submitted.put({
      id: record.id, destination, created_at: record.created_at, level: record.level, patient_id: record.patient_id
    })
  })
  return record
}

export async function applyCardScan(database, card, now = Date.now()) {
  const code = String(card.householdCode ?? '').trim().toUpperCase()
  let household = await database.households.where('code').equals(code).first()
  const created = !household
  if (!household) household = makeHousehold({ code, village: 'From card' })
  const existing = await database.patients.where('householdId').equals(household.id).toArray()
  const scanned = []
  await database.transaction('rw', database.households, database.patients, async () => {
    if (created) await database.households.add(household)
    for (const member of card.members) {
      let patient = existing.find(row => row.memberCode === member.memberCode)
      if (!patient) {
        patient = makePatient({
          householdId: household.id, memberCode: member.memberCode,
          ageYears: member.age, sex: member.sex, label: '', createdAt: new Date(now).toISOString()
        })
        await database.patients.add(patient)
      }
      scanned.push(patient)
    }
  })
  const members = await database.patients.where('householdId').equals(household.id).toArray()
  return { household, members, scanned, created }
}

export async function lookupMember(database, householdCode, memberCode) {
  const household = await database.households.where('code').equals(String(householdCode).toUpperCase()).first()
  if (!household) return null
  const patient = await database.patients.where('householdId').equals(household.id)
    .filter(row => row.memberCode === String(memberCode).toUpperCase()).first()
  if (!patient) return null
  const members = await database.patients.where('householdId').equals(household.id).toArray()
  return { household, patient, members }
}

export async function patientCases(database, patientId) {
  return database.demoPatients.where('patient_id').equals(patientId).toArray()
}

export async function followUpFor(database, patientId, now = Date.now()) {
  const rows = await patientCases(database, patientId)
  return followUpCandidate(rows, patientId, now)
}

export async function setCaseStatus(database, caseId, status) {
  const next = status === 'closed' ? 'closed' : 'open'
  await database.demoPatients.update(caseId, { status: next })
  return database.demoPatients.get(caseId)
}

export async function registerHousehold({ village, members, now = Date.now() }) {
  const codes = (await db.households.toArray()).map(row => row.code)
  const household = makeHousehold({ code: uniqueHouseholdCode(codes), village })
  const patients = members.map((member, index) => makePatient({
    householdId: household.id, memberCode: `M${index + 1}`,
    label: member.label, ageYears: Number(member.ageYears), sex: member.sex,
    createdAt: new Date(now).toISOString()
  }))
  await db.transaction('rw', db.households, db.patients, async () => {
    await db.households.add(household)
    await db.patients.bulkAdd(patients)
  })
  return { household, patients }
}

export async function nextMember(householdId) {
  const members = await db.patients.where('householdId').equals(householdId).toArray()
  return nextMemberCode(members)
}

export async function addMember(householdId, input, now = Date.now()) {
  const memberCode = await nextMember(householdId)
  const patient = makePatient({
    householdId, memberCode, label: input.label, ageYears: Number(input.ageYears),
    sex: input.sex, createdAt: new Date(now).toISOString()
  })
  await db.patients.add(patient)
  return patient
}

export async function registrySnapshot(database = db) {
  const [households, patients] = await Promise.all([database.households.toArray(), database.patients.toArray()])
  return {
    households: households.map(readHousehold).filter(Boolean),
    patients: patients.map(readPatient).filter(Boolean)
  }
}
