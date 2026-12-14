import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { translate } from '../lib/i18n.js'

const t = translate()
export const caseLabel = row => `Case ${row.id.startsWith('63a9c100-d838-4de5-8abb-') ? row.id.slice(-3) : row.id.slice(0, 5).toUpperCase()}`

export default function CaseList({ rows, selected, onSelect, loading }) {
  const reduced = useReducedMotion()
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
            <small>{(row.payload.triage.reasons[0] ?? row.payload.symptoms[0]) ? t(row.payload.triage.reasons[0] ?? row.payload.symptoms[0]) : 'Intake review'}</small></span>
          <span className="case-level"><span className="status-dot" />{row.level}</span>
        </motion.button>)}
      </AnimatePresence>
    </div>
  </section>
}
