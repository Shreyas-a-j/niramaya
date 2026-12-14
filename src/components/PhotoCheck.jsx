import { useRef, useState } from 'react'

export default function PhotoCheck({ t }) {
  const [status, setStatus] = useState(''); const generation = useRef(0)
  async function inspect(event) {
    const file = event.target.files?.[0]
    const current = ++generation.current
    setStatus('')
    if (!file) return
    let image
    try {
      image = await createImageBitmap(file)
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 40
      const context = canvas.getContext('2d', { willReadFrequently: true })
      context.drawImage(image, 0, 0, 40, 40)
      const { data } = context.getImageData(0, 0, 40, 40)
      let luminance = 0
      for (let index = 0; index < data.length; index += 4) luminance += .2126 * data[index] + .7152 * data[index + 1] + .0722 * data[index + 2]
      if (generation.current === current) setStatus(luminance / 1600 < 48 ? 'dark' : 'photoOk')
    } catch {
      if (generation.current === current) setStatus('photoError')
    } finally { image?.close() }
  }

  return <details className="surface photo">
    <summary>{t('photo')}</summary>
    <input type="file" aria-label={t('photo')} accept="image/*" capture="environment" onChange={inspect} />
    {status && <p role="status" className={status === 'photoOk' ? 'muted' : 'warning'}>{t(status)}</p>}
  </details>
}
