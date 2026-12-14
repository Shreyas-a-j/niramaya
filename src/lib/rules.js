export const symptomCodes = [
  'runny_nose', 'cough', 'sore_throat', 'fever', 'bleeding', 'reduced_fetal_movement',
  'fast_breathing', 'convulsions', 'not_feeding', 'stiff_neck', 'chest_pain',
  'breathlessness', 'severe_headache', 'vision_changes', 'fainting', 'blue_lips',
  'persistent_vomiting', 'lethargy'
]

const red = [100, 'RED']
const amber = [10, 'AMBER']

export function scoreTriage(input = {}) {
  const patient = input?.patient ?? {}
  const vitals = input?.vitals ?? {}
  const symptoms = Array.isArray(input?.symptoms) ? input.symptoms : []
  const durationHours = input?.durationHours
  const { ageMonths, pregnant } = patient
  const { bpSystolicMmHg, bpDiastolicMmHg, temperatureC, spo2Percent, pulseBpm, respiratoryRateBpm } = vitals
  const has = code => symptoms.includes(code)
  const below = (value, limit) => Number.isFinite(value) && value < limit
  const atLeast = (value, limit) => Number.isFinite(value) && value >= limit
  const above = (value, limit) => Number.isFinite(value) && value > limit
  const child = atLeast(ageMonths, 0) && below(ageMonths, 60)
  const febrile = has('fever') || atLeast(temperatureC, 38)
  const fastBreathing = has('fast_breathing') || atLeast(respiratoryRateBpm, ageMonths < 2 ? 60 : ageMonths < 12 ? 50 : 40)
  const rules = [
    ['maternal_bp', pregnant === true && (atLeast(bpSystolicMmHg, 140) || atLeast(bpDiastolicMmHg, 90)), red],
    ['maternal_bleeding', pregnant === true && has('bleeding'), red],
    ['maternal_movement', has('reduced_fetal_movement'), red],
    ['maternal_headache', pregnant === true && has('severe_headache'), red],
    ['maternal_vision', pregnant === true && has('vision_changes'), red],
    ['child_breathing', child && fastBreathing, amber],
    ['child_convulsions', child && has('convulsions'), red],
    ['child_feeding', child && has('not_feeding'), red],
    ['young_infant_fever', child && below(ageMonths, 3) && febrile, red],
    ['high_fever', atLeast(temperatureC, 39), amber],
    ['prolonged_fever', febrile && above(durationHours, 72), amber],
    ['stiff_neck', has('stiff_neck'), red],
    ['chest_pain', has('chest_pain'), red],
    ['low_oxygen', below(spo2Percent, 92), red],
    ['fast_pulse', above(pulseBpm, 120) && (!Number.isFinite(ageMonths) || atLeast(ageMonths, 216)), amber],
    ['breathlessness', has('breathlessness'), red],
    ['fainting', has('fainting'), red],
    ['blue_lips', has('blue_lips'), red],
    ['persistent_vomiting', has('persistent_vomiting'), amber],
    ['child_lethargy', child && has('lethargy'), red],
    ['convulsions', !child && has('convulsions'), red],
    ['fast_breathing', !child && has('fast_breathing'), amber]
  ]
  const matches = rules.filter(([, triggered]) => triggered)
  return {
    level: matches.some(([, , [, level]]) => level === 'RED') ? 'RED' : matches.length ? 'AMBER' : 'GREEN',
    reasons: matches.map(([reason]) => reason),
    score: matches.reduce((score, [, , [weight]]) => score + weight, 0)
  }
}
