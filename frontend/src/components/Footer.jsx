import { Link } from 'react-router-dom'
import { EcgLine, Logo } from './ui'
import { DISCLAIMER_TEXT } from '../utils/constants'

const COLUMNS = [
  {
    title: 'Product',
    links: [
      ['/product#how-it-works', 'How it works'],
      ['/product#ai-analysis', 'AI analysis'],
      ['/product#reports', 'Reports'],
      ['/product#about', 'Team'],
    ],
  },
  {
    title: 'Access',
    links: [
      ['/register', 'Register'],
      ['/login', 'Log in'],
      ['/pricing', 'Pricing'],
    ],
  },
  {
    title: 'Platform',
    links: [
      ['/product', 'Overview'],
      ['/product#how-it-works', 'Technology stack'],
      ['/product#ai-analysis', 'Model details'],
    ],
  },
]

export default function Footer() {
  return (
    <footer className="mt-24 bg-white border-t-2 border-ink">
      <div className="bg-ink">
        <EcgLine color="#05e17a" height={34} />
      </div>
      <div className="max-w-7xl mx-auto px-6 py-12 grid md:grid-cols-4 gap-10 text-sm">
        <div>
          <Logo />
          <p className="mt-4 text-black/70">
            AI-assisted chest X-ray screening with doctor review and a blockchain audit trail.
          </p>
        </div>
        {COLUMNS.map((col) => (
          <div key={col.title}>
            <h4 className="nb-kicker mb-3">{col.title}</h4>
            <ul className="space-y-2 font-semibold">
              {col.links.map(([to, label]) => (
                <li key={label}>
                  <Link to={to} className="hover:underline underline-offset-4 decoration-2">{label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t-2 border-ink px-6 py-4 text-xs font-semibold text-center bg-paper">
        © 2026 Rayzo · Academic prototype · {DISCLAIMER_TEXT}
      </div>
    </footer>
  )
}
