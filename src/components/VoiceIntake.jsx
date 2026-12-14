import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { samples } from '../lib/extract.js'
import VoiceWaveform from './VoiceWaveform.jsx'

export default function VoiceIntake({ locale, offline, t, transcript, setTranscript, apply, words }) {
  const recognizer = useRef(null)
  const sampleIndex = useRef(0)
  const timer = useRef()
  const [listening, setListening] = useState(false)
  const [sampleActive, setSampleActive] = useState(false)
  const [activity, setActivity] = useState(0)
  const [error, setError] = useState(false)
  const reduced = useReducedMotion()
  const origin = useRef()

  useEffect(() => () => {
    clearTimeout(timer.current)
    if (recognizer.current) {
      recognizer.current.onend = null
      recognizer.current.onresult = null
      recognizer.current.onerror = null
      try { recognizer.current.abort() } catch { /* Already stopped. */ }
    }
  }, [])

  function fill(value, source) {
    if (value.trim()) apply(value, source, origin.current?.getBoundingClientRect())
  }

  function record() {
    if (recognizer.current) { recognizer.current.stop(); return }
    const SpeechRecognition = window.SpeechRecognition ?? window.webkitSpeechRecognition
    if (!SpeechRecognition) { setError(true); return }
    const instance = new SpeechRecognition()
    recognizer.current = instance
    if (offline && !('processLocally' in instance)) {
      recognizer.current = null
      setError(true)
      return
    }
    if (offline) instance.processLocally = true
    instance.lang = locale
    instance.interimResults = true
    instance.continuous = true
    let finalText = ''
    setError(false)
    setListening(true)
    instance.onresult = event => {
      let partial = ''
      for (let index = event.resultIndex; index < event.results.length; index++) {
        const result = event.results[index]
        if (result.isFinal) finalText += `${result[0].transcript.trim()} `
        else partial += result[0].transcript
      }
      setActivity(event.results.length + partial.length)
      setTranscript(`${finalText}${partial}`.trim(), 'speech')
    }
    instance.onerror = () => setError(true)
    instance.onend = () => {
      recognizer.current = null
      setListening(false)
      if (finalText.trim()) {
        setTranscript(finalText.trim(), 'speech')
        fill(finalText.trim(), 'speech')
      }
    }
    try { instance.start() } catch {
      recognizer.current = null
      setListening(false)
      setError(true)
    }
  }

  function sample() {
    const options = samples[locale]
    const value = options[sampleIndex.current++ % options.length]
    setError(false)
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
      <textarea id="transcript" value={transcript} maxLength={4000} rows={3}
        onChange={event => setTranscript(event.target.value, 'typed')}
        disabled={listening || sampleActive} placeholder={t('voiceHint')} />
      <p className="privacy-note">{t('privacy')}</p>
      {error && <p role="status" className="warning">{t('speechError')}</p>}
      <div className="action-row">
        <button type="button" className="button button-primary" onClick={() => { try { record() } catch { recognizer.current = null; setListening(false); setError(true) } }} disabled={sampleActive}>
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>
          </svg>
          {t(listening ? 'stop' : 'speak')}
        </button>
        <button type="button" className="button" disabled={listening || sampleActive} onClick={sample}>{t('sample')}</button>
        <button type="button" className="button" disabled={!transcript.trim() || listening || sampleActive} onClick={() => fill(transcript)}>{t('fill')}</button>
      </div>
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
