import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { AlertOctagon, ArrowRight, ClipboardList, Hourglass, ImageOff, ShieldAlert, Users } from 'lucide-react'
import { ROUTES } from '../utils/constants'
import { fadeInUp, stagger } from '../animations/motionVariants'
import { errorMessage, getDoctorQueue, getMyProfile } from '../services/api'
import { PriorityBadge } from '../components/ReportParts'
import { Alert, EcgLine, PageHeader } from '../components/ui'

function Stat({ icon: Icon, label, value, tone }) {
  return (
    <div className={`nb-card p-4 ${tone}`}>
      <div className="flex items-center justify-between">
        <p className="nb-kicker">{label}</p>
        <Icon className="w-5 h-5" strokeWidth={2.5} />
      </div>
      <p className="mt-2 text-4xl font-black font-mono">{value ?? '–'}</p>
    </div>
  )
}

export default function DoctorDashboard() {
  const navigate = useNavigate()
  const fullName = localStorage.getItem('fullName') || 'Doctor'
  const displayName = /^dr\.?\s/i.test(fullName) ? fullName : `Dr. ${fullName}`
  const [queue, setQueue] = useState(null)
  const [failed, setFailed] = useState('')
  const [profile, setProfile] = useState(null)

  useEffect(() => {
    let cancelled = false
    getMyProfile().then((p) => !cancelled && setProfile(p)).catch(() => {})
    getDoctorQueue()
      .then((q) => !cancelled && setQueue(q))
      .catch((err) => !cancelled && setFailed(errorMessage(err, 'Couldn’t load your patients.')))
    return () => {
      cancelled = true
    }
  }, [])

  const verification = profile?.verificationStatus
  if (verification && verification !== 'APPROVED') {
    return (
      <div className="p-5 sm:p-8 max-w-3xl mx-auto space-y-6">
        <PageHeader kicker="Clinician dashboard" title={`Welcome, ${displayName}`} />
        <div className="nb-card overflow-hidden">
          <div className={`flex items-center gap-3 px-6 py-4 border-b-2 border-ink ${verification === 'REJECTED' ? 'bg-cross-soft' : 'bg-amber'}`}>
            <ShieldAlert className="w-6 h-6" strokeWidth={2.5} />
            <h2 className="text-lg">{verification === 'REJECTED' ? 'Licence verification rejected' : 'Licence verification pending'}</h2>
          </div>
          <div className="p-6 space-y-3 text-sm">
            {verification === 'REJECTED' ? (
              <>
                <p className="font-semibold">An administrator could not verify your medical licence.</p>
                {profile.rejectionReason && <Alert type="error">Reason: {profile.rejectionReason}</Alert>}
                <p>Please contact the Rayzo administrator with your registration details.</p>
              </>
            ) : (
              <>
                <p className="font-semibold">
                  Thanks for registering. An administrator checks every doctor’s licence
                  (<span className="font-mono-id">{profile.licenceNumber}</span>) before patients can choose them.
                </p>
                <p className="text-black/65">You’ll get a notification as soon as it is approved.</p>
              </>
            )}
          </div>
        </div>
      </div>
    )
  }

  const withReport = (queue || []).filter((p) => p.report)
  const toReview = withReport.filter((p) => p.report.status !== 'REVIEWED')
  const urgent = withReport.filter((p) => ['HIGH', 'CRITICAL'].includes(String(p.report.priority).toUpperCase()))
  const noXray = (queue || []).filter((p) => !p.report)
  const next = toReview.slice(0, 4)

  return (
    <div className="p-5 sm:p-8 max-w-6xl mx-auto">
      <motion.div variants={stagger} initial="initial" animate="animate" className="space-y-8">
        <motion.div variants={fadeInUp}>
          <PageHeader
            kicker="Clinician dashboard"
            title={`Good to see you, ${displayName}`}
            subtitle="Your patients’ X-rays, ranked by AI priority. Review the urgent ones first."
            right={
              <Link to={ROUTES.doctorRequests} className="nb-btn nb-btn-red">
                Open triage queue <ArrowRight className="w-4 h-4" />
              </Link>
            }
          />
        </motion.div>

        <motion.div variants={fadeInUp} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Stat icon={Users} label="Patients" value={queue?.length} tone="bg-white" />
          <Stat icon={Hourglass} label="To review" value={queue && toReview.length} tone="bg-amber-soft" />
          <Stat icon={AlertOctagon} label="High / critical" value={queue && urgent.length} tone="bg-cross-soft" />
          <Stat icon={ImageOff} label="No X-ray yet" value={queue && noXray.length} tone="bg-main-soft" />
        </motion.div>

        <motion.section variants={fadeInUp} className="nb-card overflow-hidden">
          <div className="flex items-center justify-between px-6 py-3 bg-ink text-white">
            <h2 className="text-lg flex items-center gap-2"><ClipboardList className="w-5 h-5" /> Next up</h2>
            <span className="font-mono text-xs">{toReview.length} waiting</span>
          </div>
          {failed ? (
            <p className="p-6 text-sm font-semibold">{failed}</p>
          ) : !queue ? (
            <div className="p-6"><EcgLine height={32} /></div>
          ) : next.length === 0 ? (
            <p className="p-6 text-sm font-semibold text-black/65">All caught up — no reports are waiting for your review.</p>
          ) : (
            <ul className="divide-y-2 divide-ink">
              {next.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => navigate(`/doctor/report/${p.id}`)}
                    className="w-full flex items-center gap-4 px-6 py-4 text-left hover:bg-paper transition-colors"
                  >
                    <span className="w-10 h-10 shrink-0 rounded-full bg-main-soft border-2 border-ink flex items-center justify-center font-black">
                      {(p.fullName || '?').charAt(0).toUpperCase()}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block font-black truncate">{p.fullName}</span>
                      <span className="block text-xs text-black/60 truncate">
                        {(p.report.detectedDiseases || []).join(', ') || 'No finding above threshold'}
                      </span>
                    </span>
                    <PriorityBadge priority={p.report.priority} />
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </motion.section>
      </motion.div>
    </div>
  )
}
