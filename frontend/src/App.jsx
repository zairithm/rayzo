import { Suspense, lazy, useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { SESSION_EXPIRED_EVENT, clearSession, logoutRequest } from './services/api'
import Layout from './components/Layout'
import ServerWakeBanner from './components/ServerWakeBanner'
import { PageLoader } from './components/ui'
import { ROUTES, homeFor } from './utils/constants'

// Route-level code splitting: each page is its own chunk.
const Landing = lazy(() => import('./pages/Landing'))
const Product = lazy(() => import('./pages/Product'))
const PricingPage = lazy(() => import('./pages/PricingPage'))
const Login = lazy(() => import('./pages/Login'))
const Register = lazy(() => import('./pages/Register'))
const VerifyReport = lazy(() => import('./pages/VerifyReport'))
const VerifyEmail = lazy(() => import('./pages/VerifyEmail'))
const PatientDashboard = lazy(() => import('./pages/PatientDashboard'))
const PatientProfile = lazy(() => import('./pages/PatientProfile'))
const PatientResults = lazy(() => import('./pages/PatientResults'))
const DoctorDashboard = lazy(() => import('./pages/DoctorDashboard'))
const DoctorProfile = lazy(() => import('./pages/DoctorProfile'))
const DoctorRequests = lazy(() => import('./pages/DoctorRequests'))
const DoctorReport = lazy(() => import('./pages/DoctorReport'))
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'))

function readUser() {
  const token = localStorage.getItem('token')
  const role = localStorage.getItem('role')
  const fullName = localStorage.getItem('fullName')
  return token && role ? { fullName, role } : null
}

export default function App() {
  const location = useLocation()
  const navigate = useNavigate()
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [user, setUser] = useState(readUser)

  // the API layer fires this when the refresh token is also expired / revoked
  useEffect(() => {
    const onExpired = () => {
      setUser(null)
      navigate(`${ROUTES.login}?expired=1`, { replace: true })
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired)
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired)
  }, [navigate])

  const handleLogin = (data) => {
    const loggedUser = { fullName: data.fullName, role: data.role }
    setUser(loggedUser)
    navigate(homeFor(loggedUser.role), { replace: true })
  }

  const handleLogout = async () => {
    await logoutRequest()
    clearSession()
    setUser(null)
    navigate(ROUTES.home)
  }

  const guarded = (role, page) => {
    if (!user) return <Navigate to={ROUTES.login} replace state={{ from: location.pathname }} />
    if (user.role !== role) return <Navigate to={homeFor(user.role)} replace />
    return (
      <Layout
        user={user}
        onLogout={handleLogout}
        sidebarCollapsed={sidebarCollapsed}
        onSidebarToggle={() => setSidebarCollapsed((c) => !c)}
      >
        <Suspense fallback={<PageLoader label="Loading" />}>{page}</Suspense>
      </Layout>
    )
  }

  return (
    <>
      <ServerWakeBanner />
      <Suspense fallback={<PageLoader label="Loading" />}>
        <Routes>
          <Route path={ROUTES.home} element={<Landing />} />
          <Route path={ROUTES.product} element={<Product />} />
          <Route path={ROUTES.pricing} element={<PricingPage />} />
          <Route path={ROUTES.verify} element={<VerifyReport />} />
          <Route path={ROUTES.verifyEmail} element={<VerifyEmail />} />
          <Route path={ROUTES.login} element={user ? <Navigate to={homeFor(user.role)} replace /> : <Login onLogin={handleLogin} />} />
          <Route path={ROUTES.register} element={user ? <Navigate to={homeFor(user.role)} replace /> : <Register />} />

          <Route path={ROUTES.patientDashboard} element={guarded('PATIENT', <PatientDashboard />)} />
          <Route path={ROUTES.patientProfile} element={guarded('PATIENT', <PatientProfile />)} />
          <Route path={ROUTES.patientResults} element={guarded('PATIENT', <PatientResults />)} />

          <Route path={ROUTES.doctorDashboard} element={guarded('DOCTOR', <DoctorDashboard />)} />
          <Route path={ROUTES.doctorProfile} element={guarded('DOCTOR', <DoctorProfile />)} />
          <Route path={ROUTES.doctorRequests} element={guarded('DOCTOR', <DoctorRequests />)} />
          <Route path={ROUTES.doctorReport} element={guarded('DOCTOR', <DoctorReport />)} />

          <Route path={ROUTES.admin} element={guarded('ADMIN', <AdminDashboard />)} />

          <Route path="/dashboard" element={<Navigate to={user ? homeFor(user.role) : ROUTES.login} replace />} />
          <Route path="*" element={<Navigate to={ROUTES.home} replace />} />
        </Routes>
      </Suspense>
    </>
  )
}
