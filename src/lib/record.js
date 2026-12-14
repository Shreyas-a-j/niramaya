import { makeFhir, vitalLimits } from './fhir.js'
import { isUuid, memberCodePattern, sexes } from './household-model.js'
import { scoreTriage, symptomCodes } from './rules.js'

export const packetLimit = 120_000
export const packetBytes = record => new TextEncoder().encode(JSON.stringify(uploadPacket(record))).length
export const uploadPacket = ({ synced_at, ...packet }) => packet
export function assertPacketSize(record) {
  if (packetBytes(record) >= packetLimit) throw new Error('Packet exceeds the 120 KB limit.')
}

export function emptyFields() {
  return {
    patient: { ageMonths: null, pregnant: null }, symptoms: [], durationHours: null,
    vitals: Object.fromEntries(Object.keys(vitalLimits).map(key => [key, null]))
  }
}

export function makeRecord(fields, intake, options = {}) {
  const id = options.id ?? globalThis.crypto.randomUUID()
  const created_at = new Date(options.createdAt ?? Date.now()).toISOString()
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
  const patientRef = options.patient ? cleanPatient(options.patient) : null
  const followUpOf = options.followUpOf == null ? null : options.followUpOf
  if (followUpOf !== null && !isUuid(followUpOf)) throw new Error('Invalid follow-up case.')
  const record = {
    id, level, score, status: options.status === 'review_completed' ? 'review_completed' : 'open',
    patient_id: patientRef?.id ?? null, household_id: patientRef?.householdId ?? null, follow_up_of: followUpOf,
    patient_ref: patientRef ? {
      household_code: patientRef.householdCode, member_code: patientRef.memberCode,
      age_years: patientRef.ageYears, sex: patientRef.sex, village: patientRef.village ?? null
    } : null,
    payload: { schemaVersion: 1, synthetic: true, intake: safeIntake(clean, intake), ...clean, triage: { reasons } },
    fhir: makeFhir(id, created_at, clean.vitals, options.uuid, clean.symptoms, patientRef), created_at, synced_at: null
  }
  assertPacketSize(record)
  return record
}

function cleanPatient(patient) {
  if (!isUuid(patient.id) || !isUuid(patient.householdId)) throw new Error('Invalid patient reference.')
  if (!memberCodePattern.test(String(patient.memberCode ?? ''))) throw new Error('Invalid member code.')
  if (!Number.isInteger(patient.ageYears) || patient.ageYears < 0 || patient.ageYears > 120) throw new Error('Invalid patient age.')
  if (!sexes.includes(patient.sex)) throw new Error('Invalid patient sex.')
  if (!patient.householdCode) throw new Error('Missing household code.')
  return { ...patient, village: typeof patient.village === 'string' ? patient.village.slice(0, 80) : null }
}

// Free text stays in memory. Only this generated, identity-free summary is stored.
function safeIntake(fields, intake = {}) {
  const { patient, vitals, symptoms, durationHours } = fields
  const facts = [
    ...Object.entries(patient), ['durationHours', durationHours],
    ...Object.entries(vitals)
  ].filter(([, value]) => value != null).map(([key, value]) => `${key}: ${value}`)
  return {
    source: ['typed', 'speech', 'sample'].includes(intake.source) ? intake.source : 'typed',
    locale: ['en-IN', 'hi-IN', 'kn-IN'].includes(intake.locale) ? intake.locale : 'en-IN',
    transcript: `Synthetic case. ${[...facts, ...symptoms].join('; ')}`
  }
}

export function readRecord(row) {
  try {
    if (!row || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(row.id) ||
      !Number.isFinite(Date.parse(row.created_at)) || !row.payload?.patient ||
      !row.payload.vitals || !Array.isArray(row.payload.symptoms)) return null
    // Rebuild the allowlisted shape: public demo inserts are untrusted JSON.
    const ids = Array.isArray(row.fhir?.entry) ? row.fhir.entry.slice(1).map(entry => entry.resource?.id) : []
    const used = new Set([row.id])
    let index = 0
    const uuid = () => {
      const candidate = ids[index++]
      if (/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(candidate) && !used.has(candidate)) {
        used.add(candidate); return candidate
      }
      // Stable fallback IDs keep a sanitized bundle unchanged between refreshes.
      const hex = [0, 1, 2, 3].map(seed => {
        let hash = 2166136261 + seed
        for (const char of `${row.id}:${index}`) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
        return (hash >>> 0).toString(16).padStart(8, '0')
      }).join('')
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20)}`
    }
    const patient = row.patient_ref && isUuid(row.patient_id) && isUuid(row.household_id) ? {
      id: row.patient_id, householdId: row.household_id,
      householdCode: row.patient_ref.household_code, village: row.patient_ref.village,
      memberCode: row.patient_ref.member_code, ageYears: row.patient_ref.age_years, sex: row.patient_ref.sex
    } : null
    const clean = makeRecord(row.payload, row.payload.intake, {
      id: row.id, createdAt: row.created_at, uuid, patient,
      followUpOf: isUuid(row.follow_up_of) ? row.follow_up_of : null,
      status: row.status
    })
    clean.synced_at = Number.isFinite(Date.parse(row.synced_at)) ? row.synced_at : null
    return clean
  } catch { return null }
}

function bounded(value, min, max) {
  if (value == null || value === '') return null
  if (!Number.isFinite(value) || value < min || value > max) throw new Error('Check the highlighted measurements.')
  return value
}
