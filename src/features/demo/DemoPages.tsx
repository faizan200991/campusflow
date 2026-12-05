import { useCallback, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, FlaskConical, LayoutGrid, ShieldCheck, Trash2 } from 'lucide-react'
import { getFirebaseAuth } from '@/lib/firebase/client'
import { signInWithEmailAndPassword } from 'firebase/auth'
import { Button } from '@/components/ui/Button'
import { LoadingState } from '@/components/ui/Loading'
import { EmptyState, ErrorState } from '@/components/ui/States'

const DEMO_KEY = 'campusflow.demoSession'

export interface DemoSession {
  sessionId: string
  judgeToken: string
  organizationId: string
  organizationSlug: string
  adminEmail: string
  adminPassword: string
  expiresAt: number
  campaigns?: Array<{ campaignId: string; title: string; slug: string; publicPath: string }>
}

export function loadDemoSession(): DemoSession | null {
  try {
    const raw = window.sessionStorage.getItem(DEMO_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as DemoSession
    if (parsed.expiresAt < Date.now()) {
      window.sessionStorage.removeItem(DEMO_KEY)
      return null
    }
    return parsed
  } catch {
    return null
  }
}

function saveDemoSession(session: DemoSession): void {
  try {
    window.sessionStorage.setItem(DEMO_KEY, JSON.stringify(session))
  } catch { /* session-only fallback */ }
}

/** Demo entry page: provision (or resume) an isolated judge workspace. */
export function DemoPage() {
  const navigate = useNavigate()
  const [existing, setExisting] = useState<DemoSession | null>(() => loadDemoSession())
  const [provisioning, setProvisioning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resuming, setResuming] = useState(false)

  const launch = useCallback(async (session: DemoSession) => {
    // Sign the judge into their dedicated demo admin account.
    const auth = getFirebaseAuth()
    if (!auth) {
      setError('Firebase is not configured on this deployment.')
      return
    }
    try {
      await signInWithEmailAndPassword(auth, session.adminEmail, session.adminPassword)
    } catch {
      setError('Demo credentials are not active on this Firebase project. The demo requires the Firebase emulator or a configured demo project — see docs/JUDGE_TESTING_GUIDE.md.')
      return
    }
    saveDemoSession(session)
    navigate('/demo/admin')
  }, [navigate])

  const provision = async () => {
    setProvisioning(true)
    setError(null)
    try {
      const response = await fetch('/api/demo', { method: 'POST' })
      const payload = (await response.json().catch(() => null)) as
        | { ok: true; data: DemoSession }
        | { ok: false; error: { message: string } }
        | null
      if (!payload || !payload.ok) {
        throw new Error(payload && !payload.ok ? payload.error.message : 'Demo provisioning failed.')
      }
      await launch(payload.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo provisioning failed.')
    } finally {
      setProvisioning(false)
    }
  }

  const resume = async () => {
    if (!existing) return
    setResuming(true)
    // Validate the stored session against the backend before relaunching.
    try {
      const response = await fetch(`/api/demo?sessionId=${encodeURIComponent(existing.sessionId)}&judgeToken=${encodeURIComponent(existing.judgeToken)}`)
      const payload = (await response.json().catch(() => null)) as
        | { ok: true; data: DemoSession }
        | { ok: false }
        | null
      if (payload && payload.ok) {
        await launch({ ...existing, ...payload.data })
      } else {
        window.sessionStorage.removeItem(DEMO_KEY)
        setExisting(null)
        setError('Your previous demo session has expired. Launch a new one below.')
      }
    } finally {
      setResuming(false)
    }
  }

  const cleanup = async () => {
    if (!existing) return
    setProvisioning(true)
    try {
      await fetch('/api/demo', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: existing.sessionId, judgeToken: existing.judgeToken }),
      })
      window.sessionStorage.removeItem(DEMO_KEY)
      setExisting(null)
    } finally {
      setProvisioning(false)
    }
  }

  if (provisioning || resuming) return <LoadingState label="Preparing your isolated demo workspace…" />

  return (
    <div className="mx-auto max-w-2xl py-8">
      <div className="rounded-lg border border-brand-200 bg-white p-6 shadow-card">
        <div className="flex items-center gap-2 text-brand-800">
          <FlaskConical className="h-5 w-5" aria-hidden />
          <span className="text-xs font-semibold uppercase tracking-wider">Judge demonstration</span>
        </div>
        <h1 className="mt-2 text-xl font-semibold tracking-tight text-slate-900">CampusFlow Interactive Demo</h1>
        <p className="mt-2 text-sm text-slate-600">
          Launch a fully isolated demo workspace with fictional, clearly labeled campaigns.
          You'll get your own student storefront and an administrator ERP — everything works
          for real: checkout, payment verification, fulfillment, QR collection and WhatsApp
          Order Intelligence.
        </p>

        {error && <div className="mt-4"><ErrorState message={error} /></div>}

        {existing ? (
          <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
            <p className="font-medium text-slate-800">You have an active demo session</p>
            <p className="mt-1 text-xs text-slate-500">
              Expires {new Date(existing.expiresAt).toLocaleTimeString('en-MY')} — isolated to your browser session.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" onClick={resume}>Resume demo</Button>
              <Button size="sm" variant="outline" onClick={cleanup}>
                <Trash2 className="h-4 w-4" aria-hidden />
                End & delete data
              </Button>
            </div>
          </div>
        ) : (
          <Button className="mt-4" onClick={provision} disabled={!getFirebaseAuth()}>
            <ShieldCheck className="h-4 w-4" aria-hidden />
            Launch demo workspace
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Button>
        )}

        {!getFirebaseAuth() && (
          <p className="mt-3 text-xs text-amber-700">
            Firebase credentials are not configured on this deployment — see docs/FIREBASE_SETUP.md.
          </p>
        )}

        <div className="mt-6 border-t border-slate-100 pt-4">
          <h2 className="text-sm font-semibold text-slate-900">What you can try</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-600">
            <li>Order from the demo storefront as a student (guest checkout)</li>
            <li>Open the ERP and see your order appear</li>
            <li>Verify payment, prepare, mark ready</li>
            <li>Collect with the collection code from your confirmation</li>
            <li>Watch inventory and analytics update</li>
            <li>Paste WhatsApp orders into Order Intelligence and import them</li>
          </ol>
          <p className="mt-3 text-xs text-slate-400">
            Demo data is fictional and isolated. Your session expires automatically and can be
            deleted at any time. No real organizations are accessible from the demo.
          </p>
        </div>

        <div className="mt-4 flex gap-3 text-sm">
          <Link to="/" className="font-medium text-slate-600 hover:text-slate-800">Back to home</Link>
        </div>
      </div>
    </div>
  )
}

/** Demo admin landing: quick links into both sides of the demo. */
export function DemoAdminPage() {
  const session = loadDemoSession()
  if (!session) {
    return <EmptyState title="No demo session" message="Launch a demo workspace first." action={<Link to="/demo" className="text-sm font-medium text-brand-700">Launch demo</Link>} />
  }
  return (
    <div className="mx-auto max-w-2xl py-8">
      <h1 className="text-xl font-semibold tracking-tight text-slate-900">Demo workspace ready</h1>
      <p className="mt-1 text-sm text-slate-600">
        You are signed in as the demo administrator. Switch freely between both sides.
      </p>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <Link
          to={`/shop/${session.organizationSlug}/demo-food-fundraiser`}
          className="rounded-lg border border-slate-200 bg-white p-5 shadow-card transition-shadow hover:shadow-card-hover"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Step 1–4</p>
          <p className="mt-1 font-semibold text-slate-900">Student storefront</p>
          <p className="mt-1 text-sm text-slate-500">Browse, customize and check out as a guest student.</p>
        </Link>
        <Link
          to="/admin/overview"
          className="rounded-lg border border-slate-200 bg-white p-5 shadow-card transition-shadow hover:shadow-card-hover"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Step 5–11</p>
          <p className="mt-1 font-semibold text-slate-900">Administrative ERP</p>
          <p className="mt-1 text-sm text-slate-500">See orders, verify payments, fulfill, collect, analyze.</p>
        </Link>
        <Link
          to="/admin/intelligence"
          className="rounded-lg border border-brand-200 bg-brand-50 p-5 shadow-card transition-shadow hover:shadow-card-hover sm:col-span-2"
        >
          <div className="flex items-center gap-2 text-brand-800">
            <LayoutGrid className="h-4 w-4" aria-hidden />
            <p className="text-xs font-semibold uppercase tracking-wider">Flagship</p>
          </div>
          <p className="mt-1 font-semibold text-slate-900">WhatsApp Order Intelligence</p>
          <p className="mt-1 text-sm text-slate-600">
            Paste messy WhatsApp orders, review the AI extraction, approve and import them.
          </p>
        </Link>
      </div>
      <p className="mt-4 text-xs text-slate-400">
        Need the storefront link to share? <code className="rounded bg-slate-100 px-1">/shop/{session.organizationSlug}/demo-food-fundraiser</code>
      </p>
    </div>
  )
}
