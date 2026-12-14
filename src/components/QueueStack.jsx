import { AnimatePresence, motion } from 'framer-motion'
import { packetBytes } from '../lib/record.js'
import SafetyNotice from './SafetyNotice.jsx'

export function sizeKB(bytes) {
  return `${(bytes / 1000).toFixed(2)} KB`
}

export default function QueueStack({ queue, t }) {
  const newest = [...queue].sort((a, b) => b.record.created_at.localeCompare(a.record.created_at)).slice(0, 5)
  return <section className={`surface queue-panel${queue.length ? '' : ' is-empty'}`} id="queue">
    <div className="section-head"><h2>{t('pending')}</h2><span className="count" aria-live="polite">{queue.length}</span></div>
    {!queue.length && <p className="muted small">{t('queuedEmpty')}</p>}
    <div className="packets" role="list" aria-label={t('pending')}>
      <AnimatePresence initial={false}>
        {newest.map(({ id, record, attempts }) =>
          <motion.div role="listitem" layout key={id} data-packet-id={id} className={`packet level-${record.level}`} initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 42, scale: .95 }}>
            <span className="status-dot" /><b>{t(record.level)}</b><span>{sizeKB(packetBytes(record))}</span>
            {attempts > 0 && <small>{t('retry')}</small>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    {queue.length > 0 && <SafetyNotice t={t} compact />}
  </section>
}
