import { vitalLimits } from './fhir.js'
import { emptyFields } from './record.js'

const words = {
  runny_nose: 'runny nose|nasal discharge|नाक बह|ಮೂಗು ಸೋರ',
  cough: 'cough|खाँसी|खांसी|खासी|ಕೆಮ್ಮು',
  sore_throat: 'sore throat|गले में दर्द|ಗಂಟಲು ನೋವು',
  fever: 'fever|बुखार|ಜ್ವರ',
  bleeding: 'bleeding|रक्तस्राव|खून आ|ರಕ್ತಸ್ರಾವ',
  reduced_fetal_movement: 'reduced fetal movement|baby is moving less|baby moving less|बच्चे की हलचल कम|ಮಗುವಿನ ಚಲನೆ ಕಡಿಮೆ',
  fast_breathing: 'fast breathing|breathing fast|तेज सांस|तेज़ साँस|ವೇಗದ ಉಸಿರಾಟ',
  convulsions: 'convulsions?|seizures?|दौरा|दौरे|ಸೆಳೆತ',
  not_feeding: 'not feeding|unable to feed|not drinking|दूध नहीं पी|ಹಾಲು ಕುಡಿಯುತ್ತಿಲ್ಲ',
  stiff_neck: 'stiff neck|neck stiffness|गर्दन अकड़|ಕುತ್ತಿಗೆ ಬಿಗಿ',
  chest_pain: 'chest pain|सीने में दर्द|ಎದೆ ನೋವು',
  breathlessness: 'breathlessness|shortness of breath|difficulty breathing|सांस लेने में कठिनाई|ಉಸಿರಾಟದ ತೊಂದರೆ',
  severe_headache: 'severe headache|तेज सिरदर्द|ತೀವ್ರ ತಲೆನೋವು',
  vision_changes: 'blurred vision|vision changes|धुंधला दिख|ಮಸುಕಾದ ದೃಷ್ಟಿ',
  fainting: 'fainting|fainted|बेहोश|ಮೂರ್ಛೆ',
  blue_lips: 'blue lips|नीले होंठ|ನೀಲಿ ತುಟಿಗಳು',
  persistent_vomiting: 'persistent vomiting|लगातार उल्टी|ನಿರಂತರ ವಾಂತಿ',
  lethargy: 'lethargy|सुस्ती|ಆಲಸ್ಯ'
}

export const samples = {
  'en-IN': [
    'Pregnant patient is 26 years old; vaginal bleeding; baby is moving less; BP 150/96; pulse 96; SpO2 98.',
    'Child is 18 months old; cough for 2 days; fast breathing; respiratory rate 46; temperature 38.2; SpO2 97.',
    'Patient is 26 years old; runny nose for 1 day; pulse 82; temperature 36.8.'
  ],
  'hi-IN': [
    'गर्भवती 26 साल; रक्तस्राव; बच्चे की हलचल कम; बीपी 150/96; नब्ज 96; ऑक्सीजन 98।',
    'उम्र 18 महीने; खांसी 2 दिन से; तेज सांस; सांस की दर 46; तापमान 38.2।',
    'उम्र 26 साल; नाक बह रही है 1 दिन से; नब्ज 82; तापमान 36.8।'
  ],
  'kn-IN': [
    'ಗರ್ಭಿಣಿ 26 ವರ್ಷ; ರಕ್ತಸ್ರಾವ; ಮಗುವಿನ ಚಲನೆ ಕಡಿಮೆ; ಬಿಪಿ 150/96; ನಾಡಿ 96; ಆಮ್ಲಜನಕ 98.',
    'ವಯಸ್ಸು 18 ತಿಂಗಳು; ಕೆಮ್ಮು 2 ದಿನ; ವೇಗದ ಉಸಿರಾಟ; ಉಸಿರಾಟದ ದರ 46; ತಾಪಮಾನ 38.2.',
    'ವಯಸ್ಸು 26 ವರ್ಷ; ಮೂಗು ಸೋರಿಕೆ 1 ದಿನ; ನಾಡಿ 82; ತಾಪಮಾನ 36.8.'
  ]
}

export function extract(transcript) {
  const text = transcript.toLowerCase().replace(/[०-९೦-೯]/g, digit =>
    String(digit.charCodeAt(0) - (digit <= '९' ? 0x966 : 0xce6))
  )
  const fields = emptyFields()
  fields.symptoms = Object.entries(words).filter(([, pattern]) => {
    const matches = text.matchAll(new RegExp(`(?<![a-z])(?:${pattern})(?![a-z])`, 'gu'))
    return [...matches].some(match => {
      const prefix = text.slice(0, match.index).split(/[;,।!?]|\bbut\b/).at(-1)
      const suffix = text.slice(match.index + match[0].length)
      return !/(?:\bno\b|\bwithout\b|\bdenies\b)\s+(?:[a-z]+\s+){0,2}$/.test(prefix)
        && !/^\s*(?:नहीं|नही|ಇಲ್ಲ)/u.test(suffix)
    })
  }).map(([code]) => code)

  const pregnancyNegative = /\bnot pregnant\b|\bno pregnancy\b|गर्भवती\s*नहीं|ಗರ್ಭಿಣಿ\s*(?:ಅಲ್ಲ|ಇಲ್ಲ)/u.test(text)
  if (pregnancyNegative) fields.patient.pregnant = false
  else if (/\bpregnant\b|गर्भवती|ಗರ್ಭಿಣಿ/u.test(text)) fields.patient.pregnant = true

  const age = text.match(/(?:\bage(?:d)?\s*[:=]?\s*|उम्र\s*|ವಯಸ್ಸು\s*)?(\d+(?:\.\d+)?)\s*[- ]*\s*(years?(?![a-z])|yrs?\b|months?(?![a-z])|साल|वर्ष|महीन[ेा]|ವರ್ಷ|ತಿಂಗಳ[ುಿ]?)(?:\s*[- ]?\s*old)?/u)
  if (age) fields.patient.ageMonths = clamp(Number(age[1]) * (/months?|महीन|ತಿಂಗಳ/u.test(age[2]) ? 1 : 12), 0, 1440)

  const duration = text.match(/(\d+(?:\.\d+)?)\s*(days?\b|hours?\b|weeks?\b|दिन|घंट[ेा]|हफ्त[ेा]|ದಿನ|ಗಂಟೆ|ವಾರ)/u)
  if (duration) {
    const unit = duration[2]
    fields.durationHours = clamp(Number(duration[1]) * (/week|हफ्त|ವಾರ/u.test(unit) ? 168 : /day|दिन|ದಿನ/u.test(unit) ? 24 : 1), 0, 8760)
  } else if (/\byesterday\b|ನಿನ್ನೆ/u.test(text)) fields.durationHours = 24

  const labels = {
    temperatureC: 'temperature|temp|तापमान|ತಾಪಮಾನ',
    pulseBpm: 'pulse|heart rate|नब्ज|नाड़ी|ನಾಡಿ',
    spo2Percent: 'spo[₂2]|oxygen saturation|ऑक्सीजन|ಆಮ್ಲಜನಕ',
    respiratoryRateBpm: 'respiratory rate|breaths per minute|सांस की दर|ಉಸಿರಾಟದ ದರ'
  }
  for (const [name, label] of Object.entries(labels)) {
    const match = text.match(new RegExp(`(?:${label})\\s*(?:is\\s+|of\\s+|[:=]\\s*)?(\\d+(?:\\.\\d+)?)(?:\\s*(?:°\\s*)?([cf])\\b)?`, 'u'))
    if (!match) continue
    let value = Number(match[1])
    if (name === 'temperatureC' && match[2] === 'f') value = Math.round((value - 32) * 50 / 9) / 10
    fields.vitals[name] = clamp(value, ...vitalLimits[name])
  }
  const bp = text.match(/(?:\bbp\b|blood pressure|बीपी|रक्तचाप|ಬಿಪಿ|ರಕ್ತದೊತ್ತಡ)\s*(?:is\s+|[:=]\s*)?(\d{2,3})\s*(?:\/|over|पर)\s*(\d{2,3})/u)
  if (bp) {
    fields.vitals.bpSystolicMmHg = clamp(Number(bp[1]), ...vitalLimits.bpSystolicMmHg)
    fields.vitals.bpDiastolicMmHg = clamp(Number(bp[2]), ...vitalLimits.bpDiastolicMmHg)
  }
  return fields
}

function clamp(value, min, max) {
  return value >= min && value <= max ? value : null
}
