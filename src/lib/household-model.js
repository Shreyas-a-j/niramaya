export const memberLimit = 12
export const sexes = ['female', 'male', 'other']
export const householdCodePattern = /^[A-Z0-9]{2,4}-[A-Z0-9]{3}$/
export const memberCodePattern = /^M[0-9]{1,2}$/
const uuidPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export const isUuid = value => typeof value === 'string' && uuidPattern.test(value)

function hash(seed) {
  let value = 2166136261
  for (const char of String(seed)) value = Math.imul(value ^ char.charCodeAt(0), 16777619)
  return value >>> 0
}

// Stable IDs let the migration and the seed run twice without creating duplicates.
export function stableUuid(seed) {
  const parts = [0, 1, 2, 3].map(index => hash(`${seed}:${index}`).toString(16).padStart(8, '0'))
  return `${parts[0]}-${parts[1].slice(0, 4)}-4${parts[1].slice(5, 8)}-8${parts[2].slice(1, 4)}-${parts[2].slice(4)}${parts[3]}`
}

export function generateHouseholdCode(random = Math.random) {
  const pick = () => alphabet[Math.floor(random() * alphabet.length) % alphabet.length]
  return `${pick()}${pick()}-${pick()}${pick()}${pick()}`
}

export function uniqueHouseholdCode(existingCodes = [], random = Math.random) {
  const taken = new Set([...existingCodes].map(code => String(code).toUpperCase()))
  for (let attempt = 0; attempt < 40; attempt++) {
    const code = generateHouseholdCode(random)
    if (!taken.has(code)) return code
  }
  throw new Error('Could not generate a unique household code. Try again.')
}

export function nextMemberCode(existing = []) {
  const used = new Set(existing.map(patient => patient.memberCode ?? patient.member_code))
  for (let index = 1; index <= memberLimit; index++) {
    const code = `M${index}`
    if (!used.has(code)) return code
  }
  throw new Error('A household card holds at most 12 members.')
}

export function makeHousehold(input = {}) {
  const id = input.id ?? globalThis.crypto.randomUUID()
  const code = String(input.code ?? '').trim().toUpperCase()
  const village = String(input.village ?? '').trim()
  const createdAt = input.createdAt ?? new Date().toISOString()
  if (!isUuid(id)) throw new Error('Invalid household ID.')
  if (!householdCodePattern.test(code)) throw new Error('Use a short household code such as K7-4F2.')
  if (village.length < 1 || village.length > 80) throw new Error('Add a village name (80 characters or fewer).')
  if (!Number.isFinite(Date.parse(createdAt))) throw new Error('Invalid household date.')
  return { id, code, village, createdAt: new Date(createdAt).toISOString() }
}

export function makePatient(input = {}) {
  const id = input.id ?? globalThis.crypto.randomUUID()
  const householdId = input.householdId ?? input.household_id
  const memberCode = String(input.memberCode ?? input.member_code ?? '').trim().toUpperCase()
  const label = String(input.label ?? '').trim().slice(0, 60)
  const ageYears = Number(input.ageYears ?? input.age_years)
  const sex = String(input.sex ?? 'other').toLowerCase()
  const createdAt = input.createdAt ?? new Date().toISOString()
  if (!isUuid(id) || !isUuid(householdId)) throw new Error('Invalid patient or household ID.')
  if (!memberCodePattern.test(memberCode)) throw new Error('Member codes look like M1.')
  if (!Number.isInteger(ageYears) || ageYears < 0 || ageYears > 120) throw new Error('Age must be a whole number from 0 to 120.')
  if (!sexes.includes(sex)) throw new Error('Choose female, male or other.')
  if (!Number.isFinite(Date.parse(createdAt))) throw new Error('Invalid patient date.')
  return { id, householdId, memberCode, label, ageYears, sex, createdAt: new Date(createdAt).toISOString() }
}

export function householdPacket(household) {
  const clean = makeHousehold(household)
  return { id: clean.id, code: clean.code, village: clean.village, created_at: clean.createdAt }
}

// The ASHA label is a device-only convenience and is deliberately absent here.
export function patientPacket(patient) {
  const clean = makePatient(patient)
  return {
    id: clean.id, household_id: clean.householdId, member_code: clean.memberCode,
    age_years: clean.ageYears, sex: clean.sex, created_at: clean.createdAt
  }
}

export function readHousehold(row) {
  if (!row || !isUuid(row.id) || !householdCodePattern.test(String(row.code ?? '').toUpperCase())) return null
  try {
    return makeHousehold({ id: row.id, code: row.code, village: row.village, createdAt: row.created_at ?? row.createdAt })
  } catch { return null }
}

export function readPatient(row) {
  if (!row || !isUuid(row.id)) return null
  try {
    return makePatient({
      id: row.id, householdId: row.household_id ?? row.householdId,
      memberCode: row.member_code ?? row.memberCode, label: row.label,
      ageYears: row.age_years ?? row.ageYears, sex: row.sex, createdAt: row.created_at ?? row.createdAt
    })
  } catch { return null }
}

export function casePatient(patient, household) {
  const cleanPatient = makePatient(patient)
  const cleanHousehold = makeHousehold(household)
  if (cleanPatient.householdId !== cleanHousehold.id) throw new Error('Patient does not belong to this household.')
  return {
    id: cleanPatient.id, householdId: cleanHousehold.id, householdCode: cleanHousehold.code,
    memberCode: cleanPatient.memberCode, ageYears: cleanPatient.ageYears, sex: cleanPatient.sex
  }
}

export function unlinkedForCase(record = {}) {
  const ageMonths = record.payload?.patient?.ageMonths
  const ageYears = Number.isFinite(ageMonths) ? Math.max(0, Math.min(120, Math.round(ageMonths / 12))) : 0
  const seed = record.id ?? 'unlinked'
  const household = makeHousehold({
    id: stableUuid('niramaya-unlinked-household'), code: 'UNL-INK', village: 'Unlinked',
    createdAt: record.created_at ?? new Date().toISOString()
  })
  const patient = makePatient({
    id: stableUuid(`niramaya-unlinked-patient:${seed}`), householdId: household.id,
    memberCode: `M${(hash(seed) % 99) + 1}`, label: 'Unlinked', ageYears, sex: 'other',
    createdAt: record.created_at ?? new Date().toISOString()
  })
  return {
    household, patient,
    ref: {
      household_code: household.code, member_code: patient.memberCode,
      age_years: patient.ageYears, sex: patient.sex
    }
  }
}

export function isOpenCase(row) {
  return Boolean(row) && row.status !== 'review_completed' && row.status !== 'closed'
}

export function followUpCandidate(cases = [], patientId, now = Date.now(), windowMs = 7 * 24 * 60 * 60 * 1000) {
  if (!isUuid(patientId)) return null
  const cutoff = now - windowMs
  return cases.filter(row => row.patient_id === patientId && isOpenCase(row))
    .filter(row => { const time = Date.parse(row.created_at); return Number.isFinite(time) && time >= cutoff && time <= now })
    .sort((a, b) => b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id))[0] ?? null
}

export function groupByPatient(cases = []) {
  const groups = new Map()
  for (const row of cases) {
    const id = row.patient_id ?? row.id
    if (!groups.has(id)) groups.set(id, [])
    groups.get(id).push(row)
  }
  for (const rows of groups.values()) rows.sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))
  return groups
}

export function searchMembers(patients = [], query = '', limit = 8) {
  const needle = String(query).trim().toLowerCase()
  if (!needle) return []
  const scored = []
  for (const patient of patients) {
    const code = String(patient.memberCode ?? '').toLowerCase()
    const label = String(patient.label ?? '').toLowerCase()
    const codeScore = code === needle ? 0 : code.startsWith(needle) ? 1 : distance(code, needle)
    const labelScore = label ? (label === needle ? 0 : label.startsWith(needle) ? 1 : distance(label, needle)) : 99
    const score = Math.min(codeScore, labelScore)
    const tolerance = needle.length <= 3 ? 1 : 2
    if (score <= tolerance) scored.push({ patient, score })
  }
  return scored.sort((a, b) => a.score - b.score || a.patient.memberCode.localeCompare(b.patient.memberCode))
    .slice(0, limit).map(entry => entry.patient)
}

function distance(left, right) {
  if (Math.abs(left.length - right.length) > 2) return 99
  const previous = Array.from({ length: right.length + 1 }, (_, index) => index)
  for (let row = 1; row <= left.length; row++) {
    let diagonal = previous[0]
    previous[0] = row
    for (let column = 1; column <= right.length; column++) {
      const saved = previous[column]
      previous[column] = Math.min(previous[column] + 1, previous[column - 1] + 1,
        diagonal + (left[row - 1] === right[column - 1] ? 0 : 1))
      diagonal = saved
    }
  }
  return previous[right.length]
}
