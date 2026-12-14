import { useEffect, useRef } from 'react'
import SafetyNotice from './SafetyNotice.jsx'

export default function RiskRing({ result, t, started }) {
  const previous = useRef()
  useEffect(() => {
    if (result.level === 'RED' && previous.current !== 'RED') navigator.vibrate?.(160)
    previous.current = result.level
  }, [result.level])
  return <div><section className={`surface risk-panel level-${started ? result.level : 'idle'}`} aria-live="polite">
    <div className="risk-ring" aria-hidden="true"><span>{started ? result.score : '–'}</span></div>
    <div className="min-w-0">
      <p className="eyebrow">{t('risk')}</p>
      <strong>{started ? t(result.level) : '—'}</strong>
      {started && <p className="small muted">{result.reasons.length ? result.reasons.map(t).join(' · ') : t('none')}</p>}
    </div>
  </section><SafetyNotice t={t} compact /></div>
}
