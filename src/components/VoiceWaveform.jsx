import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'

export default function VoiceWaveform({ active, activity }) {
  const canvas = useRef(null)
  const reduce = useReducedMotion()
  useEffect(() => {
    const element = canvas.current
    const context = element.getContext('2d')
    if (!context) return
    let frame
    function draw(time = 0) {
      const width = element.clientWidth
      const height = element.clientHeight
      if (!width || !height) return
      const pixelRatio = Math.min(devicePixelRatio, 2)
      if (element.width !== Math.round(width * pixelRatio) || element.height !== Math.round(height * pixelRatio)) {
        element.width = Math.round(width * pixelRatio)
        element.height = Math.round(height * pixelRatio)
      }
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
      context.clearRect(0, 0, width, height)
      const phase = reduce ? 0 : time * 0.004
      const count = Math.floor(width / 6)
      context.fillStyle = active ? '#73eac8' : '#3c7380'
      for (let index = 0; index < count; index++) {
        const envelope = Math.sin(Math.PI * (index + 1) / (count + 1))
        const variation = Math.abs(Math.sin(index * .63 + phase) * Math.cos(index * .14 - phase * .7))
        const amplitude = 3 + envelope * variation * (active ? 22 + (activity % 4) * 5 : 12)
        context.beginPath()
        context.roundRect(index * 6 + 1, (height - amplitude) / 2, 2, amplitude, 1)
        context.fill()
      }
    }
    function animate(time) { draw(time); frame = requestAnimationFrame(animate) }
    draw()
    if (active && !reduce) frame = requestAnimationFrame(animate)
    const observer = new ResizeObserver(() => draw())
    observer.observe(element)
    return () => { cancelAnimationFrame(frame); observer.disconnect() }
  }, [active, activity, reduce])
  return <canvas className="waveform" ref={canvas} aria-hidden="true" />
}
