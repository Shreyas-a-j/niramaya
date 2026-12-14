import { useEffect, useState } from 'react'
import { liveQuery } from 'dexie'
import { db } from '../lib/db.js'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()
const localRehearsal = new URLSearchParams(window.location.search).get('local') === '1'

function Row({ label, value, state, detail }) {
  return <div className="diagnostic-row" data-state={state}>
    <span className="status-dot" />
    <b>{label}</b>
    <span>{value}</span>
    {detail && <small>{detail}</small>}
  </div>
}

export default function Diagnostics() {
  const [serviceWorker, setServiceWorker] = useState({ value: 'Checking…', state: 'waiting' })
  const [seed, setSeed] = useState({ value: 'Checking…', state: 'waiting', detail: '' })
  const [camera, setCamera] = useState({ value: 'Checked when scanning', state: 'waiting' })
  const [supabase, setSupabase] = useState({ value: 'Checking…', state: 'waiting' })
  const [pending, setPending] = useState(null)

  useEffect(() => {
    let live = true
    if (!('serviceWorker' in navigator)) {
      setServiceWorker({ value: 'Not supported', state: 'bad', detail: 'Offline reload will not work in this browser.' })
    } else {
      navigator.serviceWorker.ready.then(registration => {
        if (!live) return
        setServiceWorker(registration.active
          ? { value: 'Active', state: 'good', detail: 'The app shell is cached.' }
          : { value: 'Waiting', state: 'waiting', detail: 'Reload once while online.' })
      }).catch(() => { if (live) setServiceWorker({ value: 'Not registered', state: 'bad', detail: 'Reload once while online.' }) })
    }
    const marker = liveQuery(() => db.meta.get('demo-seed')).subscribe({
      next: async row => {
        const [households, patients, cases] = await Promise.all([db.households.count(), db.patients.count(), db.demoPatients.count()])
        if (!live) return
        setSeed(row
          ? { value: 'Loaded', state: 'good', detail: `${households} households · ${patients} patients · ${cases} cases` }
          : { value: 'Not loaded', state: 'bad', detail: 'Reload while online to load synthetic demo data.' })
      },
      error: () => { if (live) setSeed({ value: 'IndexedDB unavailable', state: 'bad' }) }
    })
    const queue = liveQuery(() => db.queue.count()).subscribe({
      next: count => { if (live) setPending(count) }, error: () => {}
    })
    if (navigator.permissions?.query) {
      navigator.permissions.query({ name: 'camera' }).then(status => {
        if (!live) return
        const labels = { granted: ['Allowed', 'good'], denied: ['Blocked', 'bad'], prompt: ['Ask on first scan', 'waiting'] }
        const [value, state] = labels[status.state] ?? ['Unknown', 'waiting']
        setCamera({ value, state, detail: state === 'bad' ? 'Use Paste or type code, or Simulate scan.' : '' })
      }).catch(() => {})
    }
    if (!url || !key) {
      setSupabase({ value: localRehearsal ? 'Local rehearsal' : 'Not configured', state: 'waiting', detail: 'The app stores cases in this browser only.' })
    } else {
      fetch(`${url}/rest/v1/cases?select=id&limit=1`, {
        headers: { apikey: key, authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(8000)
      }).then(response => {
        if (!live) return
        setSupabase(response.ok
          ? { value: 'Reachable', state: 'good', detail: 'Public demo policies answered.' }
          : { value: `HTTP ${response.status}`, state: 'bad', detail: 'Run supabase/schema.sql in this project.' })
      }).catch(() => { if (live) setSupabase({ value: 'Unreachable', state: 'bad', detail: 'Offline saves stay queued on this device.' }) })
    }
    return () => {
      live = false
      marker.unsubscribe()
      queue.unsubscribe()
    }
  }, [])

  return <section className="surface diagnostics" aria-label="Demo diagnostics">
    <div className="section-head"><div><p className="eyebrow">Demo diagnostics</p><h2>Is this device ready?</h2></div>
      <a className="button" href="/demo">Back to demo</a></div>
    <p className="muted small">Open this page once while online before scanning QR 1. Green means ready.</p>
    <div className="diagnostic-list">
      <Row label="Service worker" {...serviceWorker} />
      <Row label="Demo seed" {...seed} />
      <Row label="Camera permission" {...camera} />
      <Row label="Supabase" {...supabase} />
      <Row label="Pending queue" state={pending ? 'waiting' : 'good'}
        value={pending == null ? 'Checking…' : `${pending} ${pending === 1 ? 'packet' : 'packets'}`}
        detail={pending ? 'Waiting to upload. The queue survives reloads.' : 'Nothing waiting to upload.'} />
    </div>
  </section>
}
