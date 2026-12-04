const LABEL_STYLES = {
  SEVERE: 'bg-cross',
  MODERATE: 'bg-amber',
  MILD: 'bg-amber-soft',
  NORMAL: 'bg-mint',
}

function numericStyle(value) {
  if (value <= 0.3) return 'bg-mint'
  if (value <= 0.7) return 'bg-amber'
  return 'bg-cross'
}

export default function SeverityBadge({ severity, showLabel = true, className = '' }) {
  if (!severity && severity !== 0) return null

  const isNumeric = typeof severity === 'number' || !Number.isNaN(Number(severity))
  const label = isNumeric ? `${Math.round(Number(severity) * 100)}%` : String(severity).toUpperCase()
  const bg = isNumeric ? numericStyle(Number(severity)) : LABEL_STYLES[label] || 'bg-white'

  return (
    <span className={`nb-badge ${bg} ${className}`}>
      {showLabel && <span className="opacity-70">Severity</span>}
      <span>{label}</span>
    </span>
  )
}
