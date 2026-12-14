import { useEffect, useState } from 'react'
import { liveQuery } from 'dexie'
import { db } from '../lib/db.js'

export default function ReadyBadge({ t }) {
  const [serviceWorker, setServiceWorker] = useState('checking')
  const [seeded, setSeeded] = useState(false)
  useEffect(() => {
    let live = true
    if (!('serviceWorker' in navigator)) setServiceWorker('unsupported')
    else navigator.serviceWorker.ready.then(registration => {
      if (live) setServiceWorker(registration.active ? 'active' : 'waiting')
    }).catch(() => { if (live) setServiceWorker('error') })
    const subscription = liveQuery(() => db.meta.get('demo-seed')).subscribe({
      next: marker => { if (live) setSeeded(Boolean(marker)) }, error: () => {}
    })
    return () => { live = false; subscription.unsubscribe() }
  }, [])
  const ready = serviceWorker === 'active' && seeded
  return <span className={`ready-badge ${ready ? 'is-ready' : 'is-waiting'}`} role="status" title={ready ? t('readyOffline') : `${!seeded ? t('offlineReasonSeed') : ''} ${serviceWorker !== 'active' ? t('offlineReasonSW') : ''}`.trim()}>
    <span className="status-dot" />
    {ready ? t('readyOffline') : t('preparingOffline')}
    {!ready && <small>{!seeded ? t('offlineReasonSeed') : t('offlineReasonSW')}</small>}
  </span>
}
