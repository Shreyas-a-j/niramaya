import { useState } from 'react'
import { caseLabel } from '../lib/case-label.js'
import { translate } from '../lib/i18n.js'
import { reviewOutcomes, reviewStatusLabels } from '../lib/review-model.js'

const t = translate()
const reasonOf = row => t(row.payload.triage.reasons[0] ?? row.payload.symptoms[0] ?? 'none')

export default function PatientTimeline({ group, reviews = {}, registry = { patients: [] }, selectedCase, onSelectCase }) {
  const [copied, setCopied] = useState('')
  const latest = group.cases[0]
  const householdId = latest.household_id
  const members = registry.patients.filter(patient => patient.householdId === householdId)
    .sort((a, b) => a.memberCode.localeCompare(b.memberCode))
  async function copy() {
    try {
      await navigator.clipboard.writeText(JSON.stringify(latest.fhir, null, 2))
      setCopied('Copied FHIR bundle')
    } catch { setCopied('Copy failed. Select the JSON manually.') }
  }
  return <section className="surface patient-timeline" aria-label="Patient timeline">
    <div className="section-head"><div><p className="eyebrow">Patient history</p>
      <h2>{group.ref?.household_code ?? 'Unlinked'} · {group.ref?.member_code ?? 'M1'}</h2>
      <p className="muted small">{group.ref?.village ? `${group.ref.village} · ` : ''}{group.ref?.age_years ?? '—'} years · {t(group.ref?.sex ?? 'other')} · {group.cases.length} {group.cases.length === 1 ? 'case' : 'cases'}</p></div>
      <a className="button" href="/cards/" target="_blank" rel="noreferrer">Printable cards</a></div>
    {members.length > 0 && <div className="chip-row timeline-members">{members.map(member => <span key={member.id} className="member-chip is-static">
      <b>{member.memberCode}</b><span>{member.label || 'No label'}</span><small>{member.ageYears} · {t(member.sex)}</small>
    </span>)}</div>}
    <ol className="timeline-list">{group.cases.map(row => {
      const review = reviews[row.id]
      return <li key={row.id} className={`level-${row.level}${selectedCase === row.id ? ' is-selected' : ''}`}>
        <button type="button" className="timeline-open" onClick={() => onSelectCase(row.id)} aria-pressed={selectedCase === row.id}>
          <span className="case-level"><span className="status-dot" />{t(row.level)}</span>
          <strong>{caseLabel(row)} · {new Date(row.created_at).toLocaleDateString()}</strong>
          <small>{reasonOf(row)} · {reviewOutcomes[review?.outcome] ?? reviewStatusLabels[review?.state ?? 'awaiting']}{row.follow_up_of ? ' · Follow-up' : ''}</small>
        </button>
      </li>
    })}</ol>
    <details className="fhir-panel"><summary>Latest FHIR bundle · {caseLabel(latest)}</summary>
      <pre>{JSON.stringify(latest.fhir, null, 2)}</pre>
      <button type="button" className="button" onClick={copy}>Copy FHIR</button>
      {copied && <p className="muted small" role="status">{copied}</p>}
    </details>
  </section>
}
