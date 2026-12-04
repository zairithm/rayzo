import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BadgeCheck, CheckCircle, Clock, ShieldCheck, ShieldX, XCircle } from 'lucide-react'
import { errorMessage, publicVerify } from '../services/api'
import PublicHeader from '../components/PublicHeader'
import Footer from '../components/Footer'
import { explorerUrl, formatTimestamp, truncateHash } from '../components/BlockchainVerification'
import { formatDateTime } from '../components/ReportParts'
import { Alert, EcgLine } from '../components/ui'

function Row({ ok, pending, title, text }) {
  const bg = pending ? 'bg-amber-soft' : ok ? 'bg-mint-soft' : ok === false ? 'bg-cross-soft' : 'bg-paper'
  const Icon = pending ? Clock : ok ? CheckCircle : XCircle
  return (
    <div className={`flex items-start gap-3 rounded-base border-2 border-ink px-4 py-3 ${bg}`}>
      <Icon className="w-6 h-6 shrink-0" strokeWidth={2.5} />
      <div>
        <p className="font-black">{title}</p>
        {text && <p className="text-sm font-semibold text-black/70">{text}</p>}
      </div>
    </div>
  )
}

/** Public page opened from the QR code on a printed report. Shows integrity only — no medical data. */
export default function VerifyReport() {
  const { reportId } = useParams()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    publicVerify(reportId)
      .then(setData)
      .catch((err) => setError(err?.response?.status === 404 ? 'No report with this ID exists.' : errorMessage(err)))
  }, [reportId])

  const queued = (s) => s === 'PENDING'
  const reportQueued = data && !data.verified && queued(data.anchorStatus)
  const signoffQueued = data && data.signed && !data.signoffVerified && queued(data.signoffAnchorStatus)
  const tampered = data && ((!data.verified && !reportQueued) || data.imageIntact === false || (data.signed && !data.signoffVerified && !signoffQueued))
  const allGood = data && data.verified && data.imageIntact !== false && (!data.signed || data.signoffVerified)
  const heading = !data && !error ? 'Checking…' : error ? 'Not found' : allGood ? 'Authentic and unaltered' : tampered ? 'Could not be fully verified' : 'Sealing in progress'

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader />
      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-12">
        <div className="nb-card overflow-hidden">
          <div className={`flex items-center gap-4 px-6 py-5 border-b-2 border-ink ${!data ? 'bg-white' : allGood ? 'bg-mint' : tampered ? 'bg-cross-soft' : 'bg-amber-soft'}`}>
            {tampered ? <ShieldX className="w-10 h-10" strokeWidth={2.2} /> : <ShieldCheck className="w-10 h-10" strokeWidth={2.2} />}
            <div>
              <p className="nb-kicker">Rayzo report verification</p>
              <h1 className="text-2xl font-black leading-tight">
                {heading}
              </h1>
            </div>
          </div>

          <div className="p-6 space-y-4">
            {!data && !error && <EcgLine height={36} />}
            {error && <Alert type="error">{error}</Alert>}
            {data && (
              <>
                <div className="grid sm:grid-cols-2 gap-4 text-sm">
                  <div><p className="nb-label">Report ID</p><p className="font-mono-id break-all">{data.reportId}</p></div>
                  <div><p className="nb-label">Issued</p><p className="font-bold">{formatDateTime(data.issuedAt)}</p></div>
                </div>
                <Row
                  ok={data.verified}
                  pending={reportQueued}
                  title={data.verified ? 'AI report matches the blockchain record' : reportQueued ? 'Blockchain seal is queued' : 'AI report does not match the blockchain record'}
                  text={reportQueued ? 'The report was saved while the blockchain was unreachable. It is sealed automatically as soon as the network responds.' : data.message}
                />
                {data.imageIntact != null && (
                  <Row ok={data.imageIntact} title={data.imageIntact ? 'Original X-ray image is unchanged' : 'Original X-ray image was changed'} />
                )}
                {data.signed ? (
                  <Row
                    ok={!!data.signoffVerified}
                    pending={signoffQueued}
                    title={data.signoffVerified || signoffQueued ? `Signed by Dr. ${String(data.signedByName || '').replace(/^dr\.?\s*/i, '')}${signoffQueued ? ' — seal queued' : ''}` : 'Doctor’s signature could not be verified'}
                    text={`Signed ${formatDateTime(data.signedAt)}`}
                  />
                ) : (
                  <Row ok={null} title="Not signed by a doctor yet" text="The AI screening has not been reviewed and signed." />
                )}

                <div className="rounded-base border-2 border-ink bg-paper p-4 text-sm space-y-2">
                  <p><span className="nb-label inline">Network</span> <b>{data.blockchainNetwork || '—'}</b> · sealed {formatTimestamp(data.blockchainTimestamp)}</p>
                  <p className="break-all"><span className="nb-label inline">On-chain hash</span> <code className="font-mono-id">{data.onChainHash || '—'}</code></p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {explorerUrl(data.transactionHash, data.blockchainNetwork) && (
                      <a className="nb-btn nb-btn-white nb-btn-sm" href={explorerUrl(data.transactionHash, data.blockchainNetwork)} target="_blank" rel="noopener noreferrer">
                        Report tx {truncateHash(data.transactionHash)} ↗
                      </a>
                    )}
                    {explorerUrl(data.signoffTransactionHash, data.blockchainNetwork) && (
                      <a className="nb-btn nb-btn-white nb-btn-sm" href={explorerUrl(data.signoffTransactionHash, data.blockchainNetwork)} target="_blank" rel="noopener noreferrer">
                        <BadgeCheck className="w-3.5 h-3.5" /> Sign-off tx ↗
                      </a>
                    )}
                  </div>
                </div>
                <p className="text-xs font-semibold text-black/55">
                  This page shows only whether the report is authentic. Findings and patient details are visible only to the patient and their doctor.
                </p>
              </>
            )}
            <Link to="/" className="nb-btn nb-btn-white nb-btn-sm">What is Rayzo?</Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}
