import { translate } from '../lib/i18n.js'
import { reviewOutcomes, reviewStatusLabels } from '../lib/review-model.js'

const t = translate()
const reasonOf = row => row ? t(row.payload.triage.reasons[0] ?? row.payload.symptoms[0] ?? 'none') : 'No rule triggered'
const labelOf = group => `Household ${group.ref?.household_code ?? 'Unlinked'} · ${group.ref?.member_code ?? 'M1'}`

export default function PatientQueue({ groups, selected, onSelect, loading, completed = false, reviews = {}, tabControls }) {
  return <section className="surface case-list review-queue" aria-label="Patient queue">
    <div className="section-head"><div><h2>{completed ? 'Reviewed patients' : 'Patient queue'}</h2>
      <p className="queue-order">{completed ? 'All open cases reviewed' : 'Worst open case first · case count · newest'}</p></div>
      <span className="count">{groups.length} {groups.length === 1 ? 'patient' : 'patients'}</span></div>
    {tabControls}
    {!groups.length ? <div className="review-empty" role="status"><h3>{loading ? 'Loading patients…' : completed ? 'No reviewed patients yet' : 'No patients yet'}</h3>
      <p>{loading ? 'Checking for incoming records.' : completed ? 'Patients appear here after every open case is reviewed.' : 'Scan a family card or save a synthetic case to begin.'}</p></div> :
      <div className="case-scroll"><table className="review-table patient-table">
        <caption className="sr-only">One row per patient, ordered by worst open case, then score and newest case. Select a patient for the timeline.</caption>
        <thead><tr><th scope="col">Patient</th><th scope="col" className="queue-reason-column">Worst open reason</th><th scope="col">Priority</th><th scope="col">Cases</th><th scope="col" className="received-column">Received</th></tr></thead>
        <tbody>{groups.map(group => {
          const row = group.openWorst ?? group.worst
          const latest = group.cases[0]
          const status = reviews[latest.id]
          return <tr key={group.id} className={`case-row level-${row.level}`} data-selected={selected === group.id} onClick={() => onSelect(group.id)}>
            <td><button type="button" className="case-open" aria-pressed={selected === group.id} title={group.id}>
              <strong>{labelOf(group)}</strong>
              <small>{completed ? reviewOutcomes[status?.outcome] ?? reviewStatusLabels.completed : reviewStatusLabels[status?.state ?? 'awaiting']}</small>
            </button><span className="mobile-reason">{reasonOf(row)}</span></td>
            <td className="queue-reason-column">{reasonOf(row)}</td>
            <td><span className="case-level"><span className="status-dot" />{row.level}</span></td>
            <td><span className="case-count-badge" aria-label={`${group.cases.length} cases`}>{group.cases.length}</span></td>
            <td className="received-column"><time dateTime={latest.synced_at ?? latest.created_at} title={new Date(latest.synced_at ?? latest.created_at).toLocaleString()}>{new Date(latest.synced_at ?? latest.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time></td>
          </tr>
        })}</tbody>
      </table></div>}
  </section>
}
