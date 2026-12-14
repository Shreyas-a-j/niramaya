import { extract, samples } from './extract.js'
import { makeRecord } from './record.js'

const examples = [
  [0, 'Pregnant patient is 29 years old; BP 142/91; severe headache for 6 hours; pulse 101.'],
  [0, 'Pregnant patient is 32 years old; vaginal bleeding for 2 hours; reduced fetal movement.'],
  [0, 'Patient is 61 years old; chest pain for 3 hours; SpO2 90; pulse 125; BP 112/68.'],
  [0, 'Child is 30 months old; convulsions; fever for 2 days; temperature 38.6.'],
  [1, 'Child is 3 years old; cough for 2 days; respiratory rate 44; SpO2 96.'],
  [1, 'Child is 8 months old; cough for 2 days; respiratory rate 51; temperature 37.4.'],
  [1, 'Patient is 43 years old; fever for 4 days; temperature 39.1; pulse 99.']
]

export function seedRecords(now = Date.now()) {
  return Array.from({ length: 30 }, (_, index) => {
    const [sample, custom] = examples[index - 1] ?? [index === 0 ? 0 : index === 8 ? 1 : 2, null]
    const transcript = custom ?? (sample === 2
      ? `Patient is ${19 + (index * 7) % 58} years old; ${['runny nose', 'cough', 'sore throat'][index % 3]} for ${1 + index % 3} days; temperature ${(36.4 + (index % 8) / 10).toFixed(1)}; pulse ${66 + index % 22}; SpO2 ${97 + index % 3}.`
      : samples['en-IN'][sample])
    return makeRecord(extract(transcript), { source: 'sample', locale: 'en-IN', transcript }, {
      id: `63a9c100-d838-4de5-8abb-${String(index + 1).padStart(12, '0')}`,
      createdAt: new Date(now - (30 - index) * 180_000).toISOString()
    })
  })
}
