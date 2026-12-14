import { useEffect, useRef } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import SafetyNotice from './SafetyNotice.jsx'

export default function DemoIntro({ onDone }) {
  const reduced = useReducedMotion()
  const skip = useRef(null)
  useEffect(() => {
    const timer = setTimeout(onDone, 6000)
    skip.current?.focus()
    return () => clearTimeout(timer)
  }, [onDone])
  const reveal = delay => ({ initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { delay: reduced ? 0 : delay, duration: reduced ? .15 : .6 } })
  return <motion.div className="intro-overlay" role="dialog" aria-modal="true" aria-labelledby="intro-title"
    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .2 }}
    onKeyDown={event => {
      if (event.key === 'Escape') onDone()
      if (event.key === 'Tab') { event.preventDefault(); skip.current?.focus() }
    }}>
    <div className="intro-top"><span className="intro-mark">N / 01</span>
      <button ref={skip} className="button intro-skip" onClick={onDone}>Skip intro <span aria-hidden="true">↗</span></button>
    </div>
    <div className="intro-copy">
      <motion.p className="eyebrow" {...reveal(.2)}>Field notes. Connected.</motion.p>
      <motion.h1 id="intro-title" {...reveal(.6)}>Every voice<br /><em>finds its way.</em></motion.h1>
      <motion.p className="intro-subtitle" {...reveal(1)}>Captured offline. Carried by a tiny packet.<br />Ready for a doctor’s review.</motion.p>
    </div>
    <svg className="intro-scene" viewBox="0 0 1000 290" aria-hidden="true">
      <defs><linearGradient id="intro-beam" gradientUnits="userSpaceOnUse" x1="263" y1="143" x2="708" y2="143"><stop stopColor="#73eac8" stopOpacity="0"/><stop offset=".5" stopColor="#73eac8"/><stop offset="1" stopColor="#ff7c88"/></linearGradient></defs>
      <motion.g {...reveal(.8)}>
        <rect x="120" y="16" width="142" height="248" rx="25" fill="#0d1e2a" stroke="#73eac8" strokeWidth="2"/>
        <rect x="169" y="29" width="44" height="4" rx="2" fill="#578b8b"/>
        <text x="141" y="67" fill="#a9f5de" fontSize="12" fontFamily="monospace">ASHA / CAPTURE</text>
        {Array.from({length: 20}, (_, i) => <motion.rect key={i} x={141+i*5} y={112-Math.sin(i*.8)**2*17} width="2" height={5+Math.sin(i*.8)**2*34} rx="1" fill="#73eac8" {...reveal(1.1+i*.03)} />)}
        {[0,1,2].map(i => <rect key={i} x="140" y={166+i*20} width={101-i*14} height="7" rx="3" fill={i===0?'#386d69':'#233d4b'}/>)}
        <circle cx="191" cy="239" r="4" fill="#73eac8"/>
      </motion.g>
      <motion.path d="M263 143H708" stroke="url(#intro-beam)" strokeWidth="2" style={{transformOrigin:'263px 143px'}}
        initial={reduced?{opacity:0}:{scaleX:0,opacity:0}} animate={{scaleX:1,opacity:1}} transition={{delay:reduced?0:2.3,duration:reduced?.15:1.2,ease:[.2,0,0,1]}}/>
      <motion.g {...reveal(3.1)}>
        {[48,85,124].map(r=><ellipse key={r} cx="795" cy="143" rx={r*1.35} ry={r} fill="none" stroke="#3c526e" strokeOpacity=".65"/>)}
        {Array.from({length:24},(_,i)=>{const angle=i*2.4,r=i<5?24:55+(i%3)*29;return <motion.circle key={i} cx={795+Math.cos(angle)*r*1.35} cy={143+Math.sin(angle)*r} r={i<5?5:3} fill={i<5?'#ff7c88':i<10?'#ffc574':'#73eac8'} {...reveal(3.2+i*.035)}/>})}
        <text x="725" y="286" fill="#a8bcd0" fontSize="11" letterSpacing="2" fontFamily="monospace">DOCTOR / PRIORITIZE</text>
      </motion.g>
    </svg>
    <div className="intro-bottom"><SafetyNotice compact /><span className="intro-duration">06 SEC / FIELD → REVIEW</span></div>
    <motion.div className="intro-progress" initial={{scaleX:0}} animate={{scaleX:1}} transition={{duration:6,ease:'linear'}}/>
  </motion.div>
}
