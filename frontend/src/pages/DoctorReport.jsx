import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Activity, ArrowLeft, ClipboardPen, FileSignature, ImageUp, Lock, Printer, Save, ScanSearch, X } from 'lucide-react'
import {
  errorMessage,
  getDoctorPatientDetails,
  getDoctorPatientReports,
  getDoctorReport,
  getDoctorReportImage,
  signDoctorReport,
  updateDoctorReport,
  uploadDoctorXray,
  verifyDoctorReport,
} from '../services/api'
import SeverityBadge from '../components/SeverityBadge'
import StatusBadge from '../components/StatusBadge'
import BlockchainVerification from '../components/BlockchainVerification'
import Disclaimer from '../components/Disclaimer'
import ReportHistory from '../components/ReportHistory'
import PrintableReport from '../components/PrintableReport'
import XrayUploadModal from '../components/XrayUploadModal'
import { fadeInUp, stagger } from '../animations/motionVariants'
import { Alert, Field, PageLoader, Spinner } from '../components/ui'
import {
  AiMetrics,
  Card,
  ClinicianNote,
  PriorityBadge,
  ProbabilityBars,
  ReportLetterhead,
  SignatureBlock,
  UncertaintyNotes,
  VisualAnalysis,
  readAi,
} from '../components/ReportParts'

function SignDialog({ open, onCancel, onConfirm, busy, diagnosis }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="sign-title"
        >
          <motion.div initial={{ y: 20 }} animate={{ y: 0 }} className="nb-card w-full max-w-lg overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3 border-b-2 border-ink bg-mint">
              <h2 id="sign-title" className="text-lg flex items-center gap-2"><FileSignature className="w-5 h-5" /> Sign and finalize?</h2>
              <button type="button" onClick={onCancel} className="nb-btn nb-btn-white nb-btn-sm !px-1.5" aria-label="Cancel" disabled={busy}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-sm">
              <p>Your name, licence number, the time, the diagnosis and the notes will be hashed and sealed on the blockchain.</p>
              <p className="font-bold">After signing, the report is locked and cannot be edited.</p>
              <div className="rounded-base border-2 border-ink bg-paper px-3 py-2">
                <p className="nb-label">Diagnosis</p>
                <p className="font-black">{diagnosis}</p>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={onCancel} className="nb-btn nb-btn-white" disabled={busy}>Cancel</button>
                <button type="button" onClick={onConfirm} className="nb-btn nb-btn-ink" disabled={busy}>
                  {busy ? <><Spinner className="w-4 h-4 !border-white !border-t-transparent" /> Sealing…</> : <><FileSignature className="w-4 h-4" /> Sign &amp; finalize</>}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export default function DoctorReport() {
  const { patientId } = useParams()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()

  const [patient, setPatient] = useState(null)
  const [reports, setReports] = useState(null)
  const [report, setReport] = useState(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [signing, setSigning] = useState(false)
  const [confirmSign, setConfirmSign] = useState(false)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [toast, setToast] = useState(null)

  const [diagnosis, setDiagnosis] = useState('')
  const [doctorNotes, setDoctorNotes] = useState('')

  const selectedId = params.get('report') || reports?.[0]?.reportId

  const showToast = (type, message) => {
    setToast({ type, message })
    window.clearTimeout(showToast._t)
    showToast._t = window.setTimeout(() => setToast(null), 4500)
  }

  const loadPatient = useCallback(async () => {
    setError('')
    const [p, r] = await Promise.allSettled([getDoctorPatientDetails(patientId), getDoctorPatientReports(patientId)])
    if (p.status === 'rejected') {
      setError(p.reason?.response?.status === 403 ? errorMessage(p.reason) : 'Unable to load this patient.')
      setReports([])
      return
    }
    setPatient(p.value)
    setReports(r.status === 'fulfilled' ? r.value : [])
  }, [patientId])

  useEffect(() => {
    loadPatient()
  }, [loadPatient])

  const loadReport = useCallback(async (id) => {
    const r = await getDoctorReport(id)
    setReport(r)
    setDiagnosis(r.diagnosis || '')
    setDoctorNotes(r.doctorNotes || '')
    return r
  }, [])

  useEffect(() => {
    if (!selectedId) {
      setReport(null)
      return
    }
    loadReport(selectedId).catch((err) => showToast('error', errorMessage(err, 'Failed to load the report.')))
  }, [selectedId, loadReport])

  const loadImage = useCallback(() => getDoctorReportImage(selectedId), [selectedId])

  const refreshList = async () => {
    try {
      setReports(await getDoctorPatientReports(patientId))
    } catch {
      /* keep the old list */
    }
  }

  const handleSave = async (event) => {
    event.preventDefault()
    if (!report?.reportId) return
    setSaving(true)
    try {
      await updateDoctorReport(report.reportId, { diagnosis, doctorNotes })
      showToast('success', 'Draft saved.')
      await Promise.all([loadReport(report.reportId), refreshList()])
    } catch (err) {
      showToast('error', errorMessage(err, 'Failed to save the draft.'))
    } finally {
      setSaving(false)
    }
  }

  const handleSign = async () => {
    setSigning(true)
    try {
      const signed = await signDoctorReport(report.reportId, { diagnosis, doctorNotes })
      setReport(signed)
      setConfirmSign(false)
      showToast('success', signed.signoffAnchorStatus === 'PENDING'
        ? 'Report signed. The blockchain seal is queued and will be retried automatically.'
        : 'Report signed and sealed on the blockchain.')
      refreshList()
    } catch (err) {
      setConfirmSign(false)
      showToast('error', errorMessage(err, 'Signing failed.'))
    } finally {
      setSigning(false)
    }
  }

  const handleUpload = async (file) => {
    setUploading(true)
    try {
      const res = await uploadDoctorXray(patientId, file)
      setUploadOpen(false)
      showToast('success', 'New X-ray analysed. Report saved.')
      await refreshList()
      if (res?.reportId) setParams({ report: res.reportId })
    } catch (err) {
      showToast('error', errorMessage(err, 'Failed to upload the X-ray.'))
    } finally {
      setUploading(false)
    }
  }

  const back = (
    <button type="button" onClick={() => navigate('/doctor/requests')} className="nb-btn nb-btn-white nb-btn-sm">
      <ArrowLeft className="w-4 h-4" /> Back to patients
    </button>
  )

  if (reports === null) return <PageLoader label="Loading case" />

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
  const locked = !!report?.signed

  return (
    <div className="p-5 sm:p-8 max-w-7xl mx-auto">
      {toast && (
        <div className="fixed inset-x-0 top-20 z-[80] flex justify-center pointer-events-none px-4">
          <Alert type={toast.type} className="pointer-events-auto max-w-md">{toast.message}</Alert>
        </div>
      )}

      <motion.div variants={stagger} initial="initial" animate="animate" className="space-y-6">
        <motion.div variants={fadeInUp} className="flex flex-wrap items-center justify-between gap-3">
          {back}
          <div className="flex flex-wrap gap-2">
            {hasReport && (
              <button type="button" onClick={() => window.print()} className="nb-btn nb-btn-white nb-btn-sm">
                <Printer className="w-4 h-4" /> Print / PDF
              </button>
            )}
            <button type="button" onClick={() => setUploadOpen(true)} className="nb-btn nb-btn-red nb-btn-sm">
              <ImageUp className="w-4 h-4" /> {hasReport ? 'Upload follow-up X-ray' : 'Upload X-ray'}
            </button>
          </div>
        </motion.div>

        {/* Report sheet header + patient band */}
        <motion.section variants={fadeInUp} className="nb-card overflow-hidden">
          <ReportLetterhead reportId={report?.reportId} date={report?.uploadedAt} dateLabel="Generated" />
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

        {reports.length > 0 && (
          <motion.div variants={fadeInUp}>
            <ReportHistory reports={reports} selectedId={report?.reportId} onSelect={(id) => setParams({ report: id })} />
          </motion.div>
        )}

        {hasReport ? (
          <>
            <div className="grid xl:grid-cols-[1.1fr_1fr] gap-6 items-start">
              <motion.div variants={fadeInUp}>
                <Card title="Imaging" icon={ScanSearch} tone="bg-main-soft">
                  <VisualAnalysis
                    key={report.reportId}
                    images={ai.images}
                    viewer={report.hasImage || ai.heatmap ? {
                      loadImage: report.hasImage ? loadImage : null,
                      heatmap: ai.heatmap,
                      heatmapLabel: ai.heatmapLabel,
                      aspect: { w: report.imageWidth, h: report.imageHeight },
                    } : null}
                  />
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

                <Card
                  title="Doctor assessment"
                  icon={locked ? Lock : ClipboardPen}
                  tone={locked ? 'bg-mint' : 'bg-white'}
                  right={locked ? <span className="nb-badge bg-white">Locked</span> : null}
                >
                  {locked ? (
                    <div className="space-y-4">
                      <div>
                        <p className="nb-label">Diagnosis / impression</p>
                        <p className="font-black text-lg">{report.diagnosis}</p>
                      </div>
                      <div>
                        <p className="nb-label">Notes &amp; follow-up</p>
                        <p className="text-sm whitespace-pre-line">{report.doctorNotes || '—'}</p>
                      </div>
                      <SignatureBlock report={report} />
                    </div>
                  ) : (
                    <form onSubmit={handleSave} className="space-y-4">
                      <div>
                        <label htmlFor="diagnosis" className="nb-label">Diagnosis / impression</label>
                        <textarea
                          id="diagnosis"
                          className="nb-input min-h-[84px] resize-y"
                          value={diagnosis}
                          maxLength={2000}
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
                          maxLength={5000}
                          onChange={(e) => setDoctorNotes(e.target.value)}
                          placeholder="Recommendations, follow-up imaging, medication..."
                        />
                      </div>
                      <div className="flex flex-col sm:flex-row gap-3 sm:justify-end">
                        <button type="submit" disabled={saving} className="nb-btn nb-btn-white py-3">
                          {saving ? <><Spinner className="w-4 h-4" /> Saving...</> : <><Save className="w-4 h-4" /> Save draft</>}
                        </button>
                        <button
                          type="button"
                          disabled={!diagnosis.trim() || saving}
                          onClick={() => setConfirmSign(true)}
                          className="nb-btn nb-btn-ink py-3"
                        >
                          <FileSignature className="w-4 h-4" /> Sign &amp; finalize
                        </button>
                      </div>
                      <p className="text-xs font-semibold text-black/55">
                        Drafts stay editable. Signing seals the diagnosis on the blockchain and locks the report
                        {!diagnosis.trim() && ' — add a diagnosis first'}.
                      </p>
                    </form>
                  )}
                </Card>
              </motion.div>
            </div>

            <Disclaimer />

            <motion.section variants={fadeInUp}>
              <BlockchainVerification report={report} onVerify={() => verifyDoctorReport(report.reportId)} />
            </motion.section>
          </>
        ) : (
          <motion.div variants={fadeInUp} className="nb-card p-8 text-center">
            <h2 className="text-xl">No X-ray yet</h2>
            <p className="mt-2 text-sm text-black/65">Ask the patient to upload one, or upload it for them.</p>
            <button type="button" onClick={() => setUploadOpen(true)} className="nb-btn nb-btn-red mt-5">
              <ImageUp className="w-4 h-4" /> Upload X-ray
            </button>
          </motion.div>
        )}
      </motion.div>

      <SignDialog
        open={confirmSign}
        busy={signing}
        diagnosis={diagnosis}
        onCancel={() => !signing && setConfirmSign(false)}
        onConfirm={handleSign}
      />
      <XrayUploadModal
        open={uploadOpen}
        onClose={() => (uploading ? null : setUploadOpen(false))}
        onUpload={handleUpload}
        patient={patient}
        loading={uploading}
      />
      {hasReport && (
        <PrintableReport
          report={report}
          ai={ai}
          lang="en"
          patientName={patient?.fullName}
          images={{ gradcam: ai.images.find((i) => i.key === 'gradcam')?.src }}
        />
      )}
    </div>
  )
}
