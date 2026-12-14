export function ruleEvidence(reason, fields = {}) {
  const { vitals: v = {}, patient: p = {}, durationHours } = fields
  if (reason === 'maternal_bp') return `${v.bpSystolicMmHg ?? '—'}/${v.bpDiastolicMmHg ?? '—'} mmHg · ≥140 / ≥90`
  if (reason === 'low_oxygen') return `${v.spo2Percent}% · <92%`
  if (reason === 'high_fever' || reason === 'young_infant_fever') return v.temperatureC == null ? '' : `${v.temperatureC} °C`
  if (reason === 'fast_pulse') return `${v.pulseBpm}/min · >120`
  if (reason === 'prolonged_fever') return `${durationHours} h · >72 h`
  if (reason === 'child_breathing' && v.respiratoryRateBpm != null) return `${v.respiratoryRateBpm}/min · ≥${p.ageMonths < 2 ? 60 : p.ageMonths < 12 ? 50 : 40}`
  return ''
}

