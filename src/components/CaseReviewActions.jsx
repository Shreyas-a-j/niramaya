import { useState } from 'react'
import { reviewNotes, reviewOutcomes, reviewStatusLabels } from '../lib/review-model.js'

function activityLabel(event) {
  if (event.action === 'note') return reviewNotes[event.note_code]
  if (event.action === 'complete') return `Review completed · ${reviewOutcomes[event.outcome]}`
  return event.action === 'accept' ? 'Accepted for review' : 'Reopened for review'
}

export default function CaseReviewActions({ review, onAction }) {
  const [note, setNote] = useState('reviewed')
  const [outcome, setOutcome] = useState('reviewed')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  async function save(action, options) {
    if (busy) return
    setBusy(true); setMessage('')
    try {
      await onAction(action, options)
      setMessage(action === 'complete' ? 'Review completed. The summary is saved in Completed cases.' :
        action === 'accept' ? 'Case accepted. You can now add a note and finish the review.' :
          action === 'reopen' ? 'Case returned to the active queue.' : 'Review note added.')
    } catch (error) { setMessage(error.message || 'Could not save this update. Please retry.') }
    finally { setBusy(false) }
  }
  return <section className="review-actions" aria-label="Doctor review actions">
    <h3>Doctor review</h3><span className={`review-status status-${review.state}`}>{reviewStatusLabels[review.state]}</span>
    {review.state === 'awaiting' && <><p className="muted small">Accept this case to record your review and next action.</p>
      <button type="button" className="button button-primary" disabled={busy} onClick={() => save('accept')}>{busy ? 'Saving…' : 'Accept case'}</button></>}
    {review.state === 'accepted' && <>
      <label className="review-field">Review note<select aria-label="Review note" value={note} onChange={event => setNote(event.target.value)}>{Object.entries(reviewNotes).map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select></label>
      <button type="button" className="button" disabled={busy} onClick={() => save('note', { note_code: note })}>Add note</button>
      <p className="review-note-hint">Preset notes keep this synthetic demo free of patient identity.</p>
      <label className="review-field">Review outcome<select aria-label="Review outcome" value={outcome} onChange={event => setOutcome(event.target.value)}>{Object.entries(reviewOutcomes).map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select></label>
      <button type="button" className="button button-primary" disabled={busy} onClick={() => save('complete', { outcome })}>{busy ? 'Saving…' : 'Complete review'}</button>
    </>}
    {review.state === 'completed' && <div className="review-finished"><strong>{reviewOutcomes[review.outcome]}</strong><p>The doctor review is complete. ASHA can see the recorded outcome.</p><p className="small muted">Review completion does not establish clinical recovery or clearance.</p>
      <button type="button" className="button" disabled={busy} onClick={() => save('reopen')}>Reopen case</button></div>}
    {message && <p className="review-message" role="status">{message}</p>}
    {review.pending && <p className="review-pending" role="status">Saved on this device · waiting to sync</p>}
    {review.history.length > 0 && <div className="review-history"><h3>Review history</h3><ol>{review.history.map(event => <li key={event.id}><span>{activityLabel(event)}</span><time dateTime={event.created_at}>{new Date(event.created_at).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</time></li>)}</ol></div>}
  </section>
}
