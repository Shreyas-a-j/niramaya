import { makeFhir, vitalLimits } from './fhir.js'
import { scoreTriage, symptomCodes } from './rules.js'

export const packetLimit = 120_000
export const packetBytes = record => new TextEncoder().encode(JSON.stringify(record)).length

export function emptyFields() {
  return {
    patient: { ageMonths: null, pregnant: null }, symptoms: [], durationHours: null,
    vitals: Object.fromEntries(Object.keys(vitalLimits).map(key => [key, null]))
  }
}

export function makeRecord(fields, intake, options = {}) {
  const id = options.id ?? globalThis.crypto.randomUUID()
  const created_at = options.createdAt ?? new Date().toISOString()
  const { patient, symptoms, durationHours, vitals } = fields
  const clean = {
    patient: {
      ageMonths: bounded(patient.ageMonths, 0, 1440),
      pregnant: typeof patient.pregnant === 'boolean' ? patient.pregnant : null
    },
    symptoms: [...new Set(symptoms.filter(code => symptomCodes.includes(code)))],
    durationHours: bounded(durationHours, 0, 8760),
    vitals: Object.fromEntries(Object.entries(vitalLimits).map(([name, [min, max]]) => [name, bounded(vitals[name], min, max)]))
  }
  const { level, score, reasons } = scoreTriage(clean)
  const record = {
    id, level, score, payload: { schemaVersion: 1, intake, ...clean, triage: { reasons } },
    fhir: makeFhir(id, created_at, clean.vitals, undefined, clean.symptoms), created_at, synced_at: null
  }
  if (packetBytes(record) >= packetLimit) throw new Error('Packet exceeds the 120 KB limit.')
  return record
}

function bounded(value, min, max) {
  if (value == null || value === '') return null
  if (!Number.isFinite(value) || value < min || value > max) throw new Error('Check the highlighted measurements.')
  return value
}
