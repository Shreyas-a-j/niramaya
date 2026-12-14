import { motion, useReducedMotion } from 'framer-motion'
import SafetyNotice from './SafetyNotice.jsx'

function evidence(reason, fields = {}) {
  const { vitals: v = {}, patient: p = {}, durationHours } = fields
  if (reason === 'maternal_bp') return `${v.bpSystolicMmHg ?? '—'}/${v.bpDiastolicMmHg ?? '—'} mmHg · ≥140 / ≥90`
  if (reason === 'low_oxygen') return `${v.spo2Percent}% · <92%`
  if (reason === 'high_fever' || reason === 'young_infant_fever') return v.temperatureC == null ? '' : `${v.temperatureC} °C`
  if (reason === 'fast_pulse') return `${v.pulseBpm}/min · >120`
  if (reason === 'prolonged_fever') return `${durationHours} h · >72 h`
  if (reason === 'child_breathing' && v.respiratoryRateBpm != null) return `${v.respiratoryRateBpm}/min · ≥${p.ageMonths < 2 ? 60 : p.ageMonths < 12 ? 50 : 40}`
  return ''
}

export default function RiskRing({ result, t, started, fields }) {
  const reduced = useReducedMotion()
  const progress = Math.min(100, result.score / 4)
  return <div>
    <section className={`surface risk-panel level-${started ? result.level : 'idle'}`} aria-live="polite" aria-atomic="true">
      <motion.div className="risk-orbit" key={started ? result.level : 'idle'} initial={{ opacity: .35 }} animate={{ opacity: 1 }} transition={{ duration: reduced ? .15 : .3 }}>
        <svg viewBox="0 0 72 72" aria-hidden="true"><circle cx="36" cy="36" r="31" fill="none" stroke="#2a3d50" strokeWidth="3"/>
          <circle cx="36" cy="36" r="31" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" pathLength="100"
            strokeDasharray="100" strokeDashoffset={100 - (started ? Math.max(3, progress) : 0)} transform="rotate(-90 36 36)"/>
        </svg><strong>{started ? result.score : '—'}</strong>
      </motion.div>
      <div className="min-w-0"><p className="eyebrow">{t('risk')}</p><strong className="risk-level">{started ? t(result.level) : t('riskIdle')}</strong>
        <p className="small muted">{started ? `${result.reasons.length} ${t('rulesTriggered')}` : t('riskHint')}</p>
      </div>
    </section>
    {started && <ul className="risk-reasons" aria-label={t('rulesTriggered')}>
      {result.reasons.length ? result.reasons.map(reason => <li key={reason} data-rule={reason}>
        <span className="status-dot"/><span>{t(reason)}<small>{evidence(reason, fields)}</small></span>
      </li>) : <li className="muted">{t('none')}</li>}
    </ul>}
    <SafetyNotice t={t} compact />
  </div>
}
