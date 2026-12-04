import { AlertTriangle } from 'lucide-react'
import { DISCLAIMER_TEXT } from '../utils/constants'

export default function Disclaimer({ className = '' }) {
  return (
    <div
      role="note"
      className={`flex items-stretch border-2 border-ink rounded-base overflow-hidden bg-amber-soft ${className}`}
      style={{ boxShadow: 'var(--shadow-nb-sm)' }}
    >
      <span className="flex items-center px-3 bg-amber border-r-2 border-ink">
        <AlertTriangle className="w-5 h-5" strokeWidth={2.5} />
      </span>
      <p className="px-4 py-3 text-sm font-bold leading-relaxed">{DISCLAIMER_TEXT}</p>
    </div>
  )
}
