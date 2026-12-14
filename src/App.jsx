import { useEffect } from 'react'
import { MotionConfig } from 'framer-motion'
import Asha from './routes/Asha.jsx'
import Doctor from './routes/Doctor.jsx'
import Demo from './routes/Demo.jsx'
import { startSync } from './lib/sync.js'

const routes = { '/asha': Asha, '/doctor': Doctor, '/demo': Demo }
const path = window.location.pathname.replace(/\/$/, '') || '/asha'
const Screen = routes[path] ?? Asha

export default function App() {
  useEffect(startSync, [])
  return <MotionConfig reducedMotion="user">
    <header className="shell-header">
      <a href="/asha" className="brand" aria-label="Niramaya home"><img src="/icons/icon-192.png" width="35" height="35" alt="" /><span>Niramaya</span></a>
      <nav aria-label="App views">
        {[['/asha', 'ASHA'], ['/doctor', 'Doctor'], ['/demo', 'Split demo']].map(([href, label]) =>
          <a key={href} href={href} aria-current={path === href ? 'page' : undefined}>{label}</a>)}
      </nav>
    </header>
    <main><Screen /></main>
    <footer className="app-footer">Hackathon prototype · Use synthetic cases only</footer>
  </MotionConfig>
}
