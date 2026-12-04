import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react'

/** Red medical cross in a bordered tile. */
export function CrossMark({ size = 36, className = '' }) {
  return (
    <span
      className={`inline-flex items-center justify-center bg-cross border-2 border-ink rounded-base shrink-0 ${className}`}
      style={{ width: size, height: size, boxShadow: 'var(--shadow-nb-sm)' }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" width={size * 0.6} height={size * 0.6}>
        <path
          d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"
          fill="#fff"
          stroke="#000"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  )
}

export function Logo({ to = '/', size = 36, className = '' }) {
  return (
    <Link to={to} className={`inline-flex items-center gap-2.5 group ${className}`} aria-label="Rayzo home">
      <CrossMark size={size} />
      <span className="flex flex-col leading-none">
        <span className="text-xl font-black tracking-tight">RAYZO</span>
        <span className="text-[9px] font-bold uppercase tracking-[0.22em] text-black/60">Lung X-ray AI</span>
      </span>
    </Link>
  )
}

/** Heartbeat line used as a divider / decoration. */
export function EcgLine({ className = '', color = '#ff4d50', animate = true, height = 40 }) {
  return (
    <svg
      viewBox="0 0 600 60"
      preserveAspectRatio="none"
      className={`w-full ${animate ? 'ecg-animate' : ''} ${className}`}
      style={{ height }}
      aria-hidden="true"
    >
      <path
        d="M0 30 H170 L185 30 L195 12 L208 52 L222 4 L236 44 L246 30 H330 L342 30 L350 22 L358 30 H600"
        fill="none"
        stroke={color}
        strokeWidth="3.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function PageHeader({ kicker, title, subtitle, right }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
      <div>
        {kicker && (
          <span className="nb-kicker mb-2">
            <span className="w-2.5 h-2.5 bg-cross border-2 border-ink" />
            {kicker}
          </span>
        )}
        <h1 className="text-3xl lg:text-4xl font-black">{title}</h1>
        {subtitle && <p className="mt-1.5 text-black/70 max-w-2xl">{subtitle}</p>}
      </div>
      {right}
    </div>
  )
}

const ALERT_STYLES = {
  error: { bg: 'bg-cross-soft', Icon: XCircle },
  success: { bg: 'bg-mint-soft', Icon: CheckCircle2 },
  warning: { bg: 'bg-amber-soft', Icon: AlertTriangle },
  info: { bg: 'bg-main-soft', Icon: Info },
}

export function Alert({ type = 'info', children, className = '', action }) {
  const { bg, Icon } = ALERT_STYLES[type] || ALERT_STYLES.info
  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-3 px-4 py-3 border-2 border-ink rounded-base ${bg} ${className}`}
      style={{ boxShadow: 'var(--shadow-nb-sm)' }}
    >
      <Icon className="w-5 h-5 shrink-0 mt-0.5" strokeWidth={2.5} />
      <div className="text-sm font-semibold flex-1">{children}</div>
      {action}
    </div>
  )
}

export function PageLoader({ label = 'Loading...' }) {
  return (
    <div className="flex items-center justify-center min-h-[420px]">
      <div className="nb-card px-8 py-6 flex flex-col items-center gap-3 w-72">
        <EcgLine height={36} />
        <p className="text-sm font-bold uppercase tracking-wider">{label}</p>
      </div>
    </div>
  )
}

export function Spinner({ className = 'w-4 h-4' }) {
  return (
    <span
      className={`inline-block border-[3px] border-ink border-t-transparent rounded-full animate-spin ${className}`}
      aria-hidden="true"
    />
  )
}

export function Field({ label, value, mono = false }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-bold uppercase tracking-wider text-black/55">{label}</p>
      <p className={`mt-0.5 font-bold truncate ${mono ? 'font-mono-id' : ''}`} title={typeof value === 'string' ? value : undefined}>
        {value ?? '—'}
      </p>
    </div>
  )
}

/** Bordered icon tile used on dashboard cards. */
export function IconTile({ icon: Icon, color = 'bg-main', size = 'w-12 h-12' }) {
  return (
    <span className={`${size} ${color} border-2 border-ink rounded-base inline-flex items-center justify-center shrink-0`}>
      <Icon className="w-1/2 h-1/2" strokeWidth={2.5} />
    </span>
  )
}
