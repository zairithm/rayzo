import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { BadgeCheck, Ban, Clock, FileText, Link2, RefreshCw, Search, ShieldCheck, Stethoscope, Users } from 'lucide-react'
import {
  approveDoctor,
  errorMessage,
  getAdminDoctors,
  getAdminStats,
  getAdminUsers,
  rejectDoctor,
  retryAnchors,
} from '../services/api'
import { fadeInUp, stagger } from '../animations/motionVariants'
import { formatDateTime } from '../components/ReportParts'
import { Alert, PageHeader, PageLoader, Spinner } from '../components/ui'

function Stat({ icon: Icon, label, value, tone = 'bg-white' }) {
  return (
    <div className={`nb-card p-4 ${tone}`}>
      <div className="flex items-center justify-between">
        <p className="nb-kicker">{label}</p>
        <Icon className="w-5 h-5" strokeWidth={2.5} />
      </div>
      <p className="mt-2 text-3xl font-black font-mono">{value ?? '–'}</p>
    </div>
  )
}

const VS_STYLE = { PENDING: 'bg-amber', APPROVED: 'bg-mint', REJECTED: 'bg-cross-soft' }

function DoctorRow({ d, onApprove, onReject, busy }) {
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')
  return (
    <li className="p-4 sm:p-5">
      <div className="flex flex-col lg:flex-row lg:items-center gap-4">
        <div className="flex items-center gap-3 min-w-0 lg:w-72">
          <span className="w-11 h-11 shrink-0 rounded-full bg-mint-soft border-2 border-ink flex items-center justify-center">
            <Stethoscope className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <p className="font-black truncate">{d.fullName}</p>
            <p className="font-mono-id truncate">{d.email}</p>
          </div>
        </div>
        <div className="flex-1 grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
          <div><p className="nb-label">Licence</p><p className="font-mono font-bold">{d.licenceNumber || '—'}</p></div>
          <div><p className="nb-label">Specialty</p><p className="font-semibold truncate">{d.specialization || '—'}</p></div>
          <div><p className="nb-label">Hospital</p><p className="font-semibold truncate">{d.hospitalName || '—'}</p></div>
          <div><p className="nb-label">Registered</p><p className="font-semibold">{formatDateTime(d.registeredAt)}</p></div>
        </div>
        <div className="flex items-center gap-2 lg:justify-end">
          <span className={`nb-badge ${VS_STYLE[d.verificationStatus]}`}>{d.verificationStatus}</span>
          {d.verificationStatus !== 'APPROVED' && (
            <button type="button" onClick={() => onApprove(d)} disabled={busy} className="nb-btn nb-btn-mint nb-btn-sm">
              <BadgeCheck className="w-3.5 h-3.5" /> Approve
            </button>
          )}
          {d.verificationStatus !== 'REJECTED' && (
            <button type="button" onClick={() => setRejecting((r) => !r)} disabled={busy} className="nb-btn nb-btn-white nb-btn-sm">
              <Ban className="w-3.5 h-3.5" /> Reject
            </button>
          )}
        </div>
      </div>
      {d.rejectionReason && d.verificationStatus === 'REJECTED' && (
        <p className="mt-2 text-xs font-semibold text-black/65">Reason: {d.rejectionReason}</p>
      )}
      {rejecting && (
        <form
          className="mt-3 flex flex-col sm:flex-row gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            onReject(d, reason)
            setRejecting(false)
          }}
        >
          <input
            className="nb-input py-2 flex-1"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason shown to the doctor, e.g. licence number not found in the registry"
            aria-label="Rejection reason"
          />
          <button type="submit" className="nb-btn nb-btn-red nb-btn-sm">Confirm reject</button>
        </form>
      )}
      <p className="mt-2 text-[11px] font-semibold text-black/50">
        Check the licence number in the national / state medical council register before approving.
        {d.patientCount > 0 && ` · ${d.patientCount} patient${d.patientCount === 1 ? '' : 's'}`}
      </p>
    </li>
  )
}

const TABS = [
  ['doctors', 'Doctor verification'],
  ['users', 'Users'],
]

export default function AdminDashboard() {
  const [stats, setStats] = useState(null)
  const [doctors, setDoctors] = useState(null)
  const [users, setUsers] = useState(null)
  const [tab, setTab] = useState('doctors')
  const [doctorFilter, setDoctorFilter] = useState('PENDING')
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState(null)
  const [error, setError] = useState('')

  const showToast = (type, message) => {
    setToast({ type, message })
    window.clearTimeout(showToast._t)
    showToast._t = window.setTimeout(() => setToast(null), 4000)
  }

  const load = async () => {
    try {
      const [s, d, u] = await Promise.all([getAdminStats(), getAdminDoctors(), getAdminUsers()])
      setStats(s)
      setDoctors(d)
      setUsers(u)
    } catch (err) {
      setError(errorMessage(err, 'Failed to load the admin data.'))
    }
  }

  useEffect(() => {
    load()
  }, [])

  const act = async (fn, okMsg) => {
    setBusy(true)
    try {
      await fn()
      showToast('success', okMsg)
      await load()
    } catch (err) {
      showToast('error', errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const visibleDoctors = useMemo(
    () => (doctors || []).filter((d) => doctorFilter === 'ALL' || d.verificationStatus === doctorFilter),
    [doctors, doctorFilter],
  )
  const visibleUsers = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (users || []).filter((u) => !q || `${u.fullName} ${u.email} ${u.role}`.toLowerCase().includes(q))
  }, [users, query])

  if (error) return <div className="p-8 max-w-xl"><Alert type="error">{error}</Alert></div>
  if (!stats) return <PageLoader label="Loading admin panel" />

  const days = Object.entries(stats.reportsByDay || {}).map(([day, count]) => ({ day: day.slice(5), count }))

  return (
    <div className="p-5 sm:p-8 max-w-7xl mx-auto">
      {toast && (
        <div className="fixed inset-x-0 top-20 z-[80] flex justify-center pointer-events-none px-4">
          <Alert type={toast.type} className="pointer-events-auto max-w-md">{toast.message}</Alert>
        </div>
      )}
      <motion.div variants={stagger} initial="initial" animate="animate" className="space-y-6">
        <motion.div variants={fadeInUp}>
          <PageHeader
            kicker="Administration"
            title="Admin panel"
            subtitle="Verify doctors’ licences, see who uses Rayzo and keep an eye on the blockchain queue."
            right={
              <button type="button" onClick={load} className="nb-btn nb-btn-white nb-btn-sm"><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>
            }
          />
        </motion.div>

        <motion.div variants={fadeInUp} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Stat icon={Clock} label="Doctors pending" value={stats.doctorsPending} tone={stats.doctorsPending ? 'bg-amber' : 'bg-white'} />
          <Stat icon={Stethoscope} label="Doctors verified" value={stats.doctorsApproved} tone="bg-mint-soft" />
          <Stat icon={Users} label="Patients" value={stats.patients} tone="bg-main-soft" />
          <Stat icon={FileText} label="Reports" value={stats.reports} />
          <Stat icon={BadgeCheck} label="Signed reports" value={stats.reportsSigned} />
          <Stat icon={Clock} label="Awaiting review" value={stats.reportsAwaitingReview} />
          <Stat icon={ShieldCheck} label="Anchored on chain" value={stats.anchored} tone="bg-mint-soft" />
          <Stat
            icon={Link2}
            label="Chain queue"
            value={`${stats.anchorPending + stats.signoffAnchorPending}${stats.anchorFailed ? ` / ${stats.anchorFailed}✕` : ''}`}
            tone={stats.anchorPending + stats.signoffAnchorPending ? 'bg-amber-soft' : 'bg-white'}
          />
        </motion.div>

        <motion.div variants={fadeInUp} className="grid lg:grid-cols-[1.6fr_1fr] gap-6">
          <section className="nb-card p-5">
            <p className="nb-label">Reports per day (last 14 days)</p>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={days} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
                  <CartesianGrid stroke="#00000018" strokeDasharray="3 3" />
                  <XAxis dataKey="day" tick={{ fontSize: 10, fontWeight: 700 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={{ border: '2px solid #000', borderRadius: 6, fontWeight: 700 }} />
                  <Bar dataKey="count" name="Reports" fill="#5294ff" stroke="#000" strokeWidth={2} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
          <section className="nb-card p-5 space-y-3">
            <p className="nb-label">Reports by AI priority</p>
            {Object.entries(stats.reportsByPriority || {}).map(([p, n]) => (
              <div key={p} className="flex items-center gap-3 text-sm">
                <span className="w-20 font-bold">{p}</span>
                <div className="flex-1 h-4 border-2 border-ink rounded-sm bg-white overflow-hidden">
                  <div
                    className={`h-full ${p === 'CRITICAL' ? 'bg-cross' : p === 'HIGH' ? 'bg-cross-soft' : p === 'MEDIUM' ? 'bg-amber' : 'bg-mint'}`}
                    style={{ width: `${stats.reports ? (n / stats.reports) * 100 : 0}%` }}
                  />
                </div>
                <span className="font-mono font-bold w-8 text-right">{n}</span>
              </div>
            ))}
            {stats.anchorPending + stats.signoffAnchorPending > 0 && (
              <button type="button" disabled={busy} onClick={() => act(retryAnchors, 'Retry queue ran.')} className="nb-btn nb-btn-amber nb-btn-sm w-full">
                {busy ? <Spinner className="w-3.5 h-3.5" /> : <RefreshCw className="w-3.5 h-3.5" />} Retry blockchain queue now
              </button>
            )}
          </section>
        </motion.div>

        <motion.div variants={fadeInUp} className="flex flex-wrap gap-2" role="tablist">
          {TABS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`px-4 py-2 rounded-base border-2 border-ink text-sm font-bold ${tab === key ? 'bg-ink text-white' : 'bg-white hover:bg-paper'}`}
            >
              {label}
              {key === 'doctors' && stats.doctorsPending > 0 && <span className="ml-2 nb-badge bg-amber !py-0">{stats.doctorsPending}</span>}
            </button>
          ))}
        </motion.div>

        {tab === 'doctors' ? (
          <motion.section variants={fadeInUp} className="nb-card overflow-hidden">
            <div className="flex flex-wrap items-center gap-2 px-5 py-3 border-b-2 border-ink bg-paper">
              {['PENDING', 'APPROVED', 'REJECTED', 'ALL'].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setDoctorFilter(f)}
                  aria-pressed={doctorFilter === f}
                  className={`px-3 py-1 rounded-base border-2 border-ink text-xs font-bold ${doctorFilter === f ? 'bg-ink text-white' : 'bg-white'}`}
                >
                  {f}
                </button>
              ))}
            </div>
            {visibleDoctors.length === 0 ? (
              <p className="p-6 text-sm font-semibold text-black/60">No doctors in this list.</p>
            ) : (
              <ul className="divide-y-2 divide-ink">
                {visibleDoctors.map((d) => (
                  <DoctorRow
                    key={d.id}
                    d={d}
                    busy={busy}
                    onApprove={(doc) => act(() => approveDoctor(doc.id), `${doc.fullName} approved.`)}
                    onReject={(doc, reason) => act(() => rejectDoctor(doc.id, reason), `${doc.fullName} rejected.`)}
                  />
                ))}
              </ul>
            )}
          </motion.section>
        ) : (
          <motion.section variants={fadeInUp} className="nb-card overflow-hidden">
            <div className="flex items-center gap-3 px-5 py-3 border-b-2 border-ink bg-paper">
              <label className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" />
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, e-mail, role" className="nb-input pl-9 py-2" aria-label="Search users" />
              </label>
              <span className="font-mono text-xs font-bold">{visibleUsers.length} users</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-white border-b-2 border-ink text-left">
                  <tr>
                    {['Name', 'E-mail', 'Role', 'Status', 'Reports', 'Joined'].map((h) => (
                      <th key={h} className="px-4 py-2 text-[11px] uppercase tracking-wider font-black">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink/20">
                  {visibleUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-paper">
                      <td className="px-4 py-2.5 font-bold">{u.fullName}</td>
                      <td className="px-4 py-2.5 font-mono-id">{u.email}</td>
                      <td className="px-4 py-2.5"><span className={`nb-badge ${u.role === 'DOCTOR' ? 'bg-mint-soft' : u.role === 'ADMIN' ? 'bg-violet-soft' : 'bg-main-soft'}`}>{u.role}</span></td>
                      <td className="px-4 py-2.5 text-xs font-bold">
                        {u.verificationStatus || (u.emailVerified ? 'Active' : 'E-mail unconfirmed')}
                      </td>
                      <td className="px-4 py-2.5 font-mono">{u.reportCount ?? '—'}</td>
                      <td className="px-4 py-2.5 text-xs">{formatDateTime(u.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.section>
        )}
      </motion.div>
    </div>
  )
}
