import { test } from 'node:test'
import assert from 'node:assert/strict'
import { extract, samples } from './extract.js'
import { scoreTriage } from './rules.js'

for (const [locale, cases] of Object.entries(samples)) {
  test(`${locale} sample extraction produces RED, AMBER and GREEN`, () => {
    const [red, amber, green] = cases.map(extract)
    assert.deepEqual([red, amber, green].map(fields => scoreTriage(fields).level), ['RED', 'AMBER', 'GREEN'])
    assert.equal(red.vitals.bpDiastolicMmHg, 96)
    assert.equal(amber.patient.ageMonths, 18)
    assert.equal(amber.durationHours, 48)
  })
}
test('negation, Indic digits, Fahrenheit and missing measurements', () => {
  assert.deepEqual(extract('No chest pain; not pregnant; runny nose').symptoms, ['runny_nose'])
  assert.equal(extract('not pregnant').patient.pregnant, false)
  assert.equal(extract('बीपी १४०/९०').vitals.bpSystolicMmHg, 140)
  assert.equal(extract('temperature 102.2 F').vitals.temperatureC, 39)
  assert.equal(extract('SpO2 900').vitals.spo2Percent, null)
})

for (const [locale, cases] of Object.entries(samples)) {
  test(`${locale} fills every expected sample field and symptom`, () => {
    const [red, amber, green] = cases.map(extract)
    assert.deepEqual(red.patient, { ageMonths: 312, pregnant: true })
    assert.deepEqual(red.symptoms, ['bleeding', 'reduced_fetal_movement'])
    assert.equal(red.vitals.bpSystolicMmHg, 150); assert.equal(red.vitals.bpDiastolicMmHg, 96)
    assert.equal(red.vitals.pulseBpm, 96); assert.equal(red.vitals.spo2Percent, 98)
    assert.deepEqual(amber.symptoms, ['cough', 'fast_breathing'])
    assert.equal(amber.vitals.respiratoryRateBpm, 46); assert.equal(amber.vitals.temperatureC, 38.2)
    assert.equal(green.patient.ageMonths, 312); assert.equal(green.vitals.pulseBpm, 82)
    assert.equal(green.vitals.temperatureC, 36.8); assert.equal(green.durationHours, 24)
    assert.deepEqual(green.symptoms, ['runny_nose'])
  })
}
test('Kannada digits, Hindi negations, and corrections stay bounded', () => {
  assert.equal(extract('ಬಿಪಿ ೧೪೦/೯೦; ವಯಸ್ಸು ೨೬ ವರ್ಷ').vitals.bpDiastolicMmHg, 90)
  assert.deepEqual(extract('खांसी नहीं; केಮ್ಮು ಇಲ್ಲ').symptoms, [])
  assert.equal(extract('temperature 80; pulse 900; age 999 years').patient.ageMonths, null)
})
