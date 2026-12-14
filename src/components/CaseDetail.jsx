import { translate } from '../lib/i18n.js'
import { ruleEvidence } from '../lib/rule-evidence.js'
import { caseLabel } from '../lib/case-label.js'
import { reviewState } from '../lib/review-model.js'
import CaseReviewActions from './CaseReviewActions.jsx'
import SafetyNotice from './SafetyNotice.jsx'

export default function CaseDetail({ row, onClose, review = reviewState(), onReviewAction }) {
  if (!row) return null
  const { payload } = row, t = translate(payload.intake.locale)
  const facts = [
    ['ageMonths', payload.patient.ageMonths], ['durationHours', payload.durationHours],
    ['pregnant', payload.patient.pregnant == null ? null : t(payload.patient.pregnant ? 'yes' : 'no')],
    ...Object.entries(payload.vitals)
  ].filter(([, value]) => value != null)
  return <section className={`surface case-detail level-${row.level}`} aria-label="Case detail">
    <div className="section-head"><div><p className="eyebrow">Case summary</p><h2>{caseLabel(row)}</h2></div>
      <button type="button" className="button close" aria-label="Close case" onClick={onClose}>×</button></div>
    <div className="detail-meta"><span className="case-level"><span className="status-dot"/>{row.level} priority</span>
      {row.patient_ref && <span>{row.patient_ref.household_code} · {row.patient_ref.member_code} · {row.patient_ref.age_years} · {t(row.patient_ref.sex)}</span>}
      {row.follow_up_of && <span className="case-level">Follow-up</span>}
      <span>Submitted by ASHA</span></div>
    <SafetyNotice compact />
    <div className="case-summary-grid">
      <section className="reason-column" lang={payload.intake.locale}><h3>Why this priority</h3>
        <ul className="detail-reasons">{payload.triage.reasons.length ? payload.triage.reasons.map(reason =>
          <li key={reason}><b>{t(reason)}</b><small>{ruleEvidence(reason, payload)}</small></li>) : <li>{t('none')}</li>}
        </ul>
        <h3>Reported symptoms</h3><p className="small muted">{payload.symptoms.length ? payload.symptoms.map(t).join(' · ') : 'None supplied'}</p>
      </section>
      <section className="vitals-column" lang={payload.intake.locale}><h3>Measurements</h3><dl className="detail-grid">
        {facts.map(([name, value]) => <div key={name}><dt>{t(name)}</dt><dd>{value}</dd></div>)}
      </dl>{!facts.length && <p className="small muted">No measurements supplied.</p>}</section>
      <CaseReviewActions key={row.id} review={review} onAction={onReviewAction} />
    </div>
  </section>
}
