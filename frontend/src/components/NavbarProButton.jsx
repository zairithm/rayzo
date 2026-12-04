import { Link } from 'react-router-dom'
import { Crown } from 'lucide-react'
import { ROUTES } from '../utils/constants'

export default function NavbarProButton({ className = '' }) {
  return (
    <Link to={ROUTES.pricing} className={`nb-btn nb-btn-amber nb-btn-sm ${className}`}>
      <Crown className="w-3.5 h-3.5" strokeWidth={2.5} />
      PRO
    </Link>
  )
}
