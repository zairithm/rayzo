import axios from 'axios'

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8080').replace(/\/+$/, '')

const api = axios.create({ baseURL: API_URL })
api.defaults.headers.common['ngrok-skip-browser-warning'] = 'true'

// ---------------------------------------------------------------- session

const KEYS = ['token', 'refreshToken', 'fullName', 'role']

export function saveSession({ token, refreshToken, fullName, role }) {
  localStorage.setItem('token', token)
  if (refreshToken) localStorage.setItem('refreshToken', refreshToken)
  if (fullName != null) localStorage.setItem('fullName', fullName)
  if (role != null) localStorage.setItem('role', role)
}

export function clearSession() {
  KEYS.forEach((k) => localStorage.removeItem(k))
}

export const SESSION_EXPIRED_EVENT = 'rayzo:session-expired'

/** Turns any axios error into a readable message. */
export function errorMessage(err, fallback = 'Something went wrong. Please try again.') {
  const d = err?.response?.data
  if (typeof d === 'string' && d.trim()) return d
  if (d?.message) return d.message
  if (err?.response?.status === 429) return 'Too many attempts. Please wait a moment and try again.'
  if (!err?.response) return 'Cannot reach the server. It may be waking up — please try again in a minute.'
  return fallback
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token && !config.headers.Authorization) {
    // eslint-disable-next-line no-param-reassign
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// One refresh at a time: parallel 401s wait for the same promise.
let refreshing = null

async function refreshSession() {
  const refreshToken = localStorage.getItem('refreshToken')
  if (!refreshToken) throw new Error('no refresh token')
  const res = await axios.post(`${API_URL}/auth/refresh`, { refreshToken }, {
    headers: { 'ngrok-skip-browser-warning': 'true' },
  })
  saveSession(res.data)
  return res.data.token
}

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const { config, response } = error
    const isAuthCall = config?.url?.startsWith('/auth/')
    if (response?.status !== 401 || isAuthCall || !config || config._retried) {
      return Promise.reject(error)
    }
    if (!localStorage.getItem('token') && !localStorage.getItem('refreshToken')) {
      return Promise.reject(error)
    }
    try {
      refreshing = refreshing || refreshSession().finally(() => { refreshing = null })
      const token = await refreshing
      config._retried = true
      config.headers.Authorization = `Bearer ${token}`
      return api(config)
    } catch {
      clearSession()
      window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT))
      return Promise.reject(error)
    }
  },
)

// ---------------------------------------------------------------- auth & public

export const login = (email, password) => api.post('/auth/log-in', { email, password }).then((r) => r.data)
export const register = (payload) => api.post('/auth/register', payload).then((r) => r.data)
export const confirmEmail = (token) => api.get('/auth/verify-email', { params: { token } }).then((r) => r.data)
export const logoutRequest = () => {
  const refreshToken = localStorage.getItem('refreshToken')
  return refreshToken ? api.post('/auth/logout', { refreshToken }).catch(() => null) : Promise.resolve()
}

export const getMyProfile = () => api.get('/user/my-profile').then((r) => r.data)

export const publicVerify = (reportId) => api.get(`/public/verify/${reportId}`).then((r) => r.data)
export const pingHealth = (deep = false) =>
  axios.get(`${API_URL}/public/health`, { params: { deep }, timeout: 90000 }).then((r) => r.data)

/** Loads an authenticated image and returns an object URL (remember to revoke it). */
async function imageUrl(path) {
  const res = await api.get(path, { responseType: 'blob' })
  return URL.createObjectURL(res.data)
}

const upload = (path, file) => {
  if (!file) throw new Error('file is required')
  const formData = new FormData()
  formData.append('file', file)
  return api.post(path, formData).then((r) => r.data)
}

// ---------------------------------------------------------------- patient

export const getDoctors = () => api.get('/patient/get-all-doctor').then((r) => r.data)
export const selectDoctor = (doctorId) => api.post(`/patient/select-doctor/${doctorId}`).then((r) => r.data)
export const removeDoctor = () => api.delete('/patient/remove-doctor').then((r) => r.data)
export const uploadPatientXray = (file) => upload('/patient/upload-xray', file)
export const getMyLatestReport = () => api.get('/patient/my-report').then((r) => r.data)
export const getMyReports = () => api.get('/patient/my-reports').then((r) => r.data)
export const getMyReport = (reportId) => api.get(`/patient/report/${reportId}`).then((r) => r.data)
export const getMyReportImage = (reportId) => imageUrl(`/patient/report/${reportId}/image`)
export const verifyMyReport = (reportId) => api.get(`/patient/verify-report/${reportId}`).then((r) => r.data)

// ---------------------------------------------------------------- doctor

export const getDoctorPatientDetails = (patientId) => {
  if (!patientId) throw new Error('patientId is required')
  return api.get(`/doctor/get-one-patient/${patientId}`).then((r) => r.data)
}
export const getDoctorPatientReport = (patientId) => api.get(`/doctor/${patientId}/report`).then((r) => r.data)
export const getDoctorPatientReports = (patientId) => api.get(`/doctor/${patientId}/reports`).then((r) => r.data)
export const getDoctorReport = (reportId) => api.get(`/doctor/report/${reportId}`).then((r) => r.data)
export const getDoctorReportImage = (reportId) => imageUrl(`/doctor/report/${reportId}/image`)
export const uploadDoctorXray = (patientId, file) => {
  if (!patientId) throw new Error('patientId is required')
  return upload(`/doctor/${patientId}/upload-patient-xray`, file)
}
export const updateDoctorReport = (reportId, payload) => {
  if (!reportId) throw new Error('reportId is required')
  return api.put(`/doctor/update-report/${reportId}`, payload).then((r) => r.data)
}
export const signDoctorReport = (reportId, payload) => api.post(`/doctor/report/${reportId}/sign`, payload).then((r) => r.data)
export const verifyDoctorReport = (reportId) => {
  if (!reportId) throw new Error('reportId is required')
  return api.get(`/doctor/verify-report/${reportId}`).then((r) => r.data)
}

// Patients of the logged-in doctor, each with their latest report summary (or null), most urgent first.
const PRIORITY_RANK = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 }
export const triageRank = (p) => {
  if (!p.report) return 9
  const rank = PRIORITY_RANK[String(p.report.priority || '').toUpperCase()]
  return rank ?? 5
}
export const sortQueue = (items) =>
  [...(items || [])].sort(
    (a, b) => triageRank(a) - triageRank(b) || (b.report?.triageScore ?? -9) - (a.report?.triageScore ?? -9),
  )
export const getDoctorQueue = async () => sortQueue((await api.get('/doctor/queue')).data)

// ---------------------------------------------------------------- admin

export const getAdminStats = () => api.get('/admin/stats').then((r) => r.data)
export const getAdminDoctors = (status) => api.get('/admin/doctors', { params: status ? { status } : {} }).then((r) => r.data)
export const approveDoctor = (id) => api.post(`/admin/doctors/${id}/approve`).then((r) => r.data)
export const rejectDoctor = (id, reason) => api.post(`/admin/doctors/${id}/reject`, { reason }).then((r) => r.data)
export const getAdminUsers = () => api.get('/admin/users').then((r) => r.data)
export const retryAnchors = () => api.post('/admin/anchor-queue/retry').then((r) => r.data)

// ---------------------------------------------------------------- notifications

export const getNotifications = () => api.get('/notifications').then((r) => r.data)
export const getUnreadCount = () => api.get('/notifications/unread-count').then((r) => r.data.count)
export const markNotificationRead = (id) => api.post(`/notifications/${id}/read`)
export const markAllNotificationsRead = () => api.post('/notifications/read-all')

export default api
