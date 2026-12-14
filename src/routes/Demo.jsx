import { useCallback, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import Asha from './Asha.jsx'
import Doctor from './Doctor.jsx'
import DemoIntro from '../components/DemoIntro.jsx'

function firstVisit() {
  try { return sessionStorage.getItem('niramaya-intro-seen') !== 'true' } catch { return true }
}

export default function Demo() {
  const [intro, setIntro] = useState(firstVisit)
  const finishIntro = useCallback(() => {
    setIntro(false)
    try { sessionStorage.setItem('niramaya-intro-seen', 'true') } catch { /* Intro still dismisses. */ }
  }, [])
  return <>
    <AnimatePresence>{intro && <DemoIntro onDone={finishIntro} />}</AnimatePresence>
    <div className="demo-toolbar"><p><span className="eyebrow">The connection is the story</span><span>One field worker. One shared view.</span></p>
      <button className="button" onClick={() => setIntro(true)}>Replay intro</button></div>
    <div className="demo-layout" inert={intro ? true : undefined}>
      <section className="phone" aria-label="ASHA phone preview"><div className="phone-pill" aria-hidden="true" /><Asha /></section>
      <div className="demo-dashboard"><Doctor split /></div>
    </div>
  </>
}
