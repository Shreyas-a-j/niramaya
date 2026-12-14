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
