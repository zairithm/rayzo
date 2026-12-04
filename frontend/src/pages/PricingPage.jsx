import PlanCard from '../components/PlanCard'
import Footer from '../components/Footer'
import PublicHeader from '../components/PublicHeader'

const plans = [
  {
    name: 'Patient Plan',
    price: 'Minimal Fee',
    priceSuffix: '',
    description:
      'Patients do not have a fixed subscription. The consultation fee is determined by the consulting doctor, government regulations, and hospital policies. Government hospitals may set very low regulated fees.',
    features: [
      'Upload X-ray images',
      'AI lung disease screening',
      'Doctor-reviewed diagnosis',
      'Access medical report',
      'Secure patient records',
    ],
    buttonText: 'Use as Patient',
    isPopular: false,
    accentColor: 'bg-mint',
  },
  {
    name: 'Doctor Plan',
    price: '₹2,000',
    priceSuffix: '/ month',
    description:
      'For individual doctors who want to use the AI lung X-ray screening system in their clinic.',
    features: [
      'Unlimited patient checkups',
      'Upload and analyze X-ray images',
      'AI lung screening with Grad-CAM heatmaps',
      'Access patient reports',
      'Write clinician notes',
      'Patient history tracking',
      'Secure cloud storage',
    ],
    buttonText: 'Get Doctor Plan',
    isPopular: true,
    accentColor: 'bg-main',
  },
  {
    name: 'Hospital / Enterprise',
    price: '₹1,000',
    priceSuffix: '/ doctor / month',
    description:
      'Designed for hospitals and institutions. Minimum 5 doctors must register. Example: 5 Doctors = ₹5,000 per month.',
    features: [
      'All Doctor Plan features',
      'Multi-doctor account management',
      'Shared patient database',
      'Hospital dashboard',
      'Centralized reports',
      'Priority support',
    ],
    buttonText: 'Register Hospital',
    isPopular: false,
    accentColor: 'bg-violet',
  },
]

export default function PricingPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader />

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <span className="nb-badge bg-amber text-xs py-1">Pricing</span>
          <h1 className="mt-4 text-5xl font-black">
            Pick a <span className="inline-block bg-main border-2 border-ink px-2 -rotate-1 shadow-[var(--shadow-nb)]">plan</span>
          </h1>
          <p className="mt-5 text-lg text-black/70">
            For patients seeking an affordable second look, doctors running a clinic, or hospitals with many departments.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start max-w-6xl mx-auto">
          {plans.map((plan) => (
            <PlanCard key={plan.name} {...plan} />
          ))}
        </div>

        <p className="text-center text-sm font-semibold text-black/55 mt-16">
          Prototype pricing for the hackathon demo. Encrypted transport, role-based access and a blockchain audit trail on every plan.
        </p>
      </main>

      <Footer />
    </div>
  )
}
