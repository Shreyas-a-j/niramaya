import { useRef, useState } from 'react'

export default function FhirPanel({ fhir }) {
  const [message, setMessage] = useState('')
  const pre = useRef(null)
  const json = JSON.stringify(fhir, null, 2)
  async function copy() {
    try {
      await navigator.clipboard.writeText(json)
      setMessage('FHIR JSON copied.')
    } catch {
      const selection = window.getSelection(), range = document.createRange()
      range.selectNodeContents(pre.current); selection?.removeAllRanges(); selection?.addRange(range)
      pre.current?.focus()
      setMessage('JSON selected. Press Ctrl+C or ⌘C to copy.')
    }
  }
  return <section className="fhir-panel" aria-label="FHIR bundle">
    <div className="section-head"><h3>FHIR R4 bundle</h3><button type="button" className="button copy-json" onClick={copy}>Copy JSON</button></div>
    <p className="copy-status" role="status">{message || `${fhir.entry.length} resources · Patient + Observations`}</p>
    <pre ref={pre} tabIndex={0} aria-label="FHIR JSON"><code>{json}</code></pre>
  </section>
}
