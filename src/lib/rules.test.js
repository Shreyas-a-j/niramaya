import { test } from 'node:test'
import assert from 'node:assert/strict'
import { scoreTriage } from './rules.js'
import { emptyFields, makeRecord, packetBytes } from './record.js'

test('empty and mild cold records stay GREEN', () => {
  assert.deepEqual(scoreTriage(), { level: 'GREEN', reasons: [], score: 0 })
  assert.equal(scoreTriage({ symptoms: ['runny_nose', 'cough'] }).level, 'GREEN')
})
test('either maternal BP reading is sufficient at the inclusive boundary', () => {
  for (const vitals of [{ bpSystolicMmHg: 140 }, { bpDiastolicMmHg: 90 }]) {
    assert.deepEqual(scoreTriage({ patient: { pregnant: true }, vitals }).reasons, ['maternal_bp'])
  }
  assert.equal(scoreTriage({ patient: { pregnant: true }, vitals: { bpSystolicMmHg: 139, bpDiastolicMmHg: 89 } }).level, 'GREEN')
})
test('maternal warning signs preserve all matching reasons', () => {
  const result = scoreTriage({ patient: { pregnant: true }, symptoms: ['bleeding', 'reduced_fetal_movement'] })
  assert.deepEqual(result, { level: 'RED', reasons: ['maternal_bleeding', 'maternal_movement'], score: 200 })
})
test('pediatric fast breathing uses age bands and feeding and convulsions escalate', () => {
  for (const [ageMonths, threshold] of [[1, 60], [2, 50], [11, 50], [12, 40], [59, 40]]) {
    const patient = { ageMonths }
    assert.equal(scoreTriage({ patient, vitals: { respiratoryRateBpm: threshold - 1 } }).level, 'GREEN')
    assert.equal(scoreTriage({ patient, vitals: { respiratoryRateBpm: threshold } }).level, 'AMBER')
    for (const danger of ['convulsions', 'not_feeding']) assert.equal(scoreTriage({ patient, symptoms: [danger] }).level, 'RED')
  }
})
test('fever duration is strictly greater than three days and stiffness takes priority', () => {
  assert.equal(scoreTriage({ symptoms: ['fever'], durationHours: 72 }).level, 'GREEN')
  assert.equal(scoreTriage({ symptoms: ['fever'], durationHours: 73 }).level, 'AMBER')
  assert.equal(scoreTriage({ vitals: { temperatureC: 39 } }).level, 'AMBER')
  assert.equal(scoreTriage({ symptoms: ['stiff_neck'], vitals: { temperatureC: 39 } }).level, 'RED')
})
test('cardiac edges and unknown vitals', () => {
  assert.equal(scoreTriage({ vitals: { spo2Percent: 92, pulseBpm: 120 } }).level, 'GREEN')
  assert.equal(scoreTriage({ vitals: { spo2Percent: 91 } }).level, 'RED')
  assert.equal(scoreTriage({ vitals: { pulseBpm: 121 } }).level, 'AMBER')
  assert.equal(scoreTriage({ symptoms: ['chest_pain'] }).level, 'RED')
  assert.equal(scoreTriage({ vitals: { spo2Percent: null } }).level, 'GREEN')
})
test('FHIR subjects link back to the patient, including the BP panel', () => {
  const fields = emptyFields()
  fields.vitals.bpSystolicMmHg = 142
  fields.vitals.spo2Percent = 90
  const row = makeRecord(fields, { source: 'typed', locale: 'en-IN', transcript: '' })
  assert.equal(row.fhir.entry.length, 3)
  for (const { resource } of row.fhir.entry.slice(1)) assert.equal(resource.subject.reference, row.fhir.entry[0].fullUrl)
  assert.equal(row.fhir.entry[2].resource.component[1].dataAbsentReason.coding[0].code, 'unknown')
  assert.ok(packetBytes(row) < 120000)
})
test('packet limit measures full serialized UTF-8 data', () => {
  const intake = { source: 'typed', locale: 'kn-IN', transcript: 'ಆ'.repeat(40000) }
  assert.throws(() => makeRecord(emptyFields(), intake), /120 KB/)
})
