import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import QRCode from 'qrcode'
import { formatDateTime, pct } from './ReportParts'
import { T, explainReport, findingName } from '../utils/explain'

export const verifyUrl = (reportId) => `${window.location.origin}/verify/${reportId}`

/**
 * Print-only version of a report (A4). Rendered into <body> and shown only by the print stylesheet,
 * so "Download PDF" = the browser's "Save as PDF". Contains a QR code to the public verify page.
 */
export default function PrintableReport({ report, ai, patientName, lang = 'en', images }) {
  const [qr, setQr] = useState(null)
  const t = T[lang] || T.en
  const e = explainReport(ai, report, lang)

  useEffect(() => {
    if (!report?.reportId) return
    QRCode.toDataURL(verifyUrl(report.reportId), { margin: 1, width: 220, errorCorrectionLevel: 'M' })
      .then(setQr)
      .catch(() => setQr(null))
  }, [report?.reportId])

  if (!report) return null
  const probs = Object.entries(ai.probabilities || {}).sort((a, b) => b[1] - a[1])
  const film = images?.gradcam || images?.original

  return createPortal(
    <div className="print-area" lang={lang}>
      <header className="pr-head">
        <div>
          <div className="pr-brand">✚ RAYZO</div>
          <h1>{t.report}</h1>
        </div>
        <div className="pr-meta">
          <div><b>ID</b> {report.reportId}</div>
          <div><b>{t.issued}</b> {formatDateTime(report.uploadedAt)}</div>
          {patientName && <div><b>{t.patient}</b> {patientName}</div>}
        </div>
      </header>

      <section className="pr-grid">
        <div>
          <h2>{t.aiFindings}</h2>
          <table>
            <thead><tr><th>{t.finding}</th><th>{t.score}</th></tr></thead>
            <tbody>
              {probs.map(([label, v]) => (
                <tr key={label}><td>{findingName(label, lang)}</td><td>{pct(v)}</td></tr>
              ))}
            </tbody>
          </table>
          <p><b>{t.priorityLabel}:</b> {ai.priority || '—'} &nbsp; <b>{t.confidence}:</b> {ai.confidenceLevel || '—'} ({pct(ai.confidenceScore)})</p>
        </div>
        {film && <img src={film} alt="" className="pr-film" />}
      </section>

      <section>
        <h2>{e.title}</h2>
        <ul>{e.lines.map((l) => <li key={l}>{l}</li>)}</ul>
        {e.emergency && <p className="pr-alert">{e.emergency}</p>}
      </section>

      <section>
        <h2>{t.doctorReview}</h2>
        <p><b>{t.diagnosis}:</b> {report.diagnosis || '—'}</p>
        <p className="pr-notes"><b>{t.notes}:</b> {report.doctorNotes || '—'}</p>
        <p>
          <b>{t.signedBy}:</b>{' '}
          {report.signed
            ? `Dr. ${String(report.signedByName || '').replace(/^dr\.?\s*/i, '')}${report.signedByLicence ? ` (${report.signedByLicence})` : ''} — ${formatDateTime(report.signedAt)}`
            : t.notSigned}
        </p>
      </section>

      <section className="pr-verify">
        {qr && <img src={qr} alt="QR code" />}
        <div>
          <h2>{t.integrity}</h2>
          <p>{t.scanToVerify}:</p>
          <p className="pr-mono">{verifyUrl(report.reportId)}</p>
          {ai.reportHash && <p><b>{t.reportHash}:</b> <span className="pr-mono">{ai.reportHash}</span></p>}
          {report.transactionHash && <p><b>{t.tx}:</b> <span className="pr-mono">{report.transactionHash}</span></p>}
          {report.signoffHash && <p><b>Sign-off hash:</b> <span className="pr-mono">{report.signoffHash}</span></p>}
        </div>
      </section>

      <footer>{e.notDiagnosis}</footer>
    </div>,
    document.body,
  )
}
