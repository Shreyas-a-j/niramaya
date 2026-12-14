import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'
import { forceCollide, forceManyBody, forceSimulation, forceX, forceY } from 'd3-force'

const palette = { RED: '#ff707c', AMBER: '#ffc574', GREEN: '#76e5bb' }
const orbit = { RED: .13, AMBER: .59, GREEN: .9 }
export const nodeLimit = 300
const TAU = Math.PI * 2

function point(index, max) {
  const wave = Math.sin((index + 7) * 826.472) * 13823.844
  return (wave - Math.floor(wave)) * max
}

export default function Constellation({ patients, selected, onSelect, paused = false, subdued = false }) {
  const canvas = useRef(null)
  const scene = useRef()
  const selectedId = useRef(selected)
  selectedId.current = selected
  const preferredReduction = useReducedMotion()
  const reduce = preferredReduction || paused
  useEffect(() => {
    const element = canvas.current
    const ctx = element.getContext('2d')
    if (!ctx) return
    const dots = Array.from({ length: 130 }, (_, i) => [point(i, 1), point(i + 500, 1), point(i + 1900, 1)])
    const flashes = new Map()
    const background = document.createElement('canvas'), bg = background.getContext('2d')
    const glows = Object.fromEntries(Object.entries(palette).map(([level, color]) => {
      const sprite = document.createElement('canvas'); sprite.width = sprite.height = 64
      const paint = sprite.getContext('2d'), gradient = paint.createRadialGradient(32, 32, 1, 32, 32, 30)
      gradient.addColorStop(0, `${color}88`); gradient.addColorStop(.2, `${color}30`); gradient.addColorStop(1, `${color}00`)
      paint.fillStyle = gradient; paint.fillRect(0, 0, 64, 64)
      return [level, sprite]
    }))
    const sim = forceSimulation([]).stop()
      .force('charge', forceManyBody().strength(-10))
      .force('space', forceCollide(node => node.level === 'RED' ? 14 : 10))
    let width = 0
    let height = 0
    let ratio = 1
    let known = new Map()
    let animation = 0
    let initial = true
    let visible = true

    function target(node, axis) {
      const radius = Math.min(width, height) * .39 * orbit[node.level] * (.76 + node.spread * .24)
      return axis === 'x' ? width * .5 + Math.cos(node.angle) * radius * Math.min(1.55, width / Math.max(height, 1))
        : height * .52 + Math.sin(node.angle) * radius
    }

    function wake() { if (visible && !document.hidden && !animation) animation = requestAnimationFrame(draw) }

    function layout() {
      sim.force('x', forceX(node => target(node, 'x')).strength(node => node.level === 'RED' ? .26 : .13))
      sim.force('y', forceY(node => target(node, 'y')).strength(node => node.level === 'RED' ? .26 : .13))
      sim.alpha(.9)
      wake()
    }

    function paintBackground() {
      background.width = element.width; background.height = element.height
      bg.setTransform(ratio, 0, 0, ratio, 0, 0)
      const core = bg.createRadialGradient(width / 2, height * .52, 0, width / 2, height * .52, Math.min(width, height) * .56)
      core.addColorStop(0, subdued ? 'rgba(90,111,159,.05)' : 'rgba(90, 111, 159, .17)')
      core.addColorStop(1, 'rgba(25, 40, 73, 0)')
      bg.fillStyle = core
      bg.fillRect(0, 0, width, height)
      for (const [x, y, brightness] of subdued ? [] : dots) {
        bg.fillStyle = `rgba(167,189,219,${.1 + brightness * .35})`
        bg.fillRect(x * width, y * height, brightness > .9 ? 2 : 1, 1)
      }
      bg.strokeStyle = 'rgba(131,162,209,.13)'
      for (const size of [.14, .27, .39]) {
        const radius = Math.min(width, height) * size
        bg.beginPath()
        bg.ellipse(width / 2, height * .52, radius * Math.min(1.55, width / height), radius, 0, 0, TAU)
        bg.stroke()
      }
    }

    function resize() {
      width = element.clientWidth
      height = element.clientHeight
      ratio = Math.min(devicePixelRatio, 2)
      element.width = Math.round(width * ratio)
      element.height = Math.round(height * ratio)
      paintBackground()
      layout()
    }

    scene.current = {
      redraw: wake,
      setRows(rows) {
        const next = new Map()
        rows.slice(0, nodeLimit).forEach((row, index) => {
          const stableNumber = [...row.id].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 0)
          const node = known.get(row.id) ?? {
            id: row.id, angle: point(stableNumber, TAU), spread: point(stableNumber + 1, 1),
            x: initial || reduce ? width / 2 + point(index, 20) : 3,
            y: initial || reduce ? height / 2 + point(index + 20, 20) : height * (.15 + point(stableNumber, .7))
          }
          node.level = row.level
          if (!initial && !reduce && !known.has(row.id)) flashes.set(row.id, { time: performance.now(), y: node.y })
          next.set(row.id, node)
        })
        if (rows.length) initial = false
        known = next
        sim.nodes([...next.values()])
        layout()
      },
      pick(event) {
        const { left, top } = element.getBoundingClientRect()
        const x = event.clientX - left
        const y = event.clientY - top
        return [...known.values()].filter(node => Math.hypot(node.x - x, node.y - y) < 16)
          .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]?.id
      }
    }

    function draw(time) {
      animation = 0
      if (!width || !height || !visible || document.hidden) return
      if (sim.alpha() > .002) sim.tick(reduce ? 6 : 1)
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      ctx.clearRect(0, 0, width, height)
      ctx.drawImage(background, 0, 0, width, height)
      for (const node of known.values()) {
        const color = palette[node.level]
        const red = node.level === 'RED'
        const pulse = red && !reduce && !subdued ? (Math.sin(time * .005 + node.angle) + 1) / 2 : .4
        const radius = red ? 5 + pulse * 2 : node.level === 'AMBER' ? 4 : 3
        const flash = flashes.get(node.id)
        if (flash) {
          const progress = (time - flash.time) / 900
          if (progress >= 1) flashes.delete(node.id)
          else {
            const trail = ctx.createLinearGradient(node.x + .01, node.y, 0, flash.y)
            trail.addColorStop(0, color)
            trail.addColorStop(1, 'transparent')
            ctx.globalAlpha = Math.max(0, 1 - progress)
            ctx.strokeStyle = trail
            ctx.lineWidth = 2
            ctx.beginPath(); ctx.moveTo(0, flash.y); ctx.lineTo(node.x, node.y); ctx.stroke()
            if (red) {
              ctx.strokeStyle = color; ctx.lineWidth = 1
              ctx.beginPath(); ctx.arc(node.x, node.y, 12 + progress * 90, 0, TAU); ctx.stroke()
            }
            ctx.globalAlpha = 1
          }
        }
        const glowSize = red ? 35 + pulse * 14 : 25
        if (!subdued) ctx.drawImage(glows[node.level], node.x - glowSize / 2, node.y - glowSize / 2, glowSize, glowSize)
        ctx.fillStyle = color
        ctx.beginPath(); ctx.arc(node.x, node.y, radius, 0, TAU); ctx.fill()
        ctx.shadowBlur = 0
        if (red || node.id === selectedId.current) {
          ctx.strokeStyle = color
          ctx.globalAlpha = node.id === selectedId.current ? .95 : .24 + pulse * .22
          ctx.lineWidth = 1
          ctx.beginPath(); ctx.arc(node.x, node.y, radius + 4 + pulse * 3, 0, TAU); ctx.stroke()
          ctx.globalAlpha = 1
        }
      }
      if ((!reduce && !subdued) || sim.alpha() > .002 || flashes.size) wake()
    }

    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible) wake()
      else { cancelAnimationFrame(animation); animation = 0 }
    })
    visibility.observe(element)
    const onVisibility = () => { if (!document.hidden) wake() }
    document.addEventListener('visibilitychange', onVisibility)
    const observer = new ResizeObserver(resize)
    observer.observe(element)
    resize()
    wake()
    return () => { visibility.disconnect(); document.removeEventListener('visibilitychange', onVisibility); observer.disconnect(); cancelAnimationFrame(animation); sim.stop(); scene.current = null }
  }, [reduce, subdued])

  useEffect(() => { scene.current?.redraw() }, [selected])
  useEffect(() => { scene.current?.setRows(patients) }, [patients, reduce, subdued])
  return <canvas ref={canvas} className="constellation" data-node-count={Math.min(patients.length, nodeLimit)} role="img" aria-label="Triage constellation. The case list offers keyboard access."
    onClick={event => { const id = scene.current?.pick(event); if (id) onSelect(id) }} />
}
