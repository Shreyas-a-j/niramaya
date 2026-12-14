import { Component } from 'react'
import SafetyNotice from './SafetyNotice.jsx'

export default class ErrorBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return <section className="screen-loading" role="alert">
      <h1>This view could not open</h1>
      <p>Saved packets remain in local storage. Reload to try again.</p>
      <SafetyNotice />
      <button className="button" onClick={() => window.location.reload()}>Reload app</button>
    </section>
  }
}
