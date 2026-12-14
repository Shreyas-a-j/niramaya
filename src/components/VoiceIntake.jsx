import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { samples } from '../lib/extract.js'
import VoiceWaveform from './VoiceWaveform.jsx'

export default function VoiceIntake({ locale, t, transcript, setTranscript, apply, words }) {
  const recognizer = useRef(null)
  const sampleIndex = useRef(0)
  const timer = useRef()
  const [listening, setListening] = useState(false)
  const [sampleActive, setSampleActive] = useState(false)
  const [activity, setActivity] = useState(0)
  const [error, setError] = useState('')
  const reduced = useReducedMotion()
  const origin = useRef()

  useEffect(() => () => {
    clearTimeout(timer.current)
    if (recognizer.current) {
      recognizer.current.onend = null
      recognizer.current.onresult = null
      recognizer.current.onerror = null
      try { recognizer.current.abort() } catch { /* Already stopped. */ }
      recognizer.current = null
    }
  }, [])

  function fill(value, source) {
    if (value.trim()) apply(value, source, origin.current?.getBoundingClientRect())
  }

  function record(lang = locale) {
    if (recognizer.current) { recognizer.current.stop(); return }
    const SpeechRecognition = window.SpeechRecognition ?? window.webkitSpeechRecognition
    if (!SpeechRecognition) { setError('unsupported'); return }
    const instance = new SpeechRecognition()
    recognizer.current = instance
    if (!navigator.onLine && 'processLocally' in instance) instance.processLocally = true
    instance.lang = lang
    instance.interimResults = true
    instance.continuous = true
    let finalText = ''
    let latestText = ''
    setError('')
    setListening(true)
    instance.onresult = event => {
      let nextFinal = ''
      let partial = ''
      for (let index = 0; index < event.results.length; index++) {
        const result = event.results[index]
        const text = result[0]?.transcript?.trim() ?? ''
        if (!text) continue
        if (result.isFinal) {
          if (!nextFinal || text.toLowerCase().startsWith(nextFinal.toLowerCase())) nextFinal = text
          else if (!nextFinal.toLowerCase().endsWith(text.toLowerCase())) nextFinal = `${nextFinal} ${text}`
        } else {
          partial = !partial || text.toLowerCase().startsWith(partial.toLowerCase()) ? text : `${partial} ${text}`
        }
      }
      if (nextFinal && partial.toLowerCase().startsWith(nextFinal.toLowerCase())) {
        partial = partial.slice(nextFinal.length).trim()
      }
      finalText = nextFinal
      latestText = `${finalText} ${partial}`.trim()
      setActivity(event.results.length + partial.length)
      setTranscript(latestText, 'speech')
    }
    instance.onerror = event => {
      if (recognizer.current === instance) recognizer.current = null
      try { instance.abort() } catch { /* Recognition already ended. */ }
      if (event?.error === 'language-not-supported' && lang.includes('-')) {
        record(lang.split('-')[0])
        return
      }
      setError(event?.error || 'error'); setListening(false)
    }
    instance.onend = () => {
      recognizer.current = null
      setListening(false)
      const spoken = finalText.trim() || latestText
      if (spoken) {
        setTranscript(spoken, 'speech')
        fill(spoken, 'speech')
      }
    }
    try {
      instance.start()
    } catch {
      recognizer.current = null
      setListening(false)
      setError('start-failed')
    }
  }

  function sample() {
    const options = samples[locale]
    const value = options[sampleIndex.current++ % options.length]
    setError('')
    setTranscript(value, 'sample')
    setSampleActive(true)
    setActivity(value.length)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => { setSampleActive(false); fill(value, 'sample') }, reduced ? 0 : 280)
  }
  return (
    <section className="surface voice-panel">
      <div className="section-head"><h2>{t('voice')}</h2><span aria-live="polite">{listening ? t('listening') : ''}</span></div>
      <div className="voice-signal" ref={origin}><VoiceWaveform active={listening || sampleActive} activity={activity} /></div>
      <label className="sr-only" htmlFor="transcript">{t('voice')}</label>
      <textarea id="transcript" autoComplete="off" value={transcript} maxLength={4000} rows={3}
        onChange={event => setTranscript(event.target.value, 'typed')}
        disabled={listening || sampleActive} placeholder={t('voiceHint')} />
      <p className="privacy-note">{t('privacy')}</p>
      {error && <p role="status" className="warning">{t('speechError')} ({error})</p>}
      <div className="action-row">
        <button type="button" className="button button-primary" onClick={() => { try { record() } catch { recognizer.current = null; setListening(false); setError('error') } }} disabled={sampleActive}>
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>
          </svg>
          {t(listening ? 'stop' : 'speak')}
        </button>
        <button type="button" className="button" disabled={listening || sampleActive} onClick={sample}>{t('sample')}</button>
        <button type="button" className="button" disabled={!transcript.trim() || listening || sampleActive} onClick={() => fill(transcript)}>{t('fill')}</button>
      </div>
      {reduced && words.length > 0 && <motion.p className="morph-status" role="status" key={words[0].id}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: .15 }}>{t('review')}</motion.p>}
      {!reduced && <AnimatePresence>
        {words.map(({ id, label, x, y, targetX, targetY }, index) =>
          <motion.span aria-hidden="true" className="flying-word" key={id} initial={{ x, y, opacity: 0, scale: .8 }}
            animate={{ x: [x, (x + targetX) / 2 + index * 7, targetX], y: [y, (y + targetY) / 2 - 28, targetY], opacity: [0, 1, 0], scale: [.8, 1, .85] }}
            transition={{ duration: .58, delay: index * .055 }}>{label}</motion.span>
        )}
      </AnimatePresence>}
    </section>
  )
}
