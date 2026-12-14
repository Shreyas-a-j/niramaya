import { useCallback, useRef, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import Asha from './Asha.jsx'
import Doctor from './Doctor.jsx'
import StageMode from '../components/StageMode.jsx'
import { cloudMode, localRehearsal } from '../lib/supabase.js'
import DemoIntro from '../components/DemoIntro.jsx'
import Diagnostics from '../components/Diagnostics.jsx'

function firstVisit() {
  try { return sessionStorage.getItem('niramaya-intro-seen') !== 'true' } catch { return true }
}

export default function Demo() {
  const asha = useRef(null), doctor = useRef(null)
  const [intro, setIntro] = useState(firstVisit)
  const finishIntro = useCallback(() => {
    setIntro(false)
    try { sessionStorage.setItem('niramaya-intro-seen', 'true') } catch { /* Intro still dismisses. */ }
  }, [])
  if (new URLSearchParams(window.location.search).get('check') === '1') return <Diagnostics />
  return <>
    <AnimatePresence>{intro && <DemoIntro onDone={finishIntro} />}</AnimatePresence>
    <div className="demo-toolbar"><p><span className="eyebrow">The connection is the story</span><span>One field worker. One shared view.</span></p>
      <div className="demo-tools">{(cloudMode || localRehearsal) && <a className="button" href={localRehearsal ? '/demo' : '/demo?local=1'}>{localRehearsal ? 'Use Supabase' : 'Local rehearsal'}</a>}<button className="button" onClick={() => setIntro(true)}>Replay intro</button></div></div>
    <StageMode ashaRef={asha} doctorRef={doctor} onStart={finishIntro} />
    <div className="demo-layout" inert={intro ? true : undefined}>
      <section className="phone" aria-label="ASHA phone preview"><div className="phone-pill" aria-hidden="true" /><Asha stageRef={asha} /></section>
      <div className="demo-dashboard"><Doctor split stageRef={doctor} /></div>
    </div>
  </>
}
