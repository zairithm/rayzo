import { useState } from 'react'
import { Eye, EyeOff, LogIn } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { ROUTES } from '../utils/constants'
import api from '../services/api'
import AuthShell from '../components/AuthShell'
import { Alert, Spinner } from '../components/ui'

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const res = await api.post('/auth/log-in', { email, password })
      const data = res.data

      const token = data.token
      const fullName = data.fullName ?? data.user?.fullName ?? 'User'
      const role = data.role ?? data.user?.role ?? 'PATIENT'

      localStorage.setItem('token', token)
      localStorage.setItem('fullName', fullName)
      localStorage.setItem('role', role)

      if (onLogin) {
        onLogin({ token, fullName, role })
      } else if (role === 'PATIENT') {
        navigate('/patient/dashboard', { replace: true })
      } else if (role === 'DOCTOR') {
        navigate('/doctor/dashboard', { replace: true })
      } else {
        navigate('/dashboard', { replace: true })
      }
    } catch (err) {
      const msg = err.response?.data
      setError(
        (typeof msg === 'string' && msg) || msg?.message ||
          (err.response ? 'Invalid email or password' : 'Cannot reach the server. Please try again.'),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      tab="Sign in · Rayzo"
      title="Welcome back"
      subtitle="Log in with your registered email."
      footer={
        <>
          New here?{' '}
          <Link to={ROUTES.register} className="underline underline-offset-4 decoration-2 hover:bg-amber">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && <Alert type="error">{error}</Alert>}

        <div>
          <label htmlFor="email" className="nb-label">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="nb-input"
            autoComplete="email"
            required
          />
        </div>

        <div>
          <label htmlFor="password" className="nb-label">Password</label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="nb-input pr-12"
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((p) => !p)}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-base hover:bg-paper"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button type="submit" disabled={loading} className="nb-btn nb-btn-red w-full py-3 text-base">
          {loading ? <><Spinner /> Signing in...</> : <><LogIn className="w-5 h-5" strokeWidth={2.5} /> Sign in</>}
        </button>
      </form>
    </AuthShell>
  )
}
