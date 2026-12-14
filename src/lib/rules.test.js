import { test } from 'node:test'
import assert from 'node:assert/strict'
import { scoreTriage } from './rules.js'
import { assertPacketSize, emptyFields, makeRecord, packetBytes } from './record.js'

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
  assert.throws(() => assertPacketSize({ intake }), /120 KB/)
})

const ruleCases = [
  ['maternal_bp', { patient: { pregnant: true }, vitals: { bpSystolicMmHg: 140 } }, { patient: { pregnant: true }, vitals: { bpSystolicMmHg: 139, bpDiastolicMmHg: 89 } }, 'RED'],
  ['maternal_bleeding', { patient: { pregnant: true }, symptoms: ['bleeding'] }, { patient: { pregnant: false }, symptoms: ['bleeding'] }, 'RED'],
  ['maternal_movement', { symptoms: ['reduced_fetal_movement'] }, {}, 'RED'],
  ['maternal_headache', { patient: { pregnant: true }, symptoms: ['severe_headache'] }, { patient: { pregnant: false }, symptoms: ['severe_headache'] }, 'RED'],
  ['maternal_vision', { patient: { pregnant: true }, symptoms: ['vision_changes'] }, { symptoms: ['vision_changes'] }, 'RED'],
  ['child_breathing', { patient: { ageMonths: 59 }, vitals: { respiratoryRateBpm: 40 } }, { patient: { ageMonths: 60 }, vitals: { respiratoryRateBpm: 40 } }, 'AMBER'],
  ['child_convulsions', { patient: { ageMonths: 59 }, symptoms: ['convulsions'] }, { patient: { ageMonths: 60 }, symptoms: ['convulsions'] }, 'RED'],
  ['child_feeding', { patient: { ageMonths: 12 }, symptoms: ['not_feeding'] }, { patient: { ageMonths: 60 }, symptoms: ['not_feeding'] }, 'RED'],
  ['young_infant_fever', { patient: { ageMonths: 2 }, vitals: { temperatureC: 38 } }, { patient: { ageMonths: 3 }, vitals: { temperatureC: 38 } }, 'RED'],
  ['high_fever', { vitals: { temperatureC: 39 } }, { vitals: { temperatureC: 38.9 } }, 'AMBER'],
  ['prolonged_fever', { symptoms: ['fever'], durationHours: 72.1 }, { symptoms: ['fever'], durationHours: 72 }, 'AMBER'],
  ['stiff_neck', { symptoms: ['stiff_neck'] }, {}, 'RED'],
  ['chest_pain', { symptoms: ['chest_pain'] }, {}, 'RED'],
  ['low_oxygen', { vitals: { spo2Percent: 91 } }, { vitals: { spo2Percent: 92 } }, 'RED'],
  ['fast_pulse', { patient: { ageMonths: 216 }, vitals: { pulseBpm: 121 } }, { patient: { ageMonths: 215 }, vitals: { pulseBpm: 121 } }, 'AMBER'],
  ['breathlessness', { symptoms: ['breathlessness'] }, {}, 'RED'],
  ['fainting', { symptoms: ['fainting'] }, {}, 'RED'],
  ['blue_lips', { symptoms: ['blue_lips'] }, {}, 'RED'],
  ['persistent_vomiting', { symptoms: ['persistent_vomiting'] }, {}, 'AMBER'],
  ['child_lethargy', { patient: { ageMonths: 59 }, symptoms: ['lethargy'] }, { patient: { ageMonths: 60 }, symptoms: ['lethargy'] }, 'RED'],
  ['convulsions', { patient: { ageMonths: 60 }, symptoms: ['convulsions'] }, { patient: { ageMonths: 59 }, symptoms: ['convulsions'] }, 'RED'],
  ['fast_breathing', { symptoms: ['fast_breathing'] }, { patient: { ageMonths: 1 }, symptoms: ['fast_breathing'] }, 'AMBER']
]
for (const [rule, positive, negative, level] of ruleCases) {
  test(`rule ${rule}: trigger, exclusion/boundary, RED override`, () => {
    const result = scoreTriage(positive)
    assert.ok(result.reasons.includes(rule)); assert.equal(result.level, level)
    assert.ok(!scoreTriage(negative).reasons.includes(rule))
    assert.equal(scoreTriage({ ...positive, symptoms: [...(positive.symptoms ?? []), 'chest_pain'] }).level, 'RED')
  })
}
test('all symptom combinations and missing shapes always return a defined level', () => {
  const codes = ['fever', 'chest_pain', 'fast_breathing', 'convulsions', 'not_feeding', 'bleeding', 'lethargy', 'blue_lips']
  for (let mask = 0; mask < 256; mask++) for (const ageMonths of [null, 0, 2, 3, 59, 60, 215, 216]) {
    const result = scoreTriage({ patient: { ageMonths, pregnant: mask % 2 === 0 }, symptoms: codes.filter((_, i) => mask & (1 << i)) })
    assert.ok(['RED', 'AMBER', 'GREEN'].includes(result.level)); assert.ok(Number.isFinite(result.score))
  }
  for (const input of [null, {}, { patient: null, vitals: null, symptoms: null }, { symptoms: 'fever' }]) assert.equal(scoreTriage(input).level, 'GREEN')
})
