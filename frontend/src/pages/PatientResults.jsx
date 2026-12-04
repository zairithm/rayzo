import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Activity, ClipboardCheck, ImageUp, Printer, ScanSearch, Stethoscope } from 'lucide-react'
import { errorMessage, getMyReport, getMyReportImage, getMyReports, verifyMyReport } from '../services/api'
import SeverityBadge from '../components/SeverityBadge'
import StatusBadge from '../components/StatusBadge'
import BlockchainVerification from '../components/BlockchainVerification'
import Disclaimer from '../components/Disclaimer'
import ReportHistory from '../components/ReportHistory'
import PrintableReport from '../components/PrintableReport'
import { fadeInUp, stagger } from '../animations/motionVariants'
import { ROUTES } from '../utils/constants'
import useLang from '../hooks/useLang'
import { Alert, PageHeader, PageLoader, Spinner } from '../components/ui'
import {
  AiMetrics,
  Card,
  ClinicianNote,
  ExplainCard,
  PriorityBadge,
  ProbabilityBars,
  ReportLetterhead,
  SignatureBlock,
  UncertaintyNotes,
  VisualAnalysis,
  readAi,
} from '../components/ReportParts'

export default function PatientResults() {
  const [params, setParams] = useSearchParams()
  const [reports, setReports] = useState(null)
  const [report, setReport] = useState(null)
  const [loadingReport, setLoadingReport] = useState(false)
  const [error, setError] = useState('')
  const [lang, setLang] = useLang()

  const selectedId = params.get('report') || reports?.[0]?.reportId

  useEffect(() => {
    getMyReports()
      .then(setReports)
      .catch((err) => {
        setReports([])
        setError(errorMessage(err, 'Failed to load your reports.'))
      })
  }, [])

  useEffect(() => {
    if (!selectedId) return
    let cancelled = false
    setLoadingReport(true)
    getMyReport(selectedId)
      .then((r) => !cancelled && setReport(r))
      .catch((err) => !cancelled && setError(errorMessage(err, 'Failed to load the report.')))
      .finally(() => !cancelled && setLoadingReport(false))
    return () => {
      cancelled = true
    }
  }, [selectedId])

  const loadImage = useCallback(() => getMyReportImage(selectedId), [selectedId])

  if (reports === null) return <PageLoader label="Loading reports" />

  if (error && !report) {
    return (
      <div className="p-8 max-w-xl">
        <Alert type="error">{error}</Alert>
      </div>
    )
  }

  if (reports.length === 0) {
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

  if (!report) return <PageLoader label="Loading report" />

  const ai = readAi(report)
  const reviewed = !!(report.diagnosis || report.doctorNotes)
  const latest = report.reportId === reports[0]?.reportId

  return (
    <div className="p-5 sm:p-8 max-w-6xl mx-auto">
      <motion.div variants={stagger} initial="initial" animate="animate" className="space-y-6">
        <motion.div variants={fadeInUp}>
          <PageHeader
            kicker="My reports"
            title={latest ? 'Your latest X-ray report' : 'Earlier X-ray report'}
            subtitle="AI screening result, a plain-language explanation and your doctor’s signed review."
            right={
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => window.print()} className="nb-btn nb-btn-white">
                  <Printer className="w-4 h-4" /> Download PDF
                </button>
                <Link to={ROUTES.patientProfile} className="nb-btn nb-btn-red">
                  <ImageUp className="w-4 h-4" /> New scan
                </Link>
              </div>
            }
          />
        </motion.div>

        <motion.div variants={fadeInUp}>
          <ReportHistory reports={reports} selectedId={report.reportId} onSelect={(id) => setParams({ report: id })} />
        </motion.div>

        <motion.div variants={fadeInUp} className="nb-card overflow-hidden relative">
          {loadingReport && <div className="absolute right-4 top-4"><Spinner /></div>}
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

        <motion.div variants={fadeInUp}>
          <ExplainCard ai={ai} report={report} lang={lang} onLangChange={setLang} />
        </motion.div>

        <motion.div variants={fadeInUp}>
          <Card title="Doctor’s review" icon={ClipboardCheck} tone={report.signed ? 'bg-mint' : 'bg-white'}>
            {report.signed || reviewed ? (
              <div className="space-y-4">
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
                {report.signed ? (
                  <SignatureBlock report={report} />
                ) : (
                  <p className="text-xs font-bold text-black/55">Draft — your doctor has not signed this yet.</p>
                )}
              </div>
            ) : (
              <p className="text-sm font-semibold text-black/65">
                Your doctor hasn’t reviewed this scan yet. Their signed diagnosis and notes will appear here.
              </p>
            )}
          </Card>
        </motion.div>

        <div className="grid lg:grid-cols-[1.1fr_1fr] gap-6 items-start">
          <motion.div variants={fadeInUp}>
            <Card title="AI visual analysis" icon={ScanSearch} tone="bg-main-soft">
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
                <ClinicianNote text={ai.clinicianNote} title="AI interpretation (for clinicians)" />
              </div>
            </Card>
          </motion.div>
        </div>

        <Disclaimer />

        <motion.section variants={fadeInUp}>
          <BlockchainVerification report={report} onVerify={() => verifyMyReport(report.reportId)} />
        </motion.section>
      </motion.div>

      <PrintableReport
        report={report}
        ai={ai}
        lang={lang}
        patientName={localStorage.getItem('fullName')}
        images={{ gradcam: ai.images.find((i) => i.key === 'gradcam')?.src }}
      />
    </div>
  )
}
