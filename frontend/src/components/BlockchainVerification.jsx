import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { CheckCircle, Clock, Copy, Link, Loader2, ShieldCheck, XCircle } from 'lucide-react'
import { errorMessage } from '../services/api'
import { toDate } from '../utils/dates'

export const formatTimestamp = (value) => {
  if (!value) return '—'
  const num = Number(value)
  if (!Number.isNaN(num) && num > 1_000_000_000) {
    const ms = num > 1e12 ? num : num * 1000
    return new Date(ms).toLocaleString()
  }
  const d = toDate(value)
  return d ? d.toLocaleString() : String(value)
}

export const truncateHash = (hash) => {
  if (!hash || hash.length <= 16) return hash || '—'
  return `${hash.slice(0, 8)}...${hash.slice(-8)}`
}

export const explorerUrl = (tx, network) =>
  tx ? `https://explorer.solana.com/tx/${tx}${/devnet/i.test(network || '') ? '?cluster=devnet' : ''}` : null

function CopyHash({ value }) {
  const [copied, setCopied] = useState(false)
  if (!value) return <span>—</span>
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      return
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <span className="flex items-center gap-2 min-w-0">
      <code className="font-mono-id truncate" title={value}>{truncateHash(value)}</code>
      <button type="button" className="nb-btn nb-btn-white nb-btn-sm !px-1.5 shrink-0" onClick={copy} aria-label="Copy">
        {copied ? <CheckCircle className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
      </button>
    </span>
  )
}

function ResultRow({ ok, title, message }) {
  return (
    <div className={`flex items-start gap-3 rounded-base border-2 border-ink px-4 py-3 ${ok ? 'bg-mint shadow-[var(--shadow-nb-sm)]' : 'bg-cross-soft'}`}>
      {ok ? <CheckCircle className="w-6 h-6 shrink-0" strokeWidth={2.5} /> : <XCircle className="w-6 h-6 shrink-0" strokeWidth={2.5} />}
      <div>
        <p className="font-black leading-tight">{title}</p>
        {message && <p className="text-sm font-semibold">{message}</p>}
      </div>
    </div>
  )
}

/**
 * Integrity panel: AI report hash (+ original image) and the doctor's sign-off, each re-hashed on
 * the backend and compared with the copy stored on Solana.
 */
export default function BlockchainVerification({ report, onVerify }) {
  const [result, setResult] = useState(null)
  const [verifying, setVerifying] = useState(false)
  const [failure, setFailure] = useState('')

  useEffect(() => {
    setResult(null)
    setFailure('')
  }, [report?.reportId, report?.signed])

  if (!report) return null
  const anchorStatus = report.anchorStatus || (report.transactionHash ? 'ANCHORED' : null)
  const queued = anchorStatus === 'PENDING'
  const notAnchored = !report.transactionHash && !queued

  const handleVerify = async () => {
    if (verifying) return
    setVerifying(true)
    setFailure('')
    try {
      setResult(await onVerify())
    } catch (err) {
      setFailure(errorMessage(err, 'Verification request failed.'))
    } finally {
      setVerifying(false)
    }
  }

  const network = report.blockchainNetwork

  return (
    <section className="nb-card overflow-hidden" id="blockchain-verification">
      <div className="flex items-start gap-4 px-6 py-4 bg-ink text-white">
        <span className="w-11 h-11 shrink-0 rounded-base bg-mint border-2 border-white flex items-center justify-center">
          <ShieldCheck className="w-6 h-6 text-ink" strokeWidth={2.5} />
        </span>
        <div>
          <h3 className="text-lg">Report integrity</h3>
          <p className="text-sm text-white/75">
            SHA-256 fingerprints of the AI report (including the original X-ray) and of the doctor’s signed
            diagnosis are sealed on the Solana blockchain. Verifying recomputes them and compares with the on-chain copies.
          </p>
        </div>
      </div>

      <div className="p-6 space-y-5">
        {queued && (
          <div className="flex items-start gap-3 rounded-base border-2 border-ink bg-amber-soft px-4 py-3 text-sm font-semibold">
            <Clock className="w-5 h-5 shrink-0" strokeWidth={2.5} />
            The blockchain was unreachable when this report was created. Sealing is queued and retried automatically.
          </div>
        )}
        {notAnchored && (
          <p className="text-sm font-semibold text-black/65">This report was created without a blockchain seal (anchoring disabled).</p>
        )}

        <div className="grid sm:grid-cols-3 gap-4">
          <div className="min-w-0">
            <p className="nb-label">Report transaction</p>
            <CopyHash value={report.transactionHash} />
          </div>
          <div>
            <p className="nb-label">Network</p>
            <p className="font-bold text-sm">{network || '—'}</p>
          </div>
          <div>
            <p className="nb-label">Sealed at</p>
            <p className="font-bold text-sm">{formatTimestamp(report.blockchainTimestamp)}</p>
          </div>
          {report.signed && (
            <>
              <div className="min-w-0">
                <p className="nb-label">Sign-off transaction</p>
                <CopyHash value={report.signoffTransactionHash} />
              </div>
              <div className="sm:col-span-2">
                <p className="nb-label">Sign-off seal</p>
                <p className="font-bold text-sm">
                  {report.signoffAnchorStatus === 'PENDING' ? 'Queued' : formatTimestamp(report.signoffBlockchainTimestamp)}
                </p>
              </div>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="nb-btn nb-btn-mint" onClick={handleVerify} disabled={verifying} id="verify-report-btn">
            {verifying ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link className="w-4 h-4" strokeWidth={2.5} />}
            {verifying ? 'Checking the blockchain…' : result ? 'Verify again' : 'Verify report'}
          </button>
          {explorerUrl(report.transactionHash, network) && (
            <a className="nb-btn nb-btn-white nb-btn-sm" href={explorerUrl(report.transactionHash, network)} target="_blank" rel="noopener noreferrer">
              Report tx on Explorer ↗
            </a>
          )}
          {explorerUrl(report.signoffTransactionHash, network) && (
            <a className="nb-btn nb-btn-white nb-btn-sm" href={explorerUrl(report.signoffTransactionHash, network)} target="_blank" rel="noopener noreferrer">
              Sign-off tx ↗
            </a>
          )}
        </div>

        <AnimatePresence>
          {result && !verifying && (
            <motion.div key="result" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
              <ResultRow
                ok={result.verified}
                title={result.verified ? 'AI report verified — unaltered' : 'AI report not verified'}
                message={result.message}
              />
              {result.imageIntact != null && (
                <ResultRow
                  ok={result.imageIntact}
                  title={result.imageIntact ? 'Original X-ray matches its fingerprint' : 'Original X-ray does NOT match its fingerprint'}
                />
              )}
              {result.signed && (
                <ResultRow
                  ok={!!result.signoffVerified}
                  title={result.signoffVerified ? `Doctor’s sign-off verified (${result.signedByName})` : 'Doctor’s sign-off not verified'}
                  message={result.signoffMessage}
                />
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {failure && !verifying && (
          <div className="rounded-base border-2 border-ink bg-cross-soft px-4 py-3 text-sm font-bold" role="alert">{failure}</div>
        )}
      </div>
    </section>
  )
}
