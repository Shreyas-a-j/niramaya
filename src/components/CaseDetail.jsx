import { translate } from '../lib/i18n.js'
import { packetBytes } from '../lib/record.js'
import { ruleEvidence } from '../lib/rule-evidence.js'
import { caseLabel } from './CaseList.jsx'
import { sizeKB } from './QueueStack.jsx'
import FhirPanel from './FhirPanel.jsx'
import SafetyNotice from './SafetyNotice.jsx'

export default function CaseDetail({ row, onClose }) {
  if (!row) return null
  const { payload } = row, t = translate(payload.intake.locale)
  const facts = [
    ['ageMonths', payload.patient.ageMonths], ['durationHours', payload.durationHours],
    ['pregnant', t(payload.patient.pregnant == null ? 'unknown' : payload.patient.pregnant ? 'yes' : 'no')],
    ...Object.entries(payload.vitals)
  ]
  return <section className={`surface case-detail level-${row.level}`} aria-label="Case detail">
    <div className="section-head"><div><p className="eyebrow">Review the evidence</p><h2>{caseLabel(row)} · Why {row.level}?</h2></div>
      <button type="button" className="button close" aria-label="Close case" onClick={onClose}>×</button></div>
    <div className="detail-meta"><span className="case-level"><span className="status-dot"/>{row.level}</span><span>Score {row.score}</span><span>{sizeKB(packetBytes(row))}</span></div>
    <SafetyNotice compact />
    <div className="evidence-columns">
      <section className="reason-column" lang={payload.intake.locale}><h3>Triggered rules</h3>
        <ul className="detail-reasons">{payload.triage.reasons.length ? payload.triage.reasons.map(reason =>
          <li key={reason}><b>{t(reason)}</b><small>{ruleEvidence(reason, payload)}</small></li>) : <li>{t('none')}</li>}
        </ul>
        <h3>Reported symptoms</h3><p className="small muted">{payload.symptoms.length ? payload.symptoms.map(t).join(' · ') : 'None supplied'}</p>
      </section>
      <section className="vitals-column" lang={payload.intake.locale}><h3>Measurements</h3><dl className="detail-grid">
        {facts.map(([name, value]) => <div key={name}><dt>{t(name)}</dt><dd>{value ?? '—'}</dd></div>)}
      </dl><p className="detail-id">Synthetic case ID<br />{row.id}</p></section>
      <FhirPanel key={row.id} fhir={row.fhir} />
    </div>
  </section>
}
