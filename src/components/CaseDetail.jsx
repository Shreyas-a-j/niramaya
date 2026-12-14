import { translate } from '../lib/i18n.js'
import { packetBytes } from '../lib/record.js'
import { caseLabel } from './CaseList.jsx'
import { sizeKB } from './QueueStack.jsx'
import FhirPanel from './FhirPanel.jsx'
import SafetyNotice from './SafetyNotice.jsx'

const t = translate()

export default function CaseDetail({ row, onClose }) {
  if (!row) return null
  const { payload } = row
  return <section className={`surface case-detail level-${row.level}`} aria-label="Case detail">
    <div className="section-head"><h2>{caseLabel(row)}</h2><button type="button" className="button close" aria-label="Close case" onClick={onClose}>×</button></div>
    <div className="detail-meta">
      <span className="case-level"><span className="status-dot" />{row.level}</span>
      <span>Score {row.score}</span><span>{sizeKB(packetBytes(row))}</span>
    </div>
    <SafetyNotice compact />
    <dl className="detail-grid">
      {[['ageMonths', payload.patient.ageMonths], ['durationHours', payload.durationHours],
        ['pregnant', t(payload.patient.pregnant == null ? 'unknown' : payload.patient.pregnant ? 'yes' : 'no')],
        ...Object.entries(payload.vitals)].filter(([, value]) => value != null).map(([name, value]) =>
        <div key={name}><dt>{t(name)}</dt><dd>{value}</dd></div>)}
    </dl>
    {payload.triage.reasons.length > 0 && <ul>{payload.triage.reasons.map(reason => <li key={reason}>{t(reason)}</li>)}</ul>}
    {payload.symptoms.length > 0 && <p className="small muted">{payload.symptoms.map(t).join(' · ')}</p>}
    {payload.intake.transcript && <p className="transcript-quote" lang={payload.intake.locale}>{payload.intake.transcript}</p>}
    <FhirPanel fhir={row.fhir} />
  </section>
}
