import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Activity, ClipboardCheck, ImageUp, ScanSearch, Stethoscope } from 'lucide-react'
import api from '../services/api'
import SeverityBadge from '../components/SeverityBadge'
import StatusBadge from '../components/StatusBadge'
import BlockchainVerification from '../components/BlockchainVerification'
import Disclaimer from '../components/Disclaimer'
import { fadeInUp, stagger } from '../animations/motionVariants'
import { ROUTES } from '../utils/constants'
import { Alert, PageHeader, PageLoader } from '../components/ui'
import {
  AiMetrics,
  Card,
  ClinicianNote,
  PriorityBadge,
  ProbabilityBars,
  ReportLetterhead,
  UncertaintyNotes,
  VisualAnalysis,
  readAi,
} from '../components/ReportParts'

export default function PatientResults() {
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchReport = async () => {
    setError('')
    try {
      const res = await api.get('/patient/my-report')
      setReport(res.data)
    } catch (err) {
      const status = err?.response?.status
      // the backend answers 400/404 when the patient has no report yet
      if (status === 404 || status === 400) {
        setReport(null)
      } else {
        setError('Failed to fetch report')
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchReport()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (report?.status !== 'PENDING') return undefined
    const interval = setInterval(fetchReport, 30000)
    return () => clearInterval(interval)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [report?.status])

  if (loading) return <PageLoader label="Loading report" />

  if (error) {
    return (
      <div className="p-8 max-w-xl">
        <Alert type="error">{error}</Alert>
      </div>
    )
  }

  if (!report) {
    return (
      <div className="p-5 sm:p-8 max-w-3xl mx-auto">
        <div className="nb-card p-10 text-center">
          <span className="mx-auto w-16 h-16 rounded-base bg-main-soft border-2 border-ink flex items-center justify-center">
            <ImageUp className="w-8 h-8" />
          </span>
          <h1 className="mt-5 text-2xl">No report yet</h1>
          <p className="mt-2 text-black/65">Upload a chest X-ray from your profile to get your first AI report.</p>
          <Link to={ROUTES.patientProfile} className="nb-btn nb-btn-red mt-6">Upload X-ray</Link>
        </div>
      </div>
    )
  }

  const ai = readAi(report)
  const reviewed = !!(report.diagnosis || report.doctorNotes)

  return (
    <div className="p-5 sm:p-8 max-w-6xl mx-auto">
      <motion.div variants={stagger} initial="initial" animate="animate" className="space-y-6">
        <motion.div variants={fadeInUp}>
          <PageHeader kicker="My report" title="Your latest X-ray report" subtitle="AI screening result and your doctor’s review of your most recent scan." />
        </motion.div>

        <motion.div variants={fadeInUp} className="nb-card overflow-hidden">
          <ReportLetterhead reportId={report.reportId} date={report.uploadedAt} />
          <div className="px-6 py-4 flex flex-wrap items-center gap-2 bg-paper">
            <StatusBadge status={report.status} />
            <SeverityBadge severity={report.severity} />
            <PriorityBadge priority={ai.priority} />
            {report.doctorName && (
              <span className="nb-badge bg-mint-soft normal-case tracking-normal">
                <Stethoscope className="w-3.5 h-3.5" /> {report.doctorName}
              </span>
            )}
          </div>
        </motion.div>

        {/* Doctor's review first: it is what matters most to the patient */}
        <motion.div variants={fadeInUp}>
          <Card title="Doctor’s review" icon={ClipboardCheck} tone={reviewed ? 'bg-mint' : 'bg-white'}>
            {reviewed ? (
              <div className="grid md:grid-cols-2 gap-5">
                <div>
                  <p className="nb-label">Diagnosis</p>
                  <p className="text-lg font-black">{report.diagnosis || '—'}</p>
                </div>
                <div>
                  <p className="nb-label">Notes</p>
                  <p className="text-sm leading-relaxed whitespace-pre-line">{report.doctorNotes || '—'}</p>
                </div>
              </div>
            ) : (
              <p className="text-sm font-semibold text-black/65">
                Your doctor hasn’t reviewed this scan yet. Their diagnosis and notes will appear here.
              </p>
            )}
          </Card>
        </motion.div>

        <div className="grid lg:grid-cols-[1.1fr_1fr] gap-6 items-start">
          <motion.div variants={fadeInUp}>
            <Card title="AI visual analysis" icon={ScanSearch} tone="bg-main-soft">
              <VisualAnalysis images={ai.images} />
            </Card>
          </motion.div>

          <motion.div variants={fadeInUp} className="space-y-6">
            <Card title="AI findings" icon={Activity} tone="bg-amber-soft">
              <div className="space-y-5">
                <ProbabilityBars probabilities={ai.probabilities} />
                <AiMetrics ai={ai} />
                <UncertaintyNotes ai={ai} />
                <ClinicianNote text={ai.clinicianNote} title="AI interpretation" />
              </div>
            </Card>
          </motion.div>
        </div>

        <Disclaimer />

        {report.transactionHash && (
          <motion.section variants={fadeInUp}>
            <BlockchainVerification
              transactionHash={report.transactionHash}
              blockchainNetwork={report.blockchainNetwork}
              blockchainTimestamp={report.blockchainTimestamp}
              onVerify={() => api.get('/patient/verify-report').then((r) => r.data)}
            />
          </motion.section>
        )}
      </motion.div>
    </div>
  )
}
