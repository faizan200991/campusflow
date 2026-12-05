import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { LogIn, MailCheck } from 'lucide-react'
import { useAuth } from '@/features/auth/AuthProvider'
import { Button } from '@/components/ui/Button'
import { Input, Label, FieldError } from '@/components/ui/Field'

const FIREBASE_ERROR_MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'Incorrect email or password.',
  'auth/user-not-found': 'Incorrect email or password.',
  'auth/wrong-password': 'Incorrect email or password.',
  'auth/too-many-requests': 'Too many attempts. Please try again later.',
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/network-request-failed': 'Network error. Check your connection and try again.',
  'auth/operation-not-allowed':
    'Email/password sign-in is not enabled for this Firebase project yet (see docs/FIREBASE_SETUP.md).',
}

function friendlyAuthError(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code: string }).code
    if (FIREBASE_ERROR_MESSAGES[code]) return FIREBASE_ERROR_MESSAGES[code]
  }
  return error instanceof Error ? error.message : 'Sign-in failed. Please try again.'
}

/** Only /admin/* return paths are honored (no open redirects). */
function sanitizeReturnPath(raw: string | null): string {
  if (!raw) return '/admin/overview'
  let decoded: string
  try {
    decoded = decodeURIComponent(raw)
  } catch {
    return '/admin/overview'
  }
  if (!decoded.startsWith('/admin/') || decoded.includes('..') || decoded.startsWith('//')) {
    return '/admin/overview'
  }
  return decoded
}

export function LoginPage() {
  const { signIn, resetPassword, configured, user } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [resetSent, setResetSent] = useState(false)

  const returnTo = sanitizeReturnPath(searchParams.get('return'))
  if (user) {
    navigate(returnTo, { replace: true })
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await signIn(email.trim(), password)
      navigate(returnTo, { replace: true })
    } catch (err) {
      setError(friendlyAuthError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleReset = async () => {
    setError(null)
    if (!email.trim()) {
      setError('Enter your email above first, then click "Send reset link".')
      return
    }
    try {
      await resetPassword(email.trim())
      setResetSent(true)
    } catch (err) {
      setError(friendlyAuthError(err))
    }
  }

  if (!configured) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center">
        <h1 className="text-xl font-semibold text-slate-900">Firebase configuration required</h1>
        <p className="mt-2 text-sm text-slate-600">
          Sign-in is unavailable because Firebase credentials are missing. Copy{' '}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">.env.example</code> to{' '}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">.env.local</code> and restart
          the dev server. See <span className="font-medium">docs/FIREBASE_SETUP.md</span>.
        </p>
        <Link to="/" className="mt-4 inline-block text-sm font-medium text-brand-700">
          Back to home
        </Link>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-sm py-12">
      <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-card">
        <h1 className="text-lg font-semibold text-slate-900">Administrator sign in</h1>
        <p className="mt-1 text-sm text-slate-500">
          For club administrators and staff. Students do not need an account to order.
        </p>

        {resetSent && (
          <div className="mt-4 flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            <MailCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>If the address exists, a password reset email has been sent.</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          <div>
            <Label htmlFor="login-email">Email</Label>
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="login-password">Password</Label>
            <Input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>
          <FieldError>{error}</FieldError>
          <Button type="submit" className="w-full" loading={submitting}>
            <LogIn className="h-4 w-4" aria-hidden />
            Sign in
          </Button>
        </form>

        <button
          type="button"
          onClick={handleReset}
          className="mt-3 w-full text-center text-sm font-medium text-slate-500 hover:text-slate-700"
        >
          Send reset link
        </button>
      </div>
    </div>
  )
}
