import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Stethoscope, UserRound, UserPlus } from 'lucide-react'
import api from '../services/api'
import { ROUTES } from '../utils/constants'
import AuthShell from '../components/AuthShell'
import { Alert, Spinner } from '../components/ui'

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']

function Input({ label, ...props }) {
  return (
    <div>
      <label htmlFor={props.name} className="nb-label">{label}</label>
      <input id={props.name} className="nb-input" {...props} />
    </div>
  )
}

export default function Register() {
  const [role, setRole] = useState('PATIENT')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    age: '',
    gender: 'MALE',
    dob: '',
    bloodGroup: '',
    specialization: '',
    licenceNumber: '',
    hospitalName: '',
    experience: '',
    phone: '',
  })

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      let payload = {
        fullName: formData.fullName,
        email: formData.email,
        password: formData.password,
        role,
      }

      if (role === 'PATIENT') {
        payload = {
          ...payload,
          age: Number(formData.age),
          gender: formData.gender,
          dob: formData.dob,
          bloodGroup: formData.bloodGroup,
        }
      }

      if (role === 'DOCTOR') {
        payload = {
          ...payload,
          specialization: formData.specialization,
          licenceNumber: formData.licenceNumber,
          hospitalName: formData.hospitalName,
          experience: Number(formData.experience),
          phone: formData.phone,
        }
      }

      await api.post('/auth/register', payload)
      setDone(true)
    } catch (err) {
      const msg = err?.response?.data
      setError((typeof msg === 'string' && msg) || msg?.message || 'Registration failed')
    } finally {
      setLoading(false)
    }
  }

  const footer = (
    <>
      Already registered?{' '}
      <Link to={ROUTES.login} className="underline underline-offset-4 decoration-2 hover:bg-amber">Log in</Link>
    </>
  )

  if (done) {
    return (
      <AuthShell tab="Registration · complete" title="You're registered" footer={null}>
        <Alert type="success">
          Account created for <span className="font-mono-id">{formData.email}</span>. You can log in now.
        </Alert>
        <Link to={ROUTES.login} className="nb-btn nb-btn-red w-full py-3 mt-6 text-base">Go to log in</Link>
      </AuthShell>
    )
  }

  return (
    <AuthShell tab="New registration" title="Create account" subtitle="Register as a patient or a doctor." footer={footer}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <Alert type="error">{error}</Alert>}

        <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Account type">
          {[
            ['PATIENT', 'Patient', UserRound, 'bg-main'],
            ['DOCTOR', 'Doctor', Stethoscope, 'bg-mint'],
          ].map(([value, label, Icon, color]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={role === value}
              onClick={() => setRole(value)}
              className={`flex items-center justify-center gap-2 py-3 rounded-base border-2 border-ink font-bold text-sm transition-all ${
                role === value ? `${color} shadow-[var(--shadow-nb-sm)]` : 'bg-white text-black/60 hover:bg-paper'
              }`}
            >
              <Icon className="w-4 h-4" strokeWidth={2.5} /> {label}
            </button>
          ))}
        </div>

        <Input label="Full name" name="fullName" value={formData.fullName} onChange={handleChange} placeholder={role === 'DOCTOR' ? 'Dr. A. Sharma' : 'Your full name'} required />
        <Input label="Email" name="email" type="email" value={formData.email} onChange={handleChange} placeholder="you@example.com" autoComplete="email" required />
        <Input label="Password" name="password" type="password" value={formData.password} onChange={handleChange} placeholder="At least 6 characters" autoComplete="new-password" required />

        {role === 'PATIENT' && (
          <div className="pt-2 border-t-2 border-dashed border-ink/30 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Input label="Age" name="age" type="number" min="0" max="130" value={formData.age} onChange={handleChange} required />
              <div>
                <label htmlFor="gender" className="nb-label">Gender</label>
                <select id="gender" name="gender" value={formData.gender} onChange={handleChange} className="nb-input">
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input label="Date of birth" name="dob" type="date" value={formData.dob} onChange={handleChange} required />
              <div>
                <label htmlFor="bloodGroup" className="nb-label">Blood group</label>
                <select id="bloodGroup" name="bloodGroup" value={formData.bloodGroup} onChange={handleChange} className="nb-input" required>
                  <option value="" disabled>Select</option>
                  {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
            </div>
          </div>
        )}

        {role === 'DOCTOR' && (
          <div className="pt-2 border-t-2 border-dashed border-ink/30 space-y-4">
            <Input label="Specialization" name="specialization" value={formData.specialization} onChange={handleChange} placeholder="Radiology" required />
            <div className="grid grid-cols-2 gap-3">
              <Input label="Licence no." name="licenceNumber" value={formData.licenceNumber} onChange={handleChange} required />
              <Input label="Experience (yrs)" name="experience" type="number" min="0" value={formData.experience} onChange={handleChange} required />
            </div>
            <Input label="Hospital" name="hospitalName" value={formData.hospitalName} onChange={handleChange} required />
            <Input label="Phone" name="phone" type="tel" value={formData.phone} onChange={handleChange} required />
          </div>
        )}

        <button type="submit" disabled={loading} className="nb-btn nb-btn-red w-full py-3 text-base">
          {loading ? <><Spinner /> Registering...</> : <><UserPlus className="w-5 h-5" strokeWidth={2.5} /> Register</>}
        </button>
      </form>
    </AuthShell>
  )
}
