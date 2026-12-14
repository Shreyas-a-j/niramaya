export default function FhirPanel({ fhir }) {
  return <details className="fhir-panel">
    <summary>View FHIR JSON</summary>
    <pre tabIndex={0}>{JSON.stringify(fhir, null, 2)}</pre>
  </details>
}
