import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'

export default function VoiceWaveform({ active, activity, analyser }) {
  const canvas = useRef(null)
  const currentActivity = useRef(activity)
  currentActivity.current = activity
  const reduce = useReducedMotion()
  useEffect(() => {
    const element = canvas.current, context = element.getContext('2d')
    if (!context) return
    let frame, width = 0, height = 0, ratio = 1
    const samples = analyser ? new Uint8Array(analyser.fftSize) : null
    function draw(time = 0) {
      if (!width || !height) return
      context.setTransform(ratio, 0, 0, ratio, 0, 0); context.clearRect(0, 0, width, height)
      if (samples) analyser.getByteTimeDomainData(samples)
      const phase = reduce ? 0 : time * .004
      const count = Math.floor(width / 6)
      context.fillStyle = active ? '#73eac8' : '#3c7380'
      for (let index = 0; index < count; index++) {
        const envelope = Math.sin(Math.PI * (index + 1) / (count + 1))
        const amplitude = samples
          ? 3 + Math.abs(samples[Math.floor(index / count * samples.length)] - 128) / 128 * (height - 5)
          : 3 + envelope * Math.abs(Math.sin(index * .63 + phase) * Math.cos(index * .14 - phase * .7)) * (active ? 22 + currentActivity.current % 4 * 5 : 12)
        context.beginPath(); context.roundRect(index * 6 + 1, (height - amplitude) / 2, 2, amplitude, 1); context.fill()
      }
    }
    function resize() {
      width = element.clientWidth; height = element.clientHeight; ratio = Math.min(devicePixelRatio, 2)
      element.width = Math.round(width * ratio); element.height = Math.round(height * ratio); draw()
    }
    function animate(time) { draw(time); frame = requestAnimationFrame(animate) }
    const observer = new ResizeObserver(resize); observer.observe(element); resize()
    if (active && !reduce) frame = requestAnimationFrame(animate)
    return () => { cancelAnimationFrame(frame); observer.disconnect() }
  }, [active, analyser, reduce])
  return <canvas className="waveform" ref={canvas} aria-hidden="true" />
}
