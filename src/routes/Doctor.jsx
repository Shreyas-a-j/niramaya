import { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import CaseDetail from '../components/CaseDetail.jsx'
import PatientQueue from '../components/PatientQueue.jsx'
import PatientTimeline from '../components/PatientTimeline.jsx'
import Constellation, { nodeLimit } from '../components/Constellation.jsx'
import SyncBurst from '../components/SyncBurst.jsx'
import SafetyNotice from '../components/SafetyNotice.jsx'
import { syncEvents, flushQueue } from '../lib/sync.js'
import { saveReviewAction, watchReviews } from '../lib/reviews.js'
import { reviewState } from '../lib/review-model.js'
import { subscribeCases, subscribeRegistry, queueDestination } from '../lib/supabase.js'

const priority = { RED: 0, AMBER: 1, GREEN: 2 }
const statusNames = {
  loading: 'Connecting', live: 'Live · Supabase', local: 'Same-browser demo',
  refreshing: 'Polling · Supabase', error: 'Connection interrupted — retrying', config: 'Supabase configuration incomplete',
  invalid: 'Invalid demo rows skipped'
}
const byWorst = list => [...list].sort((a, b) =>
  priority[a.level] - priority[b.level] || b.score - a.score || b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id))

export default function Doctor({ split = false, stageRef }) {
  const [cases, setCases] = useState({})
  const [status, setStatus] = useState('loading')
  const [paused, setPaused] = useState(false)
  const [reviewEvents, setReviewEvents] = useState([])
  const [reviewTab, setReviewTab] = useState('active')
  const [selected, setSelected] = useState(null)
  const [selectedCase, setSelectedCase] = useState(null)
  const [registry, setRegistry] = useState({ households: [], patients: [] })
  const detail = useRef(null)
  const rows = useMemo(() => Object.values(cases), [cases])
  const reviews = useMemo(() => {
    const grouped = {}
    for (const event of reviewEvents) (grouped[event.case_id] ??= []).push(event)
    return Object.fromEntries(Object.entries(grouped).map(([id, events]) => [id, reviewState(events)]))
  }, [reviewEvents])
  const groups = useMemo(() => {
    const byPatient = new Map()
    for (const row of rows) {
      const id = row.patient_id ?? row.id
      if (!byPatient.has(id)) byPatient.set(id, { id, cases: [], ref: row.patient_ref })
      byPatient.get(id).cases.push(row)
    }
    return [...byPatient.values()].map(group => {
      group.cases.sort((a, b) => b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id))
      const open = group.cases.filter(row => reviews[row.id]?.state !== 'completed')
      const completedAt = open.length ? null : group.cases.map(row => reviews[row.id]?.completedAt).filter(Boolean).sort().at(-1) ?? group.cases[0].created_at
      return { ...group, open, worst: byWorst(group.cases)[0], openWorst: open.length ? byWorst(open)[0] : null, latest: group.cases[0], completedAt }
    })
  }, [rows, reviews])
  const activeGroups = useMemo(() => groups.filter(group => group.open.length).sort((a, b) =>
    priority[a.openWorst.level] - priority[b.openWorst.level] || b.openWorst.score - a.openWorst.score ||
    b.latest.created_at.localeCompare(a.latest.created_at) || a.id.localeCompare(b.id)), [groups])
  const completedGroups = useMemo(() => groups.filter(group => !group.open.length).sort((a, b) =>
    (b.completedAt ?? '').localeCompare(a.completedAt ?? '') || a.id.localeCompare(b.id)), [groups])
  const visibleGroups = reviewTab === 'completed' ? completedGroups : activeGroups
  const selectedGroup = groups.find(group => group.id === selected)
  const detailCase = selectedGroup
    ? selectedGroup.cases.find(row => row.id === selectedCase) ?? selectedGroup.open[0] ?? selectedGroup.latest
    : null
  const latest = useMemo(() => rows.filter(row => row.synced_at).sort((a, b) => b.synced_at.localeCompare(a.synced_at))[0], [rows])

  useEffect(() => subscribeCases({
    onSnapshot: entries => setCases(Object.fromEntries(entries.map(row => [row.id, row]))),
    onInsert: row => {
      setCases(previous => ({ ...previous, [row.id]: row }))
      syncEvents.dispatchEvent(new CustomEvent('case-arrived', { detail: row }))
    },
    onStatus: setStatus
  }), [])

  useEffect(() => {
    const subscription = watchReviews(queueDestination, { next: setReviewEvents, error: () => {} })
    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => subscribeRegistry({ onSnapshot: setRegistry }), [])

  async function reviewAction(action, options) {
    if (!detailCase) throw new Error('Select a patient first.')
    await saveReviewAction(detailCase.id, action, options, queueDestination)
    void flushQueue()
    if (action === 'reopen') setReviewTab('active')
  }

  function select(id) {
    const patientId = cases[id]?.patient_id ?? id
    setSelected(patientId)
    setSelectedCase(cases[id]?.id ?? null)
    requestAnimationFrame(() => detail.current?.scrollIntoView({ block: 'nearest' }))
  }

  useImperativeHandle(stageRef, () => ({
    select,
    review: async (id, action, options) => {
      await saveReviewAction(id, action, options, queueDestination); void flushQueue()
    },
    reset: () => { setSelected(null); setSelectedCase(null); setReviewTab('active') }
  }))

  const tabControls = <div className="review-tabs" role="group" aria-label="Patient status">
      <button type="button" className="button" aria-pressed={reviewTab === 'active'} onClick={() => { setReviewTab('active'); setSelected(null); setSelectedCase(null) }}>Active <span>{activeGroups.length}</span></button>
      <button type="button" className="button" aria-pressed={reviewTab === 'completed'} onClick={() => { setReviewTab('completed'); setSelected(null); setSelectedCase(null) }}>Completed <span>{completedGroups.length}</span></button>
    </div>

  return <article className={`doctor ${split ? 'is-split' : 'is-review'}`}>
    <header className="doctor-head">
      <div>
        <p className="eyebrow">Doctor dashboard</p>
        <h1>{split ? 'Triage command' : 'Patient review'}</h1>
        <p className="muted">{split ? 'Worst open case surfaces first as field reports arrive.' : 'One row per patient, ranked by their worst open case.'}</p>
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
    <p className="metric-context">Active patients by worst open priority</p>
    <div className="metric-grid">
      {Object.keys(priority).map(level => <div key={level} className={`surface metric level-${level}`}>
        <span><span className="status-dot" />{level}</span>
        <strong>{activeGroups.filter(group => group.openWorst.level === level).length}</strong>
        {!split && <p className="metric-caption">{({ RED: 'First in the queue', AMBER: 'After RED patients', GREEN: 'After AMBER patients' })[level]}</p>}
      </div>)}
    </div>
    <div className="dashboard-grid">
      <PatientQueue groups={visibleGroups} selected={selected} onSelect={select} completed={reviewTab === 'completed'} reviews={reviews} loading={status === 'loading'} tabControls={tabControls} />
      <section className="surface constellation-panel">
        <div className="section-head"><h2>{split ? 'Live constellation' : 'Patient map'}</h2><span className="map-controls"><span className="muted small">{Math.min(visibleGroups.length, nodeLimit)} {split ? 'nodes' : 'patients'}</span>{split && <button className="motion-toggle" aria-pressed={paused} onClick={() => setPaused(value => !value)}>{paused ? 'Resume motion' : 'Pause motion'}</button>}</span></div>
        <div className="map">
          <Constellation patients={visibleGroups.map(group => ({ id: group.id, level: (group.openWorst ?? group.worst).level }))} paused={paused} subdued={!split} selected={selected} onSelect={select} />
          {!visibleGroups.length && <p className="map-empty">Synced patients will appear here.</p>}
          <p className="map-key small"><span className="level-RED"><i className="status-dot" />RED</span>
            <span className="level-AMBER"><i className="status-dot" />AMBER</span>
            <span className="level-GREEN"><i className="status-dot" />GREEN</span></p>
        </div>
        {split ? <SyncBurst split received={latest} /> : <p className="map-guidance">Each point is a patient at their worst open priority. Select a patient to open the case timeline.</p>}
      </section>
    </div>
    <div ref={detail}>
      {!split && !selectedGroup && <section className="review-selection-hint"><h2>Select a patient to review</h2><p>Their case timeline, household members and latest FHIR bundle will appear here.</p></section>}
      {!split && selectedGroup && <PatientTimeline group={selectedGroup} reviews={reviews} registry={registry} selectedCase={detailCase?.id} onSelectCase={setSelectedCase} />}
      <CaseDetail row={detailCase} review={reviews[detailCase?.id] ?? reviewState()} onReviewAction={reviewAction} onClose={() => { setSelected(null); setSelectedCase(null) }} />
    </div>
  </article>
}
