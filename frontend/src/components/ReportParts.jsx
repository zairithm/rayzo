import { useState } from 'react'
import { AlertTriangle, BadgeCheck, Bot, Flame, Languages, Scan, Bone, Siren } from 'lucide-react'
import { CrossMark } from './ui'
import XrayViewer from './XrayViewer'
import { LANGS, explainReport } from '../utils/explain'
import { toDate } from '../utils/dates'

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
    heatmap: toSrc(visual.heatmap),
    heatmapLabel: visual.heatmap_label ?? visual.heatmapLabel,
    images: [
      { key: 'gradcam', title: 'Grad-CAM overlay', icon: Flame, src: toSrc(visual.gradcam ?? visual.gradCam ?? ai.gradcam ?? ai.heatmap) },
      { key: 'lungs', title: 'Lung segmentation', icon: Scan, src: toSrc(visual.lung_segmentation ?? visual.lungSegmentation) },
      { key: 'ribs', title: 'Rib edges', icon: Bone, src: toSrc(visual.rib_edges ?? visual.ribEdges) },
    ].filter((i) => i.src),
  }
}

export const formatDateTime = (value) => {
  if (!value) return '—'
  const d = toDate(value)
  return d ? d.toLocaleString() : String(value)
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

/**
 * X-ray views shown like films on a light box, with tabs. When `viewer` is given, the first tab is
 * the original X-ray with an adjustable Grad-CAM overlay.
 */
export function VisualAnalysis({ images, viewer }) {
  const tabs = [
    ...(viewer ? [{ key: 'original', title: 'X-ray + heatmap', icon: Flame }] : []),
    ...images.filter((i) => !(viewer && i.key === 'gradcam')),
  ]
  const [active, setActive] = useState(0)
  if (!tabs.length) {
    return (
      <div className="nb-film aspect-square flex items-center justify-center">
        <p className="text-white/70 text-sm font-semibold px-6 text-center">No AI visual analysis available for this report.</p>
      </div>
    )
  }
  const current = tabs[Math.min(active, tabs.length - 1)]
  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-3" role="tablist" aria-label="Visual analysis views">
        {tabs.map((img, i) => {
          const Icon = img.icon
          const on = img.key === current.key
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
      {current.key === 'original' ? (
        <XrayViewer {...viewer} />
      ) : (
        <>
          <figure className="nb-film">
            <img src={current.src} alt={`${current.title} of the chest X-ray`} className="w-full h-auto object-contain" />
            <figcaption className="absolute top-2 left-2 font-mono text-[10px] text-white bg-black/60 px-1.5 py-0.5 rounded-sm">
              {current.title.toUpperCase()}
            </figcaption>
            <span className="absolute top-2 right-2 font-mono text-[10px] text-white bg-black/60 px-1.5 py-0.5 rounded-sm">R</span>
          </figure>
          {current.key === 'gradcam' && (
            <p className="mt-2 text-xs font-semibold text-black/60">Warmer colours = regions that influenced the model most.</p>
          )}
        </>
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

/** "Signed by Dr. X" block shown on finalized reports. */
export function SignatureBlock({ report }) {
  if (!report?.signed) return null
  const name = report.signedByName || ''
  return (
    <div className="flex items-start gap-3 rounded-base border-2 border-ink bg-mint-soft px-4 py-3">
      <BadgeCheck className="w-6 h-6 shrink-0" strokeWidth={2.5} />
      <div className="text-sm">
        <p className="font-black">Signed by {/^dr\.?\s/i.test(name) ? name : `Dr. ${name}`}</p>
        <p className="font-semibold text-black/65">
          {report.signedByLicence && <>Licence <span className="font-mono-id">{report.signedByLicence}</span> · </>}
          {formatDateTime(report.signedAt)}
          {report.signoffAnchorStatus === 'ANCHORED' && ' · sealed on blockchain'}
          {report.signoffAnchorStatus === 'PENDING' && ' · blockchain seal queued'}
        </p>
      </div>
    </div>
  )
}

/** Plain-language explanation for patients, English / Hindi. */
export function ExplainCard({ ai, report, lang, onLangChange }) {
  const e = explainReport(ai, report, lang)
  return (
    <section className="nb-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b-2 border-ink bg-violet-soft">
        <h3 className="flex items-center gap-2 text-base"><Languages className="w-5 h-5" strokeWidth={2.5} /> {e.title}</h3>
        <div className="flex gap-1.5" role="group" aria-label="Language">
          {Object.entries(LANGS).map(([code, label]) => (
            <button
              key={code}
              type="button"
              onClick={() => onLangChange(code)}
              aria-pressed={lang === code}
              className={`px-2.5 py-1 rounded-base border-2 border-ink text-xs font-bold ${lang === code ? 'bg-ink text-white' : 'bg-white hover:bg-paper'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="p-5 space-y-3" lang={lang}>
        <ul className="space-y-2">
          {e.lines.map((line) => (
            <li key={line} className="flex gap-3 text-[15px] leading-relaxed">
              <span className="mt-2 w-2.5 h-2.5 shrink-0 bg-main border-2 border-ink" />
              <span>{line}</span>
            </li>
          ))}
        </ul>
        {e.emergency && (
          <div className="flex items-start gap-3 rounded-base border-2 border-ink bg-cross-soft px-4 py-3 text-sm font-bold">
            <Siren className="w-5 h-5 shrink-0" strokeWidth={2.5} /> {e.emergency}
          </div>
        )}
        <p className="text-xs font-semibold text-black/60">{e.notDiagnosis}</p>
      </div>
    </section>
  )
}
