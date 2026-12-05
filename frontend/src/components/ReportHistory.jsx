import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { BadgeCheck, History } from 'lucide-react'
import { PriorityBadge, formatDateTime } from './ReportParts'
import StatusBadge from './StatusBadge'
import { toDate } from '../utils/dates'

// one colour per finding, same order as the legend
const SERIES = [
  { key: 'Pneumonia', color: '#ff4d50' },
  { key: 'Effusion', color: '#5294ff' },
  { key: 'Atelectasis', color: '#a78bfa' },
  { key: 'No Finding', color: '#05c46b' },
]

const shortDate = (v) => {
  const d = toDate(v)
  return !d ? '' : d.toLocaleDateString(undefined, { day: '2-digit', month: 'short' })
}

/** Probability of each finding over the patient's scans (oldest -> newest). */
export function TrendChart({ reports }) {
  const data = [...reports]
    .sort((a, b) => (toDate(a.uploadedAt) || 0) - (toDate(b.uploadedAt) || 0))
    .map((r, i) => ({
      name: `#${i + 1} ${shortDate(r.uploadedAt)}`,
      ...Object.fromEntries(SERIES.map(({ key }) => [key, Math.round((r.probabilities?.[key] ?? 0) * 100)])),
    }))
  return (
    <div className="h-64" role="img" aria-label="Trend of AI finding probabilities across scans">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: -12 }}>
          <CartesianGrid stroke="#00000018" strokeDasharray="3 3" />
          <XAxis dataKey="name" tick={{ fontSize: 11, fontWeight: 700 }} />
          <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
          <ReferenceLine y={50} stroke="#000" strokeDasharray="4 4" strokeOpacity={0.45} />
          <Tooltip
            formatter={(v, n) => [`${v}%`, n]}
            contentStyle={{ border: '2px solid #000', borderRadius: 6, boxShadow: '3px 3px 0 #000', fontWeight: 700 }}
          />
          <Legend wrapperStyle={{ fontSize: 12, fontWeight: 700 }} />
          {SERIES.map(({ key, color }) => (
            <Line key={key} type="monotone" dataKey={key} stroke={color} strokeWidth={3} dot={{ r: 4, stroke: '#000', strokeWidth: 2 }} activeDot={{ r: 6 }} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

/** List of all reports of a patient plus the trend chart; the selected report is highlighted. */
export default function ReportHistory({ reports, selectedId, onSelect }) {
  if (!reports?.length) return null
  return (
    <section className="nb-card overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-5 py-3 border-b-2 border-ink bg-paper">
        <h3 className="flex items-center gap-2 text-base"><History className="w-5 h-5" strokeWidth={2.5} /> Scan history</h3>
        <span className="font-mono text-xs font-bold">{reports.length} scan{reports.length === 1 ? '' : 's'}</span>
      </div>
      <div className={`grid gap-0 ${reports.length > 1 ? 'lg:grid-cols-[1fr_1.3fr]' : ''}`}>
        <ul className="divide-y-2 divide-ink max-h-80 overflow-y-auto">
          {reports.map((r, i) => {
            const active = r.reportId === selectedId
            return (
              <li key={r.reportId}>
                <button
                  type="button"
                  onClick={() => onSelect(r.reportId)}
                  aria-current={active ? 'true' : undefined}
                  className={`w-full text-left px-5 py-3 flex items-center gap-3 transition-colors ${active ? 'bg-amber-soft' : 'hover:bg-paper'}`}
                >
                  <span className="font-mono text-xs font-black w-7">#{reports.length - i}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-black truncate">{formatDateTime(r.uploadedAt)}</span>
                    <span className="block text-xs text-black/60 truncate">
                      {(r.detectedDiseases || []).join(', ') || 'No finding above threshold'}
                    </span>
                  </span>
                  {r.signed && <BadgeCheck className="w-4 h-4 shrink-0" aria-label="Signed" />}
                  <PriorityBadge priority={r.priority} className="!text-[10px]" />
                  <StatusBadge status={r.status} showLabel={false} className="hidden sm:inline-flex !text-[10px]" />
                </button>
              </li>
            )
          })}
        </ul>
        {reports.length > 1 && (
          <div className="p-4 lg:border-l-2 border-t-2 lg:border-t-0 border-ink">
            <p className="nb-label">Trend across scans</p>
            <TrendChart reports={reports} />
          </div>
        )}
      </div>
    </section>
  )
}
