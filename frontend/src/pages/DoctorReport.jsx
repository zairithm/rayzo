import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Activity, ArrowLeft, ClipboardPen, ScanSearch, Save } from 'lucide-react'
import {
  getDoctorPatientDetails,
  getDoctorPatientReport,
  updateDoctorReport,
  verifyDoctorReport,
} from '../services/api'
import SeverityBadge from '../components/SeverityBadge'
import StatusBadge from '../components/StatusBadge'
import BlockchainVerification from '../components/BlockchainVerification'
import Disclaimer from '../components/Disclaimer'
import { fadeInUp, stagger } from '../animations/motionVariants'
import { Alert, Field, PageLoader, Spinner } from '../components/ui'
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

export default function DoctorReport() {
  const { patientId } = useParams()
  const navigate = useNavigate()

  const [patient, setPatient] = useState(null)
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)

  const [diagnosis, setDiagnosis] = useState('')
  const [doctorNotes, setDoctorNotes] = useState('')
  const [status, setStatus] = useState('PENDING')
  const canAnalyze = diagnosis.trim().length > 0

  const showToast = (type, message) => {
    setToast({ type, message })
    window.clearTimeout(showToast._t)
    showToast._t = window.setTimeout(() => setToast(null), 3500)
  }

  const loadData = async () => {
    if (!patientId) return
    setError('')
    try {
      const [patientRes, reportRes] = await Promise.allSettled([
        getDoctorPatientDetails(patientId),
        getDoctorPatientReport(patientId),
      ])

      if (patientRes.status === 'fulfilled') setPatient(patientRes.value)

      if (reportRes.status === 'fulfilled') {
        const r = reportRes.value
        setReport(r)
        setDiagnosis(r.diagnosis || '')
        setDoctorNotes(r.doctorNotes || '')
        setStatus(r.status || 'PENDING')
      } else {
        setReport(null)
      }

      if (patientRes.status === 'rejected' && reportRes.status === 'rejected') {
        const code = patientRes.reason?.response?.status
        throw new Error(code === 403 ? 'This patient is not assigned to you.' : 'Unable to load patient or report.')
      }
    } catch (err) {
      setError(err?.message || 'Failed to load report. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patientId])

  const handleSave = async (event) => {
    event.preventDefault()
    if (!report?.reportId) return
    setSaving(true)
    try {
      await updateDoctorReport(report.reportId, { diagnosis, doctorNotes, status })
      showToast('success', 'Assessment saved.')
      await loadData()
    } catch (err) {
      const d = err?.response?.data
      showToast('error', (typeof d === 'string' && d) || d?.message || 'Failed to update report. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <PageLoader label="Loading case" />

  const back = (
    <button type="button" onClick={() => navigate('/doctor/requests')} className="nb-btn nb-btn-white nb-btn-sm">
      <ArrowLeft className="w-4 h-4" /> Back to patients
    </button>
  )

  if (error) {
    return (
      <div className="p-5 sm:p-8 max-w-xl space-y-4">
        {back}
        <Alert type="error">{error}</Alert>
      </div>
    )
  }

  const hasReport = !!report
  const ai = readAi(report)

  return (
    <div className="p-5 sm:p-8 max-w-7xl mx-auto">
      {toast && (
        <div className="fixed inset-x-0 top-20 z-[60] flex justify-center pointer-events-none px-4">
          <Alert type={toast.type} className="pointer-events-auto max-w-md">{toast.message}</Alert>
        </div>
      )}

      <motion.div variants={stagger} initial="initial" animate="animate" className="space-y-6">
        <motion.div variants={fadeInUp}>{back}</motion.div>

        {/* Report sheet header + patient band */}
        <motion.section variants={fadeInUp} className="nb-card overflow-hidden">
          <ReportLetterhead
            reportId={report?.reportId}
            date={report?.uploadedAt}
            dateLabel="Generated"
          />
          <div className="grid sm:grid-cols-[auto_1fr] border-b-2 border-ink">
            <div className="flex items-center gap-3 px-6 py-4 bg-main-soft sm:border-r-2 border-ink">
              <span className="w-12 h-12 rounded-full bg-white border-2 border-ink flex items-center justify-center font-black text-lg">
                {(patient?.fullName || '?').trim().charAt(0).toUpperCase()}
              </span>
              <div>
                <p className="nb-kicker">Patient</p>
                <p className="font-black text-lg leading-tight">{patient?.fullName || '—'}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 px-6 py-4">
              <Field label="Age" value={patient?.age} />
              <Field label="Gender" value={patient?.gender} />
              <Field label="Blood group" value={patient?.bloodGroup} />
              <Field label="Email" value={patient?.email} />
            </div>
          </div>
          {hasReport && (
            <div className="px-6 py-3 flex flex-wrap gap-2 bg-paper">
              <PriorityBadge priority={ai.priority} />
              <SeverityBadge severity={report.severity} />
              <StatusBadge status={report.status} />
              {ai.detected.map((d) => (
                <span key={d} className="nb-badge bg-cross-soft">{d}</span>
              ))}
            </div>
          )}
        </motion.section>

        {hasReport ? (
          <>
            <div className="grid xl:grid-cols-[1.1fr_1fr] gap-6 items-start">
              <motion.div variants={fadeInUp}>
                <Card title="Imaging" icon={ScanSearch} tone="bg-main-soft">
                  <VisualAnalysis images={ai.images} />
                </Card>
              </motion.div>

              <motion.div variants={fadeInUp} className="space-y-6">
                <Card title="AI findings" icon={Activity} tone="bg-amber-soft">
                  <div className="space-y-5">
                    <ProbabilityBars probabilities={ai.probabilities} />
                    <AiMetrics ai={ai} />
                    <UncertaintyNotes ai={ai} />
                    <ClinicianNote text={ai.clinicianNote} />
                  </div>
                </Card>

                <Card title="Doctor assessment" icon={ClipboardPen} tone="bg-mint">
                  <form onSubmit={handleSave} className="space-y-4">
                    <div>
                      <label htmlFor="diagnosis" className="nb-label">Diagnosis / impression</label>
                      <textarea
                        id="diagnosis"
                        className="nb-input min-h-[84px] resize-y"
                        value={diagnosis}
                        onChange={(e) => setDiagnosis(e.target.value)}
                        placeholder="e.g. Right lower lobe consolidation consistent with pneumonia."
                      />
                    </div>
                    <div>
                      <label htmlFor="notes" className="nb-label">Notes &amp; follow-up</label>
                      <textarea
                        id="notes"
                        className="nb-input min-h-[110px] resize-y"
                        value={doctorNotes}
                        onChange={(e) => setDoctorNotes(e.target.value)}
                        placeholder="Recommendations, follow-up imaging, medication..."
                      />
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-end gap-4">
                      <div className="flex-1">
                        <label htmlFor="status" className="nb-label">Status</label>
                        <select id="status" className="nb-input" value={status} onChange={(e) => setStatus(e.target.value)}>
                          <option value="PENDING">PENDING</option>
                          <option value="REVIEWED">REVIEWED</option>
                          <option value="ANALYZED" disabled={!canAnalyze}>ANALYZED</option>
                        </select>
                      </div>
                      <button type="submit" disabled={saving} className="nb-btn nb-btn-ink py-3">
                        {saving ? <><Spinner className="w-4 h-4 !border-white !border-t-transparent" /> Saving...</> : <><Save className="w-4 h-4" /> Save assessment</>}
                      </button>
                    </div>
                    {!canAnalyze && (
                      <p className="text-xs font-semibold text-black/55">Add a diagnosis to enable ANALYZED.</p>
                    )}
                  </form>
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
                  onVerify={() => verifyDoctorReport(report.reportId)}
                />
              </motion.section>
            )}
          </>
        ) : (
          <motion.div variants={fadeInUp} className="nb-card p-8 text-center">
            <h2 className="text-xl">No X-ray yet</h2>
            <p className="mt-2 text-sm text-black/65">
              Ask the patient to upload one, or upload it for them from the patients list.
            </p>
          </motion.div>
        )}
      </motion.div>
    </div>
  )
}
