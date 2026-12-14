import { liveQuery } from 'dexie'
import { db } from './db.js'
import { readReviewEvent, reviewActionAllowed, reviewState } from './review-model.js'

export const watchReviews = (destination, observer) => liveQuery(async () => {
  const [events, queued] = await Promise.all([
    db.reviewEvents.where('destination').equals(destination).toArray(),
    db.queue.where('destination').equals(destination).filter(item => item.kind === 'review').toArray()
  ])
  const pending = new Set(queued.map(item => item.id))
  return events.map(event => ({ ...event, pending: pending.has(event.id) }))
}).subscribe(observer)

export const watchSubmitted = (destination, observer) => liveQuery(() =>
  db.submitted.where('destination').equals(destination).reverse().sortBy('created_at')
).subscribe(observer)

export async function saveReviewAction(caseId, action, options = {}, destination = 'local') {
  return db.transaction('rw', db.reviewEvents, db.queue, async () => {
    const events = await db.reviewEvents.where('destination').equals(destination).filter(event => event.case_id === caseId).toArray()
    const current = reviewState(events)
    if (!reviewActionAllowed(current.state, action)) throw new Error('This case changed. Check its status and try again.')
    const lastTime = Math.max(0, ...events.map(event => Date.parse(event.created_at)))
    const event = readReviewEvent({ id: crypto.randomUUID(), case_id: caseId, action, ...options,
      created_at: new Date(Math.max(Date.now(), lastTime + 1)).toISOString() })
    if (!event) throw new Error('Choose a valid review note or outcome.')
    await db.reviewEvents.add({ ...event, destination })
    await db.queue.add({ id: event.id, record: event, kind: 'review', destination, attempts: 0, nextAttemptAt: 0 })
    return event
  })
}
