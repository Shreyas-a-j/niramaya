import { useEffect, useRef, useState } from 'react'
import { db } from '../lib/db.js'
import { caseLabel } from '../lib/case-label.js'
import { demoHouseholds, demoPatients } from '../lib/demo-seed.js'
import { decodeHousehold, encodeMember, isCardPayload } from '../lib/qr.js'
import { applyCardScan, lookupMember, patientCases, setCaseStatus } from '../lib/registry.js'
import { isOpenCase } from '../lib/household-model.js'

export default function FamilyScan({ t, active, onChangePatient, onStartVisit, onScan }) {
  const [result, setResult] = useState(null)
  const [selected, setSelected] = useState(null)
  const [manual, setManual] = useState('')
  const [message, setMessage] = useState('')
  const [camState, setCamState] = useState('idle')
  const video = useRef(null), canvas = useRef(null), stream = useRef(null), timer = useRef(null), dark = useRef(0)

  useEffect(() => () => stopCamera(), [])
  function stopCamera() {
    clearInterval(timer.current); timer.current = null
    stream.current?.getTracks().forEach(track => track.stop()); stream.current = null
    setCamState('idle')
  }
  function show(loaded) {
    const cases = Object.fromEntries(loaded.members.map(member => [member.id, []]))
    const first = loaded.scanned?.[0]?.id ?? loaded.members[0]?.id
    setResult({ ...loaded, cases })
    setSelected(first)
    setMessage('')
    onScan?.(loaded)
    void Promise.all(loaded.members.map(async member => {
      const rows = await patientCases(db, member.id)
      cases[member.id] = rows.sort((a, b) => b.created_at.localeCompare(a.created_at))
    })).then(() => setResult(current => current ? { ...current, cases: { ...cases } } : current))
  }
  async function runCard(text) {
    try {
      const card = decodeHousehold(text)
      show(await applyCardScan(db, card))
    } catch (error) { setMessage(error.message || t('scanInvalid')) }
  }
  async function runManual(event) {
    event.preventDefault()
    const value = manual.trim()
    if (!value) return
    if (isCardPayload(value)) return runCard(value)
    const match = value.toUpperCase().match(/^([A-Z0-9]{2,4}-[A-Z0-9]{3})\s*[/|, ]?\s*(M[0-9]{1,2})$/)
    if (!match) { setMessage(t('pasteHint')); return }
    const found = await lookupMember(db, match[1], match[2])
    if (!found) { setMessage(t('scanInvalid')); return }
    setResult({ ...found, scanned: [found.patient], created: false, cases: {} })
    setSelected(found.patient.id)
    setMessage('')
    const rows = await patientCases(db, found.patient.id)
    setResult(current => current ? { ...current, cases: { [found.patient.id]: rows.sort((a, b) => b.created_at.localeCompare(a.created_at)) } } : current)
  }
  function simulate(index) {
    const patient = demoPatients[index]
    const household = demoHouseholds.find(row => row.id === patient.householdId)
    void runCard(encodeMember({
      householdCode: household.code, memberCode: patient.memberCode, age: patient.ageYears, sex: patient.sex
    }))
  }
  async function startCamera() {
    setMessage('')
    if (!navigator.mediaDevices?.getUserMedia) { setCamState('noCamera'); return }
    setCamState('starting')
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      const element = video.current
      if (!element) { stopCamera(); return }
      element.srcObject = stream.current
      await element.play()
      setCamState('scanning')
      const BarcodeDetector = window.BarcodeDetector
      const detector = BarcodeDetector ? new BarcodeDetector({ formats: ['qr_code'] }) : null
      timer.current = setInterval(async () => {
        if (!video.current || video.current.readyState < 2) return
        try {
          const light = canvas.current.getContext('2d', { willReadFrequently: true })
          light.drawImage(video.current, 0, 0, 32, 32)
          const sample = light.getImageData(0, 0, 32, 32).data
          let luminance = 0
          for (let index = 0; index < sample.length; index += 4) luminance += .2126 * sample[index] + .7152 * sample[index + 1] + .0722 * sample[index + 2]
          dark.current = luminance / 1024 < 38 ? dark.current + 1 : 0
          if (dark.current >= 3) setMessage(t('tooDark'))
          let value
          if (detector) {
            const codes = await detector.detect(video.current)
            value = codes[0]?.rawValue
          } else {
            const frame = canvas.current.getContext('2d', { willReadFrequently: true })
            canvas.current.width = video.current.videoWidth
            canvas.current.height = video.current.videoHeight
            frame.drawImage(video.current, 0, 0)
            const image = frame.getImageData(0, 0, canvas.current.width, canvas.current.height)
            const { default: jsQR } = await import('jsqr')
            value = jsQR(image.data, image.width, image.height)?.data
          }
          if (value) { stopCamera(); await runCard(value) }
        } catch { /* Keep the preview running on a bad frame. */ }
      }, 350)
    } catch (error) {
      stopCamera()
      setCamState(error?.name === 'NotAllowedError' ? 'cameraDenied' : error?.name === 'NotFoundError' ? 'noCamera' : 'cameraError')
    }
  }
  const displayedMembers = result?.scanned?.length === 1 ? result.scanned : result?.members ?? []
  const selectedPatient = displayedMembers.find(member => member.id === selected) ?? displayedMembers[0]
  const rows = selectedPatient ? result?.cases?.[selectedPatient.id] ?? [] : []
  return <section className="surface scan-panel" aria-label={t('scanCard')}>
    <div className="section-head"><h2>{t('scanCard')}</h2>{active && <span className="badge-live">{t('patientLoaded')}</span>}</div>
    {active ? <div className="patient-chip">
      <span><b>{active.patient.label || active.patient.memberCode}</b><small>{active.household.code} · {active.patient.memberCode} · {active.patient.ageYears} · {t(active.patient.sex)}</small></span>
      <button type="button" className="button" onClick={() => { setResult(null); setSelected(null); onChangePatient() }}>{t('changePatient')}</button>
    </div> : <>
      <button type="button" className="button button-primary scan-start" onClick={camState === 'scanning' ? stopCamera : startCamera} disabled={camState === 'starting'}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M8 12h8"/></svg>
        {camState === 'scanning' ? t('stopCamera') : t('scanCard')}
      </button>
      <div className="camera-preview" style={camState === 'scanning' ? undefined : { display: 'none' }}><video ref={video} muted playsInline /><button type="button" className="button" onClick={stopCamera}>{t('stopCamera')}</button></div>
      {camState === 'cameraDenied' && <p className="warning" role="status">{t('cameraDenied')}</p>}
      {camState === 'noCamera' && <p className="warning" role="status">{t('noCamera')}</p>}
      {camState === 'cameraError' && <p className="warning" role="status">{t('cameraError')}</p>}
      {message && <p className="warning" role="status">{message}</p>}
      <form className="scan-manual" onSubmit={runManual}>
        <label htmlFor="card-code">{t('pasteCode')}</label>
        <input id="card-code" value={manual} onChange={event => setManual(event.target.value)} placeholder="K7-4F2 M1" autoComplete="off" />
        <button className="button" type="submit">{t('useCode')}</button>
      </form>
      <p className="muted small">{t('simulateScan')}</p>
      <div className="chip-row">{[0, 1, 2].map(index => <button type="button" key={index} className="button chip-button" onClick={() => simulate(index)}>{t('demoCard')} {index + 1}</button>)}</div>
    </>}
    {result && !active && <div className="scan-result">
      <p className="small muted">{t('household')} <b>{result.household.code}</b> · {result.household.village}</p>
      {displayedMembers.length > 1 && <div className="chip-row" role="list">{displayedMembers.map(member => {
        const last = (result.cases?.[member.id] ?? [])[0]
        return <button type="button" role="listitem" key={member.id} className={`member-chip${selected === member.id ? ' is-selected' : ''}`} onClick={() => setSelected(member.id)} aria-pressed={selected === member.id}>
          <b>{member.memberCode}</b><span>{member.label || t('noLabel')}</span>
          <small>{member.ageYears} · {t(member.sex)}</small>
          {last && <span className={`case-level level-${last.level}`}><span className="status-dot" />{t(last.level)}</span>}
        </button>
      })}</div>}
      {selectedPatient && <div className="member-detail">
        <div><strong>{selectedPatient.label || selectedPatient.memberCode}</strong><span className="muted small"> · {selectedPatient.memberCode} · {selectedPatient.ageYears} · {t(selectedPatient.sex)}</span></div>
        <h3>{t('pastCases')}</h3>
        {rows.length ? <ul className="case-timeline">{rows.map(row => {
          const open = isOpenCase(row)
          const vitals = Object.entries(row.payload?.vitals ?? {}).filter(([, value]) => value != null)
            .map(([name, value]) => `${t(name)} ${value}`).join(' · ')
          const symptoms = (row.payload?.symptoms ?? []).map(code => t(code)).join(', ')
          return <li key={row.id}>
            <span className={`case-level level-${row.level}`}><span className="status-dot" />{t(row.level)}</span>
            <span>{caseLabel(row)} · {new Date(row.created_at).toLocaleDateString()} · <b>{t(open ? 'caseOpen' : 'caseClosed')}</b></span>
            <small>{[symptoms || t(row.payload?.triage?.reasons?.[0] ?? 'none'), vitals].filter(Boolean).join(' · ')}</small>
            <button type="button" className="button chip-button" onClick={async () => {
              const updated = await setCaseStatus(db, row.id, open ? 'closed' : 'open')
              if (!updated) return
              setResult(current => current ? {
                ...current,
                cases: { ...current.cases, [selectedPatient.id]: (current.cases?.[selectedPatient.id] ?? []).map(item => item.id === row.id ? updated : item) }
              } : current)
            }}>{t(open ? 'closeCase' : 'reopenCase')}</button>
          </li>
        })}</ul> : <p className="muted small">{t('noPastCases')}</p>}
        <button type="button" className="button button-primary" onClick={() => onStartVisit(selectedPatient, result.household)}>{t('startVisit')}</button>
      </div>}
    </div>}
    <canvas ref={canvas} className="scan-canvas" aria-hidden="true" />
  </section>
}
