import Asha from './Asha.jsx'
import Doctor from './Doctor.jsx'

export default function Demo() {
  return <div className="demo-layout">
    <section className="phone" aria-label="ASHA phone preview"><div className="phone-pill" aria-hidden="true" /><Asha /></section>
    <div className="demo-dashboard"><Doctor split /></div>
  </div>
}
