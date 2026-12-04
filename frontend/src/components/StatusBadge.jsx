const STATUS = {
  PENDING: { label: 'Pending', style: 'bg-white' },
  ANALYZED: { label: 'AI done · awaiting doctor', short: 'AI done', style: 'bg-main-soft' },
  IN_REVIEW: { label: 'Doctor reviewing', short: 'In review', style: 'bg-amber-soft' },
  REVIEWED: { label: 'Signed by doctor', short: 'Signed', style: 'bg-mint' },
}

export default function StatusBadge({ status, showLabel = true, className = '' }) {
  if (!status) return null
  const key = String(status).toUpperCase()
  const s = STATUS[key] || { label: key, style: 'bg-white' }
  return (
    <span className={`nb-badge ${s.style} ${className}`} title={s.label}>
      {showLabel && <span className="opacity-70">Status</span>}
      <span>{showLabel ? s.label : s.short || s.label}</span>
    </span>
  )
}
