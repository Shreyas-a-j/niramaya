import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { caseLabel } from '../lib/case-label.js'
import { reviewStatusLabels, reviewOutcomes } from '../lib/review-model.js'
import { translate } from '../lib/i18n.js'

const t = translate()
const primaryReason = row => {
  const code = row.payload.triage.reasons[0] ?? row.payload.symptoms[0]
  return code ? t(code) : 'No rule triggered'
}
export { caseLabel }

export default function CaseList({ rows, selected, onSelect, loading, detailed = false, completed = false, reviews = {}, tabControls }) {
  const reduced = useReducedMotion()
  const reason = row => completed ? reviewOutcomes[reviews[row.id]?.outcome] ?? primaryReason(row) : primaryReason(row)
  const received = row => completed ? reviews[row.id]?.completedAt ?? row.created_at : row.synced_at ?? row.created_at
  if (detailed) return <section className="surface case-list review-queue" aria-label="Priority queue">
    <div className="section-head"><div><h2>{completed ? 'Completed cases' : 'Priority queue'}</h2><p className="queue-order">{completed ? 'Saved review summaries' : 'RED first · highest score · newest case'}</p></div><span className="count">{rows.length} {rows.length === 1 ? 'case' : 'cases'}</span></div>
    {tabControls}
    {!rows.length ? <div className="review-empty" role="status"><h3>{loading ? 'Loading cases…' : completed ? 'No completed reviews yet' : 'No cases received yet'}</h3><p>{loading ? 'Checking for incoming records.' : completed ? 'Finished reviews will be kept here.' : 'Save a synthetic case from the intake view to begin.'}</p></div> :
      <div className="case-scroll"><table className="review-table">
        <caption className="sr-only">Synthetic cases ordered by RED, AMBER, GREEN, then score and newest case. Select a case to inspect it.</caption>
        <thead><tr><th scope="col">Case</th><th scope="col" className="queue-reason-column">{completed ? 'Outcome' : 'Primary reason'}</th><th scope="col">Priority</th><th scope="col" className="received-column">{completed ? 'Completed' : 'Received'}</th></tr></thead>
        <tbody>{rows.map((row, index) => <motion.tr key={row.id} layout={reduced || index >= 24 ? false : 'position'} initial={false} transition={{ duration: reduced ? .15 : .25 }}
          className={`case-row level-${row.level}`} data-selected={selected === row.id} onClick={() => onSelect(row.id)}>
          <td><button type="button" className="case-open" aria-pressed={selected === row.id} title={row.id}>
            <strong>{caseLabel(row)}</strong><small>{reviewStatusLabels[reviews[row.id]?.state ?? 'awaiting']}</small>
          </button><span className="mobile-reason">{reason(row)}</span></td>
          <td className="queue-reason-column">{reason(row)}</td>
          <td><span className="case-level"><span className="status-dot" />{row.level}</span></td>
          <td className="received-column"><time dateTime={received(row)} title={new Date(received(row)).toLocaleString()}>{new Date(received(row)).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time></td>
        </motion.tr>)}</tbody>
      </table></div>}
  </section>
  return <section className="surface case-list">
    <div className="section-head"><h2>{completed ? 'Completed cases' : 'Priority queue'}</h2><span className="count">{rows.length}</span></div>
    {tabControls}
    {!rows.length && <p className="muted small">{loading ? 'Loading cases…' : completed ? 'No completed reviews yet.' : 'Waiting for the first case.'}</p>}
    <div className="case-scroll">
      <AnimatePresence initial={false}>
        {rows.map((row, index) => <motion.button type="button" layout={reduced || index >= 24 ? false : "position"} key={row.id}
          initial={reduced || index >= 24 ? false : { opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }}
          transition={reduced ? { duration: .15 } : { type: 'spring', stiffness: 430, damping: 34 }}
          aria-pressed={selected === row.id} onClick={() => onSelect(row.id)}
          className={`case-row level-${row.level}`}>
          <span className="case-text"><strong>{caseLabel(row)}</strong>
            <small>{reason(row)}{reviews[row.id]?.state === 'accepted' ? ' · Accepted' : ''}</small></span>
          <span className="case-level"><span className="status-dot" />{row.level}</span>
        </motion.button>)}
      </AnimatePresence>
    </div>
  </section>
}
