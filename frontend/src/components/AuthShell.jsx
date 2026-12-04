import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ShieldCheck, ScanSearch, Stethoscope } from 'lucide-react'
import { pageTransition } from '../animations/motionVariants'
import { EcgLine, Logo } from './ui'

/** Two-column frame for login / register: a "patient chart" card next to a clinical side panel. */
export default function AuthShell({ title, subtitle, tab, children, footer }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-[1fr_1.1fr]">
      <aside className="hidden lg:flex flex-col justify-between bg-main border-r-2 border-ink p-10">
        <Logo />
        <div>
          <h2 className="text-4xl font-black leading-tight max-w-md">
            Second opinion in seconds. Final word stays with the doctor.
          </h2>
          <div className="mt-8 space-y-3 max-w-md">
            {[
              [ScanSearch, 'AI screening for 4 lung findings with heatmaps'],
              [Stethoscope, 'Doctor reviews every case, most urgent first'],
              [ShieldCheck, 'Report hash sealed on the Solana blockchain'],
            ].map(([Icon, text]) => (
              <div key={text} className="flex items-center gap-3 bg-white border-2 border-ink rounded-base px-4 py-3 shadow-[var(--shadow-nb-sm)] text-sm font-bold">
                <Icon className="w-5 h-5 shrink-0" strokeWidth={2.5} /> {text}
              </div>
            ))}
          </div>
        </div>
        <div className="bg-ink rounded-base border-2 border-ink">
          <EcgLine color="#05e17a" height={46} />
        </div>
      </aside>

      <div className="flex flex-col items-center justify-center p-4 sm:p-8">
        <div className="lg:hidden mb-8"><Logo /></div>
        <motion.div className="w-full max-w-md" variants={pageTransition} initial="initial" animate="animate">
          <div className="nb-card overflow-hidden">
            <div className="flex items-center justify-between px-6 py-3 bg-ink text-white">
              <span className="font-mono text-xs uppercase tracking-wider">{tab}</span>
              <span className="w-3 h-3 bg-cross border border-white/60" />
            </div>
            <div className="p-6 sm:p-8">
              <h1 className="text-3xl font-black">{title}</h1>
              {subtitle && <p className="mt-1 text-sm text-black/65 font-semibold">{subtitle}</p>}
              <div className="mt-6">{children}</div>
            </div>
          </div>
          {footer && <p className="mt-6 text-center text-sm font-semibold">{footer}</p>}
          <p className="mt-3 text-center text-xs text-black/50">
            <Link to="/" className="underline underline-offset-2">Back to home</Link>
          </p>
        </motion.div>
      </div>
    </div>
  )
}
