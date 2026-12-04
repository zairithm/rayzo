import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, CheckCheck } from 'lucide-react'
import { getNotifications, getUnreadCount, markAllNotificationsRead, markNotificationRead } from '../services/api'
import { formatDateTime } from './ReportParts'

const POLL_MS = 60_000

export default function NotificationBell() {
  const navigate = useNavigate()
  const [count, setCount] = useState(0)
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState(null)
  const ref = useRef(null)

  const refreshCount = useCallback(() => {
    if (document.hidden || !localStorage.getItem('token')) return
    getUnreadCount().then(setCount).catch(() => {})
  }, [])

  useEffect(() => {
    refreshCount()
    const t = setInterval(refreshCount, POLL_MS)
    window.addEventListener('focus', refreshCount)
    return () => {
      clearInterval(t)
      window.removeEventListener('focus', refreshCount)
    }
  }, [refreshCount])

  useEffect(() => {
    if (!open) return undefined
    getNotifications().then(setItems).catch(() => setItems([]))
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false)
    const esc = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  const openItem = async (n) => {
    if (!n.read) {
      markNotificationRead(n.id).catch(() => {})
      setCount((c) => Math.max(0, c - 1))
    }
    setOpen(false)
    if (n.link) navigate(n.link)
  }

  const readAll = async () => {
    await markAllNotificationsRead().catch(() => {})
    setCount(0)
    setItems((list) => (list || []).map((n) => ({ ...n, read: true })))
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="nb-btn nb-btn-white nb-btn-sm relative !px-2"
        aria-label={`Notifications${count ? ` (${count} unread)` : ''}`}
        aria-expanded={open}
      >
        <Bell className="w-4 h-4" strokeWidth={2.5} />
        {count > 0 && (
          <span className="absolute -top-2 -right-2 min-w-5 h-5 px-1 rounded-full bg-cross text-white border-2 border-ink text-[10px] font-black flex items-center justify-center">
            {count > 9 ? '9+' : count}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] nb-card overflow-hidden z-[70]" role="dialog" aria-label="Notifications">
          <div className="flex items-center justify-between px-4 py-2.5 bg-ink text-white">
            <span className="font-black text-sm">Notifications</span>
            {count > 0 && (
              <button type="button" onClick={readAll} className="text-xs font-bold flex items-center gap-1 hover:underline">
                <CheckCheck className="w-3.5 h-3.5" /> Mark all read
              </button>
            )}
          </div>
          <ul className="max-h-96 overflow-y-auto divide-y-2 divide-ink">
            {items === null && <li className="p-4 text-sm font-semibold text-black/60">Loading…</li>}
            {items?.length === 0 && <li className="p-4 text-sm font-semibold text-black/60">No notifications yet.</li>}
            {items?.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => openItem(n)} className={`w-full text-left px-4 py-3 hover:bg-paper ${n.read ? '' : 'bg-main-soft/50'}`}>
                  <span className="flex items-start gap-2">
                    {!n.read && <span className="mt-1.5 w-2 h-2 rounded-full bg-cross border border-ink shrink-0" />}
                    <span className="min-w-0">
                      <span className="block text-sm font-black">{n.title}</span>
                      <span className="block text-xs text-black/70">{n.message}</span>
                      <span className="block text-[10px] font-bold text-black/45 mt-1">{formatDateTime(n.createdAt)}</span>
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
