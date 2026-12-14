import { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import CaseDetail from '../components/CaseDetail.jsx'
import CaseList from '../components/CaseList.jsx'
import Constellation, { nodeLimit } from '../components/Constellation.jsx'
import SyncBurst from '../components/SyncBurst.jsx'
import SafetyNotice from '../components/SafetyNotice.jsx'
import { syncEvents } from '../lib/sync.js'
import { subscribeCases } from '../lib/supabase.js'

const priority = { RED: 0, AMBER: 1, GREEN: 2 }
const statusNames = {
  loading: 'Connecting', live: 'Live · Supabase', local: 'Same-browser demo',
  refreshing: 'Polling · Supabase', error: 'Connection interrupted — retrying', config: 'Supabase configuration incomplete',
  invalid: 'Invalid demo rows skipped'
}

export default function Doctor({ split = false, stageRef }) {
  const [cases, setCases] = useState({})
  const [status, setStatus] = useState('loading')
  const [paused, setPaused] = useState(false)
  const [selected, setSelected] = useState(null)
  const detail = useRef(null)
  const rows = useMemo(() => Object.values(cases).sort((a, b) =>
    priority[a.level] - priority[b.level] || b.score - a.score || b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id)), [cases])
  const latest = useMemo(() => Object.values(cases).filter(row => row.synced_at)
    .sort((a, b) => b.synced_at.localeCompare(a.synced_at))[0], [cases])

  useEffect(() => subscribeCases({
    onSnapshot: entries => setCases(Object.fromEntries(entries.map(row => [row.id, row]))),
    onInsert: row => {
      setCases(previous => ({ ...previous, [row.id]: row }))
      syncEvents.dispatchEvent(new CustomEvent('case-arrived', { detail: row }))
    },
    onStatus: setStatus
  }), [])

  function select(id) {
    setSelected(id)
    requestAnimationFrame(() => detail.current?.scrollIntoView({ block: 'nearest' }))
  }

  useImperativeHandle(stageRef, () => ({ select, reset: () => setSelected(null) }))

  return <article className={`doctor ${split ? 'is-split' : 'is-review'}`}>
    <header className="doctor-head">
      <div>
        <p className="eyebrow">Doctor dashboard</p>
        <h1>{split ? 'Triage command' : 'Case review'}</h1>
        <p className="muted">{split ? 'Red cases surface first as field reports arrive.' : 'Incoming synthetic cases, ordered by priority.'}</p>
      </div>
      <span className={`signal ${['live', 'local'].includes(status) ? 'level-GREEN' : 'level-AMBER'}`} role="status">
        <span className="status-dot" />{!split && status === 'local' ? 'Local demo' : statusNames[status]}
      </span>
    </header>
    <SafetyNotice />
    {['error', 'config', 'invalid'].includes(status) && <p className="dashboard-error" role="status">
      {status === 'config' ? 'Set both public Supabase variables, or remove both to use local IndexedDB mode.' :
        status === 'invalid' ? 'Some records were rejected. Valid synthetic cases remain available.' :
          split ? 'Supabase or local storage is unavailable. Saved packets remain on this device; connection retries automatically.' :
            'Live updates are unavailable. Saved cases remain on this device. Reconnecting automatically.'}
    </p>}
    <div className="metric-grid">
      {Object.keys(priority).map(level => <div key={level} className={`surface metric level-${level}`}>
        <span><span className="status-dot" />{level}</span>
        <strong>{rows.filter(row => row.level === level).length}</strong>
        {!split && <p className="metric-caption">{({ RED: 'First in the queue', AMBER: 'After RED cases', GREEN: 'After AMBER cases' })[level]}</p>}
      </div>)}
    </div>
    <div className="dashboard-grid">
      {!split && <CaseList rows={rows} selected={selected} onSelect={select} loading={status === 'loading'} detailed />}
      <section className="surface constellation-panel">
        <div className="section-head"><h2>{split ? 'Live constellation' : 'Priority map'}</h2><span className="map-controls"><span className="muted small">{Math.min(rows.length, nodeLimit)} {split ? 'nodes' : 'cases'}</span>{split && <button className="motion-toggle" aria-pressed={paused} onClick={() => setPaused(value => !value)}>{paused ? 'Resume motion' : 'Pause motion'}</button>}</span></div>
        <div className="map">
          <Constellation patients={rows} paused={paused} subdued={!split} selected={selected} onSelect={select} />
          {!rows.length && <p className="map-empty">Synced cases will appear here.</p>}
          <p className="map-key small"><span className="level-RED"><i className="status-dot" />RED</span>
            <span className="level-AMBER"><i className="status-dot" />AMBER</span>
            <span className="level-GREEN"><i className="status-dot" />GREEN</span></p>
        </div>
        {split ? <SyncBurst split received={latest} /> : <p className="map-guidance">RED cases sit nearest the center. Select a point or a queue entry to inspect its evidence.</p>}
      </section>
      {split && <CaseList rows={rows} selected={selected} onSelect={select} loading={status === 'loading'} />}
    </div>
    <div ref={detail}>{!split && !cases[selected] && <section className="review-selection-hint"><h2>Select a case to review</h2><p>Its triggered rules, measurements and FHIR record will appear here.</p></section>}<CaseDetail row={cases[selected]} onClose={() => setSelected(null)} /></div>
  </article>
}
