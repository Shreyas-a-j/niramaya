import { useEffect, useState } from 'react'
import { watchSubmitted, watchReviews } from '../lib/reviews.js'
import { reviewState } from '../lib/review-model.js'
import { caseLabel } from '../lib/case-label.js'
import { queueDestination } from '../lib/supabase.js'
import SafetyNotice from './SafetyNotice.jsx'

export default function SentCases({ queue, t }) {
  const [submitted, setSubmitted] = useState([]), [events, setEvents] = useState([])
  useEffect(() => {
    const sent = watchSubmitted(queueDestination, { next: setSubmitted, error: () => setSubmitted([]) })
    const reviews = watchReviews(queueDestination, { next: setEvents, error: () => setEvents([]) })
    return () => { sent.unsubscribe(); reviews.unsubscribe() }
  }, [])
  const pending = new Set(queue.map(item => item.id))
  const rows = [...submitted].filter(row => !pending.has(row.id)).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5)
  if (!rows.length) return null
  return <section className="surface sent-cases" aria-label={t('sentCases')}>
    <h2>{t('sentCases')}</h2><p className="muted small">{t('sentCasesHint')}</p>
    <div>{rows.map(row => {
      const review = reviewState(events.filter(event => event.case_id === row.id))
      const lastNote = review.history.find(event => event.action === 'note')
      return <article key={row.id} className={`sent-case level-${row.level}`}>
        <div><strong>{caseLabel(row)}</strong><span className="case-level"><span className="status-dot"/>{t(row.level)}</span></div>
        <span className={`review-status status-${review.state}`}>{t(`review_${review.state}`)}</span>
        {review.outcome && <p>{t(`outcome_${review.outcome}`)}</p>}
        {lastNote && <p className="small muted">{t(`note_${lastNote.note_code}`)}</p>}
        {review.pending && <p className="small muted">{t('reviewPending')}</p>}
      </article>
    })}</div><SafetyNotice t={t} compact />
  </section>
}
