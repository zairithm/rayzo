import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { confirmEmail, errorMessage } from '../services/api'
import AuthShell from '../components/AuthShell'
import { Alert, Spinner } from '../components/ui'
import { ROUTES } from '../utils/constants'

export default function VerifyEmail() {
  const [params] = useSearchParams()
  const [state, setState] = useState({ loading: true })

  useEffect(() => {
    confirmEmail(params.get('token'))
      .then((r) => setState({ ok: r.message }))
      .catch((err) => setState({ error: errorMessage(err, 'This link is invalid.') }))
  }, [params])

  return (
    <AuthShell tab="E-mail confirmation" title="Confirm e-mail" footer={null}>
      {state.loading && <p className="flex items-center gap-2 font-bold"><Spinner /> Confirming…</p>}
      {state.ok && <Alert type="success">{state.ok}</Alert>}
      {state.error && <Alert type="error">{state.error}</Alert>}
      {!state.loading && <Link to={ROUTES.login} className="nb-btn nb-btn-red w-full py-3 mt-6">Go to log in</Link>}
    </AuthShell>
  )
}
