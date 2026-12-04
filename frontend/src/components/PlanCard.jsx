import { Link } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import FeatureList from './FeatureList'
import { ROUTES } from '../utils/constants'

export default function PlanCard({
  name,
  price,
  priceSuffix = '',
  description,
  features = [],
  buttonText = 'Get Started',
  isPopular = false,
  accentColor = 'bg-main',
}) {
  return (
    <div className={`relative nb-card flex flex-col overflow-hidden ${isPopular ? 'md:-translate-y-3 shadow-[var(--shadow-nb-lg)]' : ''}`}>
      {isPopular && (
        <span className="absolute top-3 right-3 nb-badge bg-amber rotate-2">
          <Sparkles className="w-3.5 h-3.5" /> Most popular
        </span>
      )}
      <div className={`px-6 pt-6 pb-5 border-b-2 border-ink ${accentColor}`}>
        <h3 className="text-xl">{name}</h3>
        <div className="mt-3 flex items-baseline gap-1">
          <span className="text-4xl font-black">{price}</span>
          {priceSuffix && <span className="text-sm font-bold">{priceSuffix}</span>}
        </div>
      </div>
      <div className="p-6 flex flex-col flex-1">
        <p className="text-sm text-black/70 leading-relaxed">{description}</p>
        <div className="my-5 border-t-2 border-dashed border-ink/30" />
        <div className="flex-1">
          <FeatureList features={features} />
        </div>
        <Link to={ROUTES.register} className={`nb-btn mt-8 w-full py-3 ${isPopular ? 'nb-btn-red' : 'nb-btn-white'}`}>
          {buttonText}
        </Link>
      </div>
    </div>
  )
}
