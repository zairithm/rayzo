import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Check, FileText, ScanLine, Stethoscope } from 'lucide-react'
import { ROUTES } from '../utils/constants'
import { fadeInUp, stagger } from '../animations/motionVariants'
import { getMyLatestReport, getMyProfile } from '../services/api'
import SeverityBadge from '../components/SeverityBadge'
import StatusBadge from '../components/StatusBadge'
import { Alert, IconTile, PageHeader } from '../components/ui'

export default function PatientDashboard() {
  const fullName = localStorage.getItem('fullName') || 'Patient'
  const [profile, setProfile] = useState(null)
  const [report, setReport] = useState(null)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let cancelled = false
    Promise.allSettled([getMyProfile(), getMyLatestReport()]).then(([p, r]) => {
      if (cancelled) return
      setProfile(p.status === 'fulfilled' ? p.value : null)
      setReport(r.status === 'fulfilled' ? r.value : null)
      setLoaded(true)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const hasDoctor = !!profile?.doctorId
  const hasReport = !!report
  const reviewed = !!report?.signed

  const steps = [
    { done: hasDoctor, title: 'Choose your doctor', text: 'Pick the doctor who will review your scan.', to: ROUTES.patientProfile, cta: 'Choose doctor' },
    { done: hasReport, title: 'Upload your chest X-ray', text: 'JPEG or PNG. The AI analysis takes a few seconds.', to: ROUTES.patientProfile, cta: 'Upload X-ray' },
    { done: reviewed, title: 'Doctor review & signature', text: 'Your doctor adds a diagnosis and signs the report — the signature is sealed on the blockchain.', to: ROUTES.patientResults, cta: 'View report' },
  ]
  const current = steps.findIndex((s) => !s.done)

  return (
    <div className="p-5 sm:p-8 max-w-6xl mx-auto">
      <motion.div variants={stagger} initial="initial" animate="animate" className="space-y-8">
        <motion.div variants={fadeInUp}>
          <PageHeader kicker="Patient portal" title={`Hello, ${fullName}`} subtitle="Your chest X-ray, AI result and your doctor’s review — all in one place." />
        </motion.div>

        <div className="grid lg:grid-cols-[1.4fr_1fr] gap-6 items-start">
          {/* Care pathway */}
          <motion.section variants={fadeInUp} className="nb-card overflow-hidden">
            <div className="px-6 py-3 border-b-2 border-ink bg-main flex items-center justify-between">
              <h2 className="text-lg">Your care pathway</h2>
              <span className="font-mono text-xs font-bold">{steps.filter((s) => s.done).length}/3</span>
            </div>
            <ol className="divide-y-2 divide-ink">
              {steps.map((s, i) => (
                <li key={s.title} className={`flex items-center gap-4 px-6 py-5 ${i === current ? 'bg-amber-soft' : ''}`}>
                  <span
                    className={`w-10 h-10 shrink-0 rounded-full border-2 border-ink flex items-center justify-center font-black ${
                      s.done ? 'bg-mint' : i === current ? 'bg-amber' : 'bg-white'
                    }`}
                  >
                    {s.done ? <Check className="w-5 h-5" strokeWidth={3} /> : i + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="font-black">{s.title}</p>
                    <p className="text-sm text-black/65">{s.text}</p>
                  </div>
                  {i === current && loaded && (
                    <Link to={s.to} className="nb-btn nb-btn-sm shrink-0">
                      {s.cta} <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </li>
              ))}
            </ol>
          </motion.section>

          {/* Latest report summary */}
          <motion.section variants={fadeInUp} className="space-y-4">
            <div className="nb-card p-5">
              <div className="flex items-center gap-3">
                <IconTile icon={FileText} color="bg-violet-soft" />
                <div>
                  <p className="nb-kicker">Latest report{profile?.reportCount > 1 ? ` · ${profile.reportCount} scans` : ''}</p>
                  <p className="font-black">{hasReport ? (report.aiResult?.priority || '—') + ' priority' : 'No report yet'}</p>
                </div>
              </div>
              {hasReport ? (
                <>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <SeverityBadge severity={report.severity} />
                    <StatusBadge status={report.status} />
                  </div>
                  <Link to={ROUTES.patientResults} className="nb-btn nb-btn-white w-full mt-5">
                    Open full report <ArrowRight className="w-4 h-4" />
                  </Link>
                </>
              ) : (
                <p className="mt-3 text-sm text-black/65">Once you upload an X-ray, the AI result appears here.</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Link to={ROUTES.patientProfile} className="nb-card nb-hover p-4 flex flex-col gap-3">
                <IconTile icon={ScanLine} color="bg-main" size="w-10 h-10" />
                <span className="font-black text-sm">Profile &amp; upload</span>
              </Link>
              <Link to={ROUTES.patientProfile} className="nb-card nb-hover p-4 flex flex-col gap-3">
                <IconTile icon={Stethoscope} color="bg-mint" size="w-10 h-10" />
                <span className="font-black text-sm">{hasDoctor ? 'My doctor' : 'Choose doctor'}</span>
              </Link>
            </div>

            {loaded && !hasDoctor && (
              <Alert type="warning">Choose a doctor in your profile first — uploads are enabled after that.</Alert>
            )}
          </motion.section>
        </div>
      </motion.div>
    </div>
  )
}
