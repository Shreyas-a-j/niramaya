export const retryDelay = attempts => Math.min(60_000, 1000 * 2 ** Math.min(Math.max(1, attempts), 6))
export const kindPriority = { household: 0, patient: 1, case: 2, review: 3 }

export async function saveLocalPacket(database, packet, now = () => new Date().toISOString()) {
  await database.transaction('rw', database.demoPatients, async () => {
    if (!(await database.demoPatients.get(packet.id))) {
      await database.demoPatients.add({ ...packet, synced_at: now() })
    }
  })
}

export async function saveLocalRegistry(database, kind, packet) {
  if (kind === 'household') {
    if (!(await database.households.get(packet.id))) await database.households.add({ ...packet })
    return
  }
  if (kind === 'patient') {
    const existing = await database.patients.get(packet.id)
    if (!existing) await database.patients.add({ ...packet })
    else await database.patients.update(packet.id, { ...packet, label: existing.label ?? '' })
  }
}

export async function drainQueue({ database, send, isOnline, now = Date.now, onSynced = () => {}, destination = 'local' }) {
  const due = (await database.queue.where('nextAttemptAt').belowOrEqual(now()).sortBy('nextAttemptAt'))
    .sort((a, b) => (a.nextAttemptAt - b.nextAttemptAt) || ((kindPriority[a.kind] ?? 2) - (kindPriority[b.kind] ?? 2)))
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
