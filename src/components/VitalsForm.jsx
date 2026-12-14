import { vitalLimits } from '../lib/fhir.js'
import { symptomCodes } from '../lib/rules.js'

function NumberField({ name, t, value, onChange, min, max, step = 1 }) {
  return <label className="number-field" htmlFor={name}>
    <span>{t(name)}</span>
    <input id={name} type="number" inputMode={step === 1 ? 'numeric' : 'decimal'}
      value={value ?? ''} min={min} max={max} step={step} placeholder="—"
      onChange={event => onChange(event.target.value === '' ? null : event.target.valueAsNumber)} />
  </label>
}

export default function VitalsForm({ fields, setFields, t, reviewed }) {
  const patient = (key, value) => setFields(previous => ({ ...previous, patient: { ...previous.patient, [key]: value } }))
  const vital = (key, value) => setFields(previous => ({ ...previous, vitals: { ...previous.vitals, [key]: value } }))
  function toggle(code) {
    setFields(previous => ({
      ...previous, symptoms: previous.symptoms.includes(code) ?
        previous.symptoms.filter(symptom => symptom !== code) : [...previous.symptoms, code]
    }))
  }
  return (
    <section className="surface form-panel">
      <div className="section-head"><h2>{t('vitals')}</h2></div>
      {reviewed && <p role="status" className="muted small">{t('review')}</p>}
      <div className="field-grid">
        <NumberField name="ageMonths" t={t} value={fields.patient.ageMonths} onChange={value => patient('ageMonths', value)} min={0} max={1440} step="any" />
        <NumberField name="durationHours" t={t} value={fields.durationHours} onChange={durationHours => setFields(previous => ({ ...previous, durationHours }))} min={0} max={8760} step="any" />
        {Object.entries(vitalLimits).map(([name, [min, max]]) => <NumberField key={name} name={name} t={t} value={fields.vitals[name]} onChange={value => vital(name, value)} min={min} max={max} step={name === 'temperatureC' || name === 'spo2Percent' ? 'any' : 1} />)}
      </div>
      <fieldset id="pregnant" className="pregnancy">
        <legend>{t('pregnant')}</legend>
        {[null, true, false].map((value, index) => <label key={index} className="chip">
          <input type="radio" name="pregnant" checked={fields.patient.pregnant === value} onChange={() => patient('pregnant', value)} />
          <span>{t(['unknown', 'yes', 'no'][index])}</span>
        </label>)}
      </fieldset>
      <div className="chips">
        {symptomCodes.map(code => <label id={`symptom-${code}`} key={code} className="chip">
          <input type="checkbox" checked={fields.symptoms.includes(code)} onChange={() => toggle(code)} />
          <span>{t(code)}</span>
        </label>)}
      </div>
    </section>
  )
}
