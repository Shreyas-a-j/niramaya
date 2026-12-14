import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { db } from '../lib/db.js'
import { demoSeed, seedVersion } from '../lib/demo-seed.js'
import { cloudMode, localRehearsal } from '../lib/supabase.js'
import { setSimulatedOffline } from '../lib/sync.js'
import { runStage, stageDuration } from '../lib/stage.js'

const timeLabel = ms => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`

export default function StageMode({ ashaRef, doctorRef, onStart }) {
  const [running, setRunning] = useState(false)
  const [busy, setBusy] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [caption, setCaption] = useState(null)
  const [message, setMessage] = useState('')
  const panel = useRef(null)
  const stopRun = useRef(null), clock = useRef(null), toggle = useRef(null), redId = useRef(null)
  const reduced = useReducedMotion()
  function stop() {
    stopRun.current?.(); stopRun.current = null; clearInterval(clock.current)
    setRunning(false); setSimulatedOffline(false)
  }
  function focusPhone(selector) {
    const phone = document.querySelector('.phone'), target = phone?.querySelector(selector)
    if (!target) return
    if (innerWidth <= 710) target.scrollIntoView({ block: 'center', behavior: reduced ? 'instant' : 'smooth' })
    else phone.scrollTo({ top: target.getBoundingClientRect().top - phone.getBoundingClientRect().top + phone.scrollTop - 22, behavior: reduced ? 'instant' : 'smooth' })
  }
  async function reset() {
    if (cloudMode) { window.location.assign('/demo?local=1&reset=1'); return }
    setBusy(true); setMessage(''); setSimulatedOffline(true)
    try {
      const bundle = demoSeed()
      const clear = () => db.transaction('rw', db.queue, db.demoPatients, db.reviewEvents, db.submitted, db.households, db.patients, db.meta, async () => {
        await db.queue.where('destination').equals('local').delete()
        await db.reviewEvents.where('destination').equals('local').delete()
        await db.submitted.where('destination').equals('local').delete()
        await db.demoPatients.clear()
        await db.households.clear()
        await db.patients.clear()
        await db.households.bulkPut(bundle.households)
        await db.patients.bulkPut(bundle.patients)
        await db.demoPatients.bulkPut(bundle.cases.map(row => ({ ...row, synced_at: row.created_at })))
        await db.meta.put({ key: 'demo-seed', version: seedVersion, seededAt: Date.now(), at: new Date().toISOString() })
      })
      if (navigator.locks) await navigator.locks.request('niramaya-upload', clear)
      else await clear()
      ashaRef.current?.clear(); doctorRef.current?.reset()
      window.dispatchEvent(new Event('niramaya-reset'))
      try { localStorage.setItem('niramaya-reset', String(Date.now())) } catch { /* Local reset still succeeds. */ }
      setElapsed(0); setCaption(null); setMessage(`Local synthetic demo reset to ${bundle.cases.length} cases.`)
      return true
    } catch { setMessage('Could not reset local storage. Close other demo windows and retry.'); return false }
    finally { setBusy(false); setSimulatedOffline(false) }
  }
  async function start() {
    if (busy) return
    if (cloudMode) { window.location.assign('/demo?local=1&stage=1'); return }
    onStart()
    if (!(await reset())) return
    setMessage(''); setRunning(true); redId.current = null
    const started = performance.now()
    clock.current = setInterval(() => setElapsed(Math.min(stageDuration, performance.now() - started)), 250)
    stopRun.current = runStage({
      async onStep(step) {
        setCaption(step)
        switch (step.action) {
          case 'pause':
            setSimulatedOffline(true); focusPhone('.intake-head')
            requestAnimationFrame(() => panel.current?.scrollIntoView({ block: 'start', behavior: reduced ? 'instant' : 'smooth' }))
            break
          case 'maternal': ashaRef.current?.sample(0); focusPhone('.voice-panel'); break
          case 'risk': focusPhone('.risk-frame'); break
          case 'save-red': {
            const row = await ashaRef.current?.save()
            if (!row) throw new Error('The first packet could not be saved. Check local storage.')
            redId.current = row.id; focusPhone('.queue-panel'); break
          }
          case 'child': ashaRef.current?.sample(1); focusPhone('.risk-frame'); break
          case 'save-amber': {
            if (!(await ashaRef.current?.save())) throw new Error('The second packet could not be saved. Check local storage.')
            focusPhone('.queue-panel'); break
          }
          case 'queue': focusPhone('.queue-panel'); break
          case 'reconnect': focusPhone('.queue-panel'); setSimulatedOffline(false); break
          case 'dashboard': document.querySelector('.doctor')?.scrollIntoView({ block: 'start', behavior: reduced ? 'instant' : 'smooth' }); break
          case 'red': doctorRef.current?.select(redId.current); break
          case 'accept': await doctorRef.current?.review(redId.current, 'accept'); break
          case 'note': await doctorRef.current?.review(redId.current, 'note', { note_code: 'follow_up_requested' }); break
          case 'complete': await doctorRef.current?.review(redId.current, 'complete', { outcome: 'follow_up' }); break
          case 'feedback': focusPhone('.sent-cases'); break
          case 'summary': document.querySelector('.case-detail')?.scrollIntoView({ block: 'center', behavior: reduced ? 'instant' : 'smooth' }); break
          case 'close': break
        }
      },
      onFinish() { stop(); setElapsed(stageDuration); setMessage('Stage complete · 3:00. Press S to replay.') },
      onError(error) { stop(); setMessage(error.message) }
    })
  }
  useEffect(() => {
    if (!running || !panel.current) return
    const observer = new ResizeObserver(() => document.documentElement.style.setProperty('--stage-height', `${Math.ceil(panel.current.getBoundingClientRect().height) + 12}px`))
    observer.observe(panel.current)
    return () => { observer.disconnect(); document.documentElement.style.removeProperty('--stage-height') }
  }, [running])
  toggle.current = () => { if (running) { stop(); setMessage('Stage stopped. Saved packets are retained.') } else void start() }
  useEffect(() => {
    function key(event) {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.target.closest?.('input,textarea,select,[contenteditable="true"]')) return
      if (event.key.toLowerCase() === 's') { event.preventDefault(); toggle.current() }
    }
    window.addEventListener('keydown', key)
    const query = new URLSearchParams(location.search)
    let timer
    if (query.get('stage') === '1' || query.get('reset') === '1') {
      const shouldRun = query.get('stage') === '1'
      history.replaceState(null, '', '/demo?local=1')
      timer = setTimeout(() => { if (shouldRun) toggle.current(); else void reset() }, 700)
    }
    return () => { window.removeEventListener('keydown', key); clearTimeout(timer); stopRun.current?.(); clearInterval(clock.current) }
  }, [])
  return <section ref={panel} className={`stage-console${running ? ' is-running' : ''}`} aria-label="Stage controls">
    <div className="stage-controls"><span className="stage-clock">{timeLabel(elapsed)} <span>/ 3:00</span></span>
      <button type="button" className="button button-primary" disabled={busy} onClick={() => toggle.current()}>{running ? 'Stop stage' : 'Start stage · S'}</button>
      <button type="button" className="button" disabled={busy || running} onClick={() => void reset()}>{busy ? 'Resetting…' : 'Reset demo data'}</button>
      <span className="stage-mode">{localRehearsal ? 'Local rehearsal' : cloudMode ? 'Stage opens a local rehearsal' : 'Local synthetic demo'}</span>
    </div>
    {caption && <motion.div key={caption.action} className="stage-caption" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: .15 }} role="status">
      <h2>{caption.title}</h2><p>{caption.body}</p>
    </motion.div>}
    {message && <p role="status" className="stage-message">{message}</p>}
    <div className="stage-progress" style={{ transform: `scaleX(${elapsed / stageDuration})` }} />
  </section>
}
