import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Menu, X, LogOut, ShieldCheck, Stethoscope, UserRound } from 'lucide-react'
import { ROUTES, homeFor } from '../utils/constants'
import NavbarProButton from './NavbarProButton'
import NotificationBell from './NotificationBell'
import { Logo } from './ui'

export function getNavLinks(role) {
  if (role === 'PATIENT') {
    return [
      { to: ROUTES.patientDashboard, label: 'Dashboard' },
      { to: ROUTES.patientProfile, label: 'Profile & Upload' },
      { to: ROUTES.patientResults, label: 'My Reports' },
    ]
  }
  if (role === 'ADMIN') {
    return [{ to: ROUTES.admin, label: 'Admin panel' }]
  }
  if (role === 'DOCTOR') {
    return [
      { to: ROUTES.doctorDashboard, label: 'Dashboard' },
      { to: ROUTES.doctorRequests, label: 'Patients' },
      { to: ROUTES.doctorProfile, label: 'Profile' },
    ]
  }
  return []
}

export default function Navbar({ user, onLogout }) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()
  const loggedIn = !!(user || localStorage.getItem('token'))
  const role = user?.role ?? localStorage.getItem('role')
  const fullName = user?.fullName ?? localStorage.getItem('fullName')
  const links = getNavLinks(role)
  const isDoctor = role === 'DOCTOR'
  const isAdmin = role === 'ADMIN'

  return (
    <nav className="fixed top-0 inset-x-0 z-50 bg-white border-b-2 border-ink">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Logo to={loggedIn ? homeFor(role) : ROUTES.home} size={34} />

        {loggedIn ? (
          <>
            <div className="hidden md:flex lg:hidden items-center gap-2">
              {links.map(({ to, label }) => {
                const active = location.pathname === to || location.pathname.startsWith(to + '/')
                return (
                  <Link
                    key={to}
                    to={to}
                    className={`px-3.5 py-1.5 rounded-base border-2 text-sm font-bold transition-all ${
                      active
                        ? 'bg-main border-ink shadow-[var(--shadow-nb-sm)]'
                        : 'border-transparent hover:border-ink hover:bg-paper'
                    }`}
                  >
                    {label}
                  </Link>
                )
              })}
            </div>

            <div className="hidden md:flex items-center gap-3">
              <NotificationBell />
              <span
                className={`nb-badge ${isDoctor ? 'bg-mint' : isAdmin ? 'bg-violet-soft' : 'bg-main-soft'} normal-case tracking-normal text-xs py-1`}
                title={isDoctor ? 'Signed in as doctor' : isAdmin ? 'Signed in as admin' : 'Signed in as patient'}
              >
                {isDoctor ? <Stethoscope className="w-3.5 h-3.5" /> : isAdmin ? <ShieldCheck className="w-3.5 h-3.5" /> : <UserRound className="w-3.5 h-3.5" />}
                {isDoctor && !/^dr\.?\s/i.test(fullName || '') ? `Dr. ${fullName}` : fullName}
              </span>
              <NavbarProButton />
              <button onClick={onLogout} className="nb-btn nb-btn-white nb-btn-sm" aria-label="Log out">
                <LogOut className="w-4 h-4" strokeWidth={2.5} />
              </button>
            </div>

            <div className="md:hidden ml-auto"><NotificationBell /></div>
            <button
              onClick={() => setMobileOpen((o) => !o)}
              className="md:hidden nb-btn nb-btn-white nb-btn-sm"
              aria-label="Menu"
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </>
        ) : (
          <div className="flex items-center gap-3">
            <NavbarProButton className="hidden sm:inline-flex" />
            <Link to={ROUTES.login} className="nb-btn nb-btn-white nb-btn-sm">Log in</Link>
            <Link to={ROUTES.register} className="nb-btn nb-btn-red nb-btn-sm">Get started</Link>
          </div>
        )}
      </div>

      {mobileOpen && loggedIn && (
        <div className="md:hidden border-t-2 border-ink bg-white px-4 py-3 space-y-2">
          {links.map(({ to, label }) => (
            <Link
              key={to}
              to={to}
              onClick={() => setMobileOpen(false)}
              className={`block px-4 py-2.5 rounded-base border-2 border-ink text-sm font-bold ${
                location.pathname === to ? 'bg-main' : 'bg-white'
              }`}
            >
              {label}
            </Link>
          ))}
          <Link
            to={ROUTES.pricing}
            onClick={() => setMobileOpen(false)}
            className="block px-4 py-2.5 rounded-base border-2 border-ink text-sm font-bold bg-amber"
          >
            PRO — View plans
          </Link>
          <button
            onClick={() => {
              setMobileOpen(false)
              onLogout()
            }}
            className="w-full flex items-center gap-2 px-4 py-2.5 rounded-base border-2 border-ink text-sm font-bold bg-white"
          >
            <LogOut className="w-4 h-4" /> Log out
          </button>
        </div>
      )}
    </nav>
  )
}
