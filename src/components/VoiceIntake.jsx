import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { samples } from '../lib/extract.js'
import VoiceWaveform from './VoiceWaveform.jsx'

export default function VoiceIntake({ locale, offline, t, transcript, setTranscript, apply, words }) {
  const recognizer = useRef(null)
  const audio = useRef(null)
  const [analyser, setAnalyser] = useState(null)
  function releaseAudio() {
    audio.current?.stream.getTracks().forEach(track => track.stop())
    void audio.current?.context.close().catch(() => {})
    audio.current = null
    setAnalyser(null)
  }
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
    audio.current?.stream.getTracks().forEach(track => track.stop())
    void audio.current?.context.close().catch(() => {})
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
    const finals = new Map()
    setError(false)
    setListening(true)
    instance.onresult = event => {
      let partial = ''
      for (let index = 0; index < event.results.length; index++) {
        const result = event.results[index]
        if (result.isFinal) finals.set(index, result[0].transcript.trim())
        else partial += result[0].transcript
      }
      finalText = [...finals.values()].join(' ')
      setActivity(event.results.length + partial.length)
      setTranscript(`${finalText} ${partial}`.trim(), 'speech')
    }
    instance.onerror = () => {
      setError(true); setListening(false); releaseAudio()
      if (recognizer.current === instance) recognizer.current = null
      try { instance.abort() } catch { /* Recognition already ended. */ }
    }
    instance.onend = () => {
      recognizer.current = null
      setListening(false)
      releaseAudio()
      if (finalText.trim()) {
        setTranscript(finalText.trim(), 'speech')
        fill(finalText.trim(), 'speech')
      }
    }
    try {
      instance.start()
      // The analyser never records, persists, or uploads an audio buffer.
      const AudioContext = window.AudioContext ?? window.webkitAudioContext
      if (navigator.mediaDevices?.getUserMedia && AudioContext) {
        void navigator.mediaDevices.getUserMedia({ audio: true }).then(async stream => {
          if (recognizer.current !== instance) { stream.getTracks().forEach(track => track.stop()); return }
          let context
          try {
            context = new AudioContext()
            const node = context.createAnalyser(); node.fftSize = 256
            context.createMediaStreamSource(stream).connect(node)
            audio.current = { stream, context }
            setAnalyser(node)
            await context.resume()
          } catch {
            stream.getTracks().forEach(track => track.stop())
            void context?.close().catch(() => {})
          }
        }).catch(() => { /* Typed input and recognition remain available without a visual analyser. */ })
      }
    } catch {
      recognizer.current = null
      setListening(false)
      setError(true)
      releaseAudio()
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
      <div className="voice-signal" ref={origin}><VoiceWaveform active={listening || sampleActive} activity={activity} analyser={analyser} /></div>
      <label className="sr-only" htmlFor="transcript">{t('voice')}</label>
      <textarea id="transcript" autoComplete="off" value={transcript} maxLength={4000} rows={3}
        onChange={event => setTranscript(event.target.value, 'typed')}
        disabled={listening || sampleActive} placeholder={t('voiceHint')} />
      <p className="privacy-note">{t('privacy')}</p>
      {error && <p role="status" className="warning">{t('speechError')}</p>}
      <div className="action-row">
        <button type="button" className="button button-primary" onClick={() => { try { record() } catch { recognizer.current = null; setListening(false); setError(true); releaseAudio() } }} disabled={sampleActive}>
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
