export const retryDelay = attempts => Math.min(60_000, 1000 * 2 ** Math.min(Math.max(1, attempts), 6))

export async function saveLocalPacket(database, packet, now = () => new Date().toISOString()) {
  await database.transaction('rw', database.demoPatients, async () => {
    if (!(await database.demoPatients.get(packet.id))) {
      await database.demoPatients.add({ ...packet, synced_at: now() })
    }
  })
}

export async function drainQueue({ database, send, isOnline, now = Date.now, onSynced = () => {}, destination = 'local' }) {
  const due = await database.queue.where('nextAttemptAt').belowOrEqual(now()).sortBy('nextAttemptAt')
  for (const item of due) {
    if ((item.destination ?? 'local') !== destination) continue
    if (!isOnline()) break
    try {
      await send(item.record, item)
      await database.queue.delete(item.id)
      onSynced(item.record, item)
    } catch {
      const attempts = item.attempts + 1
      await database.queue.update(item.id, { attempts, nextAttemptAt: now() + retryDelay(attempts) })
    }
  }
}
