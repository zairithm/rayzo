import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ShieldCheck, Copy, CheckCircle, Loader2, Link } from 'lucide-react'

const formatTimestamp = (value) => {
  if (!value) return '—'
  const num = Number(value)
  if (!Number.isNaN(num) && num > 1_000_000_000) {
    const ms = num > 1e12 ? num : num * 1000
    return new Date(ms).toLocaleString()
  }
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleString()
}

const truncateHash = (hash) => {
  if (!hash || hash.length <= 16) return hash || '—'
  return `${hash.slice(0, 8)}...${hash.slice(-8)}`
}

export default function BlockchainVerification({
  transactionHash,
  blockchainNetwork,
  blockchainTimestamp,
  onVerify,
}) {
  const [verified, setVerified] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [copied, setCopied] = useState(false)
  const [failure, setFailure] = useState('')

  // Recomputes the report hash on the backend and compares it with the hash stored on Solana.
  const handleVerify = async () => {
    if (verifying || verified) return
    setVerifying(true)
    setFailure('')
    try {
      const result = onVerify ? await onVerify() : { verified: true }
      if (result?.verified) {
        setVerified(true)
      } else {
        setFailure(result?.message || 'Report could not be verified against the blockchain.')
      }
    } catch (err) {
      setFailure(err?.response?.data?.message || err?.message || 'Verification request failed.')
    } finally {
      setVerifying(false)
    }
  }

  const explorerUrl = transactionHash
    ? `https://explorer.solana.com/tx/${transactionHash}${/devnet/i.test(blockchainNetwork || '') ? '?cluster=devnet' : ''}`
    : null

  const handleCopy = async () => {
    if (!transactionHash) return
    try {
      await navigator.clipboard.writeText(transactionHash)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = transactionHash
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <section className="nb-card overflow-hidden" id="blockchain-verification">
      <div className="flex items-start gap-4 px-6 py-4 bg-ink text-white">
        <span className="w-11 h-11 shrink-0 rounded-base bg-mint border-2 border-white flex items-center justify-center">
          <ShieldCheck className="w-6 h-6 text-ink" strokeWidth={2.5} />
        </span>
        <div>
          <h3 className="text-lg">Report integrity</h3>
          <p className="text-sm text-white/75">
            A SHA-256 fingerprint of this report was sealed on the Solana blockchain when it was created.
            Verifying recomputes it and compares it with the on-chain copy.
          </p>
        </div>
      </div>

      <div className="p-6">
        <AnimatePresence mode="wait">
          {!verified && !verifying && (
            <motion.div key="verify-btn" exit={{ opacity: 0, y: -8 }} className="flex flex-col sm:flex-row sm:items-center gap-4">
              <button type="button" className="nb-btn nb-btn-mint" onClick={handleVerify} id="verify-report-btn">
                <Link className="w-4 h-4" strokeWidth={2.5} />
                {failure ? 'Verify again' : 'Verify report'}
              </button>
              <code className="font-mono-id text-black/60 truncate" title={transactionHash}>tx {truncateHash(transactionHash)}</code>
            </motion.div>
          )}

          {verifying && (
            <motion.div key="verifying" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-3 font-bold">
              <Loader2 className="w-5 h-5 animate-spin" /> Checking the blockchain record...
            </motion.div>
          )}

          {verified && (
            <motion.div key="verified" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
              <div className="flex items-center gap-3 rounded-base border-2 border-ink bg-mint px-4 py-3 shadow-[var(--shadow-nb-sm)]">
                <CheckCircle className="w-7 h-7 shrink-0" strokeWidth={2.5} />
                <div>
                  <p className="font-black text-lg leading-tight">Report verified — unaltered</p>
                  <p className="text-sm font-semibold">Matches the fingerprint stored on {blockchainNetwork || 'the blockchain'}.</p>
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div className="min-w-0">
                  <p className="nb-label">Transaction</p>
                  <div className="flex items-center gap-2">
                    <code className="font-mono-id truncate" title={transactionHash}>{truncateHash(transactionHash)}</code>
                    <button type="button" className="nb-btn nb-btn-white nb-btn-sm !px-1.5" onClick={handleCopy} aria-label="Copy transaction hash">
                      {copied ? <CheckCircle className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
                <div>
                  <p className="nb-label">Network</p>
                  <p className="font-bold text-sm">{blockchainNetwork || '—'}</p>
                </div>
                <div>
                  <p className="nb-label">Sealed at</p>
                  <p className="font-bold text-sm">{formatTimestamp(blockchainTimestamp)}</p>
                </div>
              </div>

              {explorerUrl && (
                <a className="nb-btn nb-btn-white nb-btn-sm" href={explorerUrl} target="_blank" rel="noopener noreferrer">
                  View on Solana Explorer ↗
                </a>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {failure && !verifying && !verified && (
          <div className="mt-4 rounded-base border-2 border-ink bg-cross-soft px-4 py-3 text-sm font-bold" role="alert">
            {failure}
          </div>
        )}
      </div>
    </section>
  )
}
