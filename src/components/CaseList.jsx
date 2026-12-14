import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { translate } from '../lib/i18n.js'

const t = translate()
const primaryReason = row => {
  const code = row.payload.triage.reasons[0] ?? row.payload.symptoms[0]
  return code ? t(code) : 'No rule triggered'
}
export const caseLabel = row => `Case ${row.id.startsWith('63a9c100-d838-4de5-8abb-') ? row.id.slice(-3) : row.id.slice(0, 5).toUpperCase()}`

export default function CaseList({ rows, selected, onSelect, loading, detailed = false }) {
  const reduced = useReducedMotion()
  if (detailed) return <section className="surface case-list review-queue" aria-label="Priority queue">
    <div className="section-head"><div><h2>Priority queue</h2><p className="queue-order">RED first · highest score · newest case</p></div><span className="count">{rows.length} {rows.length === 1 ? 'case' : 'cases'}</span></div>
    {!rows.length ? <div className="review-empty" role="status"><h3>{loading ? 'Loading cases…' : 'No cases received yet'}</h3><p>{loading ? 'Checking for incoming records.' : 'Save a synthetic case from the intake view to begin.'}</p></div> :
      <div className="case-scroll"><table className="review-table">
        <caption className="sr-only">Synthetic cases ordered by RED, AMBER, GREEN, then score and newest case. Select a case to inspect it.</caption>
        <thead><tr><th scope="col">Case</th><th scope="col" className="queue-reason-column">Primary reason</th><th scope="col">Priority</th><th scope="col" className="received-column">Received</th></tr></thead>
        <tbody>{rows.map((row, index) => <motion.tr key={row.id} layout={reduced || index >= 24 ? false : 'position'} initial={false} transition={{ duration: reduced ? .15 : .25 }}
          className={`case-row level-${row.level}`} data-selected={selected === row.id} onClick={() => onSelect(row.id)}>
          <td><button type="button" className="case-open" aria-pressed={selected === row.id} title={row.id}>
            <strong>{caseLabel(row)}</strong><small>Score {row.score}</small>
          </button><span className="mobile-reason">{primaryReason(row)}</span></td>
          <td className="queue-reason-column">{primaryReason(row)}</td>
          <td><span className="case-level"><span className="status-dot" />{row.level}</span></td>
          <td className="received-column"><time dateTime={row.synced_at ?? row.created_at} title={new Date(row.synced_at ?? row.created_at).toLocaleString()}>{new Date(row.synced_at ?? row.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time></td>
        </motion.tr>)}</tbody>
      </table></div>}
  </section>
  return <section className="surface case-list">
    <div className="section-head"><h2>Priority queue</h2><span className="count">{rows.length}</span></div>
    {!rows.length && <p className="muted small">{loading ? 'Loading cases…' : 'Waiting for the first case.'}</p>}
    <div className="case-scroll">
      <AnimatePresence initial={false}>
        {rows.map((row, index) => <motion.button type="button" layout={reduced || index >= 24 ? false : "position"} key={row.id}
          initial={reduced || index >= 24 ? false : { opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }}
          transition={reduced ? { duration: .15 } : { type: 'spring', stiffness: 430, damping: 34 }}
          aria-pressed={selected === row.id} onClick={() => onSelect(row.id)}
          className={`case-row level-${row.level}`}>
          <span className="case-text"><strong>{caseLabel(row)}</strong>
            <small>{primaryReason(row)}</small></span>
          <span className="case-level"><span className="status-dot" />{row.level}</span>
        </motion.button>)}
      </AnimatePresence>
    </div>
  </section>
}
