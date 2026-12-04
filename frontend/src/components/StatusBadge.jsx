const STATUS_STYLES = {
  ANALYZED: 'bg-main-soft',
  REVIEWED: 'bg-violet-soft',
  PENDING: 'bg-white',
}

export default function StatusBadge({ status, showLabel = true, className = '' }) {
  if (!status) return null
  const label = String(status).toUpperCase()
  return (
    <span className={`nb-badge ${STATUS_STYLES[label] || 'bg-white'} ${className}`}>
      {showLabel && <span className="opacity-70">Status</span>}
      <span>{label}</span>
    </span>
  )
}
