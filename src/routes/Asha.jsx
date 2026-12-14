import { useEffect, useImperativeHandle, useRef, useState } from 'react'
import VoiceIntake from '../components/VoiceIntake.jsx'
import VitalsForm from '../components/VitalsForm.jsx'
import PhotoCheck from '../components/PhotoCheck.jsx'
import RiskRing from '../components/RiskRing.jsx'
import SentCases from '../components/SentCases.jsx'
import QueueStack from '../components/QueueStack.jsx'
import FamilyScan from '../components/FamilyScan.jsx'
import ReadyBadge from '../components/ReadyBadge.jsx'
import { queueDestination } from '../lib/supabase.js'
import { extract, samples } from '../lib/extract.js'
import { translate } from '../lib/i18n.js'
import { scoreTriage } from '../lib/rules.js'
import { emptyFields, makeRecord } from '../lib/record.js'
import { db, enqueue, watchQueue } from '../lib/db.js'
import { followUpFor, saveVisit } from '../lib/registry.js'
import { canSync, flushQueue, isSimulatedOffline, setSimulatedOffline, syncEvents } from '../lib/sync.js'

export default function Asha({ stageRef }) {
  const [locale, setLocale] = useState('en-IN')
  const [input, setInput] = useState({ transcript: '', source: 'typed' })
  const [fields, setFields] = useState(emptyFields)
  const [reviewed, setReviewed] = useState(false)
  const [words, setWords] = useState([])
  const [offline, setOffline] = useState(isSimulatedOffline)
  const [connected, setConnected] = useState(canSync)
  const [queue, setQueue] = useState([])
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [active, setActive] = useState(null)
  const [followUp, setFollowUp] = useState(null)
  const [followUpChoice, setFollowUpChoice] = useState(false)
  const wordTimer = useRef()
  const savingNow = useRef(false)
  const t = translate(locale)
  const result = scoreTriage(fields)
  const hasFields = fields.symptoms.length || fields.durationHours != null ||
    Object.values(fields.patient).some(value => value != null) ||
    Object.values(fields.vitals).some(value => value != null)

  useEffect(() => {
    const subscription = watchQueue({ next: setQueue, error: () => setMessage('storage') }, queueDestination)
    const update = () => { setConnected(canSync()); setOffline(isSimulatedOffline()) }
    const error = () => setMessage('storage')
    for (const name of ['online', 'offline']) window.addEventListener(name, update)
    syncEvents.addEventListener('connection', update)
    syncEvents.addEventListener('storage-error', error)
    return () => {
      subscription.unsubscribe()
      for (const name of ['online', 'offline']) window.removeEventListener(name, update)
      syncEvents.removeEventListener('connection', update)
      syncEvents.removeEventListener('storage-error', error)
      clearTimeout(wordTimer.current)
    }
  }, [])

  function apply(value, source, origin) {
    const extracted = extract(value)
    if (source) setInput({ transcript: value, source })
    setFields(extracted)
    setReviewed(true)
    setMessage('')
    if (!origin) return
    const targets = [
      ['ageMonths', extracted.patient.ageMonths], ['durationHours', extracted.durationHours],
      ['pregnant', extracted.patient.pregnant == null ? null : t(extracted.patient.pregnant ? 'yes' : 'no')],
      ...Object.entries(extracted.vitals).filter(([, value]) => value != null),
      ...extracted.symptoms.map(code => [`symptom-${code}`, t(code)])
    ].filter(([, value]) => value != null).slice(0, 8)
    const particles = targets.flatMap(([id, label], index) => {
      const target = document.getElementById(id)?.getBoundingClientRect()
      if (!target) return []
      return [{ id: `${Date.now()}-${id}`, label, x: origin.left + origin.width * (.24 + index * .1), y: origin.top + origin.height / 2, targetX: target.left + 12, targetY: target.top + 8 }]
    })
    clearTimeout(wordTimer.current)
    setWords(particles)
    wordTimer.current = setTimeout(() => setWords([]), 1000)
  }

  async function startVisit(patient, household) {
    setActive({ patient, household })
    setFields(previous => ({ ...previous, patient: { ...previous.patient, ageMonths: patient.ageYears * 12 } }))
    setFollowUp(await followUpFor(db, patient.id))
    setFollowUpChoice(false)
    setMessage('')
  }

  function changePatient() {
    setActive(null)
    setFollowUp(null)
    setFollowUpChoice(false)
    setFields(previous => ({ ...previous, patient: { ...previous.patient, ageMonths: null } }))
  }

  async function save(event) {
    event.preventDefault()
    if (!hasFields) { setMessage('empty'); return }
    if (savingNow.current) return
    savingNow.current = true
    setSaving(true)
    try {
      const intake = { ...input, transcript: input.transcript.trim() }
      const record = active
        ? await saveVisit({
          fields, intake, patient: active.patient, household: active.household,
          followUpOf: followUpChoice ? followUp?.id : null, locale, destination: queueDestination
        })
        : makeRecord(fields, { ...intake, locale })
      if (!active) await enqueue(record, queueDestination)
      setMessage('saved')
      setInput({ transcript: '', source: 'typed' })
      setFields(emptyFields())
      setReviewed(false)
      setActive(null)
      setFollowUp(null)
      setFollowUpChoice(false)
      void flushQueue()
      return record
    } catch { setMessage('saveError') }
    finally { savingNow.current = false; setSaving(false) }
  }

  useImperativeHandle(stageRef, () => ({
    sample(index) {
      apply(samples[locale][index], 'sample', document.querySelector('.voice-signal')?.getBoundingClientRect())
    },
    save: () => save({ preventDefault() {} }),
    clear() {
      setInput({ transcript: '', source: 'typed' }); setFields(emptyFields()); setMessage(''); setReviewed(false)
      setActive(null); setFollowUp(null); setFollowUpChoice(false)
    }
  }))

  return <article className="asha" lang={locale}>
    <header className="intake-head">
      <div className="section-head">
        <h1>{t('intake')}</h1>
        <select aria-label="Intake language" value={locale} onChange={event => setLocale(event.target.value)}>
          <option value="en-IN">English</option><option value="hi-IN">हिन्दी</option><option value="kn-IN">ಕನ್ನಡ</option>
        </select>
      </div>
      <p className="muted">{t('caption')}</p>
      <div className="connection-row">
        <ReadyBadge t={t} />
        <span className={`signal ${connected ? 'level-GREEN' : 'level-AMBER'}`}><span className="status-dot" />{t(connected ? 'online' : 'offline')}</span>
        <label className="switch-label"><input type="checkbox" role="switch" checked={offline} onChange={event => {
          setOffline(event.target.checked); setSimulatedOffline(event.target.checked)
        }} />{t('simulate')}</label>
      </div>
    </header>
    <FamilyScan t={t} active={active} onChangePatient={changePatient} onStartVisit={startVisit} />
    {active && followUp && <section className="surface follow-up-prompt" aria-label={t('followUpAsk')}>
      <p><b>{t('followUpAsk')}</b> <span>{t(followUp.level)} · {new Date(followUp.created_at).toLocaleDateString()} · {t(followUp.payload.triage.reasons[0] ?? followUp.payload.symptoms[0] ?? 'none')}</span></p>
      <div className="chip-row">
        <button type="button" className="button" aria-pressed={followUpChoice} onClick={() => setFollowUpChoice(true)}>{t('followUpYes')}</button>
        <button type="button" className="button" aria-pressed={!followUpChoice} onClick={() => setFollowUpChoice(false)}>{t('followUpNo')}</button>
      </div>
      {followUpChoice && <p className="small muted">{t('previousLevel')}: {t(followUp.level)} · {Object.entries(followUp.payload.vitals).filter(([, value]) => value != null).slice(0, 4).map(([name, value]) => `${t(name)} ${value}`).join(' · ') || t('none')}</p>}
    </section>}
    <QueueStack queue={queue} t={t} /><SentCases queue={queue} t={t} />
    <form className="intake-form" onSubmit={save}>
      <VoiceIntake key={locale} offline={!connected} locale={locale} t={t} transcript={input.transcript}
        setTranscript={(transcript, source) => setInput({ transcript, source })} apply={apply} words={words} />
      <div className={`risk-frame level-${hasFields ? result.level : 'idle'}`}><RiskRing fields={fields} result={result} started={Boolean(hasFields)} t={t} />
      <VitalsForm fields={fields} setFields={setFields} t={t} reviewed={reviewed} /></div>
      <PhotoCheck t={t} />
      <div className="save-row">
        <button className="button button-primary save" disabled={saving}>{t('save')}</button>
        {message && <p role="status" className={message === 'saved' ? 'muted' : 'warning'}>{t(message)}</p>}
      </div>
    </form>
  </article>
}
