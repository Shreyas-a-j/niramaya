export const vitalLimits = {
  temperatureC: [25, 45], pulseBpm: [1, 300], spo2Percent: [1, 100],
  respiratoryRateBpm: [1, 150], bpSystolicMmHg: [30, 300], bpDiastolicMmHg: [15, 200]
}

const measurements = {
  temperatureC: ['8310-5', 'Body temperature', '°C', 'Cel', 'body-temperature'],
  pulseBpm: ['8867-4', 'Heart rate', 'beats/minute', '/min', 'heart-rate'],
  spo2Percent: ['59408-5', 'Oxygen saturation by pulse oximetry', '%', '%', 'oxygensat'],
  respiratoryRateBpm: ['9279-1', 'Respiratory rate', 'breaths/minute', '/min', 'respiratory-rate']
}
const loinc = (code, display) => ({ coding: [{ system: 'http://loinc.org', code, display }] })
const quantity = (value, unit, code) => ({ value, unit, system: 'http://unitsofmeasure.org', code })

export function makeFhir(id, createdAt, vitals, uuid = () => globalThis.crypto.randomUUID(), symptoms = [], patient) {
  const patientUrl = `urn:uuid:${id}`
  const resource = { resourceType: 'Patient', id }
  if (patient?.householdCode && patient?.memberCode) {
    resource.identifier = [{
      system: 'urn:niramaya:household-member',
      value: `${patient.householdCode}-${patient.memberCode}`
    }]
    if (Number.isInteger(patient.ageYears)) resource.extension = [{
      url: 'http://niramaya.demo/StructureDefinition/age-years',
      valueInteger: patient.ageYears
    }]
    if (['female', 'male', 'other'].includes(patient.sex)) resource.gender = patient.sex
  }
  const entry = [{ fullUrl: patientUrl, resource }]
  function observation(code, display, measurement, profile) {
    const observationId = uuid()
    entry.push({
      fullUrl: `urn:uuid:${observationId}`,
      resource: {
        resourceType: 'Observation', id: observationId, status: 'final',
        ...(profile ? { meta: { profile: [`http://hl7.org/fhir/StructureDefinition/${profile}`] } } : {}),
        category: [{ coding: [{ system: 'http://terminology.hl7.org/CodeSystem/observation-category', code: 'vital-signs' }] }],
        code: loinc(code, display), subject: { reference: patientUrl },
        effectiveDateTime: createdAt, ...measurement
      }
    })
  }
  for (const [key, [code, display, unit, ucum, profile]] of Object.entries(measurements)) {
    if (!Number.isFinite(vitals[key])) continue
    observation(code, display, { valueQuantity: quantity(vitals[key], unit, ucum) }, profile)
    if (key === 'spo2Percent') {
      entry.at(-1).resource.code.coding.unshift(...loinc('2708-6', 'Oxygen saturation in arterial blood').coding)
    }
  }
  if (Number.isFinite(vitals.bpSystolicMmHg) || Number.isFinite(vitals.bpDiastolicMmHg)) {
    const component = [
      ['8480-6', 'Systolic blood pressure', vitals.bpSystolicMmHg],
      ['8462-4', 'Diastolic blood pressure', vitals.bpDiastolicMmHg]
    ].map(([code, display, value]) => ({
      code: loinc(code, display),
      ...(Number.isFinite(value) ? { valueQuantity: quantity(value, 'mmHg', 'mm[Hg]') } : {
        dataAbsentReason: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/data-absent-reason', code: 'unknown' }] }
      })
    }))
    observation('85354-9', 'Blood pressure panel', { component }, 'bp')
  }
  if (symptoms.length) {
    const observationId = uuid()
    entry.push({
      fullUrl: `urn:uuid:${observationId}`,
      resource: {
        resourceType: 'Observation', id: observationId, status: 'final',
        code: { text: 'Reported symptoms' }, subject: { reference: patientUrl },
        effectiveDateTime: createdAt,
        valueString: symptoms.map(code => code.replaceAll('_', ' ')).join(', ')
      }
    })
  }
  return { resourceType: 'Bundle', type: 'collection', entry }
}
