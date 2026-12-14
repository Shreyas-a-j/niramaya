import { lazy, Suspense, useEffect } from 'react'
import { MotionConfig } from 'framer-motion'
import Asha from './routes/Asha.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import { db } from './lib/db.js'
import { ensureDemoSeed } from './lib/demo-seed.js'
import { startSync } from './lib/sync.js'

const routes = {
  '/asha': Asha,
  '/doctor': lazy(() => import('./routes/Doctor.jsx')),
  '/demo': lazy(() => import('./routes/Demo.jsx'))
}
const path = window.location.pathname.replace(/\/$/, '') || '/asha'
const localQuery = new URLSearchParams(window.location.search).get('local') === '1' ? '?local=1' : ''
const Screen = routes[path] ?? routes['/asha']
const workerView = path === '/asha'

export default function App() {
  useEffect(() => {
    const stop = startSync()
    void ensureDemoSeed(db)
    return stop
  }, [])
  return <MotionConfig reducedMotion="user">
    <header className="shell-header">
      <a href={`/asha${localQuery}`} className="brand" aria-label="Niramaya home"><img src="/icons/icon-192.png" width="35" height="35" alt="" /><span>Niramaya</span></a>
      <nav aria-label="App views">
        {workerView
          ? <span className="nav-role">ASHA workspace</span>
          : [['/asha', 'ASHA'], ['/doctor', 'Doctor'], ['/demo', 'Split demo']].map(([href, label]) =>
            <a key={href} href={`${href}${localQuery}`} aria-current={path === href ? 'page' : undefined}>{label}</a>)}
      </nav>
    </header>
    <main><ErrorBoundary><Suspense fallback={<p className="screen-loading" role="status">Opening Niramaya…</p>}><Screen /></Suspense></ErrorBoundary></main>
    <footer className="app-footer">Hackathon prototype · Use synthetic cases only</footer>
  </MotionConfig>
}
