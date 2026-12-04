import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  Upload,
  ScanSearch,
  Stethoscope,
  ShieldCheck,
  Flame,
  ListOrdered,
  FileText,
  UserRound,
} from 'lucide-react'
import { ROUTES } from '../utils/constants'
import { fadeInUp, stagger } from '../animations/motionVariants'
import Footer from '../components/Footer'
import PublicHeader from '../components/PublicHeader'
import { EcgLine, IconTile } from '../components/ui'

const STEPS = [
  { icon: Upload, color: 'bg-main', title: 'Upload', text: 'Patient or doctor uploads a chest X-ray (JPEG / PNG).' },
  { icon: ScanSearch, color: 'bg-amber', title: 'AI screening', text: 'DenseNet-121 scores 4 findings and draws a Grad-CAM heatmap.' },
  { icon: Stethoscope, color: 'bg-mint', title: 'Doctor sign-off', text: 'Cases are triaged by priority; a licence-verified doctor writes and signs the diagnosis.' },
  { icon: ShieldCheck, color: 'bg-cross', title: 'Blockchain proof', text: 'The report, the original X-ray and the doctor’s signature are hashed on Solana — scan the QR to verify.' },
]

const FEATURES = [
  { icon: ScanSearch, title: '4-label screening', text: 'Atelectasis, Effusion, Pneumonia, No Finding — each with its own probability.' },
  { icon: Flame, title: 'Explainable', text: 'Grad-CAM heatmap, lung segmentation and rib-edge overlays show where the model looked.' },
  { icon: ListOrdered, title: 'Triage queue', text: 'LOW → HIGH priority from the AI scores, so urgent cases are seen first.' },
  { icon: FileText, title: 'Clinician note', text: 'A short radiology-style AI note to support — never replace — the doctor.' },
]

export default function Landing() {
  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader />

      <main className="flex-1">
        {/* HERO */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 lg:pt-20 pb-16 grid lg:grid-cols-[1.05fr_1fr] gap-14 items-center">
          <motion.div variants={stagger} initial="initial" animate="animate">
            <motion.span variants={fadeInUp} className="nb-badge bg-white text-xs py-1">
              <span className="w-2 h-2 rounded-full bg-cross animate-pulse" /> AI chest X-ray screening
            </motion.span>
            <motion.h1 variants={fadeInUp} className="mt-5 text-5xl sm:text-6xl font-black leading-[1.02]">
              Read lung X-rays{' '}
              <span className="inline-block bg-main border-2 border-ink px-2 -rotate-1 shadow-[var(--shadow-nb)]">faster</span>
              <br />
              with a doctor{' '}
              <span className="inline-block bg-mint border-2 border-ink px-2 rotate-1 shadow-[var(--shadow-nb)]">in the loop</span>
            </motion.h1>
            <motion.p variants={fadeInUp} className="mt-7 text-lg text-black/75 max-w-xl">
              Rayzo screens chest X-rays for pneumonia, effusion and atelectasis, explains what it saw,
              ranks cases by urgency for the doctor, and seals every report on the blockchain.
            </motion.p>
            <motion.div variants={fadeInUp} className="mt-9 flex flex-col sm:flex-row gap-4">
              <Link to={ROUTES.register} className="nb-btn nb-btn-red nb-btn-lg">
                Start screening <ArrowRight className="w-5 h-5" strokeWidth={2.5} />
              </Link>
              <Link to={ROUTES.login} className="nb-btn nb-btn-white nb-btn-lg">I already have an account</Link>
            </motion.div>
          </motion.div>

          {/* X-ray film card */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.15 }}
            className="relative mx-auto w-full max-w-xl"
          >
            <div className="nb-card overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2 border-b-2 border-ink bg-ink text-white">
                <span className="font-mono text-xs">PA CHEST · SAMPLE</span>
                <span className="flex gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-cross border border-white/50" />
                  <span className="w-3 h-3 rounded-full bg-amber border border-white/50" />
                  <span className="w-3 h-3 rounded-full bg-mint border border-white/50" />
                </span>
              </div>
              <div className="relative bg-ink">
                <img src="/lungs.webp" alt="Illustration of human lungs" className="w-full aspect-[3/2] object-cover opacity-95" />
                <div className="scan-line absolute inset-x-0 h-0.5 bg-mint shadow-[0_0_12px_2px_#05e17a]" />
              </div>
              <div className="grid grid-cols-3 border-t-2 border-ink text-center">
                {[
                  ['Pneumonia', '0.87', 'bg-cross'],
                  ['Effusion', '0.42', 'bg-amber'],
                  ['Atelectasis', '0.18', 'bg-mint'],
                ].map(([label, p, color], i) => (
                  <div key={label} className={`px-2 py-3 ${i < 2 ? 'border-r-2 border-ink' : ''}`}>
                    <p className="text-[11px] font-bold uppercase tracking-wider">{label}</p>
                    <div className="mt-1.5 h-3 border-2 border-ink rounded-sm bg-white overflow-hidden">
                      <div className={`h-full ${color}`} style={{ width: `${Number(p) * 100}%` }} />
                    </div>
                    <p className="mt-1 font-mono text-sm font-bold">{p}</p>
                  </div>
                ))}
              </div>
            </div>
            <span className="absolute -top-4 -right-3 nb-badge bg-amber text-xs py-1 rotate-3 shadow-[var(--shadow-nb-sm)]">
              Priority: HIGH
            </span>
            <span className="absolute -bottom-4 -left-3 nb-badge bg-mint text-xs py-1 -rotate-2 shadow-[var(--shadow-nb-sm)]">
              <ShieldCheck className="w-3.5 h-3.5" /> Hash on Solana
            </span>
          </motion.div>
        </section>

        <div className="border-y-2 border-ink bg-white">
          <EcgLine height={44} />
        </div>

        {/* HOW IT WORKS */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <span className="nb-kicker"><span className="w-2.5 h-2.5 bg-cross border-2 border-ink" /> Workflow</span>
          <h2 className="mt-2 text-4xl font-black">From scan to signed report</h2>
          <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {STEPS.map(({ icon, color, title, text }, i) => (
              <div key={title} className="nb-card p-5 relative">
                <span className="absolute top-3 right-4 font-mono text-3xl font-bold text-black/15">0{i + 1}</span>
                <IconTile icon={icon} color={color} />
                <h3 className="mt-4 text-lg">{title}</h3>
                <p className="mt-1 text-sm text-black/70">{text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* FEATURES */}
        <section className="bg-main border-y-2 border-ink">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 grid lg:grid-cols-[1fr_1.4fr] gap-12 items-start">
            <div>
              <span className="nb-kicker"><span className="w-2.5 h-2.5 bg-white border-2 border-ink" /> The model</span>
              <h2 className="mt-2 text-4xl font-black">Not a black box</h2>
              <p className="mt-4 text-black/80 max-w-md">
                Every result comes with a confidence level, an uncertainty flag and visual evidence —
                so the radiologist can agree, disagree, or ask for another scan.
              </p>
            </div>
            <div className="grid sm:grid-cols-2 gap-5">
              {FEATURES.map(({ icon: Icon, title, text }) => (
                <div key={title} className="nb-card p-5">
                  <Icon className="w-6 h-6" strokeWidth={2.5} />
                  <h3 className="mt-3 text-base">{title}</h3>
                  <p className="mt-1 text-sm text-black/70">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ROLES */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <h2 className="text-4xl font-black text-center">Built for both sides of the clinic</h2>
          <div className="mt-12 grid md:grid-cols-2 gap-8">
            <div className="nb-card overflow-hidden">
              <div className="flex items-center gap-3 px-6 py-4 bg-mint border-b-2 border-ink">
                <Stethoscope className="w-6 h-6" strokeWidth={2.5} />
                <h3 className="text-xl">For doctors</h3>
              </div>
              <ul className="p-6 space-y-3 text-sm font-semibold">
                {['Patient queue sorted by AI severity', 'Upload X-rays on a patient’s behalf', 'Heatmap over the original X-ray, with an opacity slider', 'Sign reports — the signature is sealed on chain'].map((t) => (
                  <li key={t} className="flex gap-3"><span className="mt-1 w-3 h-3 bg-mint border-2 border-ink shrink-0" />{t}</li>
                ))}
              </ul>
            </div>
            <div className="nb-card overflow-hidden">
              <div className="flex items-center gap-3 px-6 py-4 bg-main-soft border-b-2 border-ink">
                <UserRound className="w-6 h-6" strokeWidth={2.5} />
                <h3 className="text-xl">For patients</h3>
              </div>
              <ul className="p-6 space-y-3 text-sm font-semibold">
                {['Choose a verified doctor and upload your scans', 'Plain-language result in English or हिन्दी', 'Track every scan over time on a trend chart', 'Download a PDF with a QR code anyone can verify'].map((t) => (
                  <li key={t} className="flex gap-3"><span className="mt-1 w-3 h-3 bg-main border-2 border-ink shrink-0" />{t}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-16 nb-card bg-amber p-8 flex flex-col md:flex-row items-center justify-between gap-6">
            <div>
              <h3 className="text-2xl">Ready to screen your first X-ray?</h3>
              <p className="mt-1 text-sm font-semibold">Create a free account as a patient or a doctor.</p>
            </div>
            <Link to={ROUTES.register} className="nb-btn nb-btn-ink nb-btn-lg">
              Create account <ArrowRight className="w-5 h-5" />
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
