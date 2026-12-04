import { Link } from 'react-router-dom'
import { ROUTES } from '../utils/constants'
import NavbarProButton from './NavbarProButton'
import { Logo } from './ui'

/** Header for the public pages (landing, product, pricing). */
export default function PublicHeader() {
  const role = localStorage.getItem('token') ? localStorage.getItem('role') : null
  const dashboard = role === 'DOCTOR' ? ROUTES.doctorDashboard : ROUTES.patientDashboard

  return (
    <header className="sticky top-0 z-50 bg-white border-b-2 border-ink">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Logo size={34} />
        <nav className="hidden md:flex items-center gap-6 text-sm font-bold">
          <Link to="/product" className="hover:underline underline-offset-4 decoration-2">Product</Link>
          <Link to="/product#ai-analysis" className="hover:underline underline-offset-4 decoration-2">AI model</Link>
          <Link to={ROUTES.pricing} className="hover:underline underline-offset-4 decoration-2">Pricing</Link>
        </nav>
        <div className="flex items-center gap-3">
          <NavbarProButton className="hidden sm:inline-flex" />
          {role ? (
            <Link to={dashboard} className="nb-btn nb-btn-sm">Open dashboard</Link>
          ) : (
            <>
              <Link to={ROUTES.login} className="nb-btn nb-btn-white nb-btn-sm">Log in</Link>
              <Link to={ROUTES.register} className="nb-btn nb-btn-red nb-btn-sm">Get started</Link>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
