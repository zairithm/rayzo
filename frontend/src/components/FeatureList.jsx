import { Check } from 'lucide-react'

export default function FeatureList({ features = [] }) {
  return (
    <ul className="space-y-2.5">
      {features.map((feature) => (
        <li key={feature} className="flex items-start gap-3 text-sm font-semibold">
          <span className="mt-0.5 w-5 h-5 shrink-0 rounded-sm bg-mint border-2 border-ink flex items-center justify-center">
            <Check className="w-3 h-3" strokeWidth={3.5} />
          </span>
          <span>{feature}</span>
        </li>
      ))}
    </ul>
  )
}
