import { Link, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  UserRound,
  FileText,
  ClipboardList,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react'
import { ROUTES } from '../utils/constants'

const patientLinks = [
  { to: ROUTES.patientDashboard, label: 'Dashboard', icon: LayoutDashboard },
  { to: ROUTES.patientProfile, label: 'Profile & Upload', icon: UserRound },
  { to: ROUTES.patientResults, label: 'My Reports', icon: FileText },
]

const adminLinks = [
  { to: ROUTES.admin, label: 'Admin panel', icon: ShieldCheck },
]

const doctorLinks = [
  { to: ROUTES.doctorDashboard, label: 'Dashboard', icon: LayoutDashboard },
  { to: ROUTES.doctorRequests, label: 'Patients', icon: ClipboardList },
  { to: ROUTES.doctorProfile, label: 'Profile', icon: UserRound },
]

export default function Sidebar({ role, collapsed, onToggle }) {
  const location = useLocation()
  const resolvedRole = role ?? localStorage.getItem('role')
  const isDoctor = resolvedRole === 'DOCTOR'
  const isAdmin = resolvedRole === 'ADMIN'
  const links = isDoctor ? doctorLinks : isAdmin ? adminLinks : patientLinks

  return (
    <aside className="hidden lg:flex flex-col shrink-0 bg-white border-r-2 border-ink">
      <div className={`sticky top-16 flex flex-col h-[calc(100vh-4rem)] transition-[width] duration-200 ${collapsed ? 'w-[76px]' : 'w-60'}`}>
        <div className="px-3 py-4 flex items-center justify-between border-b-2 border-ink">
          {!collapsed && (
            <span className={`nb-badge ${isDoctor ? 'bg-mint' : isAdmin ? 'bg-violet-soft' : 'bg-main-soft'}`}>
              {isDoctor ? 'Clinician' : isAdmin ? 'Admin' : 'Patient'} portal
            </span>
          )}
          <button
            onClick={onToggle}
            className="nb-btn nb-btn-white nb-btn-sm !px-1.5"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-2.5">
          {links.map(({ to, label, icon: Icon }) => {
            const active = location.pathname === to || location.pathname.startsWith(to + '/')
              || (isDoctor && to === ROUTES.doctorRequests && location.pathname.startsWith('/doctor/report/'))
            return (
              <Link
                key={to}
                to={to}
                title={label}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-base border-2 border-ink text-sm font-bold transition-all ${
                  active ? 'bg-main shadow-[var(--shadow-nb-sm)]' : 'bg-white hover:bg-paper'
                } ${collapsed ? 'justify-center' : ''}`}
              >
                <Icon className="w-5 h-5 shrink-0" strokeWidth={2.4} />
                {!collapsed && <span>{label}</span>}
              </Link>
            )
          })}
        </nav>

        {!collapsed && (
          <div className="m-3 p-3 rounded-base border-2 border-ink bg-paper text-xs font-semibold leading-snug">
            <ShieldCheck className="w-4 h-4 mb-1" strokeWidth={2.5} />
            Every report and every doctor signature is hashed and anchored on Solana, so it can't be changed silently.
          </div>
        )}
      </div>
    </aside>
  )
}
