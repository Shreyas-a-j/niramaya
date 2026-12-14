import { translate } from '../lib/i18n.js'

export default function SafetyNotice({ t = translate(), compact = false }) {
  return <p className={`safety-notice${compact ? ' compact' : ''}`}>
    <span aria-hidden="true">◇</span> {t('safety')}
  </p>
}
