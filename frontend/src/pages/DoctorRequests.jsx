import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ChevronRight, ImageUp, RefreshCw, Search } from 'lucide-react'
import { errorMessage, getDoctorQueue, uploadDoctorXray } from '../services/api'
import SeverityBadge from '../components/SeverityBadge'
import StatusBadge from '../components/StatusBadge'
import XrayUploadModal from '../components/XrayUploadModal'
import { PriorityBadge, formatDateTime } from '../components/ReportParts'
import { fadeInUp, stagger } from '../animations/motionVariants'
import { Alert, PageHeader, PageLoader, Spinner } from '../components/ui'

const STRIPE = {
  CRITICAL: 'bg-cross',
  HIGH: 'bg-cross-soft',
  MEDIUM: 'bg-amber',
  LOW: 'bg-mint',
}

function PatientRow({ patient, onOpen, onUpload }) {
  const report = patient.report
  const priority = String(report?.priority || '').toUpperCase()

  return (
    <motion.li variants={fadeInUp} className="nb-card flex overflow-hidden">
      <span className={`w-3 shrink-0 border-r-2 border-ink ${report ? STRIPE[priority] || 'bg-white' : 'bg-paper'}`} aria-hidden="true" />
      <div className="flex-1 min-w-0 flex flex-col md:flex-row md:items-center gap-4 p-4">
        <div className="flex items-center gap-3 min-w-0 md:w-64">
          <span className="w-11 h-11 shrink-0 rounded-full bg-main-soft border-2 border-ink flex items-center justify-center font-black">
            {(patient.fullName || '?').trim().charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="font-black truncate">{patient.fullName || patient.name}</p>
            <p className="text-xs font-semibold text-black/60">
              {[patient.age != null && `${patient.age} y`, patient.gender, patient.bloodGroup].filter(Boolean).join(' · ')}
              {patient.reportCount > 1 && ` · ${patient.reportCount} scans`}
            </p>
          </div>
        </div>

        <div className="flex-1 flex flex-wrap items-center gap-2">
          {report ? (
            <>
              <PriorityBadge priority={priority} />
              <SeverityBadge severity={report.severity} showLabel={false} />
              <StatusBadge status={report.status} showLabel={false} />
              {(report.detectedDiseases || []).map((d) => (
                <span key={d} className="nb-badge bg-white normal-case tracking-normal">{d}</span>
              ))}
            </>
          ) : (
            <span className="nb-badge bg-paper">No X-ray yet</span>
          )}
        </div>

        <div className="flex items-center gap-2 md:justify-end">
          {report && <span className="hidden xl:block text-xs font-semibold text-black/55 mr-2">{formatDateTime(report.uploadedAt)}</span>}
          <button type="button" onClick={() => onUpload(patient)} className="nb-btn nb-btn-white nb-btn-sm" title={report ? 'Upload a follow-up X-ray' : 'Upload X-ray'}>
            <ImageUp className="w-3.5 h-3.5" /> {report ? 'New scan' : 'Upload X-ray'}
          </button>
          <button type="button" onClick={() => onOpen(patient.id)} className="nb-btn nb-btn-sm">
            Open case <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </motion.li>
  )
}

const FILTERS = [
  ['all', 'All'],
  ['todo', 'Needs review'],
  ['urgent', 'High / critical'],
  ['noxray', 'No X-ray'],
]

export default function DoctorRequests() {
  const navigate = useNavigate()
  const [patients, setPatients] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [uploadingPatient, setUploadingPatient] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [toast, setToast] = useState(null)
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')

  const showToast = (type, message) => {
    setToast({ type, message })
    window.clearTimeout(showToast._t)
    showToast._t = window.setTimeout(() => setToast(null), 4000)
  }

  const loadPatients = async () => {
    setError('')
    try {
      setPatients(await getDoctorQueue())
    } catch (err) {
      setError(errorMessage(err, 'Failed to load patients. Please try again.'))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    loadPatients()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleXrayUpload = async (file) => {
    if (!uploadingPatient || !file) return
    setUploading(true)
    try {
      await uploadDoctorXray(uploadingPatient.id, file)
      showToast('success', `X-ray analysed for ${uploadingPatient.fullName}. Report saved.`)
      setUploadingPatient(null)
      await loadPatients()
    } catch (err) {
      showToast('error', errorMessage(err, 'Failed to upload X-ray. Please try again.'))
    } finally {
      setUploading(false)
    }
  }

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return patients.filter((p) => {
      if (q && !(p.fullName || '').toLowerCase().includes(q)) return false
      const pr = String(p.report?.priority || '').toUpperCase()
      if (filter === 'todo') return p.report && p.report.status !== 'REVIEWED'
      if (filter === 'urgent') return pr === 'HIGH' || pr === 'CRITICAL'
      if (filter === 'noxray') return !p.report
      return true
    })
  }, [patients, filter, query])

  return (
    <div className="p-5 sm:p-8 max-w-6xl mx-auto">
      {toast && (
        <div className="fixed inset-x-0 top-20 z-[60] flex justify-center pointer-events-none px-4">
          <Alert type={toast.type} className="pointer-events-auto max-w-md">{toast.message}</Alert>
        </div>
      )}

      <motion.div variants={stagger} initial="initial" animate="animate" className="space-y-6">
        <motion.div variants={fadeInUp}>
          <PageHeader
            kicker="Triage queue"
            title="My patients"
            subtitle="Sorted by AI priority — most urgent first. Patients without an X-ray are listed last."
            right={
              <button
                type="button"
                onClick={() => { setRefreshing(true); loadPatients() }}
                className="nb-btn nb-btn-white nb-btn-sm"
                disabled={refreshing}
              >
                {refreshing ? <Spinner className="w-3.5 h-3.5" /> : <RefreshCw className="w-3.5 h-3.5" />} Refresh
              </button>
            }
          />
        </motion.div>

        <motion.div variants={fadeInUp} className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="flex flex-wrap gap-2">
            {FILTERS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                aria-pressed={filter === key}
                className={`px-3 py-1.5 rounded-base border-2 border-ink text-xs font-bold transition-all ${
                  filter === key ? 'bg-ink text-white' : 'bg-white hover:bg-paper'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="relative md:ml-auto md:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search patient"
              className="nb-input pl-9 py-2"
              aria-label="Search patients by name"
            />
          </label>
        </motion.div>

        {loading ? (
          <PageLoader label="Loading patients" />
        ) : error ? (
          <Alert type="error">{error}</Alert>
        ) : patients.length === 0 ? (
          <div className="nb-card p-10 text-center">
            <h2 className="text-xl">No patients yet</h2>
            <p className="mt-2 text-sm text-black/65">Patients appear here once they choose you as their doctor.</p>
          </div>
        ) : visible.length === 0 ? (
          <div className="nb-card-flat p-8 text-center text-sm font-semibold text-black/60">No patients match this filter.</div>
        ) : (
          <motion.ul variants={stagger} initial="initial" animate="animate" className="space-y-3">
            {visible.map((p) => (
              <PatientRow
                key={p.id}
                patient={p}
                onOpen={(id) => navigate(`/doctor/report/${id}`)}
                onUpload={setUploadingPatient}
              />
            ))}
          </motion.ul>
        )}
      </motion.div>

      <XrayUploadModal
        open={!!uploadingPatient}
        onClose={() => (uploading ? null : setUploadingPatient(null))}
        onUpload={handleXrayUpload}
        patient={uploadingPatient}
        loading={uploading}
      />
    </div>
  )
}
