import { useEffect, useState } from 'react'
import { Coffee, RefreshCw } from 'lucide-react'
import { pingHealth } from '../services/api'

const SLOW_MS = 2500

/**
 * Free-tier hosts (Render, HF Spaces) sleep when idle and need ~30-60 s to wake up.
 * Pings the backend on load; if it is slow, tells the user what is happening instead of failing silently.
 */
export default function ServerWakeBanner() {
  const [state, setState] = useState('checking') // checking | slow | down | up

  const check = () => {
    setState('checking')
    const slow = setTimeout(() => setState((s) => (s === 'checking' ? 'slow' : s)), SLOW_MS)
    pingHealth(true)
      .then(() => setState('up'))
      .catch(() => setState('down'))
      .finally(() => clearTimeout(slow))
  }

  useEffect(check, [])

  if (state === 'checking' || state === 'up') return null
  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[90] w-[calc(100%-2rem)] max-w-lg" role="status" aria-live="polite">
      <div className={`flex items-center gap-3 rounded-base border-2 border-ink px-4 py-3 shadow-[var(--shadow-nb)] ${state === 'down' ? 'bg-cross-soft' : 'bg-amber'}`}>
        <Coffee className="w-5 h-5 shrink-0" strokeWidth={2.5} />
        <p className="text-sm font-bold flex-1">
          {state === 'slow'
            ? 'Waking up the server… free hosting sleeps when idle, this can take up to a minute.'
            : 'The server is not responding yet. It may still be starting.'}
        </p>
        {state === 'down' && (
          <button type="button" onClick={check} className="nb-btn nb-btn-white nb-btn-sm shrink-0">
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </button>
        )}
      </div>
    </div>
  )
}
