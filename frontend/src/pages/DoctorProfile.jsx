import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { BadgeCheck, Stethoscope } from 'lucide-react'
import { errorMessage, getMyProfile } from '../services/api'
import { fadeInUp, stagger } from '../animations/motionVariants'
import { Alert, Field, PageHeader, PageLoader } from '../components/ui'

export default function DoctorProfile() {
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      setProfile(await getMyProfile())
    } catch (err) {
      setError(errorMessage(err, 'Failed to load profile'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  if (loading) return <PageLoader label="Loading profile" />

  if (error) {
    return (
      <div className="p-8 max-w-xl">
        <Alert type="error" action={<button onClick={load} className="nb-btn nb-btn-white nb-btn-sm">Retry</button>}>{error}</Alert>
      </div>
    )
  }

  const p = profile || {}
  const name = /^dr\.?\s/i.test(p.fullName || '') ? p.fullName : `Dr. ${p.fullName || ''}`

  return (
    <div className="p-5 sm:p-8 max-w-4xl mx-auto">
      <motion.div variants={stagger} initial="initial" animate="animate" className="space-y-6">
        <motion.div variants={fadeInUp}>
          <PageHeader kicker="Clinician" title="Doctor profile" subtitle="Your professional details, as shown to patients choosing a doctor." />
        </motion.div>

        {/* ID-badge style card */}
        <motion.section variants={fadeInUp} className="nb-card overflow-hidden max-w-2xl">
          <div className="h-3 bg-cross border-b-2 border-ink" />
          <div className="flex flex-col sm:flex-row gap-6 p-6">
            <div className="flex flex-col items-center gap-3">
              <span className="w-24 h-24 rounded-base bg-mint border-2 border-ink flex items-center justify-center shadow-[var(--shadow-nb-sm)]">
                <Stethoscope className="w-12 h-12" strokeWidth={2.2} />
              </span>
              {p.verificationStatus === 'APPROVED' ? (
                <span className="nb-badge bg-mint-soft"><BadgeCheck className="w-3.5 h-3.5" /> Licence verified</span>
              ) : (
                <span className={`nb-badge ${p.verificationStatus === 'REJECTED' ? 'bg-cross-soft' : 'bg-amber-soft'}`}>
                  {p.verificationStatus === 'REJECTED' ? 'Licence rejected' : 'Verification pending'}
                </span>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-2xl truncate">{name}</h2>
              <p className="font-bold text-black/70">{p.specialization || '—'}</p>
              <p className="font-mono-id mt-1 truncate">{p.email}</p>
              <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4">
                <Field label="Hospital" value={p.hospitalName} />
                <Field label="Experience" value={p.experience != null ? `${p.experience} years` : null} />
                <Field label="Licence no." value={p.licenceNumber} mono />
                <Field label="Phone" value={p.phone} />
              </div>
            </div>
          </div>
        </motion.section>
      </motion.div>
    </div>
  )
}
