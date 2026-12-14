import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { packetBytes } from '../lib/record.js'
import { syncEvents } from '../lib/sync.js'
import { sizeKB } from './QueueStack.jsx'

export default function SyncBurst({ split, received }) {
  const [sent, setSent] = useState()
  const [flight, setFlight] = useState()
  useEffect(() => {
    let timeout
    const show = ({ detail }) => {
      setSent(detail)
      setFlight(detail)
      clearTimeout(timeout)
      timeout = setTimeout(() => setFlight(undefined), 1000)
    }
    syncEvents.addEventListener('synced', show)
    return () => { clearTimeout(timeout); syncEvents.removeEventListener('synced', show) }
  }, [])
  const latest = received ?? sent
  return <>
    <div className="packet-meter" aria-live="polite">
      <div><span>Latest packet</span><strong>{latest ? sizeKB(packetBytes(latest)) : '—'}</strong></div>
      <div><span>UTF-8 limit</span><strong>&lt; 120 KB</strong></div>
      <div><span>Example video call</span><strong>20 MB</strong></div>
    </div>
    {split && <AnimatePresence>
      {flight && <motion.div aria-hidden="true" key={flight.id} className={`sync-flight level-${flight.level}`}
        initial={{ opacity: 0, x: 0 }} animate={{ opacity: [0, 1, 1, 0], x: 'min(52vw, 800px)' }}
        exit={{ opacity: 0 }} transition={{ duration: .85 }} />}
    </AnimatePresence>}
  </>
}
