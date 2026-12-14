export const reviewNotes = {
  reviewed: 'Reviewed the submitted symptoms and measurements.',
  information_requested: 'Additional information requested from ASHA.',
  follow_up_requested: 'Follow-up requested.',
  referral_recorded: 'Referral recorded for further assessment.'
}
export const reviewOutcomes = { reviewed: 'Review completed', follow_up: 'Follow-up needed', referred: 'Referred' }
export const reviewStatusLabels = { awaiting: 'Awaiting review', accepted: 'Accepted', completed: 'Review completed' }
const uuidPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i

export function readReviewEvent(value) {
  if (!value || !uuidPattern.test(value.id) || !uuidPattern.test(value.case_id) || !Number.isFinite(Date.parse(value.created_at))) return null
  if (!['accept', 'note', 'complete', 'reopen'].includes(value.action)) return null
  const note_code = value.action === 'note' && Object.hasOwn(reviewNotes, value.note_code) ? value.note_code : null
  const outcome = value.action === 'complete' && Object.hasOwn(reviewOutcomes, value.outcome) ? value.outcome : null
  if ((value.action === 'note' && !note_code) || (value.action === 'complete' && !outcome)) return null
  return { id: value.id, case_id: value.case_id, action: value.action, note_code, outcome, created_at: new Date(value.created_at).toISOString() }
}

export function reviewState(events = []) {
  const history = events.map(event => {
    const clean = readReviewEvent(event)
    return clean ? { ...clean, pending: Boolean(event.pending) } : null
  }).filter(Boolean).sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))
  let state = 'awaiting', outcome = null, completedAt = null
  for (const event of history) {
    if (event.action === 'accept' && state !== 'completed') state = 'accepted'
    if (event.action === 'complete') { state = 'completed'; outcome = event.outcome; completedAt = event.created_at }
    if (event.action === 'reopen') { state = 'awaiting'; outcome = null; completedAt = null }
  }
  return { state, outcome, completedAt, pending: history.some(event => event.pending), history: [...history].reverse() }
}

export function reviewActionAllowed(state, action) {
  return action === 'accept' ? state === 'awaiting' : action === 'reopen' ? state === 'completed' :
    ['note', 'complete'].includes(action) && state === 'accepted'
}
