import { useState } from 'react'
import { AlertTriangle, Bot, Flame, Scan, Bone } from 'lucide-react'
import { CrossMark } from './ui'

/** Accepts both the camelCase backend shape and the snake_case AI-service shape. */
export function readAi(report) {
  const ai = report?.aiResult || report?.aiInsights || {}
  const visual = ai.visual_analysis || ai.visualAnalysis || {}
  const num = (...vals) => vals.find((v) => typeof v === 'number')
  const toSrc = (raw) => {
    if (typeof raw !== 'string' || !raw) return null
    return raw.startsWith('data:image/') ? raw : `data:image/png;base64,${raw}`
  }
  return {
    probabilities: ai.probabilities && typeof ai.probabilities === 'object' ? ai.probabilities : null,
    maxProbability: num(ai.max_probability, ai.maxConfidence),
    confidenceScore: num(ai.confidence_score, ai.confidenceScore),
    confidenceLevel: ai.confidence_level ?? ai.confidenceLevel,
    triageScore: ai.triage_score ?? ai.triageScore,
    priority: ai.priority,
    clinicianNote: ai.clinician_note ?? ai.clinicianNote,
    detected: Array.isArray(ai.detectedDiseases) ? ai.detectedDiseases : [],
    uncertain: !!ai.uncertaintyFlag,
    warning: ai.warning,
    reportHash: ai.reportHash,
    images: [
      { key: 'gradcam', title: 'Grad-CAM', icon: Flame, src: toSrc(visual.gradcam ?? visual.gradCam ?? ai.gradcam ?? ai.heatmap) },
      { key: 'lungs', title: 'Lung segmentation', icon: Scan, src: toSrc(visual.lung_segmentation ?? visual.lungSegmentation) },
      { key: 'ribs', title: 'Rib edges', icon: Bone, src: toSrc(visual.rib_edges ?? visual.ribEdges) },
    ].filter((i) => i.src),
  }
}

export const formatDateTime = (value) => {
  if (!value) return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleString()
}

export const pct = (v, digits = 1) => (typeof v === 'number' ? `${(v * 100).toFixed(digits)}%` : '—')

const PRIORITY_STYLES = {
  CRITICAL: 'bg-cross text-white',
  HIGH: 'bg-cross-soft',
  MEDIUM: 'bg-amber',
  LOW: 'bg-mint',
}

export function PriorityBadge({ priority, className = '' }) {
  if (!priority) return null
  const p = String(priority).toUpperCase()
  return <span className={`nb-badge ${PRIORITY_STYLES[p] || 'bg-white'} ${className}`}>Priority {p}</span>
}

/** Letterhead of the printed-style radiology report. */
export function ReportLetterhead({ reportId, date, dateLabel = 'Uploaded', right }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-6 py-4 border-b-2 border-ink bg-white">
      <div className="flex items-center gap-3">
        <CrossMark size={40} />
        <div>
          <h2 className="text-xl font-black leading-tight">Radiology Report</h2>
          <p className="text-xs font-bold uppercase tracking-wider text-black/60">Rayzo · AI chest X-ray screening</p>
        </div>
      </div>
      <div className="flex items-center gap-4">
        {right}
        <div className="text-right text-xs leading-relaxed">
          <p><span className="text-black/55 font-bold uppercase tracking-wider">Report</span> <span className="font-mono-id">{reportId || '—'}</span></p>
          <p><span className="text-black/55 font-bold uppercase tracking-wider">{dateLabel}</span> <span className="font-semibold">{formatDateTime(date)}</span></p>
        </div>
      </div>
    </div>
  )
}

function barColor(v) {
  if (v >= 0.7) return 'bg-cross'
  if (v >= 0.5) return 'bg-amber'
  if (v >= 0.3) return 'bg-amber-soft'
  return 'bg-mint'
}

/** Horizontal probability meters, one per label, with the 0.5 decision threshold marked. */
export function ProbabilityBars({ probabilities }) {
  if (!probabilities || !Object.keys(probabilities).length) {
    return <p className="text-sm text-black/60">No probability breakdown for this report.</p>
  }
  const rows = Object.entries(probabilities).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
  return (
    <div className="space-y-3">
      {rows.map(([label, value]) => {
        const v = typeof value === 'number' ? value : 0
        return (
          <div key={label}>
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-bold">{label}</span>
              <span className="font-mono font-bold">{pct(v)}</span>
            </div>
            <div className="relative mt-1 h-4 rounded-sm border-2 border-ink bg-white overflow-hidden">
              <div className={`h-full ${barColor(v)} border-r-2 border-ink`} style={{ width: `${Math.max(v * 100, 1)}%` }} />
              <span className="absolute inset-y-0 left-1/2 w-0 border-l-2 border-dashed border-ink/40" title="0.5 decision threshold" />
            </div>
          </div>
        )
      })}
      <p className="text-[11px] font-semibold text-black/50">Dashed line = 50% decision threshold.</p>
    </div>
  )
}

/** X-ray overlays shown like films on a light box, with tabs. */
export function VisualAnalysis({ images }) {
  const [active, setActive] = useState(0)
  if (!images.length) {
    return (
      <div className="nb-film aspect-square flex items-center justify-center">
        <p className="text-white/70 text-sm font-semibold px-6 text-center">No AI visual analysis available for this report.</p>
      </div>
    )
  }
  const current = images[Math.min(active, images.length - 1)]
  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-3" role="tablist" aria-label="Visual analysis views">
        {images.map((img, i) => {
          const Icon = img.icon
          const on = i === active
          return (
            <button
              key={img.key}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setActive(i)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-base border-2 border-ink text-xs font-bold transition-all ${
                on ? 'bg-amber shadow-[var(--shadow-nb-sm)]' : 'bg-white hover:bg-paper'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {img.title}
            </button>
          )
        })}
      </div>
      <figure className="nb-film">
        <img src={current.src} alt={`${current.title} overlay of the chest X-ray`} className="w-full h-auto object-contain" />
        <figcaption className="absolute top-2 left-2 font-mono text-[10px] text-white bg-black/60 px-1.5 py-0.5 rounded-sm">
          {current.title.toUpperCase()}
        </figcaption>
        <span className="absolute top-2 right-2 font-mono text-[10px] text-white bg-black/60 px-1.5 py-0.5 rounded-sm">R</span>
      </figure>
      {current.key === 'gradcam' && (
        <p className="mt-2 text-xs font-semibold text-black/60">Warmer colours = regions that influenced the model most.</p>
      )}
    </div>
  )
}

/** Small "vital sign" style metric tile. */
export function Metric({ label, value, tone = 'bg-white' }) {
  return (
    <div className={`rounded-base border-2 border-ink px-3 py-2.5 ${tone}`}>
      <p className="text-[10px] font-bold uppercase tracking-wider text-black/60">{label}</p>
      <p className="mt-0.5 text-lg font-black font-mono leading-tight truncate" title={typeof value === 'string' ? value : undefined}>{value ?? '—'}</p>
    </div>
  )
}

export function AiMetrics({ ai }) {
  return (
    <div className="grid grid-cols-2 2xl:grid-cols-4 gap-3">
      <Metric label="Max probability" value={pct(ai.maxProbability)} />
      <Metric label="Confidence" value={pct(ai.confidenceScore)} />
      <Metric label="Conf. level" value={ai.confidenceLevel} tone={ai.confidenceLevel === 'Low' ? 'bg-amber-soft' : 'bg-white'} />
      <Metric label="Triage score" value={typeof ai.triageScore === 'number' ? ai.triageScore.toFixed(2) : ai.triageScore} />
    </div>
  )
}

export function UncertaintyNotes({ ai }) {
  if (!ai.uncertain && !ai.warning) return null
  return (
    <div className="flex items-start gap-3 rounded-base border-2 border-ink bg-amber-soft px-4 py-3 text-sm font-semibold">
      <AlertTriangle className="w-5 h-5 shrink-0" strokeWidth={2.5} />
      <span>
        {ai.warning || 'The model reported increased uncertainty for this case.'} Use the AI output as supporting information only.
      </span>
    </div>
  )
}

export function ClinicianNote({ text, title = 'AI clinician note' }) {
  if (!text) return null
  return (
    <div className="rounded-base border-2 border-ink bg-paper">
      <div className="flex items-center gap-2 px-4 py-2 border-b-2 border-ink bg-violet-soft">
        <Bot className="w-4 h-4" strokeWidth={2.5} />
        <span className="nb-kicker">{title}</span>
      </div>
      <p className="px-4 py-3 text-sm leading-relaxed whitespace-pre-line">{text}</p>
    </div>
  )
}

export function Card({ title, icon: Icon, tone = 'bg-white', children, className = '', right }) {
  return (
    <section className={`nb-card overflow-hidden ${className}`}>
      <div className={`flex items-center justify-between gap-3 px-5 py-3 border-b-2 border-ink ${tone}`}>
        <h3 className="flex items-center gap-2 text-base">
          {Icon && <Icon className="w-5 h-5" strokeWidth={2.5} />} {title}
        </h3>
        {right}
      </div>
      <div className="p-5">{children}</div>
    </section>
  )
}
