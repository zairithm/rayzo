import { useEffect, useState } from 'react'
import { Eye, EyeOff, ImageOff } from 'lucide-react'
import { Spinner } from './ui'

/**
 * Original chest X-ray with the Grad-CAM heatmap laid over it. The heatmap is a PNG with an alpha
 * channel produced at the X-ray's aspect ratio, so it lines up when both fill the same box.
 */
export default function XrayViewer({ loadImage, heatmap, heatmapLabel, aspect }) {
  const [src, setSrc] = useState(null)
  const [state, setState] = useState(loadImage ? 'loading' : 'none')
  const [opacity, setOpacity] = useState(0.6)
  const [show, setShow] = useState(true)

  useEffect(() => {
    if (!loadImage) return undefined
    let url = null
    let cancelled = false
    setState('loading')
    loadImage()
      .then((u) => {
        url = u
        if (cancelled) URL.revokeObjectURL(u)
        else {
          setSrc(u)
          setState('ready')
        }
      })
      .catch(() => !cancelled && setState('error'))
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [loadImage])

  const ratio = aspect && aspect.w && aspect.h ? `${aspect.w} / ${aspect.h}` : undefined

  return (
    <div>
      <figure className="nb-film" style={{ aspectRatio: ratio }}>
        {state === 'loading' && (
          <div className="absolute inset-0 flex items-center justify-center"><Spinner className="!border-white !border-t-transparent" /></div>
        )}
        {state === 'error' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/75 text-sm font-semibold px-6 text-center">
            <ImageOff className="w-6 h-6" /> The original X-ray could not be loaded.
          </div>
        )}
        {src && <img src={src} alt="Original chest X-ray" className="w-full h-full object-fill" />}
        {!src && state === 'none' && heatmap && (
          <div className="absolute inset-0 bg-black" />
        )}
        {heatmap && show && (src || state === 'none') && (
          <img
            src={heatmap}
            alt={`Grad-CAM heatmap${heatmapLabel ? ` for ${heatmapLabel}` : ''}`}
            className="absolute inset-0 w-full h-full object-fill pointer-events-none mix-blend-normal"
            style={{ opacity }}
          />
        )}
        <figcaption className="absolute top-2 left-2 font-mono text-[10px] text-white bg-black/60 px-1.5 py-0.5 rounded-sm">
          ORIGINAL{heatmap && show ? ` + GRAD-CAM${heatmapLabel ? ` · ${heatmapLabel.toUpperCase()}` : ''}` : ''}
        </figcaption>
        <span className="absolute top-2 right-2 font-mono text-[10px] text-white bg-black/60 px-1.5 py-0.5 rounded-sm">R</span>
      </figure>

      {heatmap && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => setShow((s) => !s)} className="nb-btn nb-btn-white nb-btn-sm" aria-pressed={show}>
            {show ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />} {show ? 'Hide heatmap' : 'Show heatmap'}
          </button>
          <label className="flex items-center gap-2 text-xs font-bold flex-1 min-w-[180px]">
            Heatmap opacity
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={opacity}
              disabled={!show}
              onChange={(e) => setOpacity(Number(e.target.value))}
              className="flex-1 accent-[#ff4d50]"
              aria-label="Heatmap opacity"
            />
            <span className="font-mono w-10 text-right">{Math.round(opacity * 100)}%</span>
          </label>
        </div>
      )}
      <p className="mt-2 text-xs font-semibold text-black/60">
        Warmer colours = regions that influenced the model most{heatmapLabel ? ` for “${heatmapLabel}”` : ''}. It shows where the model looked, not a diagnosis.
      </p>
    </div>
  )
}
