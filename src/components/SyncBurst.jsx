import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import { packetBytes } from '../lib/record.js'
import { syncEvents } from '../lib/sync.js'
import { sizeKB } from './QueueStack.jsx'

const palette = { RED: '#ff7c88', AMBER: '#ffc574', GREEN: '#73eac8' }
const clamp = (value, max) => Math.max(12, Math.min(value, max - 12))

function BurstCanvas({ flights }) {
  const canvas = useRef(null)
  const current = useRef(flights)
  current.current = flights
  useEffect(() => {
    const element = canvas.current, ctx = element.getContext('2d')
    if (!ctx) return
    const ratio = Math.min(devicePixelRatio, 2)
    const width = innerWidth, height = innerHeight
    element.width = width * ratio; element.height = height * ratio
    let frame
    function draw(now) {
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.clearRect(0, 0, width, height)
      for (const flight of current.current) {
        const progress = (now - flight.start) / 950
        if (progress < 0 || progress > 1) continue
        const ease = 1 - (1 - progress) ** 3
        const x = flight.x + (flight.targetX - flight.x) * ease
        const y = flight.y + (flight.targetY - flight.y) * ease - Math.sin(progress * Math.PI) * 45
        const tailX = flight.x + (flight.targetX - flight.x) * Math.max(0, ease - .16)
        const tailY = flight.y + (flight.targetY - flight.y) * Math.max(0, ease - .16) - Math.sin(progress * Math.PI) * 45
        const color = palette[flight.level]
        ctx.globalAlpha = Math.min(1, progress * 8, (1 - progress) * 6)
        const trail = ctx.createLinearGradient(tailX, tailY, x + .01, y)
        trail.addColorStop(0, 'transparent'); trail.addColorStop(1, color)
        ctx.strokeStyle = trail; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(tailX, tailY); ctx.lineTo(x, y); ctx.stroke()
        ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 16
        ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0
      }
      ctx.globalAlpha = 1; frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [])
  return <canvas ref={canvas} className="burst-canvas" aria-hidden="true" />
}

export default function SyncBurst({ split, received }) {
  const [stats, setStats] = useState({ count: 0, bytes: 0 })
  const [latest, setLatest] = useState(null)
  const [flights, setFlights] = useState([])
  const seen = useRef(new Set())
  const tail = useRef(0)
  const reduced = useReducedMotion()
  useEffect(() => {
    const timers = new Set()
    function show({ detail: record }) {
      if (seen.current.has(record.id)) return
      seen.current.add(record.id)
      setLatest(record)
      setStats(previous => ({ count: previous.count + 1, bytes: previous.bytes + packetBytes(record) }))
      if (!split || reduced) return
      // Measure once per arrival, never in the canvas frame loop.
      const from = document.querySelector('.phone .queue-panel')?.getBoundingClientRect()
      const to = document.querySelector('.demo-dashboard .constellation')?.getBoundingClientRect()
      if (!from || !to) return
      const start = Math.max(performance.now(), tail.current)
      tail.current = start + 220
      const flight = { id: record.id, level: record.level, start,
        x: clamp(from.right - 24, innerWidth), y: clamp(from.top + 60, innerHeight),
        targetX: clamp(to.left + to.width * .5, innerWidth), targetY: clamp(to.top + to.height * .52, innerHeight) }
      setFlights(previous => [...previous.slice(-31), flight])
      const timer = setTimeout(() => { setFlights(previous => previous.filter(item => item.id !== record.id)); timers.delete(timer) }, start - performance.now() + 1100)
      timers.add(timer)
    }
    const reset = () => { seen.current.clear(); setStats({ count: 0, bytes: 0 }); setLatest(null); setFlights([]); tail.current = 0 }
    syncEvents.addEventListener('synced', show)
    syncEvents.addEventListener('case-arrived', show)
    window.addEventListener('niramaya-reset', reset)
    return () => { timers.forEach(clearTimeout); syncEvents.removeEventListener('synced', show); syncEvents.removeEventListener('case-arrived', show); window.removeEventListener('niramaya-reset', reset) }
  }, [split, reduced])
  const last = latest ?? received
  const ratio = stats.bytes ? Math.floor(20_000_000 / stats.bytes).toLocaleString('en-IN') : '—'
  return <>
    <div className="packet-meter" aria-label="Live transfer counters">
      <div><span>Case packets sent</span><strong data-counter="packets">{stats.count.toLocaleString('en-IN')}</strong></div>
      <div><span>Case data · UTF-8</span><strong data-counter="bytes">{sizeKB(stats.bytes)}</strong></div>
      <div><span>20 MB call / data</span><strong data-counter="ratio">{ratio}{stats.bytes ? '×' : ''}</strong></div>
    </div>
    <p className="packet-footnote" role="status">{stats.count ? `${stats.count} synthetic packet${stats.count === 1 ? '' : 's'} delivered. ` : ''}Latest {last ? sizeKB(packetBytes(last)) : '—'} · Limit &lt; 120 KB · Video comparison is illustrative.</p>
    {split && !reduced && flights.length > 0 && <BurstCanvas flights={flights} />}
  </>
}
