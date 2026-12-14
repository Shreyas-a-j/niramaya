import { test } from 'node:test'
import assert from 'node:assert/strict'
import { assertPacketSize, emptyFields, makeRecord, packetBytes, readRecord, uploadPacket } from './record.js'

test('storage boundary drops raw notes, arbitrary keys, and identity-like fields', () => {
  const fields = { ...emptyFields(), name: 'IDENTITY_SENTINEL', phone: 'CONTACT_SENTINEL' }
  fields.symptoms = ['cough', 'IDENTITY_SENTINEL']
  const row = makeRecord(fields, { source: 'typed', locale: 'en-IN', transcript: 'IDENTITY_SENTINEL', phone: 'CONTACT_SENTINEL' })
  assert.equal(row.payload.synthetic, true)
  assert.ok(!JSON.stringify(row).includes('SENTINEL'))
  assert.deepEqual(row.payload.symptoms, ['cough'])
  assert.match(row.payload.intake.transcript, /^Synthetic case/)
})

test('public rows are validated, recomputed, and stripped of extra fields', () => {
  for (const row of [null, {}, { id: 'bad' }, { id: crypto.randomUUID(), payload: {} }]) assert.equal(readRecord(row), null)
  const fields = emptyFields(); fields.symptoms = ['chest_pain']
  const row = makeRecord(fields, { transcript: 'IDENTITY_SENTINEL' })
  row.level = 'GREEN'; row.score = 0; row.payload.name = 'IDENTITY_SENTINEL'
  row.fhir = { resourceType: 'Patient', name: 'IDENTITY_SENTINEL' }
  const safe = readRecord(row)
  assert.equal(safe.level, 'RED')
  assert.ok(!JSON.stringify(safe).includes('SENTINEL'))
  assert.equal(safe.fhir.resourceType, 'Bundle')
})

test('wire bytes exclude sync metadata and count multibyte UTF-8', () => {
  const row = { text: 'ಕನ್ನಡ हिन्दी', synced_at: '2026-01-01' }
  assert.equal(packetBytes(row), Buffer.byteLength(JSON.stringify(uploadPacket(row))))
  assert.ok(packetBytes(row) > JSON.stringify(uploadPacket(row)).length)
  const base = packetBytes({ text: '' })
  assert.doesNotThrow(() => assertPacketSize({ text: 'a'.repeat(119999 - base) }))
  assert.throws(() => assertPacketSize({ text: 'a'.repeat(120000 - base) }), /120 KB/)
  assert.throws(() => assertPacketSize({ text: 'ಆ'.repeat(40000) }), /120 KB/)
})

test('patient packets carry code, age and sex but never the label, and stay under 120 KB', () => {
  const fields = emptyFields(); fields.symptoms = ['fever']; fields.vitals.temperatureC = 39.1
  const patient = {
    id: 'a1111111-1111-4111-8111-111111111111', householdId: '11111111-1111-4111-8111-111111111111',
    householdCode: 'K7-4F2', memberCode: 'M1', ageYears: 34, sex: 'female', village: 'Kolar', label: 'DEVICE_LABEL'
  }
  const row = makeRecord(fields, { transcript: 'Synthetic case.' }, { patient })
  assert.equal(row.patient_id, patient.id)
  assert.equal(row.patient_ref.household_code, 'K7-4F2')
  assert.equal(row.patient_ref.village, 'Kolar')
  assert.ok(!JSON.stringify(row).includes('DEVICE_LABEL'))
  assert.equal(row.fhir.entry[0].resource.identifier[0].value, 'K7-4F2-M1')
  assert.equal(row.fhir.entry[0].resource.gender, 'female')
  assert.ok(!JSON.stringify(row.fhir).includes('name'))
  assert.ok(packetBytes(row) < 120000)
  assert.deepEqual(readRecord(row).patient_ref, row.patient_ref)
})

test('FHIR IDs remain stable across validation, polling, and sanitization', () => {
  const fields = emptyFields(); fields.vitals.pulseBpm = 82; fields.symptoms = ['cough']
  const record = makeRecord(fields, {})
  assert.deepEqual(readRecord(record), record)
  record.fhir = {}
  assert.deepEqual(readRecord(record).fhir, readRecord(record).fhir)
})
