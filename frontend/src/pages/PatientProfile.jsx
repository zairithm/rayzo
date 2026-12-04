import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowRight, BadgeCheck, Building2, ImageUp, Stethoscope, UserMinus, X } from 'lucide-react'
import { errorMessage, getDoctors, getMyProfile, removeDoctor as removeDoctorRequest, selectDoctor as selectDoctorRequest, uploadPatientXray } from '../services/api'
import { fadeInUp, stagger } from '../animations/motionVariants'
import { ROUTES } from '../utils/constants'
import { Alert, Field, PageHeader, PageLoader, Spinner } from '../components/ui'

const errorText = errorMessage

export default function PatientProfile() {
  const [profile, setProfile] = useState(null)
  const [doctors, setDoctors] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [showDoctors, setShowDoctors] = useState(false)
  const [selectingDoctor, setSelectingDoctor] = useState(null)
  const [removingDoctor, setRemovingDoctor] = useState(false)

  const [selectedFile, setSelectedFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState(null)
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [uploadSuccess, setUploadSuccess] = useState(null)
  const fileInputRef = useRef(null)

  const fetchProfile = async () => {
    setError('')
    try {
      setProfile(await getMyProfile())
    } catch (err) {
      setError(errorText(err, 'Failed to load profile'))
      setProfile(null)
    } finally {
      setLoading(false)
    }
  }

  const loadDoctors = async () => {
    try {
      setDoctors((await getDoctors()) || [])
    } catch (err) {
      setError(errorText(err, 'Failed to load doctors'))
      setDoctors([])
    }
  }

  const openDoctorPicker = async () => {
    setShowDoctors(true)
    await loadDoctors()
  }

  const selectDoctor = async (doctorId) => {
    setSelectingDoctor(doctorId)
    setError('')
    setSuccess('')
    try {
      await selectDoctorRequest(doctorId)
      await fetchProfile()
      setShowDoctors(false)
      setSuccess('Doctor assigned. You can upload your X-ray now.')
    } catch (err) {
      setError(errorText(err, 'Failed to select doctor'))
    } finally {
      setSelectingDoctor(null)
    }
  }

  const removeDoctor = async () => {
    setRemovingDoctor(true)
    setError('')
    setSuccess('')
    try {
      await removeDoctorRequest()
      await fetchProfile()
      setSuccess('Doctor removed.')
    } catch (err) {
      setError(errorText(err, 'Failed to remove doctor'))
    } finally {
      setRemovingDoctor(false)
    }
  }

  const pickFile = (file) => {
    setUploadError('')
    setUploadSuccess(null)
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    if (!file) {
      setSelectedFile(null)
      setPreviewUrl(null)
      return
    }
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setUploadError('Please choose a JPEG or PNG chest X-ray image.')
      setSelectedFile(null)
      setPreviewUrl(null)
      return
    }
    setSelectedFile(file)
    setPreviewUrl(URL.createObjectURL(file))
  }

  const handleUpload = async (e) => {
    e.preventDefault()
    if (!selectedFile || !profile?.doctorId) return

    setUploading(true)
    setUploadError('')
    setUploadSuccess(null)

    try {
      const res = await uploadPatientXray(selectedFile)
      pickFile(null) // clears the selection (and any old message) first
      if (fileInputRef.current) fileInputRef.current.value = ''
      setSuccess('')
      setUploadSuccess(res || {})
      fetchProfile()
    } catch (err) {
      setUploadError(errorText(err, 'Failed to upload X-ray'))
    } finally {
      setUploading(false)
    }
  }

  useEffect(() => {
    fetchProfile()
    loadDoctors()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => () => previewUrl && URL.revokeObjectURL(previewUrl), [previewUrl])

  if (loading) return <PageLoader label="Loading profile" />

  if (error && !profile) {
    return (
      <div className="p-8 max-w-xl">
        <Alert type="error" action={<button onClick={fetchProfile} className="nb-btn nb-btn-white nb-btn-sm">Retry</button>}>
          {error}
        </Alert>
      </div>
    )
  }

  const p = profile || {}
  const hasDoctor = !!p.doctorId
  const myDoctor = doctors.find((d) => d.id === p.doctorId)

  return (
    <div className="p-5 sm:p-8 max-w-6xl mx-auto">
      <motion.div variants={stagger} initial="initial" animate="animate" className="space-y-6">
        <motion.div variants={fadeInUp}>
          <PageHeader kicker="Patient record" title="Profile & X-ray upload" subtitle="Your details, your doctor, and your scan." />
        </motion.div>

        {error && <Alert type="error">{error}</Alert>}
        {success && <Alert type="success">{success}</Alert>}

        <div className="grid lg:grid-cols-[1fr_1.25fr] gap-6 items-start">
          {/* Patient chart */}
          <motion.section variants={fadeInUp} className="nb-card overflow-hidden">
            <div className="flex items-center gap-4 px-6 py-5 bg-main-soft border-b-2 border-ink">
              <span className="w-14 h-14 rounded-full bg-white border-2 border-ink flex items-center justify-center text-xl font-black">
                {(p.fullName || '?').trim().charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0">
                <h2 className="text-xl truncate">{p.fullName || '—'}</h2>
                <p className="font-mono-id truncate">{p.email}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-5 p-6">
              <Field label="Age" value={p.age} />
              <Field label="Gender" value={p.gender} />
              <Field label="Phone" value={p.phone} />
              <Field label="Role" value={p.role} />
              <Field label="Doctor" value={hasDoctor ? (p.doctorName || 'Assigned') : 'Not assigned'} />
              <Field label="Scans" value={p.reportCount ?? 0} />
            </div>
            {p.bloodGroup && (
              <div className="mx-6 mb-6 flex items-center justify-between rounded-base border-2 border-ink bg-cross-soft px-4 py-2">
                <span className="nb-kicker">Blood group</span>
                <span className="text-2xl font-black">{p.bloodGroup}</span>
              </div>
            )}
          </motion.section>

          <div className="space-y-6">
            {/* Doctor */}
            <motion.section variants={fadeInUp} className="nb-card p-6">
              <div className="flex items-center justify-between gap-3">
                <span className="nb-kicker"><Stethoscope className="w-4 h-4" /> Assigned doctor</span>
                {hasDoctor && (
                  <button type="button" onClick={removeDoctor} disabled={removingDoctor} className="nb-btn nb-btn-white nb-btn-sm">
                    {removingDoctor ? <Spinner className="w-3 h-3" /> : <UserMinus className="w-3.5 h-3.5" />} Remove
                  </button>
                )}
              </div>
              {hasDoctor ? (
                <div className="mt-4 flex items-center gap-4">
                  <span className="w-12 h-12 rounded-base bg-mint border-2 border-ink flex items-center justify-center">
                    <Stethoscope className="w-6 h-6" strokeWidth={2.5} />
                  </span>
                  <div className="min-w-0">
                    <p className="font-black text-lg truncate">{myDoctor?.fullName || p.doctorName || 'Your doctor'}</p>
                    <p className="text-sm text-black/65 truncate">
                      {[myDoctor?.specialization, myDoctor?.hospitalName].filter(Boolean).join(' · ') || `ID ${p.doctorId}`}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="mt-4">
                  <p className="text-sm text-black/70">Choose the doctor who will review your X-ray. Uploading is enabled after that.</p>
                  <button type="button" onClick={openDoctorPicker} className="nb-btn mt-4">
                    <Stethoscope className="w-4 h-4" /> Choose doctor
                  </button>
                </div>
              )}
            </motion.section>

            {/* Upload */}
            <motion.form variants={fadeInUp} onSubmit={handleUpload} className={`nb-card p-6 ${hasDoctor ? '' : 'opacity-60'}`}>
              <span className="nb-kicker"><ImageUp className="w-4 h-4" /> Upload chest X-ray</span>

              {uploadError && <Alert type="error" className="mt-4">{uploadError}</Alert>}
              {uploadSuccess && (
                <Alert
                  type="success"
                  className="mt-4"
                  action={<Link to={`${ROUTES.patientResults}${uploadSuccess.reportId ? `?report=${uploadSuccess.reportId}` : ''}`} className="nb-btn nb-btn-white nb-btn-sm">View report <ArrowRight className="w-3 h-3" /></Link>}
                >
                  X-ray analysed and report saved{uploadSuccess.anchorStatus === 'PENDING' ? ' (blockchain seal queued)' : ''}.
                </Alert>
              )}

              <label
                htmlFor="xray-file"
                onDragOver={(e) => { e.preventDefault(); if (hasDoctor) setDragging(true) }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setDragging(false)
                  if (hasDoctor) pickFile(e.dataTransfer.files?.[0])
                }}
                className={`mt-4 flex items-center gap-4 rounded-base border-2 border-dashed border-ink p-4 transition-colors ${
                  hasDoctor ? 'cursor-pointer hover:bg-main-soft/40' : 'cursor-not-allowed'
                } ${dragging ? 'bg-main-soft' : 'bg-paper'}`}
              >
                <span className="w-24 h-24 shrink-0 bg-ink rounded-base border-2 border-ink overflow-hidden flex items-center justify-center">
                  {previewUrl ? (
                    <img src={previewUrl} alt="Selected X-ray preview" className="w-full h-full object-cover grayscale" />
                  ) : (
                    <ImageUp className="w-8 h-8 text-white/70" />
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block font-black">{selectedFile ? selectedFile.name : 'Drop an X-ray here or click to browse'}</span>
                  <span className="block text-xs text-black/60 mt-1">
                    {selectedFile ? `${(selectedFile.size / 1024).toFixed(0)} KB · ready to analyse` : 'JPEG or PNG, frontal chest view. Follow-up scans are added to your history.'}
                  </span>
                </span>
                <input
                  id="xray-file"
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png"
                  onChange={(e) => pickFile(e.target.files?.[0] || null)}
                  disabled={!hasDoctor}
                  className="sr-only"
                />
              </label>

              <button type="submit" disabled={!selectedFile || uploading || !hasDoctor} className="nb-btn nb-btn-red w-full mt-5 py-3">
                {uploading ? <><Spinner /> Analysing X-ray...</> : 'Analyse X-ray'}
              </button>
              {uploading && (
                <p className="mt-2 text-xs text-center font-semibold text-black/60">
                  Running the AI model and sealing the report on the blockchain — this can take a little while.
                </p>
              )}
            </motion.form>
          </div>
        </div>
      </motion.div>

      {/* Doctor picker */}
      <AnimatePresence>
        {showDoctors && (
          <motion.div
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60] p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowDoctors(false)}
          >
            <motion.div
              initial={{ y: 16, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 16, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="nb-card w-full max-w-lg max-h-[80vh] flex flex-col overflow-hidden"
              role="dialog"
              aria-modal="true"
              aria-label="Choose a doctor"
            >
              <div className="flex items-center justify-between px-6 py-4 bg-mint border-b-2 border-ink">
                <h2 className="text-xl">Choose a doctor</h2>
                <button type="button" onClick={() => setShowDoctors(false)} className="nb-btn nb-btn-white nb-btn-sm !px-1.5" aria-label="Close">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-3 overflow-y-auto">
                {doctors.map((doc) => (
                  <div key={doc.id} className="flex items-center gap-4 p-4 rounded-base border-2 border-ink bg-white">
                    <span className="w-11 h-11 shrink-0 rounded-full bg-mint-soft border-2 border-ink flex items-center justify-center">
                      <Stethoscope className="w-5 h-5" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-black truncate flex items-center gap-1.5">{doc.fullName || 'Doctor'} <BadgeCheck className="w-4 h-4 shrink-0" aria-label="Licence verified" /></p>
                      <p className="text-xs text-black/65">{doc.specialization} · {doc.experience} yrs</p>
                      <p className="text-xs text-black/65 flex items-center gap-1 truncate"><Building2 className="w-3 h-3" /> {doc.hospitalName}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => selectDoctor(doc.id)}
                      disabled={selectingDoctor === doc.id}
                      className="nb-btn nb-btn-mint nb-btn-sm shrink-0"
                    >
                      {selectingDoctor === doc.id ? 'Selecting...' : 'Select'}
                    </button>
                  </div>
                ))}
                {doctors.length === 0 && <p className="text-sm font-semibold text-black/60">No verified doctors are available yet.</p>}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
