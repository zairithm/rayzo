import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { Github, Linkedin } from 'lucide-react'
import PublicHeader from '../components/PublicHeader'
import Footer from '../components/Footer'
import { CrossMark, EcgLine } from '../components/ui'

const STACK = [
  ['Frontend', 'React 18, Vite, Tailwind CSS', 'bg-main-soft'],
  ['Backend', 'Spring Boot 3, Spring Security + JWT', 'bg-mint-soft'],
  ['Database', 'MongoDB Atlas', 'bg-amber-soft'],
  ['AI service', 'FastAPI, PyTorch DenseNet-121, OpenCV', 'bg-violet-soft'],
  ['Audit layer', 'Solana (Anchor program) — SHA-256 report hashes', 'bg-cross-soft'],
]

const WORKFLOW = [
  'Patient picks a doctor and uploads a chest X-ray (or the doctor uploads it)',
  'AI service scores Atelectasis, Effusion, Pneumonia and No Finding',
  'Confidence, triage score and priority are computed; heatmaps are drawn',
  'Backend hashes the report and anchors the hash on Solana before saving',
  'Doctor reviews the case, adds diagnosis and notes; patient sees both',
]

const AI_STEPS = [
  ['Pre-processing', 'Grayscale, resize to 224×224, normalise'],
  ['Classifier', 'DenseNet-121, 4 sigmoid outputs (multi-label)'],
  ['Confidence', '0.7 × max probability + 0.3 × margin to runner-up'],
  ['Triage', 'Weighted score → LOW / MEDIUM / HIGH'],
  ['Explainability', 'Grad-CAM, lung segmentation, rib-edge overlays'],
  ['Clinician note', 'Short radiology-style note from an LLM (template fallback)'],
]

const TEAM = [
  { name: 'Aviral Vishwakarma', role: 'Frontend & backend integration', img: '/images/team1.webp', github: 'https://github.com/aviralVishwakarma', linkedin: 'https://www.linkedin.com/in/aviralvishwakarma/', tone: 'bg-main' },
  { name: 'Sahil Chaturvedi', role: 'Backend engineer', img: '/images/team2.webp', tone: 'bg-mint' },
  { name: 'Avatansh Mishra', role: 'ML engineer', img: null, tone: 'bg-amber' },
  { name: 'MO Zaid', role: 'ML & blockchain engineer', img: '/images/team4.webp', tone: 'bg-cross' },
]

function SectionTitle({ kicker, children }) {
  return (
    <>
      <span className="nb-kicker"><span className="w-2.5 h-2.5 bg-cross border-2 border-ink" /> {kicker}</span>
      <h2 className="mt-2 text-4xl font-black">{children}</h2>
    </>
  )
}

export default function Product() {
  const { hash } = useLocation()

  // links like /product#ai-analysis: scroll to the section once the page has rendered
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' })
  }, [hash])

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader />

      <section className="max-w-6xl mx-auto px-6 pt-16 pb-12 text-center">
        <span className="nb-badge bg-white text-xs py-1">Product overview</span>
        <h1 className="mt-4 text-5xl font-black">How Rayzo works</h1>
        <p className="mt-5 text-lg text-black/70 max-w-3xl mx-auto">
          An AI-assisted chest X-ray screening platform with role-based access for patients and doctors,
          and a blockchain audit layer that makes every report tamper-evident.
        </p>
      </section>

      <nav className="sticky top-16 z-40 bg-white border-y-2 border-ink">
        <div className="max-w-6xl mx-auto px-6 py-3 flex flex-wrap justify-center gap-2 text-sm font-bold">
          {[['#how-it-works', 'How it works'], ['#ai-analysis', 'AI analysis'], ['#reports', 'Reports'], ['#about', 'Team']].map(([href, label]) => (
            <a key={href} href={href} className="px-3 py-1 rounded-base border-2 border-transparent hover:border-ink hover:bg-paper">{label}</a>
          ))}
        </div>
      </nav>

      <section id="how-it-works" className="max-w-6xl mx-auto px-6 py-20 scroll-mt-32 grid md:grid-cols-2 gap-10">
        <div>
          <SectionTitle kicker="Architecture">Technology</SectionTitle>
          <div className="mt-8 space-y-3">
            {STACK.map(([k, v, tone]) => (
              <div key={k} className={`flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 px-4 py-3 rounded-base border-2 border-ink ${tone}`}>
                <span className="nb-kicker sm:w-28 shrink-0">{k}</span>
                <span className="text-sm font-bold">{v}</span>
              </div>
            ))}
          </div>
        </div>
        <div>
          <SectionTitle kicker="Flow">Workflow</SectionTitle>
          <ol className="mt-8 space-y-3">
            {WORKFLOW.map((step, i) => (
              <li key={step} className="nb-card-flat flex items-start gap-3 p-3">
                <span className="w-7 h-7 shrink-0 rounded-full bg-ink text-white flex items-center justify-center text-xs font-black">{i + 1}</span>
                <span className="text-sm font-semibold pt-1">{step}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="ai-analysis" className="bg-amber border-y-2 border-ink scroll-mt-32">
        <div className="max-w-6xl mx-auto px-6 py-20">
          <SectionTitle kicker="The model">AI analysis</SectionTitle>
          <p className="mt-4 max-w-3xl font-semibold">
            A DenseNet-121 network fine-tuned on chest X-rays returns an independent probability for each finding,
            so more than one condition can be flagged on the same image.
          </p>
          <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {AI_STEPS.map(([title, text]) => (
              <div key={title} className="nb-card p-5">
                <h3 className="text-base">{title}</h3>
                <p className="mt-1 text-sm text-black/70">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="reports" className="max-w-6xl mx-auto px-6 py-20 scroll-mt-32 grid lg:grid-cols-2 gap-12 items-center">
        <div>
          <SectionTitle kicker="Output">Structured reports</SectionTitle>
          <ul className="mt-6 space-y-2.5 text-sm font-semibold">
            {['Per-finding probabilities and detected findings', 'Severity: NORMAL · MILD · MODERATE · SEVERE', 'Confidence level and uncertainty flag', 'Grad-CAM and anatomical overlays', 'Doctor diagnosis and notes', 'Blockchain transaction and one-click verification'].map((t) => (
              <li key={t} className="flex gap-3"><span className="mt-1 w-3 h-3 bg-main border-2 border-ink shrink-0" />{t}</li>
            ))}
          </ul>
        </div>
        {/* Illustrative mini report */}
        <div className="nb-card overflow-hidden rotate-1">
          <div className="flex items-center gap-3 px-5 py-3 border-b-2 border-ink">
            <CrossMark size={30} />
            <div>
              <p className="font-black leading-tight">Radiology Report</p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-black/55">Sample layout</p>
            </div>
            <span className="ml-auto nb-badge bg-amber">Priority MEDIUM</span>
          </div>
          <div className="p-5 space-y-3">
            {[['Effusion', 0.62, 'bg-amber'], ['Atelectasis', 0.31, 'bg-amber-soft'], ['Pneumonia', 0.12, 'bg-mint'], ['No Finding', 0.08, 'bg-mint']].map(([l, v, c]) => (
              <div key={l}>
                <div className="flex justify-between text-sm font-bold"><span>{l}</span><span className="font-mono">{(v * 100).toFixed(0)}%</span></div>
                <div className="mt-1 h-3.5 border-2 border-ink rounded-sm bg-white overflow-hidden"><div className={`h-full ${c} border-r-2 border-ink`} style={{ width: `${v * 100}%` }} /></div>
              </div>
            ))}
            <div className="mt-2 rounded-base border-2 border-ink bg-mint px-3 py-2 text-xs font-bold">✓ Verified on Solana Devnet</div>
          </div>
        </div>
      </section>

      <div className="bg-ink border-y-2 border-ink"><EcgLine color="#05e17a" height={40} /></div>

      <section id="about" className="max-w-7xl mx-auto px-6 py-20 scroll-mt-32">
        <div className="text-center"><SectionTitle kicker="Bit Builders">Meet the team</SectionTitle></div>
        <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {TEAM.map((m) => (
            <div key={m.name} className="nb-card overflow-hidden text-center">
              <div className={`h-16 border-b-2 border-ink ${m.tone}`} />
              <div className="-mt-12 px-5 pb-6">
                {m.img ? (
                  <img src={m.img} alt={m.name} loading="lazy" className="mx-auto w-24 h-24 rounded-full object-cover border-2 border-ink bg-white" />
                ) : (
                  <span className="mx-auto w-24 h-24 rounded-full border-2 border-ink bg-white flex items-center justify-center text-3xl font-black">
                    {m.name.split(' ').map((w) => w[0]).join('').slice(0, 2)}
                  </span>
                )}
                <h3 className="mt-4 text-lg">{m.name}</h3>
                <p className="text-sm font-semibold text-black/60">{m.role}</p>
                {(m.github || m.linkedin) && (
                  <div className="mt-4 flex justify-center gap-2">
                    {m.github && <a href={m.github} target="_blank" rel="noopener noreferrer" className="nb-btn nb-btn-white nb-btn-sm !px-2" aria-label={`${m.name} on GitHub`}><Github className="w-4 h-4" /></a>}
                    {m.linkedin && <a href={m.linkedin} target="_blank" rel="noopener noreferrer" className="nb-btn nb-btn-white nb-btn-sm !px-2" aria-label={`${m.name} on LinkedIn`}><Linkedin className="w-4 h-4" /></a>}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <Footer />
    </div>
  )
}
