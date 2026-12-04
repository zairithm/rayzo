export const DISCLAIMER_TEXT =
  'AI-generated analysis. Final diagnosis must be done by a licensed medical professional.'

export const ROUTES = {
  home: '/',
  login: '/login',
  register: '/register',
  product: '/product',
  pricing: '/pricing',
  verify: '/verify/:reportId',
  verifyEmail: '/verify-email',
  // Role-based routes
  patientDashboard: '/patient/dashboard',
  patientProfile: '/patient/profile',
  patientResults: '/patient/results',
  doctorDashboard: '/doctor/dashboard',
  doctorProfile: '/doctor/profile',
  doctorRequests: '/doctor/requests',
  doctorReport: '/doctor/report/:patientId',
  admin: '/admin',
}

export const homeFor = (role) => {
  if (role === 'PATIENT') return ROUTES.patientDashboard
  if (role === 'DOCTOR') return ROUTES.doctorDashboard
  if (role === 'ADMIN') return ROUTES.admin
  return ROUTES.home
}
